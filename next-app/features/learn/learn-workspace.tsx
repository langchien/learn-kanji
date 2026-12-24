'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import {
  type UpdatedKanjiInlineData,
  setKanjiGroupLearned,
  toggleKanjiLearned,
} from '@/lib/learn/actions'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { getBulkLearnedActionState } from '@/lib/learn/bulk-learned'
import type { LearnCompoundItem, LearnPageData, LearnTabKey } from '@/lib/learn/types'

import { CompoundInlineEditDialog } from './compound-inline-edit-dialog'
import { KanjiInlineEditDialog } from './inline-edit-dialogs'
import { KanjiDetailPanel } from './kanji-detail-panel'
import { KanjiGrid } from './kanji-grid'
import { HanVietRecallDialog, LearnProgressHeader } from './learn-filter-bar'
import {
  type LearnGroup,
  LearnGroupSidebar,
  findGroupForKanji,
  getGroupLabel,
  getGroupsByTab,
  resolveEffectiveKanji,
  resolveInitialSelection,
} from './learn-group-sidebar'

export interface LearnWorkspaceProps {
  data: LearnPageData
  initialTab?: LearnTabKey
  initialGroupId?: string
  initialKanjiId?: string
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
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
  const initial = resolveInitialSelection(data, initialTab, initialGroupId, initialKanjiId)
  const [activeTab, setActiveTab] = React.useState<LearnTabKey>(initial.tab)
  const [selectedGroupByTab, setSelectedGroupByTab] = React.useState<Record<LearnTabKey, string>>({
    lesson: initial.tab === 'lesson' ? initial.groupId : (data.lessons[0]?.id ?? ''),
    radical: initial.tab === 'radical' ? initial.groupId : (data.radicals[0]?.id ?? ''),
    topic: initial.tab === 'topic' ? initial.groupId : (data.topics[0]?.id ?? ''),
  })
  const [selectedKanjiId, setSelectedKanjiId] = React.useState(initial.kanjiId)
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
  }>({ compound: null, open: false, session: 0 })
  const [searchQuery, setSearchQuery] = React.useState('')
  const deferredQuery = React.useDeferredValue(searchQuery)
  const isSearchStale = searchQuery !== deferredQuery

  const getEffectiveKanji = React.useCallback(
    (id: string) => resolveEffectiveKanji(id, data.kanjisById, kanjiOverrides, compoundOverrides),
    [data.kanjisById, kanjiOverrides, compoundOverrides]
  )
  const isKanjiLearned = React.useCallback(
    (id: string) => learnedOverrides[id] ?? data.kanjisById[id]?.isLearned ?? false,
    [learnedOverrides, data.kanjisById]
  )
  const getGroupLearnedCount = React.useCallback(
    (ids: string[]) => ids.reduce((acc, id) => acc + (isKanjiLearned(id) ? 1 : 0), 0),
    [isKanjiLearned]
  )
  const totalLearnedCount = React.useMemo(
    () => getGroupLearnedCount(Object.keys(data.kanjisById)),
    [getGroupLearnedCount, data.kanjisById]
  )

  const activeGroups = getGroupsByTab(data, activeTab)
  const activeGroup =
    activeGroups.find((g) => g.id === selectedGroupByTab[activeTab]) ?? activeGroups[0] ?? null
  const activeKanjiIds = React.useMemo(() => activeGroup?.kanjiIds ?? [], [activeGroup])
  const searchableKanjis = React.useMemo(
    () =>
      Object.values(data.kanjisById).map((k) => {
        const ko = kanjiOverrides[k.id]
        const hanViet = ko ? ko.hanViet : k.hanViet
        const meaningVi = ko ? ko.meaningVi : k.meaningVi
        return {
          id: k.id,
          character: k.character.toLowerCase(),
          hanVietNorm: normalizeSearchText(hanViet),
          meaningNorm: normalizeSearchText(meaningVi),
        }
      }),
    [data.kanjisById, kanjiOverrides]
  )
  const normalizedDeferredQuery = normalizeSearchText(deferredQuery)
  const isSearchActive = normalizedDeferredQuery.length > 0
  const displayedKanjiIds = React.useMemo(() => {
    const rawTrimmed = deferredQuery.trim().toLowerCase()
    if (!rawTrimmed && !normalizedDeferredQuery) {
      return activeKanjiIds
    }
    return searchableKanjis
      .filter(
        (entry) =>
          (rawTrimmed.length > 0 && entry.character.includes(rawTrimmed)) ||
          (normalizedDeferredQuery.length > 0 &&
            (entry.hanVietNorm.includes(normalizedDeferredQuery) ||
              entry.meaningNorm.includes(normalizedDeferredQuery)))
      )
      .map((entry) => entry.id)
  }, [activeKanjiIds, deferredQuery, normalizedDeferredQuery, searchableKanjis])
  const resolvedKanjiId = activeKanjiIds.includes(selectedKanjiId)
    ? selectedKanjiId
    : selectedKanjiId &&
        data.kanjisById[selectedKanjiId] &&
        findGroupForKanji(data, activeTab, activeGroup, selectedKanjiId) === null
      ? selectedKanjiId
      : (activeKanjiIds[0] ?? '')
  const selectedKanji = resolvedKanjiId ? getEffectiveKanji(resolvedKanjiId) : undefined
  const isSelectedKanjiLearned = selectedKanji ? isKanjiLearned(selectedKanji.id) : false
  const bulkLearnedState = getBulkLearnedActionState(activeKanjiIds, isKanjiLearned)
  const activeGroupLabel = getGroupLabel(activeGroup, activeTab)
  const activeLearnedCount = getGroupLearnedCount(displayedKanjiIds)
  const quizHref = activeGroup
    ? `/quiz?source=${activeTab}&id=${encodeURIComponent(activeGroup.id)}`
    : '/quiz'
  const printHref = activeGroup
    ? `/learn/print?tab=${activeTab}&group=${encodeURIComponent(activeGroup.id)}`
    : '/learn/print'

  const selectGroupAndKanji = (tab: LearnTabKey, group: LearnGroup, preferredKanjiId?: string) => {
    setActiveTab(tab)
    setSelectedGroupByTab((prev) => ({ ...prev, [tab]: group.id }))
    setSelectedKanjiId(
      preferredKanjiId ??
        (group.kanjiIds.includes(resolvedKanjiId) ? resolvedKanjiId : (group.kanjiIds[0] ?? ''))
    )
  }

  const handleTabChange = (nextTabValue: unknown) => {
    if (nextTabValue !== 'lesson' && nextTabValue !== 'radical' && nextTabValue !== 'topic') return
    const nextGroups = getGroupsByTab(data, nextTabValue)
    if (nextGroups.length === 0) return setActiveTab(nextTabValue)
    const target =
      (resolvedKanjiId
        ? nextGroups.find((g) => g.kanjiIds.includes(resolvedKanjiId))
        : undefined) ??
      nextGroups.find((g) => g.id === selectedGroupByTab[nextTabValue]) ??
      nextGroups[0]
    if (target) selectGroupAndKanji(nextTabValue, target)
  }

  const handleSelectGroup = (tab: LearnTabKey, groupId: string) => {
    const target = getGroupsByTab(data, tab).find((g) => g.id === groupId)
    if (target) selectGroupAndKanji(tab, target)
  }

  const handleJumpToKanji = (targetKanjiId: string) => {
    if (!data.kanjisById[targetKanjiId]) return
    const match = findGroupForKanji(data, activeTab, activeGroup, targetKanjiId)
    if (match) return selectGroupAndKanji(match.tab, match.group, targetKanjiId)
    setSelectedKanjiId(targetKanjiId)
  }

  const handleToggleLearned = () => {
    if (!selectedKanji) return
    const nextLearned = !isSelectedKanjiLearned
    const { id: kanjiId, character } = selectedKanji
    setLearnedOverrides((prev) => ({ ...prev, [kanjiId]: nextLearned }))
    setPendingAction('single')
    startTransition(async () => {
      try {
        const result = await toggleKanjiLearned(kanjiId, nextLearned)
        if (!result.ok) {
          setLearnedOverrides((prev) => ({ ...prev, [kanjiId]: !nextLearned }))
          return void toast.error(result.error ?? 'Cập nhật thất bại.')
        }
        toast.success(
          nextLearned
            ? `Đã đánh dấu "${character}" là đã học.`
            : `Đã chuyển "${character}" về trạng thái chưa học.`
        )
        router.refresh()
      } finally {
        setPendingAction(null)
      }
    })
  }

  const applyBulkLearnedUpdate = (
    targetIds: string[],
    targetLearned: boolean,
    options: { groupLabel: string; isUndo?: boolean }
  ) => {
    if (targetIds.length === 0) return
    const snapshot = Object.fromEntries(targetIds.map((id) => [id, learnedOverrides[id]]))
    setLearnedOverrides((prev) => ({
      ...prev,
      ...Object.fromEntries(targetIds.map((id) => [id, targetLearned])),
    }))
    setPendingAction('bulk')
    startTransition(async () => {
      try {
        const result = await setKanjiGroupLearned(targetIds, targetLearned)
        if (!result.ok) {
          setLearnedOverrides((prev) => {
            const next = { ...prev }
            for (const id of targetIds) {
              if (snapshot[id] === undefined) delete next[id]
              else next[id] = snapshot[id]
            }
            return next
          })
          return void toast.error(result.error ?? 'Cập nhật hàng loạt thất bại.')
        }
        router.refresh()
        if (options.isUndo)
          return void toast.success(
            `Đã hoàn tác trạng thái học cho ${targetIds.length} chữ trong ${options.groupLabel}.`
          )
        const msg = targetLearned
          ? `Đã đánh dấu đã học ${targetIds.length} chữ trong ${options.groupLabel}.`
          : `Đã bỏ đánh dấu đã học ${targetIds.length} chữ trong ${options.groupLabel}.`
        toast.success(msg, {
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
    if (bulkLearnedState.changedKanjiIds.length > 0) {
      applyBulkLearnedUpdate(bulkLearnedState.changedKanjiIds, bulkLearnedState.nextLearned, {
        groupLabel: activeGroupLabel,
      })
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
      <Card className="lg:sticky lg:top-20">
        <LearnProgressHeader totalLearnedCount={totalLearnedCount} totalKanjis={data.totalKanjis} />
        <CardContent className="flex flex-col gap-4">
          <LearnGroupSidebar
            activeTab={activeTab}
            activeGroupId={activeGroup?.id ?? null}
            lessons={data.lessons}
            lessonFolders={data.lessonFolders}
            radicals={data.radicals}
            topics={data.topics}
            getGroupLearnedCount={getGroupLearnedCount}
            isKanjiLearned={isKanjiLearned}
            onTabChange={handleTabChange}
            onSelectGroup={handleSelectGroup}
          />
          <Separator />
          <KanjiGrid
            activeTab={activeTab}
            hasActiveGroup={Boolean(activeGroup)}
            activeKanjiIds={displayedKanjiIds}
            activeLearnedCount={activeLearnedCount}
            resolvedKanjiId={resolvedKanjiId}
            printHref={printHref}
            isAllLearned={bulkLearnedState.isAllLearned}
            isPending={isPending}
            pendingAction={pendingAction}
            searchQuery={searchQuery}
            isSearchActive={isSearchActive}
            isSearchStale={isSearchStale}
            getEffectiveKanji={getEffectiveKanji}
            isKanjiLearned={isKanjiLearned}
            onSearchQueryChange={setSearchQuery}
            onToggleGroupLearned={handleToggleGroupLearned}
            onOpenHanVietRecall={() => setIsHanVietRecallOpen(true)}
            onSelectKanji={(id) =>
              isSearchActive ? handleJumpToKanji(id) : setSelectedKanjiId(id)
            }
          />
        </CardContent>
      </Card>
      <KanjiDetailPanel
        selectedKanji={selectedKanji}
        isSelectedKanjiLearned={isSelectedKanjiLearned}
        activeTab={activeTab}
        hasActiveGroupWithKanjis={Boolean(activeGroup && activeKanjiIds.length > 0)}
        quizHref={quizHref}
        printHref={printHref}
        isPending={isPending}
        pendingAction={pendingAction}
        onToggleLearned={handleToggleLearned}
        onOpenKanjiEdit={() => {
          setKanjiEditSession((prev) => prev + 1)
          setIsKanjiEditOpen(true)
        }}
        onJumpToKanji={handleJumpToKanji}
        onEditCompound={(compound) =>
          setCompoundEditState((prev) => ({ compound, open: true, session: prev.session + 1 }))
        }
      />
      <HanVietRecallDialog
        open={isHanVietRecallOpen}
        onOpenChange={setIsHanVietRecallOpen}
        activeGroupLabel={activeGroupLabel}
        kanjiIds={activeKanjiIds}
        getEffectiveKanji={getEffectiveKanji}
      />
      {selectedKanji && (
        <KanjiInlineEditDialog
          key={`kanji-edit-${selectedKanji.id}-${kanjiEditSession}`}
          kanji={selectedKanji}
          open={isKanjiEditOpen}
          onOpenChange={setIsKanjiEditOpen}
          onSaved={(updated) => setKanjiOverrides((prev) => ({ ...prev, [updated.id]: updated }))}
        />
      )}
      {compoundEditState.compound && (
        <CompoundInlineEditDialog
          key={`compound-edit-${compoundEditState.compound.id}-${compoundEditState.session}`}
          compound={compoundEditState.compound}
          open={compoundEditState.open}
          onOpenChange={(nextOpen) => setCompoundEditState((prev) => ({ ...prev, open: nextOpen }))}
          onSaved={(updated) =>
            setCompoundOverrides((prev) => ({ ...prev, [updated.id]: updated }))
          }
        />
      )}
    </div>
  )
}
