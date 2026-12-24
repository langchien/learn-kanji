'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookmarkXIcon, ClipboardCheckIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card'
import {
  Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle,
} from '@/components/ui/empty'
import {
  MistakesTableSection,
  type MistakeBankRowItem,
  type MistakeSortMode,
  type MistakeTypeFilter,
} from '@/features/mistakes/mistakes-table-section'
import {
  buildQuizEligibilityInput, getQuizEligibility,
} from '@/features/quiz/generators/eligibility'
import { generateDbQuizQuestions } from '@/features/quiz/generators/generate-db-quiz'
import { QuizPlayer } from '@/features/quiz/player/quiz-player'
import { markMistakesMastered } from '@/lib/mistakes/actions'
import type { ScopedCompoundItem, ScopedKanjiItem } from '@/lib/quiz/scope'
import type { NormalizedQuizQuestion, QuizRadicalCatalogItem } from '@/lib/quiz/types'

export type { MistakeBankRowItem }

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
  const [removedIds, setRemovedIds] = React.useState<Set<string>>(() => new Set())
  const [typeFilter, setTypeFilter] = React.useState<MistakeTypeFilter>('ALL')
  const [sortMode, setSortMode] = React.useState<MistakeSortMode>('MOST_WRONG')
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [pendingIds, setPendingIds] = React.useState<Set<string>>(() => new Set())
  const [isBulkPending, setIsBulkPending] = React.useState(false)
  const [drillSession, setDrillSession] = React.useState<{
    questions: NormalizedQuizQuestion[]; title: string; subtitle: string; sessionKey: number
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
    const filtered = items.filter((item) => typeFilter === 'ALL' || item.itemType === typeFilter)
    return [...filtered].sort((a, b) =>
      sortMode === 'MOST_WRONG'
        ? b.wrongCount - a.wrongCount || b.lastWrongAtMs - a.lastWrongAtMs
        : b.lastWrongAtMs - a.lastWrongAtMs || b.wrongCount - a.wrongCount
    )
  }, [items, typeFilter, sortMode])

  const visibleIds = React.useMemo(() => filteredAndSorted.map((item) => item.id), [filteredAndSorted])
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => activeSelectedIds.includes(id))

  const toggleSelectAllVisible = (checked: boolean) => {
    if (checked) return setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])))
    const visibleSet = new Set(visibleIds)
    setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)))
  }

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
    )
  }

  const handleMarkMasteredSingle = async (id: string) => {
    setPendingIds((prev) => new Set(prev).add(id))
    try {
      await markMistakesMastered([id])
      setRemovedIds((prev) => new Set(prev).add(id))
      setSelectedIds((prev) => prev.filter((item) => item !== id))
      toast.success('Đã đánh dấu nắm chắc và ẩn khỏi Sổ từ sai.')
      router.refresh()
    } catch {
      toast.error('Không thể cập nhật trạng thái mục này.')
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
      toast.error('Không thể cập nhật hàng loạt Sổ từ sai.')
    } finally {
      setIsBulkPending(false)
    }
  }

  const buildDrillQuestions = React.useCallback(() => {
    const selectedSet = new Set(activeSelectedIds)
    const selectedRows = items.filter((item) => selectedSet.has(item.id))
    const selectedKanjiIds = new Set(selectedRows.map((r) => r.kanjiId).filter((id): id is string => Boolean(id)))
    const selectedCompoundIds = new Set(selectedRows.map((r) => r.compoundId).filter((id): id is string => Boolean(id)))
    const targetKanjis = allKanjis.filter((k) => selectedKanjiIds.has(k.id))
    const targetCompounds = allCompounds.filter((c) => selectedCompoundIds.has(c.id))

    const eligibility = getQuizEligibility(
      buildQuizEligibilityInput({
        scopeKanjis: targetKanjis, scopeCompounds: targetCompounds,
        allKanjis, allCompounds, allRadicals, isMistakeDrill: true,
      })
    )
    if (eligibility.availableTypes.length === 0) return { questions: [], selectedCount: selectedRows.length }

    const questions = generateDbQuizQuestions({
      targetKanjis, targetCompounds, distractorKanjis: allKanjis, distractorCompounds: allCompounds,
      allRadicals, enabledTypes: eligibility.availableTypes,
      count: Math.max(targetKanjis.length * 3 + targetCompounds.length * 2, 10),
    })
    return { questions, selectedCount: selectedRows.length }
  }, [activeSelectedIds, items, allKanjis, allCompounds, allRadicals])

  const handleStartDrill = () => {
    const built = buildDrillQuestions()
    if (built.questions.length === 0) {
      toast.error('Chưa đủ dữ liệu nền (tối thiểu 4 chữ Hán hoặc 4 từ ghép trong kho) để tạo phương án nhiễu.')
      return
    }
    setDrillSession({
      questions: built.questions,
      title: 'Luyện tập khắc phục Sổ từ sai',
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
        onExit={() => { setDrillSession(null); router.refresh() }}
        exitLabel="Quay lại Sổ từ sai"
      />
    )
  }

  const kanjiMistakeCount = items.filter((i) => i.itemType === 'KANJI').length
  const compoundMistakeCount = items.filter((i) => i.itemType === 'COMPOUND').length

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Sổ từ sai</CardTitle>
          <CardDescription>
            Tự động ghi nhận chữ Hán và từ ghép bị trả lời sai ở lần sai đầu tiên trong Trắc nghiệm
            hoặc khi bấm Quên ở Lật thẻ.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">{items.length} mục đang cần ôn</Badge>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {items.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon"><BookmarkXIcon /></EmptyMedia>
                <EmptyTitle>Sổ từ sai đang sạch sẽ</EmptyTitle>
                <EmptyDescription>
                  Hiện chưa có chữ Hán hay từ ghép nào ở trạng thái cần khắc phục. Khi bạn làm sai
                  câu hỏi hoặc bấm Quên ở Lật thẻ, mục đó sẽ xuất hiện tại đây.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button render={<Link href="/quiz" />} nativeButton={false}>
                    <ClipboardCheckIcon data-icon="inline-start" />
                    Mở Trắc nghiệm
                  </Button>
                  <Button variant="outline" render={<Link href="/review" />} nativeButton={false}>
                    Mở Ôn bài
                  </Button>
                </div>
              </EmptyContent>
            </Empty>
          ) : (
            <MistakesTableSection
              totalCount={items.length}
              kanjiMistakeCount={kanjiMistakeCount}
              compoundMistakeCount={compoundMistakeCount}
              filteredItems={filteredAndSorted}
              typeFilter={typeFilter}
              onTypeFilterChange={setTypeFilter}
              sortMode={sortMode}
              onSortModeChange={setSortMode}
              selectedIds={selectedIds}
              activeSelectedIds={activeSelectedIds}
              allVisibleSelected={allVisibleSelected}
              onToggleSelectAllVisible={toggleSelectAllVisible}
              onToggleRow={toggleRow}
              pendingIds={pendingIds}
              isBulkPending={isBulkPending}
              allKanjisCount={allKanjis.length}
              allCompoundsCount={allCompounds.length}
              onStartDrill={handleStartDrill}
              onMarkMasteredBulk={handleMarkMasteredBulk}
              onMarkMasteredSingle={handleMarkMasteredSingle}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
