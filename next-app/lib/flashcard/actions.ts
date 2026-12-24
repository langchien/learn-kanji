'use server'

import { zodFailure } from '@/lib/action-result'
import { gradeInputSchema, loadDeckSchema, snapshotSchema } from '@/lib/action-schemas'
import { prisma } from '@/lib/prisma'
import { revalidateAfterFlashcardMutation } from '@/lib/revalidate'
import type { ScopeFilterParams } from '@/lib/quiz/scope'

import { getFlashcardDeck } from './queries'
import { gradeFlashcardInDb, undoFlashcardGradeInDb } from './service'
import type {
  FlashcardDeckMode,
  FlashcardGradeSnapshot,
  FlashcardItemFilter,
  GradeFlashcardInput,
  GradeFlashcardResult,
  LoadFlashcardDeckResult,
  UndoFlashcardGradeResult,
} from './types'

export type { LoadFlashcardDeckResult }

/**
 * Server action cho màn cấu hình /flashcards: lấy bộ thẻ theo phạm vi + chế độ.
 */
export async function loadFlashcardDeck(input: {
  scope: ScopeFilterParams
  mode: FlashcardDeckMode
  limit?: number | null
  filter?: FlashcardItemFilter
}): Promise<LoadFlashcardDeckResult> {
  const parsed = loadDeckSchema.safeParse({
    ...input,
    limit: typeof input?.limit === 'number' ? Math.floor(input.limit) : input?.limit,
  })
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    const cards = await getFlashcardDeck({
      scope: parsed.data.scope,
      mode: parsed.data.mode,
      limit: parsed.data.limit ?? undefined,
      filter: parsed.data.filter ?? 'all',
    })
    return { ok: true, data: { cards } }
  } catch (error) {
    console.error('loadFlashcardDeck failed', error)
    return { ok: false, error: 'Không tải được bộ thẻ. Vui lòng thử lại.' }
  }
}

export async function gradeFlashcard(rawInput: GradeFlashcardInput): Promise<GradeFlashcardResult> {
  const parsedInput = gradeInputSchema.safeParse(rawInput)
  if (!parsedInput.success) {
    return zodFailure(parsedInput.error)
  }

  const input = parsedInput.data

  try {
    const { state, snapshot } = await gradeFlashcardInDb(input, prisma, new Date())
    revalidateAfterFlashcardMutation({ recordedMistake: input.grade === 'AGAIN' })
    return { ok: true, data: { state, snapshot } }
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      return { ok: false, error: 'Không tìm thấy thẻ cần chấm.' }
    }
    return {
      ok: false,
      error: 'Không thể lưu kết quả chấm thẻ. Vui lòng thử lại.',
    }
  }
}

export async function undoFlashcardGrade(
  rawSnapshot: FlashcardGradeSnapshot
): Promise<UndoFlashcardGradeResult> {
  const parsedSnapshot = snapshotSchema.safeParse(rawSnapshot)
  if (!parsedSnapshot.success) {
    return zodFailure(parsedSnapshot.error)
  }

  try {
    await undoFlashcardGradeInDb(parsedSnapshot.data, prisma)
    revalidateAfterFlashcardMutation()
    return { ok: true, data: undefined }
  } catch {
    return {
      ok: false,
      error: 'Không thể hoàn tác lần chấm vừa rồi. Vui lòng thử lại.',
    }
  }
}
