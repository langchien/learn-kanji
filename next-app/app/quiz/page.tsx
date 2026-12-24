import type { Metadata } from 'next'

import { QuizClient } from '@/features/quiz/quiz-client'
import {
  parseQuizSearchParams,
  resolveQuizSearchParams,
} from '@/features/quiz/resolve-quiz-search-params'
import { prisma } from '@/lib/prisma'
import { loadQuizWorkspaceData } from '@/lib/quiz/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Trắc nghiệm',
  description: 'Luyện trắc nghiệm chữ Hán, từ ghép và Bộ đề Gemini kèm gợi ý và giải thích đáp án.',
}

export default async function QuizPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { rawSource, rawId, parsedMistakeIds } = parseQuizSearchParams(await searchParams)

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

  const resolved = resolveQuizSearchParams({ rawSource, rawId, workspace, mistakeRows })

  return (
    <QuizClient
      workspace={workspace}
      initialSource={resolved.initialSource}
      initialTargetId={resolved.initialTargetId}
      initialMistakeSelection={resolved.initialMistakeSelection}
    />
  )
}
