"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircleIcon,
  BookmarkXIcon,
  CheckCheckIcon,
  CheckIcon,
  ClipboardCheckIcon,
  PlayIcon,
} from "lucide-react"
import { toast } from "sonner"

import { QuizPlayer } from "@/components/quiz-player"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { markMistakesMastered } from "@/lib/mistakes/actions"
import {
  buildQuizEligibilityInput,
  generateDbQuizQuestions,
  getQuizEligibility,
} from "@/lib/quiz/generator"
import type { ScopedCompoundItem, ScopedKanjiItem } from "@/lib/quiz/scope"
import type {
  NormalizedQuizQuestion,
  QuizRadicalCatalogItem,
} from "@/lib/quiz/types"

export interface MistakeBankRowItem {
  id: string
  itemType: "KANJI" | "COMPOUND"
  kanjiId: string | null
  compoundId: string | null
  wrongCount: number
  lastWrongAtMs: number
  lastWrongAtLabel: string
  displaySurface: string
  hanViet: string
  meaningVi: string
}

type TypeFilter = "ALL" | "KANJI" | "COMPOUND"
type SortMode = "MOST_WRONG" | "RECENT"

interface MistakesClientProps {
  initialItems: MistakeBankRowItem[]
  allKanjis: ScopedKanjiItem[]
  allCompounds: ScopedCompoundItem[]
  allRadicals?: QuizRadicalCatalogItem[]
}

export function MistakesClient({
  initialItems,
  allKanjis,
  allCompounds,
  allRadicals,
}: MistakesClientProps) {
  const router = useRouter()
  const [removedIds, setRemovedIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>("ALL")
  const [sortMode, setSortMode] = React.useState<SortMode>("MOST_WRONG")
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [pendingIds, setPendingIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [isBulkPending, setIsBulkPending] = React.useState(false)

  const [drillSession, setDrillSession] = React.useState<{
    questions: NormalizedQuizQuestion[]
    title: string
    subtitle: string
    sessionKey: number
  } | null>(null)

  const items = React.useMemo(
    () => initialItems.filter((item) => !removedIds.has(item.id)),
    [initialItems, removedIds]
  )

  const activeSelectedIds = React.useMemo(() => {
    const validIdSet = new Set(items.map((item) => item.id))
    return selectedIds.filter((id) => validIdSet.has(id))
  }, [items, selectedIds])

  const filteredAndSorted = React.useMemo(() => {
    const filtered = items.filter((item) =>
      typeFilter === "ALL" ? true : item.itemType === typeFilter
    )

    return [...filtered].sort((a, b) => {
      if (sortMode === "MOST_WRONG") {
        if (b.wrongCount !== a.wrongCount) {
          return b.wrongCount - a.wrongCount
        }
        return b.lastWrongAtMs - a.lastWrongAtMs
      }
      if (b.lastWrongAtMs !== a.lastWrongAtMs) {
        return b.lastWrongAtMs - a.lastWrongAtMs
      }
      return b.wrongCount - a.wrongCount
    })
  }, [items, typeFilter, sortMode])

  const visibleIds = React.useMemo(
    () => filteredAndSorted.map((item) => item.id),
    [filteredAndSorted]
  )

  const allVisibleSelected =
    visibleIds.length > 0 &&
    visibleIds.every((id) => activeSelectedIds.includes(id))

  const toggleSelectAllVisible = (checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])))
      return
    }
    const visibleSet = new Set(visibleIds)
    setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)))
  }

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        return prev.includes(id) ? prev : [...prev, id]
      }
      return prev.filter((item) => item !== id)
    })
  }

  const handleMarkMasteredSingle = async (id: string) => {
    setPendingIds((prev) => new Set(prev).add(id))
    try {
      await markMistakesMastered([id])
      setRemovedIds((prev) => new Set(prev).add(id))
      setSelectedIds((prev) => prev.filter((item) => item !== id))
      toast.success("Đã đánh dấu nắm chắc và ẩn khỏi Sổ từ sai.")
      router.refresh()
    } catch {
      toast.error("Không thể cập nhật trạng thái mục này.")
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  const handleMarkMasteredBulk = async () => {
    if (activeSelectedIds.length === 0) return
    const targetIds = [...activeSelectedIds]
    setIsBulkPending(true)
    try {
      await markMistakesMastered(targetIds)
      setRemovedIds((prev) => {
        const next = new Set(prev)
        for (const id of targetIds) next.add(id)
        return next
      })
      setSelectedIds([])
      toast.success(`Đã đánh dấu nắm chắc ${targetIds.length} mục.`)
      router.refresh()
    } catch {
      toast.error("Không thể cập nhật hàng loạt Sổ từ sai.")
    } finally {
      setIsBulkPending(false)
    }
  }

  const buildDrillQuestions = React.useCallback(() => {
    const selectedSet = new Set(activeSelectedIds)
    const selectedRows = items.filter((item) => selectedSet.has(item.id))
    const selectedKanjiIdSet = new Set(
      selectedRows
        .map((r) => r.kanjiId)
        .filter((id): id is string => Boolean(id))
    )
    const selectedCompoundIdSet = new Set(
      selectedRows
        .map((r) => r.compoundId)
        .filter((id): id is string => Boolean(id))
    )

    const targetKanjis = allKanjis.filter((k) => selectedKanjiIdSet.has(k.id))
    const targetCompounds = allCompounds.filter((c) =>
      selectedCompoundIdSet.has(c.id)
    )

    const eligibility = getQuizEligibility(
      buildQuizEligibilityInput({
        scopeKanjis: targetKanjis,
        scopeCompounds: targetCompounds,
        allKanjis,
        allCompounds,
        allRadicals,
        isMistakeDrill: true,
      })
    )

    if (eligibility.availableTypes.length === 0) {
      return {
        questions: [],
        eligibility,
        selectedCount: selectedRows.length,
      }
    }

    const desiredCount = Math.max(
      targetKanjis.length * 3 + targetCompounds.length * 2,
      10
    )

    const questions = generateDbQuizQuestions({
      targetKanjis,
      targetCompounds,
      distractorKanjis: allKanjis,
      distractorCompounds: allCompounds,
      allRadicals,
      enabledTypes: eligibility.availableTypes,
      count: desiredCount,
    })

    return {
      questions,
      eligibility,
      selectedCount: selectedRows.length,
    }
  }, [activeSelectedIds, items, allKanjis, allCompounds, allRadicals])

  const handleStartDrill = () => {
    const built = buildDrillQuestions()
    if (built.questions.length === 0) {
      toast.error(
        "Chưa đủ dữ liệu nền (tối thiểu 4 chữ Hán hoặc 4 từ ghép trong kho) để tạo phương án nhiễu."
      )
      return
    }

    setDrillSession({
      questions: built.questions,
      title: "Luyện tập khắc phục Sổ từ sai",
      subtitle: `Tập trung vào ${built.selectedCount} mục đã chọn (${built.questions.length} câu hỏi)`,
      sessionKey: Date.now(),
    })
  }

  if (drillSession) {
    return (
      <QuizPlayer
        key={drillSession.sessionKey}
        questions={drillSession.questions}
        title={drillSession.title}
        subtitle={drillSession.subtitle}
        onRestartNewQuiz={handleStartDrill}
        restartNewQuizLabel="Luyện lại các mục đã chọn"
        onExit={() => {
          setDrillSession(null)
          router.refresh()
        }}
        exitLabel="Quay lại Sổ từ sai"
      />
    )
  }

  const kanjiMistakeCount = items.filter((i) => i.itemType === "KANJI").length
  const compoundMistakeCount = items.filter(
    (i) => i.itemType === "COMPOUND"
  ).length

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Sổ từ sai</CardTitle>
          <CardDescription>
            Tự động ghi nhận chữ Hán và từ ghép bị trả lời sai ở lần sai đầu
            tiên trong Trắc nghiệm hoặc khi bấm Quên ở Lật thẻ.
          </CardDescription>
          <CardAction>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{items.length} mục đang cần ôn</Badge>
            </div>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {items.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BookmarkXIcon />
                </EmptyMedia>
                <EmptyTitle>Sổ từ sai đang sạch sẽ</EmptyTitle>
                <EmptyDescription>
                  Hiện chưa có chữ Hán hay từ ghép nào ở trạng thái cần khắc
                  phục. Khi bạn làm sai câu hỏi hoặc bấm Quên ở Lật thẻ, mục đó
                  sẽ xuất hiện tại đây.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button render={<Link href="/quiz" />} nativeButton={false}>
                    <ClipboardCheckIcon data-icon="inline-start" />
                    Mở Trắc nghiệm
                  </Button>
                  <Button
                    variant="outline"
                    render={<Link href="/review" />}
                    nativeButton={false}
                  >
                    Mở Ôn bài
                  </Button>
                </div>
              </EmptyContent>
            </Empty>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ToggleGroup
                  value={[typeFilter]}
                  onValueChange={(values) => {
                    const next = values[0] as TypeFilter | undefined
                    if (next) setTypeFilter(next)
                  }}
                  variant="outline"
                  className="flex-wrap"
                >
                  <ToggleGroupItem value="ALL">
                    Tất cả ({items.length})
                  </ToggleGroupItem>
                  <ToggleGroupItem value="KANJI">
                    Chữ đơn ({kanjiMistakeCount})
                  </ToggleGroupItem>
                  <ToggleGroupItem value="COMPOUND">
                    Từ ghép ({compoundMistakeCount})
                  </ToggleGroupItem>
                </ToggleGroup>

                <Select
                  value={sortMode}
                  onValueChange={(val) => {
                    if (val === "MOST_WRONG" || val === "RECENT") {
                      setSortMode(val)
                    }
                  }}
                >
                  <SelectTrigger className="w-56">
                    <SelectValue>
                      {() =>
                        sortMode === "MOST_WRONG"
                          ? "Sắp xếp: Sai nhiều nhất"
                          : "Sắp xếp: Mới sai gần nhất"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="MOST_WRONG">
                        Sai nhiều nhất
                      </SelectItem>
                      <SelectItem value="RECENT">Mới sai gần nhất</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-muted/30 p-3">
                <div className="flex items-center gap-3">
                  <Checkbox
                    checked={allVisibleSelected}
                    onCheckedChange={(checked) =>
                      toggleSelectAllVisible(Boolean(checked))
                    }
                  />
                  <span className="text-sm font-medium">
                    Chọn tất cả ({activeSelectedIds.length} mục đã chọn)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={activeSelectedIds.length === 0 || isBulkPending}
                    onClick={handleStartDrill}
                  >
                    <PlayIcon data-icon="inline-start" />
                    Tạo bài luyện tập từ danh sách đã chọn
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={activeSelectedIds.length === 0 || isBulkPending}
                    onClick={handleMarkMasteredBulk}
                  >
                    {isBulkPending ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <CheckCheckIcon data-icon="inline-start" />
                    )}
                    Đánh dấu đã nắm chắc
                  </Button>
                </div>
              </div>

              {activeSelectedIds.length > 0 &&
                allKanjis.length < 4 &&
                allCompounds.length < 4 && (
                  <Alert>
                    <AlertCircleIcon />
                    <AlertTitle>Chưa đủ dữ liệu tạo phương án nhiễu</AlertTitle>
                    <AlertDescription>
                      Kho hiện có {allKanjis.length} chữ Hán và{" "}
                      {allCompounds.length} từ ghép. Cần tối thiểu 4 chữ Hán
                      hoặc 4 từ ghép trong kho để sinh 4 lựa chọn A/B/C/D.
                    </AlertDescription>
                  </Alert>
                )}

              {filteredAndSorted.length === 0 ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>Không có mục nào khớp bộ lọc</EmptyTitle>
                    <EmptyDescription>
                      Hãy chuyển sang bộ lọc Tất cả hoặc loại còn lại.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={allVisibleSelected}
                          onCheckedChange={(checked) =>
                            toggleSelectAllVisible(Boolean(checked))
                          }
                        />
                      </TableHead>
                      <TableHead>Mặt chữ</TableHead>
                      <TableHead>Loại</TableHead>
                      <TableHead>Âm Hán Việt &amp; Nghĩa</TableHead>
                      <TableHead>Số lần sai</TableHead>
                      <TableHead>Sai gần nhất</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAndSorted.map((row) => {
                      const isChecked = selectedIds.includes(row.id)
                      const isRowPending = pendingIds.has(row.id)

                      return (
                        <TableRow
                          key={row.id}
                          data-state={isChecked ? "selected" : undefined}
                        >
                          <TableCell>
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={(checked) =>
                                toggleRow(row.id, Boolean(checked))
                              }
                            />
                          </TableCell>
                          <TableCell className="text-2xl font-semibold">
                            {row.displaySurface}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                row.itemType === "KANJI"
                                  ? "secondary"
                                  : "outline"
                              }
                            >
                              {row.itemType === "KANJI"
                                ? "Chữ đơn"
                                : "Từ ghép"}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold">
                                {row.hanViet}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {row.meaningVi}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="destructive">
                              {row.wrongCount} lần
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {row.lastWrongAtLabel}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isRowPending || isBulkPending}
                              onClick={() => handleMarkMasteredSingle(row.id)}
                            >
                              {isRowPending ? (
                                <Spinner data-icon="inline-start" />
                              ) : (
                                <CheckIcon data-icon="inline-start" />
                              )}
                              Đánh dấu đã nắm chắc
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
