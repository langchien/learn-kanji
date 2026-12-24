'use client'

import * as React from 'react'

import {
  buildLessonFolderTree,
  getDescendantLessonIds,
  type LessonFolderNode,
  type LessonFolderRecord,
  type LessonTreeResult,
} from '@/lib/lesson-folders/tree'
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

export type ScopeSource =
  'all' | 'lesson' | 'lessons' | 'folder' | 'radical' | 'topic' | 'gemini' | 'mistakes'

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
  folderId: string
  radicalId: string
  topicId: string
  scopedData: { kanjis: ScopedKanjiItem[]; compounds: ScopedCompoundItem[] }
  lessonTree: LessonTreeResult<QuizLessonOption>
  selectedLesson: QuizLessonOption | undefined
  selectedFolder: LessonFolderNode<QuizLessonOption> | undefined
  selectedRadical: QuizRadicalOption | undefined
  selectedTopic: QuizTopicOption | undefined
}

export interface ScopeSelectionActions<TSource extends ScopeSource = ScopeSource> {
  setSource: (source: TSource) => void
  setLessonId: (lessonId: string) => void
  toggleLessonId: (lessonId: string, checked: boolean) => void
  setFolderId: (folderId: string) => void
  toggleFolderLessons: (descendantLessonIds: readonly string[], checked: boolean) => void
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
    initialSource === 'lesson' && initialTargetId
      ? initialTargetId
      : (workspace.lessons[0]?.id ?? '')
  )
  const [lessonIds, setLessonIds] = React.useState<string[]>(() =>
    workspace.lessons[0] ? [workspace.lessons[0].id] : []
  )
  const [folderId, setFolderId] = React.useState<string>(() =>
    initialSource === 'folder' && initialTargetId
      ? initialTargetId
      : (workspace.lessonFolders[0]?.id ?? '')
  )
  const [radicalId, setRadicalId] = React.useState<string>(() =>
    initialSource === 'radical' && initialTargetId
      ? initialTargetId
      : (workspace.radicals[0]?.id ?? '')
  )
  const [topicId, setTopicId] = React.useState<string>(() =>
    initialSource === 'topic' && initialTargetId ? initialTargetId : (workspace.topics[0]?.id ?? '')
  )

  const kanjiIdsByLessonId = React.useMemo(() => {
    const map = new Map<string, string[]>()
    for (const k of workspace.kanjis) {
      for (const lid of k.lessonIds) {
        const list = map.get(lid)
        if (list) list.push(k.id)
        else map.set(lid, [k.id])
      }
    }
    return map
  }, [workspace.kanjis])

  const lessonTree = React.useMemo(
    () =>
      buildLessonFolderTree(workspace.lessonFolders, workspace.lessons, {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: (lesson) => kanjiIdsByLessonId.get(lesson.id) ?? [],
      }),
    [workspace.lessonFolders, workspace.lessons, kanjiIdsByLessonId]
  )

  const selectedFolderDescendantIds = React.useMemo(
    () => (folderId ? getDescendantLessonIds(folderId, lessonTree.folderById) : []),
    [folderId, lessonTree.folderById]
  )

  const scopeParams = React.useMemo<ScopeFilterParams>(
    () => ({
      source: source === 'gemini' || source === 'mistakes' ? 'all' : source,
      lessonId,
      lessonIds,
      folderId,
      descendantLessonIds: source === 'folder' ? selectedFolderDescendantIds : undefined,
      radicalId,
      topicId,
    }),
    [source, lessonId, lessonIds, folderId, selectedFolderDescendantIds, radicalId, topicId]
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
      folderId,
      descendantLessonIds: source === 'folder' ? selectedFolderDescendantIds : undefined,
      radicalId,
      topicId,
    })
  }, [
    source,
    mistakeSelection,
    workspace.kanjis,
    workspace.compounds,
    lessonId,
    lessonIds,
    folderId,
    selectedFolderDescendantIds,
    radicalId,
    topicId,
  ])

  const selectedLesson = workspace.lessons.find((l) => l.id === lessonId)
  const selectedFolder = folderId ? lessonTree.folderById.get(folderId) : undefined
  const selectedRadical = workspace.radicals.find((r) => r.id === radicalId)
  const selectedTopic = workspace.topics.find((t) => t.id === topicId)

  const setSource = React.useCallback((next: TSource) => setSourceState(next), [])
  const toggleLessonId = React.useCallback((targetId: string, checked: boolean) => {
    setLessonIds((prev) =>
      checked
        ? prev.includes(targetId)
          ? prev
          : [...prev, targetId]
        : prev.filter((id) => id !== targetId)
    )
  }, [])
  const toggleFolderLessons = React.useCallback(
    (descendantLessonIds: readonly string[], checked: boolean) => {
      if (descendantLessonIds.length === 0) return
      const targetSet = new Set(descendantLessonIds)
      setLessonIds((prev) => {
        if (checked) {
          const next = new Set(prev)
          for (const id of descendantLessonIds) next.add(id)
          return Array.from(next)
        }
        return prev.filter((id) => !targetSet.has(id))
      })
    },
    []
  )

  const state = React.useMemo<ScopeSelectionState<TSource>>(
    () => ({
      source,
      lessonId,
      lessonIds,
      folderId,
      radicalId,
      topicId,
      scopedData,
      lessonTree,
      selectedLesson,
      selectedFolder,
      selectedRadical,
      selectedTopic,
    }),
    [
      source,
      lessonId,
      lessonIds,
      folderId,
      radicalId,
      topicId,
      scopedData,
      lessonTree,
      selectedLesson,
      selectedFolder,
      selectedRadical,
      selectedTopic,
    ]
  )

  const actions = React.useMemo<ScopeSelectionActions<TSource>>(
    () => ({
      setSource,
      setLessonId,
      toggleLessonId,
      setFolderId,
      toggleFolderLessons,
      setRadicalId,
      setTopicId,
    }),
    [setSource, toggleLessonId, toggleFolderLessons]
  )

  const getScopeTitle = React.useCallback(
    (allLabel = 'Toàn bộ chữ đã học') => {
      if (source === 'all') return allLabel
      if (source === 'lesson') {
        return selectedLesson ? `${selectedLesson.code} · ${selectedLesson.title}` : 'Theo bài học'
      }
      if (source === 'folder') {
        return selectedFolder
          ? `Thư mục: ${selectedFolder.name} (${selectedFolder.descendantLessonIds.length} bài)`
          : 'Theo thư mục'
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
    [
      source,
      workspace.lessons,
      lessonIds,
      selectedLesson,
      selectedFolder,
      selectedRadical,
      selectedTopic,
    ]
  )

  return { state, actions, scopeParams, getScopeTitle }
}

export interface ScopePickerMeta {
  lessons: QuizLessonOption[]
  lessonFolders: LessonFolderRecord[]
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
