'use client'

import {
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  FlagIcon,
  InfinityIcon,
  LightbulbIcon,
  XCircleIcon,
} from 'lucide-react'

import { MatchingQuestionCard } from '@/components/matching-question-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

import { OPTION_LETTERS, QUESTION_TYPE_LABELS, useQuizPlayer } from './quiz-context'

export function QuizQuestionView() {
  const { state, actions, meta } = useQuizPlayer()
  const {
    currentQuestion,
    currentIndex,
    totalCount,
    isMatchingQuestion,
    isReviewed,
    selectedOptionId,
    hintOpen,
    inspectedOptionIds,
    answers,
    isRetryRound,
    isEndlessActive,
  } = state

  if (!currentQuestion) return null

  const progressValue = ((currentIndex + (isReviewed ? 1 : 0)) / totalCount) * 100
  const endlessCorrectCount = answers.filter((a) => a.isCorrect).length

  return (
    <>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{QUESTION_TYPE_LABELS[currentQuestion.questionType]}</Badge>
          {isEndlessActive && (
            <Badge variant="outline">
              <InfinityIcon data-icon="inline-start" />
              Luyện vô hạn
            </Badge>
          )}
          {isRetryRound && (
            <Badge variant="outline">Làm lại câu sai · Không cộng dồn Sổ từ sai</Badge>
          )}
          {currentQuestion.unlinkedLabel && (
            <Badge variant="outline">{currentQuestion.unlinkedLabel}</Badge>
          )}
        </div>
        <CardTitle>{meta.title ?? 'Phiên luyện tập Trắc nghiệm'}</CardTitle>
        {meta.subtitle && <CardDescription>{meta.subtitle}</CardDescription>}
        {(isEndlessActive || meta.onExit) && (
          <CardAction>
            {isEndlessActive ? (
              <Button type="button" variant="outline" size="sm" onClick={actions.handleStopEndless}>
                <FlagIcon data-icon="inline-start" />
                Dừng &amp; Xem tổng kết
              </Button>
            ) : (
              meta.onExit && (
                <Button variant="ghost" size="sm" onClick={meta.onExit}>
                  {meta.exitLabel}
                </Button>
              )
            )}
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {isEndlessActive ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">Câu {currentIndex + 1} · Luyện vô hạn</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              Đã hoàn thành {answers.length} câu · Đúng {endlessCorrectCount}
            </span>
          </div>
        ) : (
          <Progress value={progressValue}>
            <ProgressLabel>
              Câu {currentIndex + 1} / {totalCount}
            </ProgressLabel>
            <ProgressValue>{() => `${Math.round(progressValue)}%`}</ProgressValue>
          </Progress>
        )}

        <Separator />

        <div className="flex flex-col gap-3">
          <p className="text-lg leading-relaxed font-semibold">{currentQuestion.prompt}</p>

          {currentQuestion.hint && (
            <Collapsible open={hintOpen} onOpenChange={actions.setHintOpen}>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
                    <LightbulbIcon data-icon="inline-start" />
                    {hintOpen ? 'Ẩn gợi ý' : 'Xem gợi ý'}
                  </CollapsibleTrigger>
                  <span className="text-xs text-muted-foreground">
                    Không trừ điểm khi mở gợi ý
                  </span>
                </div>
                <CollapsibleContent>
                  <Alert>
                    <LightbulbIcon />
                    <AlertTitle>Gợi ý</AlertTitle>
                    <AlertDescription>{currentQuestion.hint}</AlertDescription>
                  </Alert>
                </CollapsibleContent>
              </div>
            </Collapsible>
          )}
        </div>

        {isMatchingQuestion ? (
          <MatchingQuestionCard
            key={`${currentQuestion.id}-${isRetryRound ? 'retry' : 'main'}-${currentIndex}`}
            question={currentQuestion}
            isReviewed={isReviewed}
            onMismatchItem={(pair) => {
              void actions.syncMatchingItemMistake(currentQuestion.id, pair)
            }}
            onAllMatched={actions.handleMatchingComplete}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {currentQuestion.options.map((option, idx) => {
              const letter = OPTION_LETTERS[idx] ?? String(idx + 1)
              const isSelected = selectedOptionId === option.id
              const showAsCorrect = isReviewed && option.isCorrect
              const showAsWrong = isReviewed && isSelected && !option.isCorrect
              const isOtherRemaining = isReviewed && !option.isCorrect && !isSelected
              const isRationaleVisible =
                showAsCorrect ||
                showAsWrong ||
                (isOtherRemaining && inspectedOptionIds.has(option.id))

              return (
                <div key={option.id} className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => actions.handleOptionClick(option)}
                    className={cn(
                      'h-auto w-full justify-between gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal transition-colors',
                      showAsCorrect &&
                        'border-success bg-success-subtle text-foreground hover:bg-success/15',
                      showAsWrong &&
                        'border-destructive bg-destructive/10 text-destructive hover:bg-destructive/15',
                      isOtherRemaining &&
                        'border-border/80 bg-muted/30 text-muted-foreground hover:bg-muted/60'
                    )}
                  >
                    <span className="flex items-start gap-3">
                      <span
                        className={cn(
                          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold',
                          showAsCorrect && 'border-success bg-success text-background',
                          showAsWrong && 'border-destructive bg-destructive text-background'
                        )}
                      >
                        {letter}
                      </span>
                      <span className="text-sm leading-snug font-medium">{option.label}</span>
                    </span>

                    <span className="flex shrink-0 items-center gap-1.5 text-xs">
                      {showAsCorrect && <CheckCircle2Icon className="text-success" />}
                      {showAsWrong && <XCircleIcon className="text-destructive" />}
                      {isOtherRemaining && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <span>{isRationaleVisible ? 'Ẩn giải thích' : 'Giải thích'}</span>
                          {isRationaleVisible ? <ChevronUpIcon /> : <ChevronDownIcon />}
                        </span>
                      )}
                    </span>
                  </Button>

                  {isRationaleVisible && (
                    <div
                      className={cn(
                        'ml-4 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed',
                        showAsCorrect && 'border-success/40 bg-success-subtle text-foreground',
                        showAsWrong && 'border-destructive/40 bg-destructive/10 text-foreground',
                        isOtherRemaining && 'border-border bg-muted/40 text-muted-foreground'
                      )}
                    >
                      {option.rationale}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </>
  )
}
