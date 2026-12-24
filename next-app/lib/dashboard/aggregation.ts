import type { FlashcardStats } from '../flashcard/types'
import type { LessonFolderRecord } from '../lesson-folders/tree'

export interface DashboardLessonProgress {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  folderId: string | null
  kanjiIds: string[]
  learnedKanjiIds: string[]
  totalKanjis: number
  learnedKanjis: number
  percentage: number
}

export interface DashboardMistakeItem {
  id: string
  itemType: 'KANJI' | 'COMPOUND'
  surface: string
  hanViet: string
  meaningVi: string
  wrongCount: number
  lastWrongAt: Date
}

export interface DashboardKanjiSummary {
  totalKanjis: number
  learnedKanjis: number
  unlearnedKanjis: number
  learnedPercentage: number
}

export interface DashboardMistakeSummary {
  activeMistakesCount: number
  activeKanjiMistakes: number
  activeCompoundMistakes: number
  masteredMistakesCount: number
}

export interface DashboardData extends DashboardKanjiSummary, DashboardMistakeSummary {
  totalCompounds: number
  reviewableCompounds: number
  topMistakes: DashboardMistakeItem[]
  lessons: DashboardLessonProgress[]
  lessonFolders: LessonFolderRecord[]
  totalRadicals: number
  totalTopics: number
  quizSetsCount: number
  flashcardStats: FlashcardStats
}

export interface RawLessonProgressInput {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  folderId?: string | null
  kanjis: Array<{ isLearned: boolean; kanjiId?: string }>
}

export interface RawMistakeGroupInput {
  status: 'ACTIVE' | 'MASTERED'
  itemType: 'KANJI' | 'COMPOUND'
  _count: {
    _all: number
  }
}

export interface RawTopMistakeInput {
  id: string
  itemType: 'KANJI' | 'COMPOUND'
  wrongCount: number
  lastWrongAt: Date
  kanji: {
    character: string
    hanViet: string
    meaningVi: string
  } | null
  compound: {
    word: string
    hanViet: string
    meaningVi: string
  } | null
}

/**
 * Compute an integer percentage in the 0..100 range, returning 0 for empty totals.
 */
export function calculatePercentage(part: number, total: number): number {
  if (total <= 0 || part <= 0) {
    return 0
  }
  if (part >= total) {
    return 100
  }
  return Math.round((part / total) * 100)
}

/**
 * Aggregate top-level Kanji learning progress with safe bounds.
 */
export function summarizeKanjiProgress(
  totalKanjis: number,
  learnedKanjis: number
): DashboardKanjiSummary {
  const safeTotal = Math.max(0, totalKanjis)
  const safeLearned = Math.max(0, Math.min(learnedKanjis, safeTotal))
  return {
    totalKanjis: safeTotal,
    learnedKanjis: safeLearned,
    unlearnedKanjis: safeTotal - safeLearned,
    learnedPercentage: calculatePercentage(safeLearned, safeTotal),
  }
}

/**
 * Compute per-lesson total, learned count, and completion percentage while preserving input order.
 */
export function aggregateLessonProgress(
  lessons: RawLessonProgressInput[]
): DashboardLessonProgress[] {
  return lessons.map((lesson) => {
    const kanjiIds: string[] = []
    const learnedKanjiIds: string[] = []

    lesson.kanjis.forEach((entry, idx) => {
      const kanjiId = entry.kanjiId ?? `${lesson.id}:${idx}`
      kanjiIds.push(kanjiId)
      if (entry.isLearned) {
        learnedKanjiIds.push(kanjiId)
      }
    })

    const totalKanjis = lesson.kanjis.length
    const learnedKanjis = learnedKanjiIds.length
    return {
      id: lesson.id,
      code: lesson.code,
      title: lesson.title,
      jlptLevel: lesson.jlptLevel,
      folderId: lesson.folderId ?? null,
      kanjiIds,
      learnedKanjiIds,
      totalKanjis,
      learnedKanjis,
      percentage: calculatePercentage(learnedKanjis, totalKanjis),
    }
  })
}

/**
 * Roll up grouped MistakeBank rows into active (by itemType) and mastered totals.
 */
export function summarizeMistakeGroups(groups: RawMistakeGroupInput[]): DashboardMistakeSummary {
  let activeKanjiMistakes = 0
  let activeCompoundMistakes = 0
  let masteredMistakesCount = 0

  for (const group of groups) {
    const count = Math.max(0, group._count._all)
    if (group.status === 'ACTIVE') {
      if (group.itemType === 'KANJI') {
        activeKanjiMistakes += count
      } else {
        activeCompoundMistakes += count
      }
    } else if (group.status === 'MASTERED') {
      masteredMistakesCount += count
    }
  }

  return {
    activeMistakesCount: activeKanjiMistakes + activeCompoundMistakes,
    activeKanjiMistakes,
    activeCompoundMistakes,
    masteredMistakesCount,
  }
}

/**
 * Normalize top active MistakeBank records for display, skipping orphaned rows.
 */
export function mapTopMistakeItems(rows: RawTopMistakeInput[]): DashboardMistakeItem[] {
  const items: DashboardMistakeItem[] = []

  for (const row of rows) {
    if (row.itemType === 'KANJI' && row.kanji) {
      items.push({
        id: row.id,
        itemType: 'KANJI',
        surface: row.kanji.character,
        hanViet: row.kanji.hanViet,
        meaningVi: row.kanji.meaningVi,
        wrongCount: row.wrongCount,
        lastWrongAt: row.lastWrongAt,
      })
      continue
    }

    if (row.itemType === 'COMPOUND' && row.compound) {
      items.push({
        id: row.id,
        itemType: 'COMPOUND',
        surface: row.compound.word,
        hanViet: row.compound.hanViet,
        meaningVi: row.compound.meaningVi,
        wrongCount: row.wrongCount,
        lastWrongAt: row.lastWrongAt,
      })
    }
  }

  return items
}
