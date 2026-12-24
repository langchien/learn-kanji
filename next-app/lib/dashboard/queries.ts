import { cache } from 'react'

import { getFlashcardStats } from '@/lib/flashcard/queries'
import { prisma } from '@/lib/prisma'

import {
  aggregateLessonProgress,
  mapTopMistakeItems,
  summarizeKanjiProgress,
  summarizeMistakeGroups,
  type DashboardData,
} from './aggregation'

export type {
  DashboardData,
  DashboardKanjiSummary,
  DashboardLessonProgress,
  DashboardMistakeItem,
  DashboardMistakeSummary,
} from './aggregation'

/**
 * Load live PostgreSQL statistics and progress summaries for the `/` dashboard.
 */
export const getDashboardData = cache(async function getDashboardData(): Promise<DashboardData> {
  const [
    totalKanjis,
    learnedKanjis,
    totalCompounds,
    reviewableCompounds,
    mistakeGroups,
    topMistakeRows,
    lessonRows,
    totalRadicals,
    totalTopics,
    quizSetsCount,
    flashcardStats,
  ] = await Promise.all([
    prisma.kanji.count(),
    prisma.kanji.count({ where: { isLearned: true } }),
    prisma.compound.count(),
    prisma.compound.count({
      where: {
        kanjis: {
          some: {
            kanji: {
              isLearned: true,
            },
          },
        },
      },
    }),
    prisma.mistakeBank.groupBy({
      by: ['status', 'itemType'],
      _count: { _all: true },
    }),
    prisma.mistakeBank.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ wrongCount: 'desc' }, { lastWrongAt: 'desc' }],
      take: 5,
      select: {
        id: true,
        itemType: true,
        wrongCount: true,
        lastWrongAt: true,
        kanji: {
          select: {
            character: true,
            hanViet: true,
            meaningVi: true,
          },
        },
        compound: {
          select: {
            word: true,
            hanViet: true,
            meaningVi: true,
          },
        },
      },
    }),
    prisma.lesson.findMany({
      orderBy: [{ orderIndex: 'asc' }, { code: 'asc' }],
      select: {
        id: true,
        code: true,
        title: true,
        jlptLevel: true,
        kanjis: {
          select: {
            kanji: {
              select: {
                isLearned: true,
              },
            },
          },
        },
      },
    }),
    prisma.radical.count({ where: { variantOfId: null } }),
    prisma.topic.count(),
    prisma.quizSet.count(),
    getFlashcardStats(),
  ])

  const kanjiSummary = summarizeKanjiProgress(totalKanjis, learnedKanjis)
  const mistakeSummary = summarizeMistakeGroups(mistakeGroups)
  const topMistakes = mapTopMistakeItems(topMistakeRows)
  const lessons = aggregateLessonProgress(
    lessonRows.map((lesson) => ({
      id: lesson.id,
      code: lesson.code,
      title: lesson.title,
      jlptLevel: lesson.jlptLevel,
      kanjis: lesson.kanjis.map((entry) => ({
        isLearned: entry.kanji.isLearned,
      })),
    }))
  )

  return {
    ...kanjiSummary,
    ...mistakeSummary,
    totalCompounds,
    reviewableCompounds,
    topMistakes,
    lessons,
    totalRadicals,
    totalTopics,
    quizSetsCount,
    flashcardStats,
  }
})
