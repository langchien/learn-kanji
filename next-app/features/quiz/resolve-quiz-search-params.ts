import type { MistakeScopePreselection } from '@/features/scope/use-scope-selection'
import type { QuizWorkspaceData } from '@/lib/quiz/scope'

export type QuizSourceMode =
  'all' | 'lesson' | 'folder' | 'radical' | 'topic' | 'gemini' | 'mistakes'

export interface QuizMistakeParamRow {
  id: string
  itemType: 'KANJI' | 'COMPOUND'
  kanjiId: string | null
  compoundId: string | null
  kanji: { character: string; hanViet: string } | null
  compound: { word: string; hanViet: string } | null
}

export interface ResolvedQuizSearchParams {
  initialSource: QuizSourceMode
  initialTargetId?: string
  initialMistakeSelection: MistakeScopePreselection | null
}

const getSingleParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

export function parseQuizSearchParams(params: Record<string, string | string[] | undefined>) {
  const rawSource = getSingleParam(params.source)
  const rawId = getSingleParam(params.id)
  const rawIds = getSingleParam(params.ids)
  const parsedMistakeIds =
    rawSource === 'mistakes' && rawIds
      ? rawIds
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : []
  return { rawSource, rawId, parsedMistakeIds }
}

export function resolveQuizSearchParams({
  rawSource,
  rawId,
  workspace,
  mistakeRows,
}: {
  rawSource?: string
  rawId?: string
  workspace: QuizWorkspaceData
  mistakeRows: QuizMistakeParamRow[]
}): ResolvedQuizSearchParams {
  if (rawSource === 'lesson' && rawId) {
    const matched = workspace.lessons.find((l) => l.id === rawId || l.code === rawId)
    if (matched)
      return { initialSource: 'lesson', initialTargetId: matched.id, initialMistakeSelection: null }
  } else if (rawSource === 'folder' && rawId) {
    const matched = workspace.lessonFolders.find((f) => f.id === rawId)
    if (matched)
      return { initialSource: 'folder', initialTargetId: matched.id, initialMistakeSelection: null }
  } else if (rawSource === 'radical' && rawId) {
    const baseId = workspace.variantToBaseRadicalMap[rawId] ?? rawId
    const matched = workspace.radicals.find((r) => r.id === baseId)
    if (matched)
      return {
        initialSource: 'radical',
        initialTargetId: matched.id,
        initialMistakeSelection: null,
      }
  } else if (rawSource === 'topic' && rawId) {
    const matched = workspace.topics.find((t) => t.id === rawId || t.name === rawId)
    if (matched)
      return { initialSource: 'topic', initialTargetId: matched.id, initialMistakeSelection: null }
  } else if (rawSource === 'gemini') {
    const matched = rawId ? workspace.quizSets.find((qs) => qs.id === rawId) : undefined
    return { initialSource: 'gemini', initialTargetId: matched?.id, initialMistakeSelection: null }
  } else if (rawSource === 'mistakes' && mistakeRows.length > 0) {
    return {
      initialSource: 'mistakes',
      initialMistakeSelection: {
        mistakeIds: mistakeRows.map((r) => r.id),
        kanjiIds: mistakeRows.map((r) => r.kanjiId).filter((id): id is string => Boolean(id)),
        compoundIds: mistakeRows.map((r) => r.compoundId).filter((id): id is string => Boolean(id)),
        labels: mistakeRows.map((r) =>
          r.itemType === 'KANJI' && r.kanji
            ? `${r.kanji.character} (${r.kanji.hanViet})`
            : r.compound
              ? `${r.compound.word} (${r.compound.hanViet})`
              : r.id
        ),
      },
    }
  }

  return { initialSource: 'all', initialMistakeSelection: null }
}
