"use client"

import * as React from "react"
import Link from "next/link"
import {
  BookmarkXIcon,
  CheckCircle2Icon,
  EyeIcon,
  LayersIcon,
  RotateCcwIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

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
import type { ScopedCompoundItem, ScopedKanjiItem } from "@/lib/quiz/scope"

export type FlashcardItem =
  | {
      key: string
      itemType: "KANJI"
      kanji: ScopedKanjiItem
    }
  | {
      key: string
      itemType: "COMPOUND"
      compound: ScopedCompoundItem
    }

interface FlashcardOutcome {
  card: FlashcardItem
  remembered: boolean
}

export interface FlashcardPlayerProps {
  cards: FlashcardItem[]
  title?: string
  subtitle?: string
  onRestartNewRound?: () => void
  onExit?: () => void
}

export function FlashcardPlayer({
  cards,
  title = "Ôn bài · Lật thẻ (Flashcard)",
  subtitle,
  onRestartNewRound,
  onExit,
}: FlashcardPlayerProps) {
  const [prevCards, setPrevCards] = React.useState<FlashcardItem[]>(cards)
  const [activeCards, setActiveCards] = React.useState<FlashcardItem[]>(cards)
  const [isRetryRound, setIsRetryRound] = React.useState(false)
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [isFlipped, setIsFlipped] = React.useState(false)
  const [outcomes, setOutcomes] = React.useState<FlashcardOutcome[]>([])
  const [isFinished, setIsFinished] = React.useState(false)

  const recordedKeysRef = React.useRef<Set<string>>(new Set())

  if (cards !== prevCards) {
    setPrevCards(cards)
    setActiveCards(cards)
    setIsRetryRound(false)
    setCurrentIndex(0)
    setIsFlipped(false)
    setOutcomes([])
    setIsFinished(false)
  }

  if (activeCards.length === 0) {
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
                Hãy mở rộng phạm vi ôn tập hoặc đánh dấu thêm chữ Đã học ở mục
                Học chữ mới.
              </EmptyDescription>
            </EmptyHeader>
            {onExit && (
              <EmptyContent>
                <Button variant="outline" onClick={onExit}>
                  Quay lại cấu hình
                </Button>
              </EmptyContent>
            )}
          </Empty>
        </CardContent>
      </Card>
    )
  }

  const totalCount = activeCards.length
  const currentCard = activeCards[currentIndex]

  const syncForgottenMistake = async (card: FlashcardItem) => {
    if (isRetryRound) return
    if (recordedKeysRef.current.has(card.key)) return
    recordedKeysRef.current.add(card.key)

    try {
      if (card.itemType === "KANJI") {
        await recordMistake({
          itemType: "KANJI",
          kanjiId: card.kanji.id,
        })
      } else {
        await recordMistake({
          itemType: "COMPOUND",
          compoundId: card.compound.id,
        })
      }
    } catch {
      toast.error("Không thể cập nhật Sổ từ sai cho thẻ này.")
    }
  }

  const handleGrade = (remembered: boolean) => {
    const card = currentCard
    setOutcomes((prev) => [...prev, { card, remembered }])

    if (!remembered) {
      void syncForgottenMistake(card)
    }

    if (currentIndex + 1 >= totalCount) {
      setIsFinished(true)
      return
    }

    setCurrentIndex((prev) => prev + 1)
    setIsFlipped(false)
  }

  const handleRetryForgotten = () => {
    const forgotten = outcomes
      .filter((o) => !o.remembered)
      .map((o) => o.card)
    if (forgotten.length === 0) return

    setActiveCards(forgotten)
    setIsRetryRound(true)
    setCurrentIndex(0)
    setIsFlipped(false)
    setOutcomes([])
    setIsFinished(false)
  }

  if (isFinished) {
    const rememberedCount = outcomes.filter((o) => o.remembered).length
    const forgottenItems = outcomes.filter((o) => !o.remembered)

    return (
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">Tổng kết Lật thẻ</Badge>
              {isRetryRound && (
                <Badge variant="outline">
                  Lượt ôn lại thẻ quên · Không cộng dồn Sổ từ sai
                </Badge>
              )}
            </div>
            <CardTitle className="text-xl">{title}</CardTitle>
            {subtitle && <CardDescription>{subtitle}</CardDescription>}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <span className="text-xs font-medium text-muted-foreground">
                  Đã nhớ
                </span>
                <span className="text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {rememberedCount} / {totalCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  Tự đánh giá nhớ mặt chữ và nghĩa
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-2xl border border-destructive/30 bg-destructive/10 p-4">
                <span className="text-xs font-medium text-muted-foreground">
                  Chưa nhớ (Quên)
                </span>
                <span className="text-2xl font-semibold text-destructive tabular-nums">
                  {forgottenItems.length} / {totalCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  {isRetryRound
                    ? "Không cộng dồn trong lượt ôn lại"
                    : "Đã tự động ghi nhận vào Sổ từ sai"}
                </span>
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex flex-wrap gap-3 border-t">
            {forgottenItems.length > 0 && (
              <Button onClick={handleRetryForgotten}>
                <RotateCcwIcon data-icon="inline-start" />
                Ôn lại các thẻ vừa quên ({forgottenItems.length})
              </Button>
            )}
            {onRestartNewRound && (
              <Button variant="outline" onClick={onRestartNewRound}>
                Xáo trộn &amp; ôn lượt mới
              </Button>
            )}
            {onExit && (
              <Button variant="ghost" onClick={onExit}>
                Đổi cấu hình ôn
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

        {forgottenItems.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Các thẻ bạn vừa đánh dấu Quên</CardTitle>
              <CardDescription>
                Xem nhanh lại âm Hán Việt, nghĩa và chiết tự trước khi ôn lại.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {forgottenItems.map(({ card }) => (
                <div
                  key={card.key}
                  className="flex flex-col gap-2 rounded-2xl border p-4"
                >
                  {card.itemType === "KANJI" ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-3xl font-semibold">
                          {card.kanji.character}
                        </span>
                        <Badge variant="secondary">{card.kanji.hanViet}</Badge>
                      </div>
                      <p className="text-sm font-medium">
                        {card.kanji.meaningVi}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {card.kanji.mnemonic}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-2xl font-semibold">
                          {card.compound.word}
                        </span>
                        <Badge variant="secondary">
                          {card.compound.hanViet}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium">
                        {card.compound.meaningVi}
                      </p>
                      {card.compound.note && (
                        <p className="text-xs text-muted-foreground">
                          {card.compound.note}
                        </p>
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
            <AlertTitle>Tuyệt vời! Bạn nhớ toàn bộ thẻ trong lượt này</AlertTitle>
            <AlertDescription>
              Bạn có thể chuyển sang chế độ Trắc nghiệm hoặc chọn phạm vi mới để
              tiếp tục ôn tập.
            </AlertDescription>
          </Alert>
        )}
      </div>
    )
  }

  const progressValue =
    ((currentIndex + (isFlipped ? 0.5 : 0)) / totalCount) * 100

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            {currentCard.itemType === "KANJI" ? "Chữ Hán" : "Từ ghép"}
          </Badge>
          {isRetryRound && (
            <Badge variant="outline">
              Ôn lại thẻ quên · Không cộng dồn Sổ từ sai
            </Badge>
          )}
        </div>
        <CardTitle>{title}</CardTitle>
        {subtitle && <CardDescription>{subtitle}</CardDescription>}
        {onExit && (
          <CardAction>
            <Button variant="ghost" size="sm" onClick={onExit}>
              Đổi cấu hình
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <Progress value={progressValue}>
          <ProgressLabel>
            Thẻ {currentIndex + 1} / {totalCount}
          </ProgressLabel>
          <ProgressValue>
            {() => `${Math.round(((currentIndex + 1) / totalCount) * 100)}%`}
          </ProgressValue>
        </Progress>

        <Separator />

        <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-3xl border bg-muted/30 p-8 text-center">
          <span className="text-6xl font-semibold tracking-wide">
            {currentCard.itemType === "KANJI"
              ? currentCard.kanji.character
              : currentCard.compound.word}
          </span>

          {!isFlipped ? (
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm text-muted-foreground">
                Tự nhớ âm Hán Việt và nghĩa tiếng Việt rồi bấm Lật thẻ để kiểm
                tra.
              </p>
              <Button
                type="button"
                size="lg"
                onClick={() => setIsFlipped(true)}
              >
                <EyeIcon data-icon="inline-start" />
                Lật thẻ
              </Button>
            </div>
          ) : currentCard.itemType === "KANJI" ? (
            <div className="flex w-full max-w-xl flex-col gap-3 rounded-2xl border bg-card p-5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge>{currentCard.kanji.hanViet}</Badge>
                <div className="flex flex-wrap gap-1.5">
                  {currentCard.kanji.radicals.map((rad) => (
                    <Badge
                      key={rad.radicalId}
                      variant={rad.isPrimary ? "secondary" : "outline"}
                    >
                      {rad.symbol} · {rad.nameVi} ({rad.meaningVi})
                      {rad.isPrimary ? " · Chính" : ""}
                    </Badge>
                  ))}
                </div>
              </div>
              <p className="text-base font-semibold">
                Nghĩa: {currentCard.kanji.meaningVi}
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Chiết tự: {currentCard.kanji.mnemonic}
              </p>
            </div>
          ) : (
            <div className="flex w-full max-w-xl flex-col gap-3 rounded-2xl border bg-card p-5 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{currentCard.compound.hanViet}</Badge>
                <Badge variant="outline">Từ ghép</Badge>
              </div>
              <p className="text-base font-semibold">
                Nghĩa: {currentCard.compound.meaningVi}
              </p>
              {currentCard.compound.note && (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Giải thích: {currentCard.compound.note}
                </p>
              )}
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
        {!isFlipped ? (
          <span className="text-xs text-muted-foreground">
            Lật thẻ để tự chấm Nhớ hoặc Quên.
          </span>
        ) : (
          <>
            <span className="text-xs text-muted-foreground">
              Chọn Quên ở lượt đầu sẽ tự động thêm vào Sổ từ sai.
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="destructive"
                onClick={() => handleGrade(false)}
              >
                <XCircleIcon data-icon="inline-start" />
                Quên
              </Button>
              <Button type="button" onClick={() => handleGrade(true)}>
                <CheckCircle2Icon data-icon="inline-start" />
                Nhớ
              </Button>
            </div>
          </>
        )}
      </CardFooter>
    </Card>
  )
}
