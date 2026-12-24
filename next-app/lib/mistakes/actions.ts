'use server'

import { type ActionResult, zodFailure } from '@/lib/action-result'
import { mistakeIdsSchema, recordMistakeSchema } from '@/lib/action-schemas'
import { prisma } from '@/lib/prisma'
import { revalidateAfterMistakeMutation } from '@/lib/revalidate'

import { markMistakesMasteredInDb, upsertMistakeInTx } from './service'

export interface RecordMistakeInput {
  itemType: 'KANJI' | 'COMPOUND'
  kanjiId?: string
  compoundId?: string
}

export async function recordMistake(
  rawInput: RecordMistakeInput
): Promise<ActionResult<{ id: string; wrongCount: number }>> {
  const parsedInput = recordMistakeSchema.safeParse(rawInput)
  if (!parsedInput.success) {
    return zodFailure(parsedInput.error)
  }

  const input = parsedInput.data
  const now = new Date()

  try {
    let row: { id: string; wrongCount: number }
    if (input.itemType === 'KANJI') {
      if (!input.kanjiId) {
        return { ok: false, error: 'Mục lỗi KANJI phải có đúng kanjiId và không có compoundId.' }
      }
      row = await upsertMistakeInTx(prisma, { itemType: 'KANJI', kanjiId: input.kanjiId }, now)
    } else {
      if (!input.compoundId) {
        return {
          ok: false,
          error: 'Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId.',
        }
      }
      row = await upsertMistakeInTx(
        prisma,
        { itemType: 'COMPOUND', compoundId: input.compoundId },
        now
      )
    }

    revalidateAfterMistakeMutation()
    return { ok: true, data: { id: row.id, wrongCount: row.wrongCount } }
  } catch (error) {
    console.error('recordMistake failed', error)
    return { ok: false, error: 'Không thể ghi nhận mục vào Sổ từ sai. Vui lòng thử lại.' }
  }
}

export async function markMistakesMastered(
  ids: string[]
): Promise<ActionResult<{ count: number }>> {
  const parsedIds = mistakeIdsSchema.safeParse(ids)
  if (!parsedIds.success) {
    return zodFailure(parsedIds.error)
  }

  const uniqueIds = Array.from(new Set(parsedIds.data))
  if (uniqueIds.length === 0) {
    return { ok: true, data: { count: 0 } }
  }

  try {
    const result = await markMistakesMasteredInDb(prisma, uniqueIds)
    revalidateAfterMistakeMutation()
    return { ok: true, data: { count: result.count } }
  } catch (error) {
    console.error('markMistakesMastered failed', error)
    return { ok: false, error: 'Không thể cập nhật trạng thái Sổ từ sai. Vui lòng thử lại.' }
  }
}
