'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import {
  type CompoundInlineEditField,
  type CompoundInlineEditInput,
  type KanjiInlineEditField,
  type KanjiInlineEditInput,
  validateCompoundInlineEdit,
  validateKanjiInlineEdit,
} from '@/lib/learn/inline-edit-schema'
import type { LearnCompoundItem, LearnSimilarKanjiItem } from '@/lib/learn/types'
import { dedupeNonEmptyKanjiIds } from '@/lib/learn/bulk-learned'
import { prisma } from '@/lib/prisma'

const toggleKanjiLearnedSchema = z.object({
  kanjiId: z.string().trim().min(1, 'Thiếu mã chữ Hán'),
  isLearned: z.boolean(),
})

const setKanjiGroupLearnedSchema = z.object({
  kanjiIds: z
    .array(z.string().trim().min(1, 'Mã chữ Hán không hợp lệ'))
    .min(1, 'Danh sách chữ Hán cần cập nhật đang trống.'),
  isLearned: z.boolean(),
})

export interface ToggleKanjiLearnedResult {
  ok: boolean
  kanjiId?: string
  isLearned?: boolean
  error?: string
}

export interface SetKanjiGroupLearnedResult {
  ok: boolean
  kanjiIds?: string[]
  isLearned?: boolean
  updatedCount?: number
  error?: string
}

export interface UpdatedKanjiInlineData {
  id: string
  character: string
  hanViet: string
  meaningVi: string
  mnemonic: string
  similarKanjis: LearnSimilarKanjiItem[]
}

export interface UpdateKanjiInlineResult {
  ok: boolean
  kanji?: UpdatedKanjiInlineData
  error?: string
  fieldErrors?: Partial<Record<KanjiInlineEditField, string>>
}

export interface UpdateCompoundInlineResult {
  ok: boolean
  compound?: LearnCompoundItem
  error?: string
  fieldErrors?: Partial<Record<CompoundInlineEditField, string>>
}

function revalidateLearnRelatedPaths() {
  revalidatePath('/learn')
  revalidatePath('/review')
  revalidatePath('/quiz')
  revalidatePath('/mistakes')
  revalidatePath('/')
}

export async function toggleKanjiLearned(
  kanjiId: string,
  isLearned: boolean
): Promise<ToggleKanjiLearnedResult> {
  const parsed = toggleKanjiLearnedSchema.safeParse({ kanjiId, isLearned })
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Tham số cập nhật trạng thái học không hợp lệ.',
    }
  }

  try {
    const updated = await prisma.kanji.update({
      where: { id: parsed.data.kanjiId },
      data: { isLearned: parsed.data.isLearned },
      select: { id: true, isLearned: true },
    })

    revalidateLearnRelatedPaths()

    return {
      ok: true,
      kanjiId: updated.id,
      isLearned: updated.isLearned,
    }
  } catch {
    return {
      ok: false,
      error: 'Không thể cập nhật trạng thái đã học trong cơ sở dữ liệu.',
    }
  }
}

export async function setKanjiGroupLearned(
  kanjiIds: string[],
  isLearned: boolean
): Promise<SetKanjiGroupLearnedResult> {
  const parsed = setKanjiGroupLearnedSchema.safeParse({ kanjiIds, isLearned })
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Danh sách chữ Hán cập nhật hàng loạt không hợp lệ.',
    }
  }

  const uniqueIds = dedupeNonEmptyKanjiIds(parsed.data.kanjiIds)
  if (uniqueIds.length === 0) {
    return {
      ok: false,
      error: 'Danh sách chữ Hán cần cập nhật đang trống.',
    }
  }

  try {
    const result = await prisma.kanji.updateMany({
      where: { id: { in: uniqueIds } },
      data: { isLearned: parsed.data.isLearned },
    })

    if (result.count === 0) {
      return {
        ok: false,
        error: 'Không tìm thấy chữ Hán phù hợp để cập nhật trạng thái học.',
      }
    }

    revalidateLearnRelatedPaths()

    return {
      ok: true,
      kanjiIds: uniqueIds,
      isLearned: parsed.data.isLearned,
      updatedCount: result.count,
    }
  } catch {
    return {
      ok: false,
      error: 'Không thể cập nhật trạng thái đã học hàng loạt trong cơ sở dữ liệu.',
    }
  }
}

export async function updateKanjiInline(
  input: KanjiInlineEditInput
): Promise<UpdateKanjiInlineResult> {
  const initialValidation = validateKanjiInlineEdit(input)
  if (!initialValidation.ok) {
    return {
      ok: false,
      error: initialValidation.error,
      fieldErrors: initialValidation.fieldErrors,
    }
  }

  try {
    const existing = await prisma.kanji.findUnique({
      where: { id: initialValidation.data.kanjiId },
      select: { id: true, character: true },
    })

    if (!existing) {
      return {
        ok: false,
        error: 'Không tìm thấy chữ Hán cần cập nhật trong kho.',
      }
    }

    const verified = validateKanjiInlineEdit({
      ...input,
      kanjiId: existing.id,
      character: existing.character,
    })

    if (!verified.ok) {
      return {
        ok: false,
        error: verified.error,
        fieldErrors: verified.fieldErrors,
      }
    }

    const updated = await prisma.kanji.update({
      where: { id: existing.id },
      data: {
        hanViet: verified.data.hanViet,
        meaningVi: verified.data.meaningVi,
        mnemonic: verified.data.mnemonic,
        similarKanjis: verified.data.similarKanjis,
      },
      select: {
        id: true,
        character: true,
        hanViet: true,
        meaningVi: true,
        mnemonic: true,
        similarKanjis: true,
      },
    })

    const matchedSimilar =
      updated.similarKanjis.length > 0
        ? await prisma.kanji.findMany({
            where: { character: { in: updated.similarKanjis } },
            select: {
              id: true,
              character: true,
              hanViet: true,
              meaningVi: true,
            },
          })
        : []

    const similarByChar = new Map(matchedSimilar.map((item) => [item.character, item]))
    const resolvedSimilar: LearnSimilarKanjiItem[] = updated.similarKanjis.map((ch) => {
      const match = similarByChar.get(ch)
      return {
        character: ch,
        existsInDb: Boolean(match),
        id: match?.id ?? null,
        hanViet: match ? match.hanViet.toUpperCase() : null,
        meaningVi: match?.meaningVi ?? null,
      }
    })

    revalidateLearnRelatedPaths()

    return {
      ok: true,
      kanji: {
        id: updated.id,
        character: updated.character,
        hanViet: updated.hanViet.toUpperCase(),
        meaningVi: updated.meaningVi,
        mnemonic: updated.mnemonic,
        similarKanjis: resolvedSimilar,
      },
    }
  } catch {
    return {
      ok: false,
      error: 'Không thể lưu chỉnh sửa chữ Hán vào cơ sở dữ liệu.',
    }
  }
}

export async function updateCompoundInline(
  input: CompoundInlineEditInput
): Promise<UpdateCompoundInlineResult> {
  const parsed = validateCompoundInlineEdit(input)
  if (!parsed.ok) {
    return {
      ok: false,
      error: parsed.error,
      fieldErrors: parsed.fieldErrors,
    }
  }

  try {
    const existing = await prisma.compound.findUnique({
      where: { id: parsed.data.compoundId },
      select: { id: true },
    })

    if (!existing) {
      return {
        ok: false,
        error: 'Không tìm thấy từ ghép cần cập nhật trong kho.',
      }
    }

    const updated = await prisma.compound.update({
      where: { id: existing.id },
      data: {
        hanViet: parsed.data.hanViet,
        meaningVi: parsed.data.meaningVi,
        note: parsed.data.note,
      },
      select: {
        id: true,
        word: true,
        hanViet: true,
        meaningVi: true,
        note: true,
      },
    })

    revalidateLearnRelatedPaths()

    return {
      ok: true,
      compound: updated,
    }
  } catch {
    return {
      ok: false,
      error: 'Không thể lưu chỉnh sửa từ ghép vào cơ sở dữ liệu.',
    }
  }
}
