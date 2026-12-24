import type { Metadata } from 'next'

import { QuizClient, type MistakePreselection, type QuizSourceMode } from '@/app/quiz/quiz-client'
import { prisma } from '@/lib/prisma'
import { loadQuizWorkspaceData } from '@/lib/quiz/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Trắc nghiệm',
  description: 'Luyện trắc nghiệm chữ Hán, từ ghép và Bộ đề Gemini kèm gợi ý và giải thích đáp án.',
}

function getSingleParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}

export default async function QuizPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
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

  const [workspace, mistakeRows] = await Promise.all([
    loadQuizWorkspaceData({ onlyLearned: false, includeQuizSets: true }),
    parsedMistakeIds.length > 0
      ? prisma.mistakeBank.findMany({
          where: { id: { in: parsedMistakeIds }, status: 'ACTIVE' },
          select: {
            id: true,
            itemType: true,
            kanjiId: true,
            compoundId: true,
            kanji: { select: { character: true, hanViet: true } },
            compound: { select: { word: true, hanViet: true } },
          },
        })
      : Promise.resolve([]),
  ])

  let initialSource: QuizSourceMode = 'all'
  let initialTargetId: string | undefined
  let initialMistakeSelection: MistakePreselection | null = null

  if (rawSource === 'lesson' && rawId) {
    const matched = workspace.lessons.find((l) => l.id === rawId || l.code === rawId)
    if (matched) {
      initialSource = 'lesson'
      initialTargetId = matched.id
    }
  } else if (rawSource === 'radical' && rawId) {
    const baseId = workspace.variantToBaseRadicalMap[rawId] ?? rawId
    const matched = workspace.radicals.find((r) => r.id === baseId)
    if (matched) {
      initialSource = 'radical'
      initialTargetId = matched.id
    }
  } else if (rawSource === 'topic' && rawId) {
    const matched = workspace.topics.find((t) => t.id === rawId || t.name === rawId)
    if (matched) {
      initialSource = 'topic'
      initialTargetId = matched.id
    }
  } else if (rawSource === 'gemini') {
    initialSource = 'gemini'
    if (rawId) {
      const matched = workspace.quizSets.find((qs) => qs.id === rawId)
      if (matched) initialTargetId = matched.id
    }
  } else if (rawSource === 'mistakes' && parsedMistakeIds.length > 0) {
    const rows = mistakeRows

    {
      if (rows.length > 0) {
        initialSource = 'mistakes'
        initialMistakeSelection = {
          mistakeIds: rows.map((r) => r.id),
          kanjiIds: rows.map((r) => r.kanjiId).filter((id): id is string => Boolean(id)),
          compoundIds: rows.map((r) => r.compoundId).filter((id): id is string => Boolean(id)),
          labels: rows.map((r) =>
            r.itemType === 'KANJI' && r.kanji
              ? `${r.kanji.character} (${r.kanji.hanViet})`
              : r.compound
                ? `${r.compound.word} (${r.compound.hanViet})`
                : r.id
          ),
        }
      }
    }
  }

  return (
    <QuizClient
      workspace={workspace}
      initialSource={initialSource}
      initialTargetId={initialTargetId}
      initialMistakeSelection={initialMistakeSelection}
    />
  )
}
