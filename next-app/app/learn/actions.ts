'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { prisma } from '@/lib/prisma'

const toggleKanjiLearnedSchema = z.object({
  kanjiId: z.string().trim().min(1, 'Thiếu mã chữ Hán'),
  isLearned: z.boolean(),
})

export interface ToggleKanjiLearnedResult {
  ok: boolean
  kanjiId?: string
  isLearned?: boolean
  error?: string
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

    revalidatePath('/learn')
    revalidatePath('/review')
    revalidatePath('/')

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
