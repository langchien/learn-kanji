'use client'

import * as React from 'react'

import {
  filterQuizScope,
  type QuizLessonOption,
  type QuizRadicalOption,
  type QuizTopicOption,
  type QuizWorkspaceData,
  type ScopedCompoundItem,
  type ScopedKanjiItem,
  type ScopeFilterParams,
} from '@/lib/quiz/scope'

export type ScopeSource = 'all' | 'lesson' | 'lessons' | 'radical' | 'topic' | 'gemini' | 'mistakes'

export interface MistakeScopePreselection {
  mistakeIds: string[]
  kanjiIds: string[]
  compoundIds: string[]
  labels: string[]
}

export interface ScopeSelectionState<TSource extends ScopeSource = ScopeSource> {
  source: TSource
  lessonId: string
  lessonIds: string[]
  radicalId: string
  topicId: string
  scopedData: { kanjis: ScopedKanjiItem[]; compounds: ScopedCompoundItem[] }
  selectedLesson: QuizLessonOption | undefined
  selectedRadical: QuizRadicalOption | undefined
  selectedTopic: QuizTopicOption | undefined
}

export interface ScopeSelectionActions<TSource extends ScopeSource = ScopeSource> {
  setSource: (source: TSource) => void
  setLessonId: (lessonId: string) => void
  toggleLessonId: (lessonId: string, checked: boolean) => void
  setRadicalId: (radicalId: string) => void
  setTopicId: (topicId: string) => void
}

export function useScopeSelection<TSource extends ScopeSource>({
  workspace,
  initialSource,
  initialTargetId,
  mistakeSelection,
}: {
  workspace: QuizWorkspaceData
  initialSource: TSource
  initialTargetId?: string
  mistakeSelection?: MistakeScopePreselection | null
}) {
  const [source, setSourceState] = React.useState<TSource>(initialSource)
  const [lessonId, setLessonId] = React.useState<string>(() =>
    initialSource === 'lesson' && initialTargetId ? initialTargetId : (workspace.lessons[0]?.id ?? '')
  )
  const [lessonIds, setLessonIds] = React.useState<string[]>(() =>
    workspace.lessons[0] ? [workspace.lessons[0].id] : []
  )
  const [radicalId, setRadicalId] = React.useState<string>(() =>
    initialSource === 'radical' && initialTargetId ? initialTargetId : (workspace.radicals[0]?.id ?? '')
  )
  const [topicId, setTopicId] = React.useState<string>(() =>
    initialSource === 'topic' && initialTargetId ? initialTargetId : (workspace.topics[0]?.id ?? '')
  )

  const scopeParams = React.useMemo<ScopeFilterParams>(
    () => ({
      source: source === 'gemini' || source === 'mistakes' ? 'all' : source,
      lessonId,
      lessonIds,
      radicalId,
      topicId,
    }),
    [source, lessonId, lessonIds, radicalId, topicId]
  )

  const scopedData = React.useMemo(() => {
    if (source === 'mistakes') {
      if (!mistakeSelection) return { kanjis: [], compounds: [] }
      const kanjiIds = new Set(mistakeSelection.kanjiIds)
      const compoundIds = new Set(mistakeSelection.compoundIds)
      return {
        kanjis: workspace.kanjis.filter((k) => kanjiIds.has(k.id)),
        compounds: workspace.compounds.filter((c) => compoundIds.has(c.id)),
      }
    }
    if (source === 'gemini') return { kanjis: [], compounds: [] }
    return filterQuizScope(workspace.kanjis, workspace.compounds, {
      source,
      lessonId,
      lessonIds,
      radicalId,
      topicId,
    })
  }, [source, mistakeSelection, workspace.kanjis, workspace.compounds, lessonId, lessonIds, radicalId, topicId])

  const selectedLesson = workspace.lessons.find((l) => l.id === lessonId)
  const selectedRadical = workspace.radicals.find((r) => r.id === radicalId)
  const selectedTopic = workspace.topics.find((t) => t.id === topicId)

  const setSource = React.useCallback((next: TSource) => setSourceState(next), [])
  const toggleLessonId = React.useCallback((targetId: string, checked: boolean) => {
    setLessonIds((prev) =>
      checked ? (prev.includes(targetId) ? prev : [...prev, targetId]) : prev.filter((id) => id !== targetId)
    )
  }, [])

  const state = React.useMemo<ScopeSelectionState<TSource>>(
    () => ({
      source,
      lessonId,
      lessonIds,
      radicalId,
      topicId,
      scopedData,
      selectedLesson,
      selectedRadical,
      selectedTopic,
    }),
    [source, lessonId, lessonIds, radicalId, topicId, scopedData, selectedLesson, selectedRadical, selectedTopic]
  )

  const actions = React.useMemo<ScopeSelectionActions<TSource>>(
    () => ({ setSource, setLessonId, toggleLessonId, setRadicalId, setTopicId }),
    [setSource, toggleLessonId]
  )

  const getScopeTitle = React.useCallback(
    (allLabel = 'Toàn bộ chữ đã học') => {
      if (source === 'all') return allLabel
      if (source === 'lesson') {
        return selectedLesson ? `${selectedLesson.code} · ${selectedLesson.title}` : 'Theo bài học'
      }
      if (source === 'lessons') {
        const codes = workspace.lessons.filter((l) => lessonIds.includes(l.id)).map((l) => l.code)
        return codes.length > 0 ? `Bài ${codes.join(', ')}` : 'Theo bài học'
      }
      if (source === 'radical' && selectedRadical) {
        return `Bộ ${selectedRadical.symbol} (${selectedRadical.nameVi})`
      }
      if (source === 'topic' && selectedTopic) return `Chủ đề: ${selectedTopic.name}`
      if (source === 'mistakes') return 'Luyện tập từ Sổ từ sai'
      return 'Phạm vi đã chọn'
    },
    [source, workspace.lessons, lessonIds, selectedLesson, selectedRadical, selectedTopic]
  )

  return { state, actions, scopeParams, getScopeTitle }
}

export interface ScopePickerMeta {
  lessons: QuizLessonOption[]
  radicals: QuizRadicalOption[]
  topics: QuizTopicOption[]
  unitNoun: string
}

export interface ScopePickerContextValue {
  state: ScopeSelectionState<ScopeSource>
  actions: ScopeSelectionActions<ScopeSource>
  meta: ScopePickerMeta
}

export const ScopePickerContext = React.createContext<ScopePickerContextValue | null>(null)

export function useScopePickerContext(): ScopePickerContextValue {
  const ctx = React.use(ScopePickerContext)
  if (!ctx) throw new Error('useScopePickerContext must be used inside <ScopePickerProvider>.')
  return ctx
}
