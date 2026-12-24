'use client'

import Link from 'next/link'
import {
  BookmarkXIcon,
  CheckCircle2Icon,
  RotateCcwIcon,
  SparklesIcon,
} from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

import { isQuestionLinkedToDb, QUESTION_TYPE_LABELS, useQuizPlayer } from './quiz-context'

export function QuizSummary() {
  const { state, actions, meta } = useQuizPlayer()
  const { answers, isRetryRound } = state

  const answeredCount = answers.length
  const correctCount = answers.filter((a) => a.isCorrect).length
  const missedAnswers = answers.filter((a) => !a.isCorrect)
  const wrongCount = missedAnswers.length
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0
  const hasUnlinkedMistakes = missedAnswers.some((a) => !isQuestionLinkedToDb(a.question))

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Tổng kết phiên làm bài</Badge>
            {isRetryRound && (
              <Badge variant="outline">Lượt làm lại câu sai · Không cộng dồn Sổ từ sai</Badge>
            )}
          </div>
          <CardTitle className="text-xl">{meta.title ?? 'Kết quả luyện tập'}</CardTitle>
          {meta.subtitle && <CardDescription>{meta.subtitle}</CardDescription>}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-1 rounded-2xl border bg-muted/40 p-4">
              <span className="text-xs font-medium text-muted-foreground">Tỷ lệ chính xác</span>
              <span className="text-2xl font-semibold tabular-nums">{accuracy}%</span>
              <span className="text-xs text-muted-foreground">
                Trên tổng {answeredCount} câu hỏi
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl border border-success/30 bg-success-subtle p-4">
              <span className="text-xs font-medium text-muted-foreground">Số câu đúng</span>
              <span className="text-2xl font-semibold text-success tabular-nums">
                {correctCount}
              </span>
              <span className="text-xs text-muted-foreground">Nhận diện chính xác</span>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl border border-destructive/30 bg-destructive/10 p-4">
              <span className="text-xs font-medium text-muted-foreground">Số câu sai</span>
              <span className="text-2xl font-semibold text-destructive tabular-nums">
                {wrongCount}
              </span>
              <span className="text-xs text-muted-foreground">
                {isRetryRound
                  ? 'Không cộng dồn trong lượt làm lại'
                  : 'Đã đồng bộ vào Sổ từ sai (nếu có trong kho)'}
              </span>
            </div>
          </div>

          {hasUnlinkedMistakes && (
            <Alert>
              <SparklesIcon />
              <AlertTitle>Có câu hỏi Gemini chưa liên kết kho</AlertTitle>
              <AlertDescription>
                Một số câu sai thuộc Bộ đề Gemini chưa gắn với chữ Hán hoặc từ ghép đã import trong
                kho, nên hệ thống chỉ hiển thị để bạn ôn tại đây mà không thêm vào Sổ từ sai.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex flex-wrap gap-3 border-t">
          {missedAnswers.length > 0 && (
            <Button onClick={actions.handleRetryMissed}>
              <RotateCcwIcon data-icon="inline-start" />
              Làm lại các câu vừa sai ({missedAnswers.length})
            </Button>
          )}
          {meta.onRestartNewQuiz && (
            <Button variant="outline" onClick={meta.onRestartNewQuiz}>
              {meta.restartNewQuizLabel}
            </Button>
          )}
          {meta.onExit && (
            <Button variant="ghost" onClick={meta.onExit}>
              {meta.exitLabel}
            </Button>
          )}
          <Button variant="outline" render={<Link href="/mistakes" />} nativeButton={false}>
            <BookmarkXIcon data-icon="inline-start" />
            Xem Sổ từ sai
          </Button>
        </CardFooter>
      </Card>

      {missedAnswers.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Danh sách câu vừa làm sai</CardTitle>
            <CardDescription>
              Đối chiếu lại đáp án bạn đã chọn và giải thích chi tiết.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {missedAnswers.map((item, idx) => {
              const chosen = item.question.options.find((o) => o.id === item.selectedOptionId)
              const correct = item.question.options.find((o) => o.isCorrect)
              const isLinked = isQuestionLinkedToDb(item.question)
              const isMatchingMissed =
                item.question.questionType === 'MATCHING_PAIRS' &&
                Boolean(item.question.matchingPairs?.length)
              const mismatchedSet = new Set(item.mismatchedPairIds ?? [])

              return (
                <div
                  key={`${item.question.id}-${idx}`}
                  className="flex flex-col gap-3 rounded-2xl border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="outline">
                      {QUESTION_TYPE_LABELS[item.question.questionType]}
                    </Badge>
                    {isLinked ? (
                      <Badge variant="secondary">
                        {isRetryRound
                          ? 'Mục trong kho (không cộng dồn)'
                          : 'Đã ghi nhận Sổ từ sai'}
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        {item.question.unlinkedLabel ??
                          'Chưa liên kết kho — không thêm vào Sổ từ sai'}
                      </Badge>
                    )}
                  </div>
                  <p className="text-base font-medium">{item.question.prompt}</p>
                  {isMatchingMissed && item.question.matchingPairs ? (
                    <div className="grid gap-2.5 md:grid-cols-2">
                      {item.question.matchingPairs.map((pair) => {
                        const wasWrong = mismatchedSet.has(pair.pairId)
                        return (
                          <div
                            key={pair.pairId}
                            className={cn(
                              'flex flex-col gap-1 rounded-xl border p-3 text-sm',
                              wasWrong
                                ? 'border-destructive/30 bg-destructive/10'
                                : 'border-success/30 bg-success-subtle'
                            )}
                          >
                            <span
                              className={cn(
                                'text-xs font-semibold',
                                wasWrong ? 'text-destructive' : 'text-success-foreground'
                              )}
                            >
                              {pair.leftLabel} → {pair.rightLabel}
                              {wasWrong ? ' (nối nhầm)' : ''}
                            </span>
                            <span className="text-xs text-muted-foreground">{pair.rationale}</span>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="flex flex-col gap-1 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
                        <span className="text-xs font-semibold text-destructive">
                          Bạn đã chọn: {chosen?.label ?? '—'}
                        </span>
                        {chosen?.rationale && (
                          <span className="text-xs text-muted-foreground">{chosen.rationale}</span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1 rounded-xl border border-success/30 bg-success-subtle p-3 text-sm">
                        <span className="text-xs font-semibold text-success-foreground">
                          Đáp án đúng: {correct?.label ?? '—'}
                        </span>
                        {correct?.rationale && (
                          <span className="text-xs text-muted-foreground">{correct.rationale}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </CardContent>
        </Card>
      ) : (
        <Alert>
          <CheckCircle2Icon />
          <AlertTitle>Xuất sắc! Bạn đã trả lời đúng toàn bộ</AlertTitle>
          <AlertDescription>Không có câu nào bị sai trong phiên làm bài này.</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
