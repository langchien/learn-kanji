'use client'

import Link from 'next/link'
import {
  BookmarkXIcon,
  CheckCircle2Icon,
  CircleHelpIcon,
  RotateCcwIcon,
  Undo2Icon,
} from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Kbd } from '@/components/ui/kbd'
import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

import { useFlashcardPlayer } from './flashcard-context'
import { GRADE_META, GRADE_ORDER } from './flashcard-queue-reducer'

export function FlashcardSummary() {
  const { state, actions, meta } = useFlashcardPlayer()
  const totalReviews = state.history.length
  const hasForgotten = state.forgottenCards.length > 0

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Tổng kết Flashcard SRS</Badge>
            {state.isRetryRound && <Badge variant="outline">Lượt ôn lại thẻ Quên</Badge>}
            <Badge variant="outline">{totalReviews} lượt chấm</Badge>
          </div>
          <CardTitle className="text-xl">{meta.title}</CardTitle>
          {meta.subtitle && <CardDescription>{meta.subtitle}</CardDescription>}
          <CardAction>
            <div className="flex items-center gap-1.5">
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
                  Hoàn tác thẻ vừa chấm <Kbd>Z</Kbd> / <Kbd>Ctrl + Z</Kbd>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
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
            </div>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <Progress value={100}>
            <ProgressLabel>Hoàn thành 100% phiên ôn tập</ProgressLabel>
            <ProgressValue>{() => '100%'}</ProgressValue>
          </Progress>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {GRADE_ORDER.map((grade) => {
              const gradeMeta = GRADE_META[grade]
              const count = state.gradeCounts[grade]
              return (
                <div
                  key={grade}
                  className={cn(
                    'flex flex-col gap-1 rounded-2xl border p-4',
                    gradeMeta.summaryBoxClassName
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {gradeMeta.label}
                    </span>
                    <Kbd>{gradeMeta.shortcut}</Kbd>
                  </div>
                  <span
                    className={cn(
                      'text-2xl font-semibold tabular-nums',
                      gradeMeta.summaryValueClassName
                    )}
                  >
                    {count}
                  </span>
                  <span className="text-xs text-muted-foreground">{gradeMeta.summaryHint}</span>
                </div>
              )
            })}
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center gap-3 border-t">
          {hasForgotten && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    onClick={actions.retryForgotten}
                    aria-label={`Ôn lại ${state.forgottenCards.length} thẻ Quên (Phím R)`}
                  />
                }
              >
                <RotateCcwIcon data-icon="inline-start" />
                Ôn lại thẻ Quên ({state.forgottenCards.length})
                <Kbd className="bg-primary-foreground/20 text-primary-foreground">R</Kbd>
              </TooltipTrigger>
              <TooltipContent>
                Ôn riêng các thẻ vừa đánh dấu Quên <Kbd>R</Kbd>
              </TooltipContent>
            </Tooltip>
          )}

          {meta.hasRestartAction && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant={hasForgotten ? 'outline' : 'default'}
                    onClick={actions.restartNewRound}
                    aria-label={`${meta.restartLabel} (Phím Enter)`}
                  />
                }
              >
                {meta.restartLabel}
                <Kbd
                  className={
                    !hasForgotten
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : undefined
                  }
                >
                  Enter
                </Kbd>
              </TooltipTrigger>
              <TooltipContent>
                {meta.restartLabel} <Kbd>Enter</Kbd>
              </TooltipContent>
            </Tooltip>
          )}

          {meta.onExit && (
            <Button type="button" variant="ghost" onClick={meta.onExit}>
              {meta.exitLabel}
            </Button>
          )}

          <Button variant="outline" render={<Link href="/mistakes" />} nativeButton={false}>
            <BookmarkXIcon data-icon="inline-start" />
            Xem Sổ từ sai
          </Button>
        </CardFooter>
      </Card>

      {hasForgotten ? (
        <Card>
          <CardHeader>
            <CardTitle>Các thẻ bạn đã đánh dấu Quên trong phiên</CardTitle>
            <CardDescription>
              Các thẻ này đã được tự động ghi nhận vào Sổ từ sai và hẹn ôn lại ngắn hạn theo SRS.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {state.forgottenCards.map((card) => (
              <div key={card.key} className="flex flex-col gap-2 rounded-2xl border p-4">
                {card.itemType === 'KANJI' ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-3xl font-semibold">{card.kanji.character}</span>
                      <Badge variant="secondary">{card.kanji.hanViet}</Badge>
                    </div>
                    <p className="text-sm font-medium">{card.kanji.meaningVi}</p>
                    <p className="text-xs text-muted-foreground">{card.kanji.mnemonic}</p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-2xl font-semibold">{card.compound.word}</span>
                      <Badge variant="secondary">{card.compound.hanViet}</Badge>
                    </div>
                    <p className="text-sm font-medium">{card.compound.meaningVi}</p>
                    {card.compound.note && (
                      <p className="text-xs text-muted-foreground">{card.compound.note}</p>
                    )}
                  </>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : (
        <Alert>
          <CheckCircle2Icon />
          <AlertTitle>Tuyệt vời! Bạn không quên thẻ nào trong phiên này</AlertTitle>
          <AlertDescription>
            Lịch ôn tập SRS đã được cập nhật cho từng thẻ. Bạn có thể bấm <Kbd>Enter</Kbd> để bắt đầu
            vòng mới hoặc đổi cấu hình ôn tập.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
