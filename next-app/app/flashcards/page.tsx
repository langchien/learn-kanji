import type { Metadata } from 'next'

import { FlashcardsClient } from '@/features/flashcards/flashcards-client'
import { getFlashcardStats } from '@/lib/flashcard/queries'
import { loadQuizWorkspaceData } from '@/lib/quiz/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Flashcard',
  description:
    'Lật thẻ chữ Hán và từ ghép đã học theo lịch lặp lại ngắt quãng (SRS), chấm 4 mức Quên/Khó/Được/Dễ và dùng đầy đủ phím tắt.',
}

export default async function FlashcardsPage() {
  const [stats, workspace] = await Promise.all([
    getFlashcardStats(),
    loadQuizWorkspaceData({
      onlyLearned: true,
      includeQuizSets: false,
    }),
  ])

  return <FlashcardsClient stats={stats} workspace={workspace} />
}
