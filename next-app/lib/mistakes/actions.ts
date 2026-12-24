'use server'

import { z } from 'zod'

import { prisma } from '@/lib/prisma'
import { revalidateAfterMistakeMutation } from '@/lib/revalidate'

const recordMistakeSchema = z.object({
  itemType: z.enum(['KANJI', 'COMPOUND']),
  kanjiId: z.string().trim().min(1).optional(),
  compoundId: z.string().trim().min(1).optional(),
})

const mistakeIdsSchema = z.array(z.string().trim().min(1))

export interface RecordMistakeInput {
  itemType: 'KANJI' | 'COMPOUND'
  kanjiId?: string
  compoundId?: string
}

export async function recordMistake(rawInput: RecordMistakeInput) {
  const parsedInput = recordMistakeSchema.safeParse(rawInput)
  if (!parsedInput.success) {
    throw new Error(parsedInput.error.issues[0]?.message ?? 'Dữ liệu lỗi sai không hợp lệ.')
  }
  const input = parsedInput.data
  const now = new Date()

  if (input.itemType === 'KANJI') {
    const kanjiId = input.kanjiId?.trim()
    if (!kanjiId || input.compoundId) {
      throw new Error('Mục lỗi KANJI phải có đúng kanjiId và không có compoundId.')
    }

    const row = await prisma.mistakeBank.upsert({
      where: { kanjiId },
      create: {
        itemType: 'KANJI',
        kanjiId,
        wrongCount: 1,
        lastWrongAt: now,
        status: 'ACTIVE',
      },
      update: {
        wrongCount: { increment: 1 },
        lastWrongAt: now,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        wrongCount: true,
      },
    })

    revalidateAfterMistakeMutation()
    return { ok: true as const, id: row.id, wrongCount: row.wrongCount }
  }

  const compoundId = input.compoundId?.trim()
  if (!compoundId || input.kanjiId) {
    throw new Error('Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId.')
  }

  const row = await prisma.mistakeBank.upsert({
    where: { compoundId },
    create: {
      itemType: 'COMPOUND',
      compoundId,
      wrongCount: 1,
      lastWrongAt: now,
      status: 'ACTIVE',
    },
    update: {
      wrongCount: { increment: 1 },
      lastWrongAt: now,
      status: 'ACTIVE',
    },
    select: {
      id: true,
      wrongCount: true,
    },
  })

  revalidateAfterMistakeMutation()
  return { ok: true as const, id: row.id, wrongCount: row.wrongCount }
}

export async function markMistakesMastered(ids: string[]) {
  const parsedIds = mistakeIdsSchema.safeParse(ids)
  if (!parsedIds.success) {
    throw new Error('Danh sách mã lỗi sai không hợp lệ.')
  }
  const uniqueIds = Array.from(new Set(parsedIds.data))
  if (uniqueIds.length === 0) {
    return { ok: true as const, count: 0 }
  }

  const result = await prisma.mistakeBank.updateMany({
    where: {
      id: { in: uniqueIds },
    },
    data: {
      status: 'MASTERED',
    },
  })

  revalidateAfterMistakeMutation()
  return { ok: true as const, count: result.count }
}
