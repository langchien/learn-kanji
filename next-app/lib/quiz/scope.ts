import type {
  GeminiQuizSetInput,
  QuizCompoundInput,
  QuizKanjiInput,
  QuizRadicalCatalogItem,
} from "./types"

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
  radicals: QuizRadicalOption[]
  allRadicals: QuizRadicalCatalogItem[]
  topics: QuizTopicOption[]
  quizSets: QuizSetOption[]
  variantToBaseRadicalMap: Record<string, string>
}

export interface ScopeFilterParams {
  source: "all" | "lesson" | "lessons" | "radical" | "topic"
  lessonId?: string
  lessonIds?: string[]
  radicalId?: string
  topicId?: string
}

export function filterQuizScope(
  kanjis: readonly ScopedKanjiItem[],
  compounds: readonly ScopedCompoundItem[],
  params: ScopeFilterParams
): { kanjis: ScopedKanjiItem[]; compounds: ScopedCompoundItem[] } {
  let filteredKanjis: ScopedKanjiItem[] = []

  if (params.source === "all") {
    filteredKanjis = [...kanjis]
  } else if (params.source === "lesson") {
    const targetLessonId = params.lessonId
    filteredKanjis = targetLessonId
      ? kanjis.filter((k) => k.lessonIds.includes(targetLessonId))
      : []
  } else if (params.source === "lessons") {
    const selectedSet = new Set(params.lessonIds ?? [])
    filteredKanjis =
      selectedSet.size > 0
        ? kanjis.filter((k) => k.lessonIds.some((id) => selectedSet.has(id)))
        : []
  } else if (params.source === "radical") {
    const targetRadicalId = params.radicalId
    filteredKanjis = targetRadicalId
      ? kanjis.filter((k) => k.baseRadicalIds.includes(targetRadicalId))
      : []
  } else if (params.source === "topic") {
    const targetTopicId = params.topicId
    filteredKanjis = targetTopicId
      ? kanjis.filter((k) => k.topicIds.includes(targetTopicId))
      : []
  }

  if (params.source === "all") {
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
