'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckCheckIcon,
  CheckCircle2Icon,
  CircleIcon,
  ClipboardCheckIcon,
  Grid2x2Icon,
  LayersIcon,
  PencilIcon,
  PrinterIcon,
  RotateCcwIcon,
  ShapesIcon,
  TagIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { KanjiStrokePlayer } from '@/components/kanji-stroke-player'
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
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getBulkLearnedActionState } from '@/lib/learn/bulk-learned'
import type {
  LearnCompoundItem,
  LearnKanjiDetail,
  LearnPageData,
  LearnTabKey,
} from '@/lib/learn/types'
import { cn } from '@/lib/utils'

import { type UpdatedKanjiInlineData, setKanjiGroupLearned, toggleKanjiLearned } from './actions'
import { CompoundInlineEditDialog, KanjiInlineEditDialog } from './inline-edit-dialogs'

export interface LearnWorkspaceProps {
  data: LearnPageData
  initialTab?: LearnTabKey
  initialGroupId?: string
  initialKanjiId?: string
}

function resolveInitialSelection(
  data: LearnPageData,
  initialTab?: LearnTabKey,
  initialGroupId?: string,
  initialKanjiId?: string
): { tab: LearnTabKey; groupId: string; kanjiId: string } {
  const getGroups = (tab: LearnTabKey) => {
    if (tab === 'lesson') return data.lessons
    if (tab === 'radical') return data.radicals
    return data.topics
  }

  let tab: LearnTabKey = initialTab ?? 'lesson'
  if (getGroups(tab).length === 0) {
    if (data.lessons.length > 0) tab = 'lesson'
    else if (data.radicals.length > 0) tab = 'radical'
    else tab = 'topic'
  }

  const groups = getGroups(tab)
  let selectedGroup =
    (initialGroupId ? groups.find((g) => g.id === initialGroupId) : undefined) ?? groups[0]

  if (initialKanjiId && data.kanjisById[initialKanjiId]) {
    const groupWithKanji = groups.find((g) => g.kanjiIds.includes(initialKanjiId))
    if (groupWithKanji) {
      selectedGroup = groupWithKanji
    }
    return {
      tab,
      groupId: selectedGroup?.id ?? '',
      kanjiId: initialKanjiId,
    }
  }

  return {
    tab,
    groupId: selectedGroup?.id ?? '',
    kanjiId: selectedGroup?.kanjiIds[0] ?? '',
  }
}

export function LearnWorkspace({
  data,
  initialTab,
  initialGroupId,
  initialKanjiId,
}: LearnWorkspaceProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()
  const [pendingAction, setPendingAction] = React.useState<'single' | 'bulk' | null>(null)

  const initial = React.useMemo(
    () => resolveInitialSelection(data, initialTab, initialGroupId, initialKanjiId),
    [data, initialTab, initialGroupId, initialKanjiId]
  )

  const [activeTab, setActiveTab] = React.useState<LearnTabKey>(initial.tab)
  const [selectedGroupByTab, setSelectedGroupByTab] = React.useState<Record<LearnTabKey, string>>({
    lesson: initial.tab === 'lesson' ? initial.groupId : (data.lessons[0]?.id ?? ''),
    radical: initial.tab === 'radical' ? initial.groupId : (data.radicals[0]?.id ?? ''),
    topic: initial.tab === 'topic' ? initial.groupId : (data.topics[0]?.id ?? ''),
  })
  const [selectedKanjiId, setSelectedKanjiId] = React.useState<string>(initial.kanjiId)

  const [learnedOverrides, setLearnedOverrides] = React.useState<Record<string, boolean>>({})
  const [kanjiOverrides, setKanjiOverrides] = React.useState<
    Record<string, UpdatedKanjiInlineData>
  >({})
  const [compoundOverrides, setCompoundOverrides] = React.useState<
    Record<string, LearnCompoundItem>
  >({})
  const [isKanjiEditOpen, setIsKanjiEditOpen] = React.useState(false)
  const [isHanVietRecallOpen, setIsHanVietRecallOpen] = React.useState(false)
  const [kanjiEditSession, setKanjiEditSession] = React.useState(0)
  const [compoundEditState, setCompoundEditState] = React.useState<{
    compound: LearnCompoundItem | null
    open: boolean
    session: number
  }>({
    compound: null,
    open: false,
    session: 0,
  })

  const getEffectiveKanji = React.useCallback(
    (kanjiId: string): LearnKanjiDetail | undefined => {
      const base = data.kanjisById[kanjiId]
      if (!base) return undefined

      const kanjiOverride = kanjiOverrides[kanjiId]
      const rawSimilar = kanjiOverride ? kanjiOverride.similarKanjis : base.similarKanjis
      const similarKanjis = rawSimilar.map((sim) => {
        if (!sim.id) return sim
        const targetOverride = kanjiOverrides[sim.id]
        if (!targetOverride) return sim
        return {
          ...sim,
          hanViet: targetOverride.hanViet,
          meaningVi: targetOverride.meaningVi,
        }
      })

      const compounds = base.compounds.map((cmp) => compoundOverrides[cmp.id] ?? cmp)

      return {
        ...base,
        ...(kanjiOverride
          ? {
              hanViet: kanjiOverride.hanViet,
              meaningVi: kanjiOverride.meaningVi,
              mnemonic: kanjiOverride.mnemonic,
            }
          : {}),
        similarKanjis,
        compounds,
      }
    },
    [data.kanjisById, kanjiOverrides, compoundOverrides]
  )

  const isKanjiLearned = React.useCallback(
    (kanjiId: string) => learnedOverrides[kanjiId] ?? data.kanjisById[kanjiId]?.isLearned ?? false,
    [learnedOverrides, data.kanjisById]
  )

  const getGroupLearnedCount = React.useCallback(
    (kanjiIds: string[]) => {
      let count = 0
      for (const id of kanjiIds) {
        if (isKanjiLearned(id)) {
          count += 1
        }
      }
      return count
    },
    [isKanjiLearned]
  )

  const totalLearnedCount = React.useMemo(() => {
    let count = 0
    for (const id of Object.keys(data.kanjisById)) {
      if (isKanjiLearned(id)) {
        count += 1
      }
    }
    return count
  }, [isKanjiLearned, data.kanjisById])

  const activeGroups = React.useMemo(() => {
    if (activeTab === 'lesson') return data.lessons
    if (activeTab === 'radical') return data.radicals
    return data.topics
  }, [activeTab, data.lessons, data.radicals, data.topics])

  const activeGroupId = selectedGroupByTab[activeTab]
  const activeGroup = activeGroups.find((g) => g.id === activeGroupId) ?? activeGroups[0] ?? null

  const activeKanjiIds = React.useMemo(() => activeGroup?.kanjiIds ?? [], [activeGroup])
  const resolvedKanjiId = activeKanjiIds.includes(selectedKanjiId)
    ? selectedKanjiId
    : (activeKanjiIds[0] ?? '')

  const selectedKanji = resolvedKanjiId ? getEffectiveKanji(resolvedKanjiId) : undefined

  const isSelectedKanjiLearned = selectedKanji ? isKanjiLearned(selectedKanji.id) : false

  const handleTabChange = (nextTabValue: unknown) => {
    if (nextTabValue !== 'lesson' && nextTabValue !== 'radical' && nextTabValue !== 'topic') {
      return
    }
    const nextTab: LearnTabKey = nextTabValue
    setActiveTab(nextTab)

    const nextGroups =
      nextTab === 'lesson' ? data.lessons : nextTab === 'radical' ? data.radicals : data.topics

    if (nextGroups.length === 0) return

    const groupContainingCurrent = resolvedKanjiId
      ? nextGroups.find((g) => g.kanjiIds.includes(resolvedKanjiId))
      : undefined

    const currentSavedGroup = nextGroups.find((g) => g.id === selectedGroupByTab[nextTab])
    const targetGroup = groupContainingCurrent ?? currentSavedGroup ?? nextGroups[0]

    if (targetGroup) {
      setSelectedGroupByTab((prev) => ({
        ...prev,
        [nextTab]: targetGroup.id,
      }))
      if (!targetGroup.kanjiIds.includes(resolvedKanjiId)) {
        setSelectedKanjiId(targetGroup.kanjiIds[0] ?? '')
      }
    }
  }

  const handleSelectGroup = (tab: LearnTabKey, groupId: string) => {
    const groups = tab === 'lesson' ? data.lessons : tab === 'radical' ? data.radicals : data.topics
    const targetGroup = groups.find((g) => g.id === groupId)
    if (!targetGroup) return

    setActiveTab(tab)
    setSelectedGroupByTab((prev) => ({
      ...prev,
      [tab]: groupId,
    }))
    if (!targetGroup.kanjiIds.includes(resolvedKanjiId)) {
      setSelectedKanjiId(targetGroup.kanjiIds[0] ?? '')
    }
  }

  const handleJumpToKanji = (targetKanjiId: string) => {
    if (!data.kanjisById[targetKanjiId]) return

    if (activeGroup?.kanjiIds.includes(targetKanjiId)) {
      setSelectedKanjiId(targetKanjiId)
      return
    }

    const inActiveTab = activeGroups.find((g) => g.kanjiIds.includes(targetKanjiId))
    if (inActiveTab) {
      setSelectedGroupByTab((prev) => ({
        ...prev,
        [activeTab]: inActiveTab.id,
      }))
      setSelectedKanjiId(targetKanjiId)
      return
    }

    const fallbackOrder: LearnTabKey[] = ['lesson', 'radical', 'topic']
    for (const tab of fallbackOrder) {
      const groups =
        tab === 'lesson' ? data.lessons : tab === 'radical' ? data.radicals : data.topics
      const match = groups.find((g) => g.kanjiIds.includes(targetKanjiId))
      if (match) {
        setActiveTab(tab)
        setSelectedGroupByTab((prev) => ({
          ...prev,
          [tab]: match.id,
        }))
        setSelectedKanjiId(targetKanjiId)
        return
      }
    }

    setSelectedKanjiId(targetKanjiId)
  }

  const handleToggleLearned = () => {
    if (!selectedKanji) return
    const nextLearned = !isSelectedKanjiLearned
    const kanjiId = selectedKanji.id
    const kanjiChar = selectedKanji.character

    setLearnedOverrides((prev) => ({ ...prev, [kanjiId]: nextLearned }))
    setPendingAction('single')

    startTransition(async () => {
      try {
        const result = await toggleKanjiLearned(kanjiId, nextLearned)
        if (!result.ok) {
          setLearnedOverrides((prev) => ({ ...prev, [kanjiId]: !nextLearned }))
          toast.error(result.error ?? 'Cập nhật thất bại.')
          return
        }

        toast.success(
          nextLearned
            ? `Đã đánh dấu "${kanjiChar}" là đã học.`
            : `Đã chuyển "${kanjiChar}" về trạng thái chưa học.`
        )
        router.refresh()
      } finally {
        setPendingAction(null)
      }
    })
  }

  const bulkLearnedState = React.useMemo(
    () => getBulkLearnedActionState(activeKanjiIds, isKanjiLearned),
    [activeKanjiIds, isKanjiLearned]
  )

  const activeGroupLabel = React.useMemo(() => {
    if (!activeGroup) return 'nhóm này'
    if (activeTab === 'lesson' && 'code' in activeGroup) {
      return `bài ${activeGroup.code}`
    }
    if (activeTab === 'radical' && 'symbol' in activeGroup) {
      return `nhóm bộ ${activeGroup.symbol}`
    }
    if ('name' in activeGroup) {
      return `chủ đề "${activeGroup.name}"`
    }
    return 'nhóm này'
  }, [activeGroup, activeTab])

  const applyBulkLearnedUpdate = (
    targetIds: string[],
    targetLearned: boolean,
    options: { groupLabel: string; isUndo?: boolean }
  ) => {
    if (targetIds.length === 0) return

    const previousSnapshot: Record<string, boolean | undefined> = {}
    for (const id of targetIds) {
      previousSnapshot[id] = learnedOverrides[id]
    }

    setLearnedOverrides((prev) => {
      const next = { ...prev }
      for (const id of targetIds) {
        next[id] = targetLearned
      }
      return next
    })
    setPendingAction('bulk')

    startTransition(async () => {
      try {
        const result = await setKanjiGroupLearned(targetIds, targetLearned)
        if (!result.ok) {
          setLearnedOverrides((prev) => {
            const next = { ...prev }
            for (const id of targetIds) {
              const prevValue = previousSnapshot[id]
              if (prevValue === undefined) {
                delete next[id]
              } else {
                next[id] = prevValue
              }
            }
            return next
          })
          toast.error(result.error ?? 'Cập nhật hàng loạt thất bại.')
          return
        }

        router.refresh()

        if (options.isUndo) {
          toast.success(
            `Đã hoàn tác trạng thái học cho ${targetIds.length} chữ trong ${options.groupLabel}.`
          )
          return
        }

        const successMessage = targetLearned
          ? `Đã đánh dấu đã học ${targetIds.length} chữ trong ${options.groupLabel}.`
          : `Đã bỏ đánh dấu đã học ${targetIds.length} chữ trong ${options.groupLabel}.`

        toast.success(successMessage, {
          action: {
            label: 'Hoàn tác',
            onClick: () =>
              applyBulkLearnedUpdate(targetIds, !targetLearned, {
                groupLabel: options.groupLabel,
                isUndo: true,
              }),
          },
        })
      } finally {
        setPendingAction(null)
      }
    })
  }

  const handleToggleGroupLearned = () => {
    const { changedKanjiIds, nextLearned } = bulkLearnedState
    if (changedKanjiIds.length === 0) return

    applyBulkLearnedUpdate(changedKanjiIds, nextLearned, {
      groupLabel: activeGroupLabel,
    })
  }

  const overallPercent =
    data.totalKanjis > 0 ? Math.round((totalLearnedCount / data.totalKanjis) * 100) : 0

  const activeLearnedCount = getGroupLearnedCount(activeKanjiIds)
  const quizHref = activeGroup
    ? `/quiz?source=${activeTab}&id=${encodeURIComponent(activeGroup.id)}`
    : '/quiz'
  const printHref = activeGroup
    ? `/learn/print?tab=${activeTab}&group=${encodeURIComponent(activeGroup.id)}`
    : '/learn/print'

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
      {/* Cột trái: Bộ lọc 2 chiều & chọn chữ */}
      <Card className="lg:sticky lg:top-20">
        <CardHeader className="gap-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Kho chữ Hán</CardTitle>
            <Badge variant="secondary" className="tabular-nums">
              Đã học {totalLearnedCount}/{data.totalKanjis}
            </Badge>
          </div>
          <Progress value={overallPercent} aria-label="Tiến độ học tổng thể" />
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="lesson">
                <LayersIcon />
                Bài học
              </TabsTrigger>
              <TabsTrigger value="radical">
                <ShapesIcon />
                Bộ thủ
              </TabsTrigger>
              <TabsTrigger value="topic">
                <TagIcon />
                Chủ đề
              </TabsTrigger>
            </TabsList>

            <TabsContent value="lesson" className="pt-2">
              <ScrollArea className="h-[230px] pr-2">
                <div className="flex flex-col gap-1.5">
                  {data.lessons.map((lesson) => {
                    const isSelected = activeGroup?.id === lesson.id
                    const learned = getGroupLearnedCount(lesson.kanjiIds)
                    const pct =
                      lesson.totalCount > 0 ? Math.round((learned / lesson.totalCount) * 100) : 0
                    return (
                      <Button
                        key={lesson.id}
                        type="button"
                        variant={isSelected ? 'secondary' : 'ghost'}
                        className="h-auto w-full flex-col items-stretch gap-1.5 px-3 py-2 text-left"
                        onClick={() => handleSelectGroup('lesson', lesson.id)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <Badge variant="outline">{lesson.code}</Badge>
                            {lesson.jlptLevel && (
                              <span className="text-xs text-muted-foreground">
                                {lesson.jlptLevel}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                            Đã học {learned}/{lesson.totalCount}
                          </span>
                        </div>
                        <span className="truncate text-xs font-medium text-foreground">
                          {lesson.title}
                        </span>
                        <Progress value={pct} className="gap-0" />
                      </Button>
                    )
                  })}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="radical" className="pt-2">
              <ScrollArea className="h-[230px] pr-2">
                <div className="flex flex-col gap-1.5">
                  {data.radicals.map((radical) => {
                    const isSelected = activeGroup?.id === radical.id
                    const learned = getGroupLearnedCount(radical.kanjiIds)
                    const pct =
                      radical.totalCount > 0 ? Math.round((learned / radical.totalCount) * 100) : 0
                    return (
                      <Button
                        key={radical.id}
                        type="button"
                        variant={isSelected ? 'secondary' : 'ghost'}
                        className="h-auto w-full flex-col items-stretch gap-1.5 px-3 py-2 text-left"
                        onClick={() => handleSelectGroup('radical', radical.id)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-background text-base font-semibold">
                              {radical.symbol}
                            </span>
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-xs font-medium">
                                {radical.nameVi} · {radical.meaningVi}
                              </span>
                              {radical.variants.length > 0 && (
                                <span className="truncate text-[11px] text-muted-foreground">
                                  Biến thể: {radical.variants.map((v) => v.symbol).join(', ')}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                            Đã học {learned}/{radical.totalCount}
                          </span>
                        </div>
                        <Progress value={pct} className="gap-0" />
                      </Button>
                    )
                  })}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="topic" className="pt-2">
              <ScrollArea className="h-[230px] pr-2">
                <div className="flex flex-col gap-1.5">
                  {data.topics.map((topic) => {
                    const isSelected = activeGroup?.id === topic.id
                    const learned = getGroupLearnedCount(topic.kanjiIds)
                    const pct =
                      topic.totalCount > 0 ? Math.round((learned / topic.totalCount) * 100) : 0
                    return (
                      <Button
                        key={topic.id}
                        type="button"
                        variant={isSelected ? 'secondary' : 'ghost'}
                        className="h-auto w-full flex-col items-stretch gap-1.5 px-3 py-2 text-left"
                        onClick={() => handleSelectGroup('topic', topic.id)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium">{topic.name}</span>
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                            Đã học {learned}/{topic.totalCount}
                          </span>
                        </div>
                        <Progress value={pct} className="gap-0" />
                      </Button>
                    )
                  })}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>

          <Separator />

          {/* Danh sách chữ trong nhóm đang chọn */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Chọn chữ ({activeKanjiIds.length})
              </span>
              <Badge variant="outline" className="tabular-nums">
                Đã học {activeLearnedCount}/{activeKanjiIds.length}
              </Badge>
            </div>

            {activeKanjiIds.length > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={bulkLearnedState.isAllLearned ? 'secondary' : 'outline'}
                  className="min-w-0 flex-1"
                  disabled={isPending}
                  onClick={handleToggleGroupLearned}
                >
                  {isPending && pendingAction === 'bulk' ? (
                    <Spinner data-icon="inline-start" />
                  ) : bulkLearnedState.isAllLearned ? (
                    <RotateCcwIcon data-icon="inline-start" />
                  ) : (
                    <CheckCheckIcon data-icon="inline-start" />
                  )}
                  <span className="truncate">
                    {bulkLearnedState.isAllLearned
                      ? activeTab === 'lesson'
                        ? 'Bỏ đánh dấu cả bài'
                        : 'Bỏ đánh dấu cả nhóm'
                      : activeTab === 'lesson'
                        ? 'Đánh dấu đã học cả bài'
                        : 'Đánh dấu đã học cả nhóm'}
                  </span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  title="Mở lưới Hán Việt 4x4 để tưởng tượng cách viết"
                  aria-label="Mở lưới Hán Việt 4x4 để tưởng tượng cách viết"
                  onClick={() => setIsHanVietRecallOpen(true)}
                >
                  <Grid2x2Icon data-icon="inline-start" />
                  Hán Việt
                </Button>
              </div>
            )}

            {activeGroup && activeKanjiIds.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                render={<Link href={printHref} />}
                nativeButton={false}
              >
                <PrinterIcon data-icon="inline-start" />
                {activeTab === 'lesson' ? 'In PDF cả bài' : 'In PDF nhóm này'}
              </Button>
            )}

            <div className="grid grid-cols-4 gap-2">
              {activeKanjiIds.map((kanjiId) => {
                const k = getEffectiveKanji(kanjiId)
                if (!k) return null
                const isActive = resolvedKanjiId === k.id
                const isLearned = isKanjiLearned(k.id)
                return (
                  <Button
                    key={k.id}
                    type="button"
                    variant={isActive ? 'default' : 'outline'}
                    className={cn(
                      'relative h-auto flex-col gap-0.5 px-1.5 py-2',
                      !isActive && isLearned && 'border-primary/40 bg-primary/5'
                    )}
                    onClick={() => setSelectedKanjiId(k.id)}
                  >
                    {isLearned && (
                      <span
                        aria-label="Đã học"
                        className={cn(
                          'absolute top-1.5 right-1.5 size-1.5 rounded-full',
                          isActive ? 'bg-primary-foreground' : 'bg-primary'
                        )}
                      />
                    )}
                    <span className="text-xl leading-tight font-medium">{k.character}</span>
                    <span className="max-w-full truncate text-[10px] leading-none tracking-wide uppercase opacity-80">
                      {k.hanViet}
                    </span>
                  </Button>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cột phải: Chi tiết chữ Hán */}
      {selectedKanji ? (
        <div className="flex flex-col gap-4">
          {/* Card 1: Trình phát nét viết + thông tin chính + hành động */}
          <Card>
            <CardContent className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
              <KanjiStrokePlayer character={selectedKanji.character} />

              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isSelectedKanjiLearned ? 'default' : 'outline'}>
                      {isSelectedKanjiLearned ? 'Đã học' : 'Chưa học'}
                    </Badge>
                    {selectedKanji.jlptLevel && (
                      <Badge variant="secondary">{selectedKanji.jlptLevel}</Badge>
                    )}
                    {selectedKanji.lessons.map((lesson) => (
                      <Badge key={lesson.id} variant="outline">
                        {lesson.code}
                      </Badge>
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setKanjiEditSession((prev) => prev + 1)
                      setIsKanjiEditOpen(true)
                    }}
                  >
                    <PencilIcon data-icon="inline-start" />
                    Sửa nhanh
                  </Button>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl border bg-muted/30 text-5xl font-semibold select-none">
                    {selectedKanji.character}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-2xl font-bold tracking-wider uppercase">
                      {selectedKanji.hanViet}
                    </span>
                    <span className="text-base font-medium text-foreground">
                      {selectedKanji.meaningVi}
                    </span>
                  </div>
                </div>

                {selectedKanji.topics.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Chủ đề:</span>
                    {selectedKanji.topics.map((topic) => (
                      <Badge key={topic.id} variant="secondary">
                        {topic.name}
                      </Badge>
                    ))}
                  </div>
                )}

                <Separator />

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant={isSelectedKanjiLearned ? 'secondary' : 'default'}
                    disabled={isPending}
                    onClick={handleToggleLearned}
                  >
                    {isPending && pendingAction === 'single' ? (
                      <Spinner data-icon="inline-start" />
                    ) : isSelectedKanjiLearned ? (
                      <CheckCircle2Icon data-icon="inline-start" />
                    ) : (
                      <CircleIcon data-icon="inline-start" />
                    )}
                    {isSelectedKanjiLearned ? 'Đã học' : 'Đánh dấu đã học'}
                  </Button>

                  <Button variant="outline" render={<Link href={quizHref} />} nativeButton={false}>
                    <ClipboardCheckIcon data-icon="inline-start" />
                    Luyện trắc nghiệm nhóm này
                  </Button>

                  {activeGroup && activeKanjiIds.length > 0 && (
                    <Button
                      variant="outline"
                      render={<Link href={printHref} />}
                      nativeButton={false}
                    >
                      <PrinterIcon data-icon="inline-start" />
                      {activeTab === 'lesson' ? 'In PDF bài này' : 'In PDF nhóm này'}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Bộ thủ & Chiết tự */}
          <Card>
            <CardHeader>
              <CardTitle>Phân tích cấu tạo &amp; Chiết tự</CardTitle>
              <CardDescription>
                Các bộ thủ cấu thành (đánh dấu bộ chính) và câu chuyện ghi nhớ.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-2.5">
                {selectedKanji.radicals.map((rad) => (
                  <div
                    key={rad.radicalId}
                    className="flex items-center gap-3 rounded-2xl border bg-muted/30 px-3.5 py-2.5"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-background text-2xl font-medium">
                      {rad.symbol}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium">
                          {rad.nameVi} — {rad.meaningVi}
                        </span>
                        {rad.isPrimary && <Badge>Bộ thủ chính</Badge>}
                      </div>
                      {rad.variantOf && (
                        <span className="text-xs text-muted-foreground">
                          (biến thể của {rad.variantOf.symbol} · {rad.variantOf.nameVi})
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5 rounded-2xl border bg-muted/40 p-4">
                <div className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <BookOpenIcon className="size-3.5" />
                  <span>Câu chuyện chiết tự</span>
                </div>
                <p className="text-sm leading-relaxed text-foreground">{selectedKanji.mnemonic}</p>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Chữ dễ nhìn nhầm */}
          <Card>
            <CardHeader>
              <CardTitle>Chữ dễ nhìn nhầm</CardTitle>
              <CardDescription>
                So sánh trực tiếp mặt chữ để phân biệt nhanh khi đọc và làm bài.
              </CardDescription>
              <CardAction>
                <Badge variant="outline">{selectedKanji.similarKanjis.length} chữ</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              {selectedKanji.similarKanjis.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Chưa có chữ dễ nhìn nhầm nào được ghi nhận cho chữ này.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {selectedKanji.similarKanjis.map((sim) => {
                    if (sim.existsInDb && sim.id) {
                      const targetId = sim.id
                      return (
                        <Button
                          key={sim.character}
                          type="button"
                          variant="outline"
                          className="h-auto w-full flex-col items-stretch gap-2 rounded-2xl p-3.5 text-left"
                          onClick={() => handleJumpToKanji(targetId)}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-2xl font-normal text-muted-foreground">
                                {selectedKanji.character}
                              </span>
                              <span className="text-xs text-muted-foreground">/</span>
                              <span className="text-3xl font-semibold text-foreground">
                                {sim.character}
                              </span>
                            </div>
                            <Badge variant="secondary">Trong kho</Badge>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-col">
                              <span className="text-xs font-bold tracking-wide uppercase">
                                {sim.hanViet}
                              </span>
                              <span className="truncate text-xs text-muted-foreground">
                                {sim.meaningVi}
                              </span>
                            </div>
                            <ArrowRightIcon />
                          </div>
                        </Button>
                      )
                    }

                    return (
                      <div
                        key={sim.character}
                        className="flex flex-col gap-2 rounded-2xl border border-dashed bg-muted/20 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl font-normal text-muted-foreground">
                              {selectedKanji.character}
                            </span>
                            <span className="text-xs text-muted-foreground">/</span>
                            <span className="text-3xl font-semibold text-foreground">
                              {sim.character}
                            </span>
                          </div>
                          <Badge variant="outline">Chưa có trong kho</Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          Chữ này chưa được import vào kho cá nhân.
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 4: Danh sách từ ghép */}
          <Card>
            <CardHeader>
              <CardTitle>Từ ghép chứa chữ {selectedKanji.character}</CardTitle>
              <CardDescription>
                Các từ ghép liên kết trong kho giúp suy luận nghĩa từ mặt chữ.
              </CardDescription>
              <CardAction>
                <Badge variant="secondary">{selectedKanji.compounds.length} từ ghép</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              {selectedKanji.compounds.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Chưa có từ ghép liên kết với chữ này.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {selectedKanji.compounds.map((compound) => (
                    <div
                      key={compound.id}
                      className="flex flex-col gap-1.5 rounded-2xl border bg-muted/30 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-xl font-semibold tracking-wide">
                            {compound.word}
                          </span>
                          <Badge variant="secondary">{compound.hanViet}</Badge>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() =>
                            setCompoundEditState((prev) => ({
                              compound,
                              open: true,
                              session: prev.session + 1,
                            }))
                          }
                        >
                          <PencilIcon data-icon="inline-start" />
                          Sửa
                        </Button>
                      </div>
                      <span className="text-sm font-medium text-foreground">
                        {compound.meaningVi}
                      </span>
                      {compound.note && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {compound.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Chọn một chữ Hán ở cột bên trái để xem chi tiết nét viết và chiết tự.
          </CardContent>
        </Card>
      )}

      <Dialog open={isHanVietRecallOpen} onOpenChange={setIsHanVietRecallOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Lưới Hán Việt — {activeGroupLabel}</DialogTitle>
            <DialogDescription>
              Chỉ hiển thị âm Hán Việt ({activeKanjiIds.length} chữ) để bạn tự hình dung nét viết
              chữ Hán trong đầu.
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[65vh] grid-cols-4 gap-2.5 overflow-y-auto pr-1">
            {activeKanjiIds.map((kanjiId) => {
              const k = getEffectiveKanji(kanjiId)
              if (!k) return null
              return (
                <div
                  key={k.id}
                  className="flex min-h-18 items-center justify-center rounded-xl border border-border bg-card px-2 py-3 text-center"
                >
                  <span className="text-sm leading-snug font-semibold tracking-wide break-words uppercase">
                    {k.hanViet}
                  </span>
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Đóng</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selectedKanji && (
        <KanjiInlineEditDialog
          key={`kanji-edit-${selectedKanji.id}-${kanjiEditSession}`}
          kanji={selectedKanji}
          open={isKanjiEditOpen}
          onOpenChange={setIsKanjiEditOpen}
          onSaved={(updated) => {
            setKanjiOverrides((prev) => ({
              ...prev,
              [updated.id]: updated,
            }))
          }}
        />
      )}

      {compoundEditState.compound && (
        <CompoundInlineEditDialog
          key={`compound-edit-${compoundEditState.compound.id}-${compoundEditState.session}`}
          compound={compoundEditState.compound}
          open={compoundEditState.open}
          onOpenChange={(nextOpen) => {
            setCompoundEditState((prev) => ({
              ...prev,
              open: nextOpen,
            }))
          }}
          onSaved={(updated) => {
            setCompoundOverrides((prev) => ({
              ...prev,
              [updated.id]: updated,
            }))
          }}
        />
      )}
    </div>
  )
}
