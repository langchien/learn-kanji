'use client'

import * as React from 'react'
import { LayersIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import type {
  FlashcardGrade,
  FlashcardGradeSnapshot,
  FlashcardItem,
  FlashcardSrsState,
} from '@/lib/flashcard/types'

import { FlashcardCardSurface } from './flashcard-card-surface'
import { FlashcardPlayerProvider, useFlashcardPlayer } from './flashcard-context'
import { FlashcardGradeBar, FlashcardHardRequeueToggle } from './flashcard-grade-bar'
import { FlashcardHeader } from './flashcard-header'
import type { FlashcardRequeuePolicy } from './flashcard-queue-reducer'
import { FlashcardShortcutsDialog } from './flashcard-shortcuts-dialog'
import { FlashcardSummary } from './flashcard-summary'

export type {
  FlashcardGrade,
  FlashcardGradeSnapshot,
  FlashcardItem,
  FlashcardRequeuePolicy,
  FlashcardSrsState,
}

export interface FlashcardPlayerProps {
  cards: FlashcardItem[]
  title?: string
  subtitle?: string
  onRestartNewRound?: () => void
  restartLabel?: string
  onExit?: () => void
  exitLabel?: string
  requeuePolicy?: FlashcardRequeuePolicy
  /** Nội dung tùy biến trong footer chấm điểm; mặc định hiển thị công tắc lặp lại thẻ Khó. */
  gradeBarExtra?: React.ReactNode
  onCardGraded?: (info: {
    card: FlashcardItem
    grade: FlashcardGrade
    nextSrs: FlashcardSrsState
  }) => void
  onCardUndone?: (info: { card: FlashcardItem; restoredSrs: FlashcardSrsState | null }) => void
}

function FlashcardEmptyState({
  exitLabel,
  onExit,
}: {
  exitLabel: string
  onExit?: () => void
}) {
  return (
    <Card>
      <CardContent>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LayersIcon />
            </EmptyMedia>
            <EmptyTitle>Không có thẻ nào trong phạm vi này</EmptyTitle>
            <EmptyDescription>
              Hãy mở rộng phạm vi ôn tập hoặc đánh dấu thêm chữ Đã học ở mục Học chữ mới.
            </EmptyDescription>
          </EmptyHeader>
          {onExit && (
            <EmptyContent>
              <Button variant="outline" onClick={onExit}>
                {exitLabel}
              </Button>
            </EmptyContent>
          )}
        </Empty>
      </CardContent>
    </Card>
  )
}

function FlashcardPlayerContent({ gradeBarExtra }: { gradeBarExtra?: React.ReactNode }) {
  const { state, actions, meta } = useFlashcardPlayer()

  if (state.queue.length === 0) {
    return <FlashcardEmptyState exitLabel={meta.exitLabel} onExit={meta.onExit} />
  }

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {state.announcement}
      </div>

      {state.isFinished ? (
        <FlashcardSummary />
      ) : (
        <Card>
          <FlashcardHeader />
          <FlashcardCardSurface />
          <FlashcardGradeBar>
            {gradeBarExtra === undefined ? <FlashcardHardRequeueToggle /> : gradeBarExtra}
          </FlashcardGradeBar>
        </Card>
      )}

      <FlashcardShortcutsDialog open={state.isHelpOpen} onOpenChange={actions.setHelpOpen} />
    </>
  )
}

function FlashcardPlayerRoot({
  cards,
  title,
  subtitle,
  onRestartNewRound,
  restartLabel,
  onExit,
  exitLabel,
  requeuePolicy,
  gradeBarExtra,
  onCardGraded,
  onCardUndone,
}: FlashcardPlayerProps) {
  return (
    <FlashcardPlayerProvider
      cards={cards}
      title={title}
      subtitle={subtitle}
      onRestartNewRound={onRestartNewRound}
      restartLabel={restartLabel}
      onExit={onExit}
      exitLabel={exitLabel}
      requeuePolicy={requeuePolicy}
      onCardGraded={onCardGraded}
      onCardUndone={onCardUndone}
    >
      <FlashcardPlayerContent gradeBarExtra={gradeBarExtra} />
    </FlashcardPlayerProvider>
  )
}

export const FlashcardPlayer = Object.assign(FlashcardPlayerRoot, {
  Provider: FlashcardPlayerProvider,
  Header: FlashcardHeader,
  CardSurface: FlashcardCardSurface,
  GradeBar: FlashcardGradeBar,
  HardRequeueToggle: FlashcardHardRequeueToggle,
  Summary: FlashcardSummary,
})
