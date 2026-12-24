'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { RowSelectionState } from '@tanstack/react-table'
import { BookmarkXIcon, ClipboardCheckIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import type { MistakeBankRowItem } from '@/features/mistakes/mistakes-columns'
import { MistakesTable } from '@/features/mistakes/mistakes-table'
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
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
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [pendingIds, setPendingIds] = React.useState<Set<string>>(() => new Set())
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

  const { kanjiMistakeCount, compoundMistakeCount } = React.useMemo(() => {
    let kanjiCount = 0
    let compoundCount = 0
    for (const item of items) {
      if (item.itemType === 'KANJI') kanjiCount += 1
      else compoundCount += 1
    }
    return { kanjiMistakeCount: kanjiCount, compoundMistakeCount: compoundCount }
  }, [items])

  const activeSelectedIds = React.useMemo(() => {
    const validIdSet = new Set(items.map((item) => item.id))
    return Object.keys(rowSelection).filter((id) => rowSelection[id] && validIdSet.has(id))
  }, [items, rowSelection])

  const handleMarkMasteredSingle = React.useCallback(
    async (id: string) => {
      setPendingIds((prev) => new Set(prev).add(id))
      try {
        const result = await markMistakesMastered([id])
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        setRemovedIds((prev) => new Set(prev).add(id))
        setRowSelection((prev) => {
          if (!prev[id]) return prev
          const next = { ...prev }
          delete next[id]
          return next
        })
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
    },
    [router]
  )

  const handleMarkMasteredBulk = async () => {
    if (activeSelectedIds.length === 0) return
    const targetIds = [...activeSelectedIds]
    setIsBulkPending(true)
    try {
      const result = await markMistakesMastered(targetIds)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setRemovedIds((prev) => {
        const next = new Set(prev)
        for (const id of targetIds) next.add(id)
        return next
      })
      setRowSelection({})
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
    const selectedKanjiIds = new Set(
      selectedRows.map((r) => r.kanjiId).filter((id): id is string => Boolean(id))
    )
    const selectedCompoundIds = new Set(
      selectedRows.map((r) => r.compoundId).filter((id): id is string => Boolean(id))
    )
    const targetKanjis = allKanjis.filter((k) => selectedKanjiIds.has(k.id))
    const targetCompounds = allCompounds.filter((c) => selectedCompoundIds.has(c.id))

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
    if (eligibility.availableTypes.length === 0)
      return { questions: [], selectedCount: selectedRows.length }

    const questions = generateDbQuizQuestions({
      targetKanjis,
      targetCompounds,
      distractorKanjis: allKanjis,
      distractorCompounds: allCompounds,
      allRadicals,
      enabledTypes: eligibility.availableTypes,
      count: Math.max(targetKanjis.length * 3 + targetCompounds.length * 2, 10),
    })
    return { questions, selectedCount: selectedRows.length }
  }, [activeSelectedIds, items, allKanjis, allCompounds, allRadicals])

  const handleStartDrill = () => {
    const built = buildDrillQuestions()
    if (built.questions.length === 0) {
      toast.error(
        'Chưa đủ dữ liệu nền (tối thiểu 4 chữ Hán hoặc 4 từ ghép trong kho) để tạo phương án nhiễu.'
      )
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
        onExit={() => {
          setDrillSession(null)
          router.refresh()
        }}
        exitLabel="Quay lại Sổ từ sai"
      />
    )
  }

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
                <EmptyMedia variant="icon">
                  <BookmarkXIcon />
                </EmptyMedia>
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
            <MistakesTable
              items={items}
              kanjiMistakeCount={kanjiMistakeCount}
              compoundMistakeCount={compoundMistakeCount}
              rowSelection={rowSelection}
              onRowSelectionChange={setRowSelection}
              activeSelectedCount={activeSelectedIds.length}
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
