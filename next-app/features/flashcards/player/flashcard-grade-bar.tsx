'use client'

import * as React from 'react'
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CornerUpLeftIcon,
  EyeIcon,
  SparklesIcon,
  XCircleIcon,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { CardFooter } from '@/components/ui/card'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { FlashcardGrade } from '@/lib/flashcard/types'
import { cn } from '@/lib/utils'

import { useFlashcardPlayer } from './flashcard-context'
import { GRADE_META, GRADE_ORDER } from './flashcard-queue-reducer'

function FlashcardGradeIcon({ grade }: { grade: FlashcardGrade }) {
  switch (grade) {
    case 'AGAIN':
      return <XCircleIcon />
    case 'HARD':
      return <AlertTriangleIcon />
    case 'GOOD':
      return <CheckCircle2Icon />
    case 'EASY':
      return <SparklesIcon />
  }
}

export function FlashcardHardRequeueToggle({
  label = 'Lặp lại cả thẻ Khó trong phiên',
}: {
  label?: string
}) {
  const switchId = React.useId()
  const { state, actions } = useFlashcardPlayer()

  return (
    <div className="flex items-center gap-2">
      <Switch
        id={switchId}
        size="sm"
        checked={state.requeueHardEnabled}
        onCheckedChange={actions.setRequeueHard}
      />
      <Label
        htmlFor={switchId}
        className="cursor-pointer text-xs font-normal text-muted-foreground"
      >
        {label}
      </Label>
    </div>
  )
}

export function FlashcardGradeBar({ children }: { children?: React.ReactNode }) {
  const { state, actions } = useFlashcardPlayer()

  if (!state.displayedCard || !state.intervals) return null

  return (
    <CardFooter className="flex flex-col items-stretch gap-3 border-t">
      {state.isReviewingHistory ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            Bạn đang xem lại thẻ cũ. Dùng <Kbd>←</Kbd> / <Kbd>→</Kbd> để di chuyển hoặc{' '}
            <Kbd>Esc</Kbd> để quay về thẻ đang học.
          </span>
          <Button
            type="button"
            size="lg"
            onClick={actions.exitHistory}
            aria-label="Quay về thẻ hiện tại để tiếp tục chấm (Phím Esc)"
          >
            <CornerUpLeftIcon data-icon="inline-start" />
            Quay về thẻ hiện tại
            <Kbd className="bg-primary-foreground/20 text-primary-foreground">Esc</Kbd>
          </Button>
        </div>
      ) : !state.isFlipped ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Lật thẻ trước khi tự chấm mức nhớ (<Kbd>1</Kbd>–<Kbd>4</Kbd> chỉ kích hoạt sau khi đã
            lật).
          </span>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  size="lg"
                  data-flashcard-flip=""
                  onClick={actions.flip}
                  className="min-h-11 sm:min-w-48"
                  aria-label="Lật thẻ xem đáp án (Phím Space hoặc Enter)"
                />
              }
            >
              <EyeIcon data-icon="inline-start" />
              Lật thẻ xem đáp án
              <Kbd className="bg-primary-foreground/20 text-primary-foreground">Space</Kbd>
            </TooltipTrigger>
            <TooltipContent>
              Lật thẻ xem đáp án <Kbd>Space</Kbd> hoặc <Kbd>Enter</Kbd>
            </TooltipContent>
          </Tooltip>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {GRADE_ORDER.map((grade) => {
              const gradeMeta = GRADE_META[grade]
              const nextInterval = state.intervals?.[grade] ?? ''
              return (
                <Tooltip key={grade}>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => actions.grade(grade)}
                        aria-label={`Chấm ${gradeMeta.label} — ôn lại sau ${nextInterval} (Phím ${gradeMeta.shortcut})`}
                        className={cn(
                          'h-auto min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5',
                          gradeMeta.buttonClassName
                        )}
                      />
                    }
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      <FlashcardGradeIcon grade={grade} />
                      {gradeMeta.label}
                      <Kbd className="bg-background/70 text-current">{gradeMeta.shortcut}</Kbd>
                    </span>
                    <span className="text-xs font-normal opacity-85">{nextInterval}</span>
                  </TooltipTrigger>
                  <TooltipContent>
                    Chấm {gradeMeta.label} · Ôn tiếp sau {nextInterval}{' '}
                    <Kbd>{gradeMeta.shortcut}</Kbd>
                  </TooltipContent>
                </Tooltip>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Chọn <strong>Quên</strong> (<Kbd>1</Kbd>) sẽ lặp lại thẻ ở cuối phiên và lưu vào Sổ từ
              sai.
            </span>
            {children}
          </div>
        </div>
      )}
    </CardFooter>
  )
}
