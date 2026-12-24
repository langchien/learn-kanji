import type { Prisma } from '@/generated/prisma/client'
import { computeLessonOrderIndex } from '@/lib/import/lesson-order'
import type { LessonImportData } from '@/lib/import/lesson-schema'
import { prisma } from '@/lib/prisma'

import { backfillLessonLinks } from './backfill-links'
import type { ImportStatusBadge } from './preview-lesson'
import { upsertLessonCompounds } from './upsert-compounds'
import { upsertLessonKanjis } from './upsert-kanjis'
import { upsertLessonRadicals } from './upsert-radicals'

export type LessonImportResult = {
  lessonCode: string
  lessonTitle: string
  lessonStatus: ImportStatusBadge
  kanjisCreated: number
  kanjisUpdated: number
  compoundsCreated: number
  compoundsUpdated: number
  backfilledCompoundLinks: number
  backfilledQuizQuestions: number
}

/**
 * Execute all lesson import pipeline stages sequentially using the provided
 * transaction client `tx`.
 */
export async function runLessonImportPipeline(
  tx: Prisma.TransactionClient,
  data: LessonImportData
): Promise<LessonImportResult> {
  // (a) Upsert Lesson by code
  const orderIndex = computeLessonOrderIndex(data.lesson.code, data.lesson.jlpt_level)
  const existingLesson = await tx.lesson.findUnique({
    where: { code: data.lesson.code },
    select: { id: true },
  })
  const lesson = await tx.lesson.upsert({
    where: { code: data.lesson.code },
    create: {
      code: data.lesson.code,
      title: data.lesson.title,
      jlptLevel: data.lesson.jlpt_level,
      orderIndex,
    },
    update: {
      title: data.lesson.title,
      jlptLevel: data.lesson.jlpt_level,
      orderIndex,
    },
  })

  // (b) Upsert Radicals: base radicals first, auto-create missing bases, then variants
  const radicalIdBySymbol = await upsertLessonRadicals(tx, data.kanjis)

  // (c) & (d) Upsert Topics & Kanjis (preserving isLearned & merging relations)
  const { importedChars, kanjiIdByChar, kanjisCreated, kanjisUpdated } = await upsertLessonKanjis(
    tx,
    {
      data,
      lessonId: lesson.id,
      radicalIdBySymbol,
    }
  )

  // (e) Upsert Compounds by word and link existing kanjis with exact position
  const { compoundIdByWord, compoundsCreated, compoundsUpdated } = await upsertLessonCompounds(
    tx,
    data
  )

  // (f) Backfill CompoundKanji across all DB compounds & backfill QuizQuestion soft links
  const { backfilledCompoundLinks, backfilledQuizQuestions } = await backfillLessonLinks(tx, {
    importedChars,
    kanjiIdByChar,
    compoundIdByWord,
  })

  return {
    lessonCode: lesson.code,
    lessonTitle: lesson.title,
    lessonStatus: existingLesson ? 'CẬP NHẬT' : 'MỚI',
    kanjisCreated,
    kanjisUpdated,
    compoundsCreated,
    compoundsUpdated,
    backfilledCompoundLinks,
    backfilledQuizQuestions,
  }
}

export type LessonImportTransactionRunner = {
  $transaction: <R>(
    fn: (tx: Prisma.TransactionClient) => Promise<R>,
    options?: { maxWait?: number; timeout?: number }
  ) => Promise<R>
}

/**
 * Import an entire validated Kanji lesson inside a single Prisma transaction
 * with merge rules and CompoundKanji / QuizQuestion backfill.
 */
export async function executeLessonImport(
  data: LessonImportData,
  db: LessonImportTransactionRunner = prisma
): Promise<LessonImportResult> {
  return db.$transaction((tx) => runLessonImportPipeline(tx, data), { timeout: 30000 })
}
