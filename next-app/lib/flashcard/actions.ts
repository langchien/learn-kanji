'use server'

import { z } from 'zod'

import { recordMistake } from '@/lib/mistakes/actions'
import { prisma } from '@/lib/prisma'
import { revalidateAfterFlashcardMutation } from '@/lib/revalidate'
import type { ScopeFilterParams } from '@/lib/quiz/scope'
import { getFlashcardDeck } from './queries'

import { scheduleNext } from './srs'
import {
  FLASHCARD_GRADES,
  type FlashcardDeckMode,
  type FlashcardGrade,
  type FlashcardGradeSnapshot,
  type FlashcardItem,
  type FlashcardItemFilter,
  type FlashcardSrsState,
  type GradeFlashcardInput,
  type GradeFlashcardResult,
  type UndoFlashcardGradeResult,
} from './types'

const itemTypeSchema = z.enum(['KANJI', 'COMPOUND'])
const itemIdSchema = z.string().trim().min(1, 'Thiếu mã định danh thẻ.')

const srsStateSchema = z.object({
  ease: z.number().finite(),
  intervalDays: z.number().finite().min(0),
  repetitions: z.number().int().min(0),
  lapses: z.number().int().min(0),
  dueAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày đến hạn không hợp lệ.'),
  lastReviewedAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày ôn gần nhất không hợp lệ.')
    .nullable(),
})

const gradeInputSchema = z.object({
  itemType: itemTypeSchema,
  itemId: itemIdSchema,
  grade: z.enum(FLASHCARD_GRADES as [FlashcardGrade, ...FlashcardGrade[]]),
})

const snapshotSchema = z.object({
  itemType: itemTypeSchema,
  itemId: itemIdSchema,
  previous: srsStateSchema.nullable(),
})

const loadDeckSchema = z.object({
  scope: z.custom<ScopeFilterParams>((v) => typeof v === 'object' && v !== null),
  mode: z.enum(['due', 'all']),
  filter: z.enum(['all', 'kanji', 'compound']).optional(),
  limit: z.number().int().min(1).max(500).nullish(),
})

export type LoadFlashcardDeckResult =
  { ok: true; cards: FlashcardItem[] } | { ok: false; error: string }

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
    return { ok: false, error: 'Tham số tải bộ thẻ không hợp lệ.' }
  }

  try {
    const cards = await getFlashcardDeck({
      scope: input.scope,
      mode: parsed.data.mode,
      limit: parsed.data.limit ?? undefined,
      filter: parsed.data.filter ?? 'all',
    })
    return { ok: true, cards }
  } catch (error) {
    console.error('loadFlashcardDeck failed', error)
    return { ok: false, error: 'Không tải được bộ thẻ. Vui lòng thử lại.' }
  }
}
function rowToSrsState(row: {
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  dueAt: Date
  lastReviewedAt: Date | null
}): FlashcardSrsState {
  return {
    ease: row.ease,
    intervalDays: row.intervalDays,
    repetitions: row.repetitions,
    lapses: row.lapses,
    dueAt: row.dueAt.toISOString(),
    lastReviewedAt: row.lastReviewedAt ? row.lastReviewedAt.toISOString() : null,
  }
}

function stateToDbFields(state: FlashcardSrsState) {
  return {
    ease: state.ease,
    intervalDays: state.intervalDays,
    repetitions: state.repetitions,
    lapses: state.lapses,
    dueAt: new Date(state.dueAt),
    lastReviewedAt: state.lastReviewedAt ? new Date(state.lastReviewedAt) : null,
  }
}

export async function gradeFlashcard(rawInput: GradeFlashcardInput): Promise<GradeFlashcardResult> {
  const parsedInput = gradeInputSchema.safeParse(rawInput)
  if (!parsedInput.success) {
    return {
      ok: false,
      error: parsedInput.error.issues[0]?.message ?? 'Dữ liệu chấm thẻ không hợp lệ.',
    }
  }
  const input = parsedInput.data
  const itemId = input.itemId

  const now = new Date()

  try {
    const { state, snapshot } = await prisma.$transaction(async (tx) => {
      if (input.itemType === 'KANJI') {
        const exists = await tx.kanji.findUnique({
          where: { id: itemId },
          select: { id: true },
        })
        if (!exists) {
          throw new Error('NOT_FOUND')
        }

        const existing = await tx.flashcardSrs.findUnique({
          where: { kanjiId: itemId },
        })
        const previous = existing ? rowToSrsState(existing) : null
        const next = scheduleNext(previous, input.grade, now)
        const data = stateToDbFields(next)

        const saved = await tx.flashcardSrs.upsert({
          where: { kanjiId: itemId },
          create: {
            itemType: 'KANJI',
            kanjiId: itemId,
            ...data,
          },
          update: {
            itemType: 'KANJI',
            ...data,
          },
        })

        return {
          state: rowToSrsState(saved),
          snapshot: {
            itemType: 'KANJI' as const,
            itemId,
            previous,
          },
        }
      }

      const exists = await tx.compound.findUnique({
        where: { id: itemId },
        select: { id: true },
      })
      if (!exists) {
        throw new Error('NOT_FOUND')
      }

      const existing = await tx.flashcardSrs.findUnique({
        where: { compoundId: itemId },
      })
      const previous = existing ? rowToSrsState(existing) : null
      const next = scheduleNext(previous, input.grade, now)
      const data = stateToDbFields(next)

      const saved = await tx.flashcardSrs.upsert({
        where: { compoundId: itemId },
        create: {
          itemType: 'COMPOUND',
          compoundId: itemId,
          ...data,
        },
        update: {
          itemType: 'COMPOUND',
          ...data,
        },
      })

      return {
        state: rowToSrsState(saved),
        snapshot: {
          itemType: 'COMPOUND' as const,
          itemId,
          previous,
        },
      }
    })

    if (input.grade === 'AGAIN') {
      await recordMistake(
        input.itemType === 'KANJI'
          ? { itemType: 'KANJI', kanjiId: itemId }
          : { itemType: 'COMPOUND', compoundId: itemId }
      )
    }

    revalidateAfterFlashcardMutation()

    return { ok: true, state, snapshot }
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
    return { ok: false, error: 'Dữ liệu hoàn tác không hợp lệ.' }
  }
  const snapshot = parsedSnapshot.data
  const itemId = snapshot.itemId

  try {
    if (snapshot.previous === null) {
      if (snapshot.itemType === 'KANJI') {
        await prisma.flashcardSrs.deleteMany({ where: { kanjiId: itemId } })
      } else {
        await prisma.flashcardSrs.deleteMany({ where: { compoundId: itemId } })
      }
    } else {
      const data = stateToDbFields(snapshot.previous)
      if (snapshot.itemType === 'KANJI') {
        await prisma.flashcardSrs.upsert({
          where: { kanjiId: itemId },
          create: {
            itemType: 'KANJI',
            kanjiId: itemId,
            ...data,
          },
          update: {
            itemType: 'KANJI',
            ...data,
          },
        })
      } else {
        await prisma.flashcardSrs.upsert({
          where: { compoundId: itemId },
          create: {
            itemType: 'COMPOUND',
            compoundId: itemId,
            ...data,
          },
          update: {
            itemType: 'COMPOUND',
            ...data,
          },
        })
      }
    }

    revalidateAfterFlashcardMutation()

    return { ok: true }
  } catch {
    return {
      ok: false,
      error: 'Không thể hoàn tác lần chấm vừa rồi. Vui lòng thử lại.',
    }
  }
}
