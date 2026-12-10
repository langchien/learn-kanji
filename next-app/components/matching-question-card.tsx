"use client"

import * as React from "react"
import { CheckCircle2Icon, XCircleIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import type {
  MatchingPairItem,
  NormalizedQuizQuestion,
} from "@/lib/quiz/types"
import { cn } from "@/lib/utils"

const RIGHT_LETTERS = ["A", "B", "C", "D"] as const

interface MismatchFlashState {
  leftPairId: string
  rightPairId: string
  leftLabel: string
  rightLabel: string
}

export interface MatchingQuestionCardProps {
  question: NormalizedQuizQuestion
  isReviewed: boolean
  onMismatchItem: (pair: MatchingPairItem) => void
  onAllMatched: (mismatchedPairIds: string[]) => void
}

export function MatchingQuestionCard({
  question,
  isReviewed,
  onMismatchItem,
  onAllMatched,
}: MatchingQuestionCardProps) {
  const pairs = React.useMemo(
    () => question.matchingPairs ?? [],
    [question.matchingPairs]
  )
  const rightChoices = React.useMemo(
    () =>
      question.matchingRightChoices ??
      pairs.map((p) => ({ pairId: p.pairId, label: p.rightLabel })),
    [question.matchingRightChoices, pairs]
  )

  const [matchedPairIds, setMatchedPairIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [mismatchedPairIds, setMismatchedPairIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [selectedLeftId, setSelectedLeftId] = React.useState<string | null>(
    null
  )
  const [selectedRightId, setSelectedRightId] = React.useState<string | null>(
    null
  )
  const [mismatchFlash, setMismatchFlash] =
    React.useState<MismatchFlashState | null>(null)

  React.useEffect(() => {
    if (!mismatchFlash) return
    const timer = window.setTimeout(() => {
      setMismatchFlash(null)
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [mismatchFlash])

  const evaluatePair = (leftPairId: string, rightPairId: string) => {
    const leftPair = pairs.find((p) => p.pairId === leftPairId)
    const rightChoice = rightChoices.find((c) => c.pairId === rightPairId)

    setSelectedLeftId(null)
    setSelectedRightId(null)

    if (leftPairId === rightPairId) {
      setMismatchFlash(null)
      const nextMatched = new Set(matchedPairIds)
      nextMatched.add(leftPairId)
      setMatchedPairIds(nextMatched)

      if (nextMatched.size === pairs.length && pairs.length > 0) {
        onAllMatched(Array.from(mismatchedPairIds))
      }
      return
    }

    setMismatchFlash({
      leftPairId,
      rightPairId,
      leftLabel: leftPair?.leftLabel ?? "",
      rightLabel: rightChoice?.label ?? "",
    })

    const nextMismatched = new Set(mismatchedPairIds)
    nextMismatched.add(leftPairId)
    setMismatchedPairIds(nextMismatched)

    if (leftPair) {
      onMismatchItem(leftPair)
    }
  }

  const handleLeftClick = (pair: MatchingPairItem) => {
    if (isReviewed || matchedPairIds.has(pair.pairId)) return

    if (selectedRightId !== null) {
      evaluatePair(pair.pairId, selectedRightId)
      return
    }

    setMismatchFlash(null)
    setSelectedLeftId((prev) => (prev === pair.pairId ? null : pair.pairId))
  }

  const handleRightClick = (pairId: string) => {
    if (isReviewed || matchedPairIds.has(pairId)) return

    if (selectedLeftId !== null) {
      evaluatePair(selectedLeftId, pairId)
      return
    }

    setMismatchFlash(null)
    setSelectedRightId((prev) => (prev === pairId ? null : pairId))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            Đã nối {matchedPairIds.size} / {pairs.length} cặp
          </Badge>
          {mismatchedPairIds.size > 0 && (
            <Badge variant="destructive">
              {mismatchedPairIds.size} mục từng nối nhầm
            </Badge>
          )}
        </div>
        {!isReviewed && (
          <span className="text-xs text-muted-foreground">
            Chọn 1 mục cột trái và 1 mục cột phải để kiểm tra ngay.
          </span>
        )}
      </div>

      {mismatchFlash && (
        <Alert variant="destructive">
          <XCircleIcon />
          <AlertTitle>Nối chưa khớp!</AlertTitle>
          <AlertDescription>
            「{mismatchFlash.leftLabel}」không tương ứng với &ldquo;
            {mismatchFlash.rightLabel}&rdquo;. Hãy thử chọn lại cặp đúng.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2.5">
          <span className="text-xs font-medium text-muted-foreground">
            Cột trái · Mặt chữ
          </span>
          {pairs.map((pair, idx) => {
            const isMatched = matchedPairIds.has(pair.pairId)
            const isSelected = selectedLeftId === pair.pairId
            const isFlashingWrong = mismatchFlash?.leftPairId === pair.pairId

            return (
              <Button
                key={pair.pairId}
                type="button"
                variant="outline"
                disabled={isMatched || isReviewed}
                onClick={() => handleLeftClick(pair)}
                className={cn(
                  "h-auto min-h-14 w-full justify-between gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal transition-colors",
                  isMatched &&
                    "border-emerald-500 bg-emerald-500/10 text-foreground opacity-100",
                  isFlashingWrong &&
                    "border-destructive bg-destructive/10 text-destructive",
                  isSelected &&
                    !isMatched &&
                    !isFlashingWrong &&
                    "border-primary bg-primary/10 text-foreground ring-2 ring-primary/30"
                )}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold",
                      isMatched &&
                        "border-emerald-500 bg-emerald-500 text-white",
                      isFlashingWrong &&
                        "border-destructive bg-destructive text-white",
                      isSelected &&
                        !isMatched &&
                        !isFlashingWrong &&
                        "border-primary bg-primary text-primary-foreground"
                    )}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-xl font-semibold">
                    {pair.leftLabel}
                  </span>
                </span>
                {isMatched && (
                  <CheckCircle2Icon className="text-emerald-600 dark:text-emerald-400" />
                )}
                {isFlashingWrong && (
                  <XCircleIcon className="text-destructive" />
                )}
              </Button>
            )
          })}
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="text-xs font-medium text-muted-foreground">
            Cột phải · Hán Việt &amp; Nghĩa
          </span>
          {rightChoices.map((choice, idx) => {
            const isMatched = matchedPairIds.has(choice.pairId)
            const isSelected = selectedRightId === choice.pairId
            const isFlashingWrong = mismatchFlash?.rightPairId === choice.pairId
            const letter = RIGHT_LETTERS[idx] ?? String(idx + 1)

            return (
              <Button
                key={`${choice.pairId}-${idx}`}
                type="button"
                variant="outline"
                disabled={isMatched || isReviewed}
                onClick={() => handleRightClick(choice.pairId)}
                className={cn(
                  "h-auto min-h-14 w-full justify-between gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal transition-colors",
                  isMatched &&
                    "border-emerald-500 bg-emerald-500/10 text-foreground opacity-100",
                  isFlashingWrong &&
                    "border-destructive bg-destructive/10 text-destructive",
                  isSelected &&
                    !isMatched &&
                    !isFlashingWrong &&
                    "border-primary bg-primary/10 text-foreground ring-2 ring-primary/30"
                )}
              >
                <span className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold",
                      isMatched &&
                        "border-emerald-500 bg-emerald-500 text-white",
                      isFlashingWrong &&
                        "border-destructive bg-destructive text-white",
                      isSelected &&
                        !isMatched &&
                        !isFlashingWrong &&
                        "border-primary bg-primary text-primary-foreground"
                    )}
                  >
                    {letter}
                  </span>
                  <span className="text-sm font-medium leading-snug">
                    {choice.label}
                  </span>
                </span>
                {isMatched && (
                  <CheckCircle2Icon className="text-emerald-600 dark:text-emerald-400" />
                )}
                {isFlashingWrong && (
                  <XCircleIcon className="text-destructive" />
                )}
              </Button>
            )
          })}
        </div>
      </div>

      {isReviewed && (
        <>
          <Separator />
          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">
              Giải thích 4 cặp đã nối
            </span>
            {pairs.map((pair) => {
              const hadMistake = mismatchedPairIds.has(pair.pairId)
              return (
                <div
                  key={pair.pairId}
                  className={cn(
                    "flex flex-col gap-1 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed",
                    hadMistake
                      ? "border-destructive/40 bg-destructive/5 text-foreground"
                      : "border-emerald-500/40 bg-emerald-500/10 text-foreground"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {pair.leftLabel} → {pair.rightLabel}
                    </span>
                    <Badge variant={hadMistake ? "destructive" : "secondary"}>
                      {hadMistake ? "Từng nối nhầm" : "Khớp ngay"}
                    </Badge>
                  </div>
                  <span className="text-muted-foreground">{pair.rationale}</span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
