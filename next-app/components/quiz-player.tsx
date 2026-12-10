"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  BookmarkXIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  FlagIcon,
  InfinityIcon,
  LightbulbIcon,
  RotateCcwIcon,
  SparklesIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import { MatchingQuestionCard } from "@/components/matching-question-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { recordMistake } from "@/lib/mistakes/actions"
import type {
  MatchingPairItem,
  NormalizedQuizQuestion,
  QuizOption,
  QuizQuestionType,
} from "@/lib/quiz/types"
import { cn } from "@/lib/utils"

const OPTION_LETTERS = ["A", "B", "C", "D"] as const

const QUESTION_TYPE_LABELS: Record<QuizQuestionType, string> = {
  KANJI_TO_HANVIET: "Chữ Hán → Hán Việt",
  MEANING_TO_KANJI: "Nghĩa → Chữ Hán",
  COMPOUND_TO_MEANING: "Từ ghép → Nghĩa",
  FILL_BLANK_COMPOUND: "Điền chữ khuyết",
  IDENTIFY_RADICAL: "Soi bộ thủ",
  MATCHING_PAIRS: "Nối cặp nhanh 4×4",
  GEMINI_CUSTOM: "Bộ đề Gemini",
}

interface AnswerRecord {
  question: NormalizedQuizQuestion
  selectedOptionId: string
  isCorrect: boolean
  mismatchedPairIds?: string[]
}

export interface QuizPlayerProps {
  questions: NormalizedQuizQuestion[]
  title?: string
  subtitle?: string
  endlessMode?: boolean
  onGenerateMore?: (nextBatchIndex: number) => NormalizedQuizQuestion[]
  onRestartNewQuiz?: () => void
  restartNewQuizLabel?: string
  onExit?: () => void
  exitLabel?: string
}

function isQuestionLinkedToDb(question: NormalizedQuizQuestion): boolean {
  if (question.targetKanjiId || question.targetCompoundId) {
    return true
  }
  if (question.matchingPairs && question.matchingPairs.length > 0) {
    return question.matchingPairs.some(
      (p) => Boolean(p.targetKanjiId || p.targetCompoundId)
    )
  }
  return false
}

export function QuizPlayer({
  questions,
  title,
  subtitle,
  endlessMode = false,
  onGenerateMore,
  onRestartNewQuiz,
  restartNewQuizLabel = "Tạo phiên luyện tập mới",
  onExit,
  exitLabel = "Quay lại cấu hình",
}: QuizPlayerProps) {
  const [prevQuestions, setPrevQuestions] =
    React.useState<NormalizedQuizQuestion[]>(questions)
  const [activeQuestions, setActiveQuestions] =
    React.useState<NormalizedQuizQuestion[]>(questions)
  const [isRetryRound, setIsRetryRound] = React.useState(false)
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [selectedOptionId, setSelectedOptionId] = React.useState<string | null>(
    null
  )
  const [matchingCompleted, setMatchingCompleted] = React.useState(false)
  const [hintOpen, setHintOpen] = React.useState(false)
  const [inspectedOptionIds, setInspectedOptionIds] = React.useState<
    Set<string>
  >(() => new Set())
  const [answers, setAnswers] = React.useState<AnswerRecord[]>([])
  const [isFinished, setIsFinished] = React.useState(false)
  const [nextBatchIndex, setNextBatchIndex] = React.useState(1)
  const [isExhausted, setIsExhausted] = React.useState(false)

  const recordedMistakeKeysRef = React.useRef<Set<string>>(new Set())

  if (questions !== prevQuestions) {
    setPrevQuestions(questions)
    setActiveQuestions(questions)
    setIsRetryRound(false)
    setCurrentIndex(0)
    setSelectedOptionId(null)
    setMatchingCompleted(false)
    setHintOpen(false)
    setInspectedOptionIds(new Set())
    setAnswers([])
    setIsFinished(false)
    setNextBatchIndex(1)
    setIsExhausted(false)
  }

  const isEndlessActive = Boolean(endlessMode) && !isRetryRound

  const tryReplenishEndlessQueue = (upcomingIndex: number): boolean => {
    if (!isEndlessActive || isExhausted || !onGenerateMore) {
      return false
    }
    if (activeQuestions.length - upcomingIndex > 3) {
      return false
    }
    const more = onGenerateMore(nextBatchIndex)
    if (more.length > 0) {
      setActiveQuestions((prev) => [...prev, ...more])
      setNextBatchIndex((prev) => prev + 1)
      return true
    }
    setIsExhausted(true)
    return false
  }

  if (activeQuestions.length === 0) {
    return (
      <Card>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SparklesIcon />
              </EmptyMedia>
              <EmptyTitle>Không có câu hỏi nào để hiển thị</EmptyTitle>
              <EmptyDescription>
                Phạm vi hoặc bộ đề bạn chọn hiện chưa có đủ câu hỏi hợp lệ.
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

  const totalCount = activeQuestions.length
  const currentQuestion = activeQuestions[currentIndex]
  const isMatchingQuestion =
    currentQuestion.questionType === "MATCHING_PAIRS" &&
    Boolean(currentQuestion.matchingPairs?.length)
  const isReviewed = isMatchingQuestion
    ? matchingCompleted
    : selectedOptionId !== null

  const syncMistakeBank = async (question: NormalizedQuizQuestion) => {
    if (isRetryRound) return
    if (recordedMistakeKeysRef.current.has(question.id)) return

    if (question.targetKanjiId) {
      recordedMistakeKeysRef.current.add(question.id)
      try {
        await recordMistake({
          itemType: "KANJI",
          kanjiId: question.targetKanjiId,
        })
      } catch {
        toast.error("Không thể cập nhật Sổ từ sai cho chữ Hán này.")
      }
      return
    }

    if (question.targetCompoundId) {
      recordedMistakeKeysRef.current.add(question.id)
      try {
        await recordMistake({
          itemType: "COMPOUND",
          compoundId: question.targetCompoundId,
        })
      } catch {
        toast.error("Không thể cập nhật Sổ từ sai cho từ ghép này.")
      }
    }
  }

  const syncMatchingItemMistake = async (
    questionId: string,
    pair: MatchingPairItem
  ) => {
    if (isRetryRound) return
    const key = `${questionId}::${pair.pairId}`
    if (recordedMistakeKeysRef.current.has(key)) return

    if (pair.itemType === "KANJI" && pair.targetKanjiId) {
      recordedMistakeKeysRef.current.add(key)
      try {
        await recordMistake({
          itemType: "KANJI",
          kanjiId: pair.targetKanjiId,
        })
      } catch {
        toast.error("Không thể cập nhật Sổ từ sai cho chữ Hán này.")
      }
      return
    }

    if (pair.itemType === "COMPOUND" && pair.targetCompoundId) {
      recordedMistakeKeysRef.current.add(key)
      try {
        await recordMistake({
          itemType: "COMPOUND",
          compoundId: pair.targetCompoundId,
        })
      } catch {
        toast.error("Không thể cập nhật Sổ từ sai cho từ ghép này.")
      }
    }
  }

  const handleMatchingComplete = (mismatchedPairIds: string[]) => {
    if (matchingCompleted) return
    setMatchingCompleted(true)
    setAnswers((prev) => [
      ...prev,
      {
        question: currentQuestion,
        selectedOptionId: "matching",
        isCorrect: mismatchedPairIds.length === 0,
        mismatchedPairIds,
      },
    ])
  }

  const handleOptionClick = (option: QuizOption) => {
    if (!isReviewed) {
      setSelectedOptionId(option.id)
      setAnswers((prev) => [
        ...prev,
        {
          question: currentQuestion,
          selectedOptionId: option.id,
          isCorrect: option.isCorrect,
        },
      ])

      if (!option.isCorrect) {
        void syncMistakeBank(currentQuestion)
      }
      return
    }

    // While Reviewed: clicking either of the other 2 options toggles their rationale open/closed
    const isMainFeedbackOption =
      option.isCorrect || option.id === selectedOptionId
    if (isMainFeedbackOption) {
      return
    }

    setInspectedOptionIds((prev) => {
      const next = new Set(prev)
      if (next.has(option.id)) {
        next.delete(option.id)
      } else {
        next.add(option.id)
      }
      return next
    })
  }

  const handleStopEndless = () => {
    if (answers.length === 0) {
      if (onExit) {
        onExit()
        return
      }
    }
    setIsFinished(true)
  }

  const handleNext = () => {
    const upcomingIndex = currentIndex + 1
    const replenished = tryReplenishEndlessQueue(upcomingIndex)

    if (upcomingIndex >= totalCount && !replenished) {
      setIsFinished(true)
      return
    }

    setCurrentIndex(upcomingIndex)
    setSelectedOptionId(null)
    setMatchingCompleted(false)
    setHintOpen(false)
    setInspectedOptionIds(new Set())
  }

  const handleRetryMissed = () => {
    const missedQuestions = answers
      .filter((item) => !item.isCorrect)
      .map((item) => item.question)

    if (missedQuestions.length === 0) return

    setActiveQuestions(missedQuestions)
    setIsRetryRound(true)
    setCurrentIndex(0)
    setSelectedOptionId(null)
    setMatchingCompleted(false)
    setHintOpen(false)
    setInspectedOptionIds(new Set())
    setAnswers([])
    setIsFinished(false)
  }

  if (isFinished) {
    const answeredCount = answers.length
    const correctCount = answers.filter((a) => a.isCorrect).length
    const missedAnswers = answers.filter((a) => !a.isCorrect)
    const wrongCount = missedAnswers.length
    const accuracy =
      answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0
    const hasUnlinkedMistakes = missedAnswers.some(
      (a) => !isQuestionLinkedToDb(a.question)
    )

    return (
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">Tổng kết phiên làm bài</Badge>
              {isRetryRound && (
                <Badge variant="outline">
                  Lượt làm lại câu sai · Không cộng dồn Sổ từ sai
                </Badge>
              )}
            </div>
            <CardTitle className="text-xl">
              {title ?? "Kết quả luyện tập"}
            </CardTitle>
            {subtitle && <CardDescription>{subtitle}</CardDescription>}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="flex flex-col gap-1 rounded-2xl border bg-muted/40 p-4">
                <span className="text-xs font-medium text-muted-foreground">
                  Tỷ lệ chính xác
                </span>
                <span className="text-2xl font-semibold tabular-nums">
                  {accuracy}%
                </span>
                <span className="text-xs text-muted-foreground">
                  Trên tổng {answeredCount} câu hỏi
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <span className="text-xs font-medium text-muted-foreground">
                  Số câu đúng
                </span>
                <span className="text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {correctCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  Nhận diện chính xác
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-2xl border border-destructive/30 bg-destructive/10 p-4">
                <span className="text-xs font-medium text-muted-foreground">
                  Số câu sai
                </span>
                <span className="text-2xl font-semibold text-destructive tabular-nums">
                  {wrongCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  {isRetryRound
                    ? "Không cộng dồn trong lượt làm lại"
                    : "Đã đồng bộ vào Sổ từ sai (nếu có trong kho)"}
                </span>
              </div>
            </div>

            {hasUnlinkedMistakes && (
              <Alert>
                <SparklesIcon />
                <AlertTitle>Có câu hỏi Gemini chưa liên kết kho</AlertTitle>
                <AlertDescription>
                  Một số câu sai thuộc Bộ đề Gemini chưa gắn với chữ Hán hoặc từ
                  ghép đã import trong kho, nên hệ thống chỉ hiển thị để bạn ôn
                  tại đây mà không thêm vào Sổ từ sai.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
          <CardFooter className="flex flex-wrap gap-3 border-t">
            {missedAnswers.length > 0 && (
              <Button onClick={handleRetryMissed}>
                <RotateCcwIcon data-icon="inline-start" />
                Làm lại các câu vừa sai ({missedAnswers.length})
              </Button>
            )}
            {onRestartNewQuiz && (
              <Button variant="outline" onClick={onRestartNewQuiz}>
                {restartNewQuizLabel}
              </Button>
            )}
            {onExit && (
              <Button variant="ghost" onClick={onExit}>
                {exitLabel}
              </Button>
            )}
            <Button
              variant="outline"
              render={<Link href="/mistakes" />}
              nativeButton={false}
            >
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
                const chosen = item.question.options.find(
                  (o) => o.id === item.selectedOptionId
                )
                const correct = item.question.options.find((o) => o.isCorrect)
                const isLinked = isQuestionLinkedToDb(item.question)
                const isMatchingMissed =
                  item.question.questionType === "MATCHING_PAIRS" &&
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
                            ? "Mục trong kho (không cộng dồn)"
                            : "Đã ghi nhận Sổ từ sai"}
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          {item.question.unlinkedLabel ??
                            "Chưa liên kết kho — không thêm vào Sổ từ sai"}
                        </Badge>
                      )}
                    </div>
                    <p className="text-base font-medium">
                      {item.question.prompt}
                    </p>
                    {isMatchingMissed && item.question.matchingPairs ? (
                      <div className="grid gap-2.5 md:grid-cols-2">
                        {item.question.matchingPairs.map((pair) => {
                          const wasWrong = mismatchedSet.has(pair.pairId)
                          return (
                            <div
                              key={pair.pairId}
                              className={cn(
                                "flex flex-col gap-1 rounded-xl border p-3 text-sm",
                                wasWrong
                                  ? "border-destructive/30 bg-destructive/10"
                                  : "border-emerald-500/30 bg-emerald-500/10"
                              )}
                            >
                              <span
                                className={cn(
                                  "text-xs font-semibold",
                                  wasWrong
                                    ? "text-destructive"
                                    : "text-emerald-700 dark:text-emerald-400"
                                )}
                              >
                                {pair.leftLabel} → {pair.rightLabel}
                                {wasWrong ? " (nối nhầm)" : ""}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {pair.rationale}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="flex flex-col gap-1 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
                          <span className="text-xs font-semibold text-destructive">
                            Bạn đã chọn: {chosen?.label ?? "—"}
                          </span>
                          {chosen?.rationale && (
                            <span className="text-xs text-muted-foreground">
                              {chosen.rationale}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            Đáp án đúng: {correct?.label ?? "—"}
                          </span>
                          {correct?.rationale && (
                            <span className="text-xs text-muted-foreground">
                              {correct.rationale}
                            </span>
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
            <AlertDescription>
              Không có câu nào bị sai trong phiên làm bài này.
            </AlertDescription>
          </Alert>
        )}
      </div>
    )
  }

  const progressValue =
    ((currentIndex + (isReviewed ? 1 : 0)) / totalCount) * 100
  const endlessCorrectCount = answers.filter((a) => a.isCorrect).length

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              {QUESTION_TYPE_LABELS[currentQuestion.questionType]}
            </Badge>
            {isEndlessActive && (
              <Badge variant="outline">
                <InfinityIcon data-icon="inline-start" />
                Luyện vô hạn
              </Badge>
            )}
            {isRetryRound && (
              <Badge variant="outline">
                Làm lại câu sai · Không cộng dồn Sổ từ sai
              </Badge>
            )}
            {currentQuestion.unlinkedLabel && (
              <Badge variant="outline">{currentQuestion.unlinkedLabel}</Badge>
            )}
          </div>
          <CardTitle>{title ?? "Phiên luyện tập Trắc nghiệm"}</CardTitle>
          {subtitle && <CardDescription>{subtitle}</CardDescription>}
          {(isEndlessActive || onExit) && (
            <CardAction>
              {isEndlessActive ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleStopEndless}
                >
                  <FlagIcon data-icon="inline-start" />
                  Dừng &amp; Xem tổng kết
                </Button>
              ) : (
                onExit && (
                  <Button variant="ghost" size="sm" onClick={onExit}>
                    {exitLabel}
                  </Button>
                )
              )}
            </CardAction>
          )}
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {isEndlessActive ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-medium">
                Câu {currentIndex + 1} · Luyện vô hạn
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                Đã hoàn thành {answers.length} câu · Đúng {endlessCorrectCount}
              </span>
            </div>
          ) : (
            <Progress value={progressValue}>
              <ProgressLabel>
                Câu {currentIndex + 1} / {totalCount}
              </ProgressLabel>
              <ProgressValue>
                {() => `${Math.round(progressValue)}%`}
              </ProgressValue>
            </Progress>
          )}

          <Separator />

          <div className="flex flex-col gap-3">
            <p className="text-lg font-semibold leading-relaxed">
              {currentQuestion.prompt}
            </p>

            {currentQuestion.hint && (
              <Collapsible open={hintOpen} onOpenChange={setHintOpen}>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <CollapsibleTrigger
                      render={
                        <Button type="button" variant="outline" size="sm" />
                      }
                    >
                      <LightbulbIcon data-icon="inline-start" />
                      {hintOpen ? "Ẩn gợi ý" : "Xem gợi ý"}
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
              key={`${currentQuestion.id}-${isRetryRound ? "retry" : "main"}-${currentIndex}`}
              question={currentQuestion}
              isReviewed={isReviewed}
              onMismatchItem={(pair) => {
                void syncMatchingItemMistake(currentQuestion.id, pair)
              }}
              onAllMatched={handleMatchingComplete}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {currentQuestion.options.map((option, idx) => {
                const letter = OPTION_LETTERS[idx] ?? String(idx + 1)
                const isSelected = selectedOptionId === option.id
                const showAsCorrect = isReviewed && option.isCorrect
                const showAsWrong =
                  isReviewed && isSelected && !option.isCorrect
                const isOtherRemaining =
                  isReviewed && !option.isCorrect && !isSelected
                const isRationaleVisible =
                  showAsCorrect ||
                  showAsWrong ||
                  (isOtherRemaining && inspectedOptionIds.has(option.id))

                return (
                  <div key={option.id} className="flex flex-col gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleOptionClick(option)}
                      className={cn(
                        "h-auto w-full justify-between gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal transition-colors",
                        showAsCorrect &&
                          "border-emerald-500 bg-emerald-500/10 text-foreground hover:bg-emerald-500/15",
                        showAsWrong &&
                          "border-destructive bg-destructive/10 text-destructive hover:bg-destructive/15",
                        isOtherRemaining &&
                          "border-border/80 bg-muted/30 text-muted-foreground hover:bg-muted/60"
                      )}
                    >
                      <span className="flex items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold",
                            showAsCorrect &&
                              "border-emerald-500 bg-emerald-500 text-white",
                            showAsWrong &&
                              "border-destructive bg-destructive text-white"
                          )}
                        >
                          {letter}
                        </span>
                        <span className="text-sm font-medium leading-snug">
                          {option.label}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1.5 text-xs">
                        {showAsCorrect && (
                          <CheckCircle2Icon className="text-emerald-600 dark:text-emerald-400" />
                        )}
                        {showAsWrong && (
                          <XCircleIcon className="text-destructive" />
                        )}
                        {isOtherRemaining && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <span>
                              {isRationaleVisible
                                ? "Ẩn giải thích"
                                : "Giải thích"}
                            </span>
                            {isRationaleVisible ? (
                              <ChevronUpIcon />
                            ) : (
                              <ChevronDownIcon />
                            )}
                          </span>
                        )}
                      </span>
                    </Button>

                    {isRationaleVisible && (
                      <div
                        className={cn(
                          "ml-4 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed",
                          showAsCorrect &&
                            "border-emerald-500/40 bg-emerald-500/10 text-foreground",
                          showAsWrong &&
                            "border-destructive/40 bg-destructive/10 text-foreground",
                          isOtherRemaining &&
                            "border-border bg-muted/40 text-muted-foreground"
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

        {(isReviewed || isEndlessActive) && (
          <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
            <span className="text-xs text-muted-foreground">
              {isReviewed
                ? isMatchingQuestion
                  ? "Đã nối đủ 4 cặp. Bạn có thể xem giải thích chi tiết trước khi chuyển câu."
                  : "Bấm vào 2 phương án còn lại nếu muốn xem thêm giải thích đối chiếu."
                : "Hoàn thành câu hiện tại hoặc bấm dừng bất cứ lúc nào để xem tổng kết."}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {isEndlessActive && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleStopEndless}
                >
                  <FlagIcon data-icon="inline-start" />
                  Dừng &amp; Xem tổng kết
                </Button>
              )}
              {isReviewed && (
                <Button type="button" onClick={handleNext}>
                  {!isEndlessActive && currentIndex + 1 >= totalCount
                    ? "Xem tổng kết"
                    : "Câu tiếp theo"}
                  <ArrowRightIcon data-icon="inline-end" />
                </Button>
              )}
            </div>
          </CardFooter>
        )}
      </Card>
    </div>
  )
}
