"use server"

import { revalidatePath } from "next/cache"

import { recordMistake } from "@/lib/mistakes/actions"
import { prisma } from "@/lib/prisma"

import { scheduleNext } from "./srs"
import {
  FLASHCARD_GRADES,
  type FlashcardGrade,
  type FlashcardGradeSnapshot,
  type FlashcardItemType,
  type FlashcardSrsState,
  type GradeFlashcardInput,
  type GradeFlashcardResult,
  type UndoFlashcardGradeResult,
} from "./types"

function isValidItemType(value: unknown): value is FlashcardItemType {
  return value === "KANJI" || value === "COMPOUND"
}

function isValidGrade(value: unknown): value is FlashcardGrade {
  return (
    typeof value === "string" &&
    (FLASHCARD_GRADES as readonly string[]).includes(value)
  )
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
    lastReviewedAt: row.lastReviewedAt
      ? row.lastReviewedAt.toISOString()
      : null,
  }
}

function stateToDbFields(state: FlashcardSrsState) {
  return {
    ease: state.ease,
    intervalDays: state.intervalDays,
    repetitions: state.repetitions,
    lapses: state.lapses,
    dueAt: new Date(state.dueAt),
    lastReviewedAt: state.lastReviewedAt
      ? new Date(state.lastReviewedAt)
      : null,
  }
}

export async function gradeFlashcard(
  input: GradeFlashcardInput
): Promise<GradeFlashcardResult> {
  if (!isValidItemType(input?.itemType)) {
    return { ok: false, error: "Loại thẻ không hợp lệ." }
  }
  const itemId = typeof input.itemId === "string" ? input.itemId.trim() : ""
  if (!itemId) {
    return { ok: false, error: "Thiếu mã định danh thẻ." }
  }
  if (!isValidGrade(input.grade)) {
    return { ok: false, error: "Mức tự chấm không hợp lệ." }
  }

  const now = new Date()

  try {
    const { state, snapshot } = await prisma.$transaction(async (tx) => {
      if (input.itemType === "KANJI") {
        const exists = await tx.kanji.findUnique({
          where: { id: itemId },
          select: { id: true },
        })
        if (!exists) {
          throw new Error("NOT_FOUND")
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
            itemType: "KANJI",
            kanjiId: itemId,
            ...data,
          },
          update: {
            itemType: "KANJI",
            ...data,
          },
        })

        return {
          state: rowToSrsState(saved),
          snapshot: {
            itemType: "KANJI" as const,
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
        throw new Error("NOT_FOUND")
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
          itemType: "COMPOUND",
          compoundId: itemId,
          ...data,
        },
        update: {
          itemType: "COMPOUND",
          ...data,
        },
      })

      return {
        state: rowToSrsState(saved),
        snapshot: {
          itemType: "COMPOUND" as const,
          itemId,
          previous,
        },
      }
    })

    if (input.grade === "AGAIN") {
      await recordMistake(
        input.itemType === "KANJI"
          ? { itemType: "KANJI", kanjiId: itemId }
          : { itemType: "COMPOUND", compoundId: itemId }
      )
    }

    revalidatePath("/flashcards")
    revalidatePath("/")

    return { ok: true, state, snapshot }
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false, error: "Không tìm thấy thẻ cần chấm." }
    }
    return {
      ok: false,
      error: "Không thể lưu kết quả chấm thẻ. Vui lòng thử lại.",
    }
  }
}

export async function undoFlashcardGrade(
  snapshot: FlashcardGradeSnapshot
): Promise<UndoFlashcardGradeResult> {
  if (!isValidItemType(snapshot?.itemType)) {
    return { ok: false, error: "Loại thẻ hoàn tác không hợp lệ." }
  }
  const itemId =
    typeof snapshot.itemId === "string" ? snapshot.itemId.trim() : ""
  if (!itemId) {
    return { ok: false, error: "Thiếu mã định danh thẻ cần hoàn tác." }
  }

  try {
    if (snapshot.previous === null) {
      if (snapshot.itemType === "KANJI") {
        await prisma.flashcardSrs.deleteMany({ where: { kanjiId: itemId } })
      } else {
        await prisma.flashcardSrs.deleteMany({ where: { compoundId: itemId } })
      }
    } else {
      const data = stateToDbFields(snapshot.previous)
      if (snapshot.itemType === "KANJI") {
        await prisma.flashcardSrs.upsert({
          where: { kanjiId: itemId },
          create: {
            itemType: "KANJI",
            kanjiId: itemId,
            ...data,
          },
          update: {
            itemType: "KANJI",
            ...data,
          },
        })
      } else {
        await prisma.flashcardSrs.upsert({
          where: { compoundId: itemId },
          create: {
            itemType: "COMPOUND",
            compoundId: itemId,
            ...data,
          },
          update: {
            itemType: "COMPOUND",
            ...data,
          },
        })
      }
    }

    revalidatePath("/flashcards")
    revalidatePath("/")

    return { ok: true }
  } catch {
    return {
      ok: false,
      error: "Không thể hoàn tác lần chấm vừa rồi. Vui lòng thử lại.",
    }
  }
}
