import type { PrismaClient } from '@/generated/prisma/client'
import { upsertMistakeInTx } from '@/lib/mistakes/service'
import { prisma } from '@/lib/prisma'

import { scheduleNext } from './srs'
import type {
  FlashcardGradeSnapshot,
  FlashcardSrsState,
  GradeFlashcardInput,
} from './types'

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

export async function gradeFlashcardInDb(
  input: GradeFlashcardInput,
  db: PrismaClient = prisma,
  now: Date = new Date()
): Promise<{ state: FlashcardSrsState; snapshot: FlashcardGradeSnapshot }> {
  const itemId = input.itemId.trim()

  return db.$transaction(async (tx) => {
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

      if (input.grade === 'AGAIN') {
        await upsertMistakeInTx(tx, { itemType: 'KANJI', kanjiId: itemId }, now)
      }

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

    if (input.grade === 'AGAIN') {
      await upsertMistakeInTx(tx, { itemType: 'COMPOUND', compoundId: itemId }, now)
    }

    return {
      state: rowToSrsState(saved),
      snapshot: {
        itemType: 'COMPOUND' as const,
        itemId,
        previous,
      },
    }
  })
}

export async function undoFlashcardGradeInDb(
  snapshot: FlashcardGradeSnapshot,
  db: PrismaClient = prisma
): Promise<void> {
  const itemId = snapshot.itemId.trim()

  if (snapshot.previous === null) {
    if (snapshot.itemType === 'KANJI') {
      await db.flashcardSrs.deleteMany({ where: { kanjiId: itemId } })
    } else {
      await db.flashcardSrs.deleteMany({ where: { compoundId: itemId } })
    }
    return
  }

  const data = stateToDbFields(snapshot.previous)
  if (snapshot.itemType === 'KANJI') {
    await db.flashcardSrs.upsert({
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
    await db.flashcardSrs.upsert({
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
