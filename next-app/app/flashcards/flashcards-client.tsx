"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircleIcon,
  BookOpenIcon,
  CalendarClockIcon,
  LayersIcon,
  PlayIcon,
  SparklesIcon,
} from "lucide-react"
import { toast } from "sonner"

import { loadFlashcardDeck, type FlashcardDeckMode } from "@/app/flashcards/actions"
import { FlashcardPlayer } from "@/components/flashcard/flashcard-player"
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
import { Checkbox } from "@/components/ui/checkbox"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field"
import { Kbd } from "@/components/ui/kbd"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { FlashcardItem, FlashcardStats } from "@/lib/flashcard/types"
import {
  filterQuizScope,
  type QuizWorkspaceData,
  type ScopeFilterParams,
} from "@/lib/quiz/scope"

type FlashcardScope = "all" | "lessons" | "radical" | "topic"

const LIMIT_OPTIONS = [
  { value: "10", label: "10 thẻ" },
  { value: "20", label: "20 thẻ" },
  { value: "50", label: "50 thẻ" },
  { value: "0", label: "Không giới hạn" },
] as const

type LimitValue = (typeof LIMIT_OPTIONS)[number]["value"]

type DeckConfig = {
  mode: FlashcardDeckMode
  scope: ScopeFilterParams
  limit: number | null
  scopeTitle: string
}

type ActiveSession = {
  cards: FlashcardItem[]
  mode: FlashcardDeckMode
  title: string
  subtitle: string
  sessionKey: number
}

/** Phần tử mà phím Enter đã có hành vi riêng (kích hoạt nút, chọn mục…). */
const ENTER_INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  "[contenteditable='']",
  "[contenteditable='true']",
  "[role='button']",
  "[role='combobox']",
  "[role='listbox']",
  "[role='option']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='switch']",
  "[role='menuitem']",
  "[role='dialog']",
  "[role='alertdialog']",
].join(",")

/** Phần tử đang nhận ký tự gõ (không được chiếm phím chữ cái). */
const TYPING_SELECTOR = [
  "input",
  "textarea",
  "select",
  "[contenteditable='']",
  "[contenteditable='true']",
  "[role='combobox']",
  "[role='listbox']",
  "[role='option']",
  "[role='menu']",
  "[role='menuitem']",
  "[role='dialog']",
  "[role='alertdialog']",
].join(",")

function shouldLetTargetHandleEnter(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  // Toggle đã được chọn (aria-pressed="true"): cho phép Enter = Bắt đầu luôn
  // thay vì bỏ chọn mục vừa chọn. Toggle chưa chọn vẫn dùng Enter để chọn.
  const toggle = target.closest("[data-slot='toggle']")
  if (toggle) {
    return toggle.getAttribute("aria-pressed") !== "true"
  }
  return target.closest(ENTER_INTERACTIVE_SELECTOR) !== null
}

function matchesClosest(target: EventTarget | null, selector: string) {
  return target instanceof Element && target.closest(selector) !== null
}

export function FlashcardsClient({
  stats,
  workspace,
}: {
  stats: FlashcardStats
  workspace: QuizWorkspaceData
}) {
  const router = useRouter()
  const startButtonRef = React.useRef<HTMLButtonElement>(null)
  const lastConfigRef = React.useRef<DeckConfig | null>(null)
  const restoreFocusRef = React.useRef(false)

  const [mode, setMode] = React.useState<FlashcardDeckMode>("due")
  const [scope, setScope] = React.useState<FlashcardScope>("all")
  const [selectedLessonIds, setSelectedLessonIds] = React.useState<string[]>(
    () => (workspace.lessons[0] ? [workspace.lessons[0].id] : [])
  )
  const [selectedRadicalId, setSelectedRadicalId] = React.useState<string>(
    () => workspace.radicals[0]?.id ?? ""
  )
  const [selectedTopicId, setSelectedTopicId] = React.useState<string>(
    () => workspace.topics[0]?.id ?? ""
  )
  const [limit, setLimit] = React.useState<LimitValue>("20")

  const [session, setSession] = React.useState<ActiveSession | null>(null)
  const [emptyResult, setEmptyResult] = React.useState<{
    configKey: string
    config: DeckConfig
  } | null>(null)
  const [isLoading, startLoading] = React.useTransition()

  const scopeParams = React.useMemo<ScopeFilterParams>(
    () => ({
      source: scope,
      lessonIds: selectedLessonIds,
      radicalId: selectedRadicalId,
      topicId: selectedTopicId,
    }),
    [scope, selectedLessonIds, selectedRadicalId, selectedTopicId]
  )

  const currentConfigKey = React.useMemo(
    () =>
      JSON.stringify({
        mode,
        source: scope,
        lessons: [...selectedLessonIds].sort(),
        radicalId: selectedRadicalId,
        topicId: selectedTopicId,
        limit,
      }),
    [mode, scope, selectedLessonIds, selectedRadicalId, selectedTopicId, limit]
  )
  const activeEmptyConfig =
    emptyResult?.configKey === currentConfigKey ? emptyResult.config : null

  const scopedData = React.useMemo(
    () => filterQuizScope(workspace.kanjis, workspace.compounds, scopeParams),
    [workspace.kanjis, workspace.compounds, scopeParams]
  )
  const scopedTotal = scopedData.kanjis.length + scopedData.compounds.length

  const selectedRadical = workspace.radicals.find(
    (r) => r.id === selectedRadicalId
  )
  const selectedTopic = workspace.topics.find((t) => t.id === selectedTopicId)

  const scopeTitle = React.useMemo(() => {
    if (scope === "all") return "Toàn bộ chữ đã học"
    if (scope === "lessons") {
      const codes = workspace.lessons
        .filter((l) => selectedLessonIds.includes(l.id))
        .map((l) => l.code)
      return codes.length > 0 ? `Bài ${codes.join(", ")}` : "Theo bài học"
    }
    if (scope === "radical" && selectedRadical) {
      return `Bộ ${selectedRadical.symbol} (${selectedRadical.nameVi})`
    }
    if (scope === "topic" && selectedTopic) {
      return `Chủ đề: ${selectedTopic.name}`
    }
    return "Phạm vi đã chọn"
  }, [scope, workspace.lessons, selectedLessonIds, selectedRadical, selectedTopic])

  const limitNumber = limit === "0" ? null : Number.parseInt(limit, 10)
  const dueTotal = stats.dueCount + stats.newCount
  const noDueAnywhere = mode === "due" && dueTotal === 0
  const canStart = scopedTotal > 0 && !noDueAnywhere && !isLoading

  const toggleLessonSelection = (lessonId: string, checked: boolean) => {
    setSelectedLessonIds((prev) => {
      if (checked) {
        return prev.includes(lessonId) ? prev : [...prev, lessonId]
      }
      return prev.filter((id) => id !== lessonId)
    })
  }

  const runDeck = React.useCallback(
    (config: DeckConfig, configKey: string) => {
      startLoading(async () => {
        const result = await loadFlashcardDeck({
          scope: config.scope,
          mode: config.mode,
          limit: config.limit,
        })
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        lastConfigRef.current = config
        if (result.cards.length === 0) {
          setSession(null)
          setEmptyResult({ configKey, config })
          restoreFocusRef.current = true
          router.refresh()
          return
        }
        setEmptyResult(null)
        setSession({
          cards: result.cards,
          mode: config.mode,
          title: `Flashcard · ${config.mode === "due" ? "Đến hạn (SRS)" : "Tất cả"} · ${config.scopeTitle}`,
          subtitle:
            config.mode === "due"
              ? `${result.cards.length} thẻ đến hạn hoặc thẻ mới`
              : `${result.cards.length} thẻ trong phạm vi đã chọn`,
          sessionKey: Date.now(),
        })
      })
    },
    [router]
  )

  const startSession = React.useCallback(() => {
    if (!canStart) return
    runDeck(
      {
        mode,
        scope: scopeParams,
        limit: limitNumber,
        scopeTitle,
      },
      currentConfigKey
    )
  }, [canStart, runDeck, mode, scopeParams, limitNumber, scopeTitle, currentConfigKey])

  const restartSameConfig = React.useCallback(() => {
    const config = lastConfigRef.current
    if (config) runDeck(config, currentConfigKey)
  }, [runDeck, currentConfigKey])

  const switchToAllMode = React.useCallback(() => {
    restoreFocusRef.current = true
    setMode("all")
  }, [])

  const exitSession = React.useCallback(() => {
    setSession(null)
    restoreFocusRef.current = true
    // Cập nhật lại số thẻ đến hạn sau khi chấm.
    router.refresh()
  }, [router])

  // Quay về màn cấu hình hoặc đổi từ trạng thái rỗng sang "Tất cả": trả focus về nút Bắt đầu.
  React.useEffect(() => {
    if (session || !restoreFocusRef.current) return
    restoreFocusRef.current = false
    startButtonRef.current?.focus()
  }, [session, emptyResult, mode])

  // Phím tắt của màn cấu hình (chỉ khi chưa vào phiên lật thẻ).
  React.useEffect(() => {
    if (session) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.key === "Enter") {
        if (event.shiftKey) return
        if (shouldLetTargetHandleEnter(event.target)) return
        event.preventDefault()
        startSession()
        return
      }

      if (event.shiftKey) return
      if (matchesClosest(event.target, TYPING_SELECTOR)) return
      const key = event.key.toLowerCase()
      if (key === "d") {
        event.preventDefault()
        setMode("due")
      } else if (key === "a") {
        event.preventDefault()
        setMode("all")
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [session, startSession])

  if (workspace.kanjis.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Flashcard lặp lại ngắt quãng</CardTitle>
          <CardDescription>
            Thẻ được lấy từ các chữ Hán đã đánh dấu Đã học và từ ghép chứa ít
            nhất một chữ đã học.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có chữ Hán nào được đánh dấu Đã học</EmptyTitle>
              <EmptyDescription>
                Hãy vào mục Học chữ mới để học và đánh dấu Đã học cho các chữ
                Hán trước khi lật thẻ.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button render={<Link href="/learn" />} nativeButton={false}>
                <BookOpenIcon data-icon="inline-start" />
                Đi tới Học chữ mới
              </Button>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    )
  }

  if (session) {
    return (
      <FlashcardPlayer
        key={session.sessionKey}
        cards={session.cards}
        title={session.title}
        subtitle={session.subtitle}
        onRestartNewRound={restartSameConfig}
        restartLabel={
          session.mode === "due"
            ? "Tải lượt thẻ đến hạn mới"
            : "Tạo vòng lật thẻ mới"
        }
        onExit={exitSession}
        exitLabel="Quay lại cấu hình Flashcard"
      />
    )
  }

  const emptyDue = noDueAnywhere || activeEmptyConfig?.mode === "due"

  return (
    <Card>
      <CardHeader>
        <CardTitle>Flashcard lặp lại ngắt quãng</CardTitle>
        <CardDescription>
          Lật thẻ, tự chấm Quên / Khó / Được / Dễ; lịch ôn kế tiếp được tính
          theo SRS (SM-2) và lưu lại cho lần sau.
        </CardDescription>
        <CardAction className="flex flex-wrap justify-end gap-2">
          <Badge variant={stats.dueCount > 0 ? "default" : "secondary"}>
            {stats.dueCount} đến hạn
          </Badge>
          <Badge variant="outline">{stats.newCount} thẻ mới</Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <FieldGroup>
          <Field>
            <FieldLabel id="flashcard-mode-label">
              Chế độ
              <span className="ml-auto hidden items-center gap-1 text-xs font-normal text-muted-foreground sm:inline-flex">
                <Kbd>D</Kbd> Đến hạn · <Kbd>A</Kbd> Tất cả
              </span>
            </FieldLabel>
            <ToggleGroup
              aria-labelledby="flashcard-mode-label"
              value={[mode]}
              onValueChange={(values) => {
                const next = values[0]
                if (next === "due" || next === "all") setMode(next)
              }}
              variant="outline"
              className="flex-wrap"
            >
              <ToggleGroupItem value="due" aria-keyshortcuts="D">
                <CalendarClockIcon />
                Đến hạn (SRS) · {dueTotal}
              </ToggleGroupItem>
              <ToggleGroupItem value="all" aria-keyshortcuts="A">
                <LayersIcon />
                Tất cả · {stats.learnedTotal}
              </ToggleGroupItem>
            </ToggleGroup>
            <FieldDescription>
              {mode === "due"
                ? `Thẻ đã tới lịch ôn (${stats.dueCount}) cùng thẻ chưa từng ôn (${stats.newCount}) trong toàn bộ kho đã học.`
                : "Ôn mọi thẻ trong phạm vi, kể cả thẻ chưa tới hạn; kết quả chấm vẫn cập nhật lịch SRS."}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel id="flashcard-scope-label">Phạm vi</FieldLabel>
            <ToggleGroup
              aria-labelledby="flashcard-scope-label"
              value={[scope]}
              onValueChange={(values) => {
                const next = values[0] as FlashcardScope | undefined
                if (next) setScope(next)
              }}
              variant="outline"
              className="flex-wrap"
            >
              <ToggleGroupItem value="all">Toàn bộ đã học</ToggleGroupItem>
              <ToggleGroupItem value="lessons">
                Một hoặc nhiều bài học
              </ToggleGroupItem>
              <ToggleGroupItem value="radical">Theo bộ thủ</ToggleGroupItem>
              <ToggleGroupItem value="topic">Theo chủ đề</ToggleGroupItem>
            </ToggleGroup>
          </Field>

          {scope === "lessons" && (
            <FieldSet>
              <FieldLegend variant="label">
                Chọn 1 hoặc nhiều bài học
              </FieldLegend>
              <FieldGroup className="grid gap-3 md:grid-cols-2">
                {workspace.lessons.map((lesson) => (
                  <FieldLabel key={lesson.id}>
                    <Field orientation="horizontal">
                      <Checkbox
                        checked={selectedLessonIds.includes(lesson.id)}
                        onCheckedChange={(val) =>
                          toggleLessonSelection(lesson.id, Boolean(val))
                        }
                      />
                      <FieldContent>
                        <FieldTitle>
                          {lesson.code} — {lesson.title}
                        </FieldTitle>
                        <FieldDescription>
                          {lesson.kanjiCount} chữ đã học
                        </FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </FieldGroup>
            </FieldSet>
          )}

          {scope === "radical" && (
            <Field>
              <FieldLabel>Chọn bộ thủ (đã gộp biến thể về bộ gốc)</FieldLabel>
              <Select
                value={selectedRadicalId}
                onValueChange={(val) => {
                  if (val) setSelectedRadicalId(val)
                }}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue>
                    {() =>
                      selectedRadical
                        ? `${selectedRadical.symbol} · Bộ ${selectedRadical.nameVi} (${selectedRadical.meaningVi}) — ${selectedRadical.kanjiCount} chữ đã học`
                        : "Chọn bộ thủ..."
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {workspace.radicals.map((rad) => (
                      <SelectItem key={rad.id} value={rad.id}>
                        {rad.symbol} · Bộ {rad.nameVi} ({rad.meaningVi}) —{" "}
                        {rad.kanjiCount} chữ đã học
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}

          {scope === "topic" && (
            <Field>
              <FieldLabel>Chọn chủ đề</FieldLabel>
              <Select
                value={selectedTopicId}
                onValueChange={(val) => {
                  if (val) setSelectedTopicId(val)
                }}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue>
                    {() =>
                      selectedTopic
                        ? `${selectedTopic.name} (${selectedTopic.kanjiCount} chữ đã học)`
                        : "Chọn chủ đề..."
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {workspace.topics.map((topic) => (
                      <SelectItem key={topic.id} value={topic.id}>
                        {topic.name} ({topic.kanjiCount} chữ đã học)
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}

          <Field>
            <FieldLabel id="flashcard-limit-label">Số thẻ tối đa</FieldLabel>
            <ToggleGroup
              aria-labelledby="flashcard-limit-label"
              value={[limit]}
              onValueChange={(values) => {
                const next = values[0] as LimitValue | undefined
                if (next) setLimit(next)
              }}
              variant="outline"
              className="flex-wrap"
            >
              {LIMIT_OPTIONS.map((opt) => (
                <ToggleGroupItem key={opt.value} value={opt.value}>
                  {opt.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Field>
        </FieldGroup>

        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Trong phạm vi đang chọn có:</span>
          <Badge variant="secondary">{scopedData.kanjis.length} chữ đã học</Badge>
          <Badge variant="secondary">
            {scopedData.compounds.length} từ ghép liên kết
          </Badge>
        </div>

        {scopedTotal === 0 && (
          <Alert>
            <AlertCircleIcon />
            <AlertTitle>Phạm vi đang chọn chưa có thẻ nào</AlertTitle>
            <AlertDescription>
              Hãy chọn thêm bài học, đổi bộ thủ/chủ đề hoặc chọn “Toàn bộ đã
              học”.
            </AlertDescription>
          </Alert>
        )}

        {scopedTotal > 0 && (emptyDue || activeEmptyConfig) && (
          <Empty className="border p-8" aria-live="polite">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SparklesIcon />
              </EmptyMedia>
              <EmptyTitle>
                {emptyDue
                  ? "Không có thẻ nào đến hạn"
                  : "Không có thẻ nào phù hợp"}
              </EmptyTitle>
              <EmptyDescription>
                {emptyDue
                  ? noDueAnywhere
                    ? "Bạn đã ôn xong mọi thẻ tới hạn. Có thể ôn lại “Tất cả” hoặc học thêm chữ mới để có thẻ mới."
                    : "Phạm vi này hiện không có thẻ đến hạn hay thẻ mới. Thử ôn “Tất cả” hoặc đổi phạm vi."
                  : "Không tìm thấy thẻ trong phạm vi này. Hãy đổi phạm vi hoặc học thêm chữ mới."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center">
              {mode === "due" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={switchToAllMode}
                  aria-keyshortcuts="A"
                >
                  <LayersIcon data-icon="inline-start" />
                  Ôn “Tất cả”
                  <Kbd>A</Kbd>
                </Button>
              )}
              <Button
                variant="outline"
                render={<Link href="/learn" />}
                nativeButton={false}
              >
                <BookOpenIcon data-icon="inline-start" />
                Học chữ mới
              </Button>
            </EmptyContent>
          </Empty>
        )}

        <Separator />

        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          Trong phiên lật thẻ: <Kbd>Space</Kbd> lật thẻ · <Kbd>1</Kbd>–
          <Kbd>4</Kbd> chấm · <Kbd>←</Kbd>/<Kbd>→</Kbd> xem lại · <Kbd>Z</Kbd>{" "}
          hoàn tác · <Kbd>?</Kbd> bảng phím tắt.
        </p>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
        <span className="text-xs text-muted-foreground">
          {mode === "due"
            ? `Tối đa ${limitNumber ?? "không giới hạn"} thẻ đến hạn/mới.`
            : `Tối đa ${limitNumber ? Math.min(limitNumber, scopedTotal) : scopedTotal} / ${scopedTotal} thẻ, xáo trộn ngẫu nhiên.`}
        </span>
        <Button
          ref={startButtonRef}
          type="button"
          disabled={!canStart}
          onClick={startSession}
          aria-keyshortcuts="Enter"
        >
          {isLoading ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <PlayIcon data-icon="inline-start" />
          )}
          {isLoading ? "Đang tải thẻ…" : "Bắt đầu"}
          <Kbd className="bg-primary-foreground/20 text-primary-foreground">
            Enter
          </Kbd>
        </Button>
      </CardFooter>
    </Card>
  )
}
