import type { Metadata } from 'next'

import { ReviewClient } from '@/features/review/review-client'
import { getFlashcardDeck } from '@/lib/flashcard/queries'
import type { FlashcardSrsState } from '@/lib/flashcard/types'
import { loadQuizWorkspaceData } from '@/lib/quiz/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Ôn bài',
  description: 'Ôn tập các chữ Hán đã học và từ ghép liên kết bằng trắc nghiệm hoặc lật thẻ SRS.',
}

export default async function ReviewPage() {
  const [workspace, allCards] = await Promise.all([
    loadQuizWorkspaceData({
      onlyLearned: true,
      includeQuizSets: false,
    }),
    getFlashcardDeck({
      mode: 'all',
    }),
  ])

  const initialSrsByKey: Record<string, FlashcardSrsState> = {}
  for (const card of allCards) {
    if (card.srs) {
      initialSrsByKey[card.key] = card.srs
    }
  }

  return <ReviewClient workspace={workspace} initialSrsByKey={initialSrsByKey} />
}
