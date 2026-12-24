import {
  buildLessonFolderTree,
  getDescendantLessonIds,
  type LessonFolderRecord,
} from '@/lib/lesson-folders/tree'

import type {
  GeminiQuizSetInput,
  QuizCompoundInput,
  QuizKanjiInput,
  QuizRadicalCatalogItem,
} from './types'

export interface ScopedKanjiItem extends QuizKanjiInput {
  isLearned: boolean
  topicIds: string[]
  baseRadicalIds: string[]
}

export interface ScopedCompoundItem extends QuizCompoundInput {
  kanjiIds: string[]
}

export interface QuizLessonOption {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  folderId: string | null
  kanjiCount: number
}

export interface QuizRadicalOption {
  id: string
  symbol: string
  nameVi: string
  meaningVi: string
  kanjiCount: number
}

export interface QuizTopicOption {
  id: string
  name: string
  kanjiCount: number
}

export interface QuizSetOption extends GeminiQuizSetInput {
  description: string | null
  lessonCode: string | null
  tags: string[]
}

export interface QuizWorkspaceData {
  kanjis: ScopedKanjiItem[]
  compounds: ScopedCompoundItem[]
  lessons: QuizLessonOption[]
  lessonFolders: LessonFolderRecord[]
  radicals: QuizRadicalOption[]
  allRadicals: QuizRadicalCatalogItem[]
  topics: QuizTopicOption[]
  quizSets: QuizSetOption[]
  variantToBaseRadicalMap: Record<string, string>
}

export interface ScopeFilterParams {
  source: 'all' | 'lesson' | 'lessons' | 'folder' | 'radical' | 'topic'
  lessonId?: string
  lessonIds?: string[]
  folderId?: string
  descendantLessonIds?: readonly string[]
  lessonFolders?: readonly LessonFolderRecord[]
  lessons?: readonly Pick<QuizLessonOption, 'id' | 'folderId'>[]
  radicalId?: string
  topicId?: string
  onlyLearned?: boolean
  variantToBaseRadicalMap?: Record<string, string>
}

export function filterQuizScope(
  kanjis: readonly ScopedKanjiItem[],
  compounds: readonly ScopedCompoundItem[],
  params: ScopeFilterParams
): { kanjis: ScopedKanjiItem[]; compounds: ScopedCompoundItem[] } {
  const pool = params.onlyLearned ? kanjis.filter((k) => k.isLearned) : kanjis
  let filteredKanjis: ScopedKanjiItem[] = []

  if (params.source === 'all') {
    filteredKanjis = [...pool]
  } else if (params.source === 'lesson') {
    const targetLessonId = params.lessonId
    filteredKanjis = targetLessonId
      ? pool.filter((k) => k.lessonIds.includes(targetLessonId))
      : []
  } else if (params.source === 'lessons') {
    const selectedSet = new Set(params.lessonIds ?? [])
    filteredKanjis =
      selectedSet.size > 0
        ? pool.filter((k) => k.lessonIds.some((id) => selectedSet.has(id)))
        : []
  } else if (params.source === 'folder') {
    let targetIds: readonly string[] = []
    if (params.descendantLessonIds !== undefined) {
      targetIds = params.descendantLessonIds
    } else if (params.folderId && params.lessonFolders && params.lessons) {
      const tree = buildLessonFolderTree(params.lessonFolders, params.lessons, {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: () => [],
      })
      targetIds = getDescendantLessonIds(params.folderId, tree.folderById)
    }
    const selectedSet = new Set(targetIds)
    filteredKanjis =
      selectedSet.size > 0
        ? pool.filter((k) => k.lessonIds.some((id) => selectedSet.has(id)))
        : []
  } else if (params.source === 'radical') {
    const rawRadicalId = params.radicalId
    const targetRadicalId = rawRadicalId
      ? (params.variantToBaseRadicalMap?.[rawRadicalId] ?? rawRadicalId)
      : undefined
    filteredKanjis = targetRadicalId
      ? pool.filter((k) => k.baseRadicalIds.includes(targetRadicalId))
      : []
  } else if (params.source === 'topic') {
    const targetTopicId = params.topicId
    filteredKanjis = targetTopicId ? pool.filter((k) => k.topicIds.includes(targetTopicId)) : []
  }

  if (params.source === 'all' && !params.onlyLearned) {
    return {
      kanjis: filteredKanjis,
      compounds: [...compounds],
    }
  }

  const scopedKanjiIdSet = new Set(filteredKanjis.map((k) => k.id))
  const filteredCompounds = compounds.filter((c) =>
    c.kanjiIds.some((kanjiId) => scopedKanjiIdSet.has(kanjiId))
  )

  return {
    kanjis: filteredKanjis,
    compounds: filteredCompounds,
  }
}
