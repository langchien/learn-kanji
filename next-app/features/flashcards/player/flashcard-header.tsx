'use client'

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  CornerUpLeftIcon,
  EyeIcon,
  EyeOffIcon,
  Undo2Icon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Kbd } from '@/components/ui/kbd'
import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatInterval } from '@/lib/flashcard/srs'

import { useFlashcardPlayer } from './flashcard-context'
import { GRADE_META } from './flashcard-queue-reducer'

export function FlashcardHeader() {
  const { state, actions, meta } = useFlashcardPlayer()

  if (!state.displayedCard) return null

  const { displayedCard, displayedFlipped, isReviewingHistory, activeSlot, historyEntry } = state
  const totalCount = state.queue.length
  const requeuedTotal = state.queue.filter((q) => q.isRequeued).length
  const progressValue =
    ((state.currentIndex + (!isReviewingHistory && state.isFlipped ? 0.5 : 0)) / totalCount) * 100
  const progressPercent = Math.round(((state.currentIndex + 1) / totalCount) * 100)

  return (
    <>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            {displayedCard.itemType === 'KANJI' ? 'Chữ Hán' : 'Từ ghép'}
          </Badge>
          {displayedCard.srs ? (
            <Badge variant="outline">
              Chu kỳ hiện tại: {formatInterval(displayedCard.srs.intervalDays)}
            </Badge>
          ) : (
            <Badge variant="outline">Thẻ mới</Badge>
          )}
          {!isReviewingHistory && activeSlot?.isRequeued && (
            <Badge variant="outline">Ôn lại cuối phiên</Badge>
          )}
          {state.isRetryRound && <Badge variant="outline">Lượt ôn lại thẻ Quên</Badge>}
        </div>
        <CardTitle>{meta.title}</CardTitle>
        {meta.subtitle && <CardDescription>{meta.subtitle}</CardDescription>}
        <CardAction>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={actions.openHelp}
                    aria-label="Mở bảng phím tắt (Phím ?)"
                  />
                }
              >
                <CircleHelpIcon />
              </TooltipTrigger>
              <TooltipContent>
                Bảng phím tắt <Kbd>?</Kbd>
              </TooltipContent>
            </Tooltip>

            {meta.onExit && (
              <Button type="button" variant="ghost" size="sm" onClick={meta.onExit}>
                {meta.exitLabel}
              </Button>
            )}
          </div>
        </CardAction>
      </CardHeader>

      <div className="flex flex-col gap-4 px-6">
        <Progress value={progressValue}>
          <ProgressLabel>
            Thẻ {state.currentIndex + 1} / {totalCount}
            {requeuedTotal > 0 ? ` (gồm ${requeuedTotal} lượt học lại)` : ''}
          </ProgressLabel>
          <ProgressValue>{() => `${progressPercent}%`}</ProgressValue>
        </Progress>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={actions.prevHistory}
                    disabled={!state.canGoPrev}
                    aria-label="Xem lại thẻ đã chấm trước đó (Phím mũi tên trái)"
                  />
                }
              >
                <ChevronLeftIcon data-icon="inline-start" />
                Trước
                <Kbd>←</Kbd>
              </TooltipTrigger>
              <TooltipContent>
                Xem lại thẻ trước đã chấm <Kbd>←</Kbd>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={actions.nextHistory}
                    disabled={!state.canGoNext}
                    aria-label="Xem thẻ kế tiếp hoặc về thẻ hiện tại (Phím mũi tên phải)"
                  />
                }
              >
                Sau
                <ChevronRightIcon data-icon="inline-end" />
                <Kbd>→</Kbd>
              </TooltipTrigger>
              <TooltipContent>
                Thẻ kế tiếp / Về thẻ hiện tại <Kbd>→</Kbd>
              </TooltipContent>
            </Tooltip>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    data-flashcard-flip=""
                    onClick={actions.flip}
                    aria-label={
                      displayedFlipped
                        ? 'Lật lại mặt trước (Phím Space hoặc Enter)'
                        : 'Lật thẻ xem đáp án (Phím Space hoặc Enter)'
                    }
                  />
                }
              >
                {displayedFlipped ? (
                  <>
                    <EyeOffIcon data-icon="inline-start" />
                    Úp thẻ
                  </>
                ) : (
                  <>
                    <EyeIcon data-icon="inline-start" />
                    Lật thẻ
                  </>
                )}
                <Kbd>Space</Kbd>
              </TooltipTrigger>
              <TooltipContent>
                {displayedFlipped ? 'Xem lại mặt trước' : 'Lật xem đáp án'} <Kbd>Space</Kbd> /{' '}
                <Kbd>Enter</Kbd>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={actions.undo}
                    disabled={!state.canUndo}
                    aria-label="Hoàn tác lần chấm gần nhất (Phím Z hoặc Ctrl+Z)"
                  />
                }
              >
                <Undo2Icon data-icon="inline-start" />
                Hoàn tác
                <Kbd>Z</Kbd>
              </TooltipTrigger>
              <TooltipContent>
                Hoàn tác lần chấm gần nhất <Kbd>Z</Kbd> / <Kbd>Ctrl + Z</Kbd>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        {historyEntry && state.historyViewIndex !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning/35 bg-warning-subtle px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                Xem lại {state.historyViewIndex + 1} / {state.history.length}
              </Badge>
              <span className="font-medium text-foreground">
                Đã chấm: {GRADE_META[historyEntry.grade].label} ({historyEntry.intervalLabel}) —
                Chế độ chỉ xem, không chấm lại
              </span>
            </div>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={actions.exitHistory}
                    aria-label="Thoát chế độ xem lại, quay về thẻ hiện tại (Phím Esc)"
                  />
                }
              >
                <CornerUpLeftIcon data-icon="inline-start" />
                Quay về thẻ hiện tại
                <Kbd>Esc</Kbd>
              </TooltipTrigger>
              <TooltipContent>
                Thoát chế độ xem lại <Kbd>Esc</Kbd>
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </>
  )
}
