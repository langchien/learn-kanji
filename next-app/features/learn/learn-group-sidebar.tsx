'use client'

import * as React from 'react'
import { ChevronsDownUpIcon, ChevronsUpDownIcon, FolderCogIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import type { UpdatedKanjiInlineData } from '@/lib/learn/actions'
import type {
  LearnCompoundItem,
  LearnKanjiDetail,
  LearnLessonGroup,
  LearnPageData,
  LearnRadicalGroup,
  LearnTabKey,
  LearnTopicGroup,
} from '@/lib/learn/types'
import type { LessonFolderRecord } from '@/lib/lesson-folders/tree'

import { LearnFilterTabsList } from './learn-filter-bar'
import { LessonFolderManagerDialog } from './lesson-folder-manager-dialog'
import { type FolderExpandSignal, LessonFolderTree } from './lesson-folder-tree'

export type LearnGroup = LearnLessonGroup | LearnRadicalGroup | LearnTopicGroup

export function getGroupsByTab(data: LearnPageData, tab: LearnTabKey): LearnGroup[] {
  if (tab === 'lesson') return data.lessons
  if (tab === 'radical') return data.radicals
  return data.topics
}

export function resolveInitialSelection(
  data: LearnPageData,
  initialTab?: LearnTabKey,
  initialGroupId?: string,
  initialKanjiId?: string
): { tab: LearnTabKey; groupId: string; kanjiId: string } {
  let tab: LearnTabKey = initialTab ?? 'lesson'
  if (getGroupsByTab(data, tab).length === 0) {
    tab = data.lessons.length > 0 ? 'lesson' : data.radicals.length > 0 ? 'radical' : 'topic'
  }
  const groups = getGroupsByTab(data, tab)
  let group =
    (initialGroupId ? groups.find((g) => g.id === initialGroupId) : undefined) ?? groups[0]
  if (initialKanjiId && data.kanjisById[initialKanjiId]) {
    group = groups.find((g) => g.kanjiIds.includes(initialKanjiId)) ?? group
    return { tab, groupId: group?.id ?? '', kanjiId: initialKanjiId }
  }
  return { tab, groupId: group?.id ?? '', kanjiId: group?.kanjiIds[0] ?? '' }
}

export function getGroupLabel(activeGroup: LearnGroup | null, activeTab: LearnTabKey): string {
  if (!activeGroup) return 'nhóm này'
  if (activeTab === 'lesson' && 'code' in activeGroup) return `bài ${activeGroup.code}`
  if (activeTab === 'radical' && 'symbol' in activeGroup) return `nhóm bộ ${activeGroup.symbol}`
  return 'name' in activeGroup ? `chủ đề "${activeGroup.name}"` : 'nhóm này'
}

export function findGroupForKanji(
  data: LearnPageData,
  activeTab: LearnTabKey,
  activeGroup: LearnGroup | null,
  targetKanjiId: string
): { tab: LearnTabKey; group: LearnGroup } | null {
  if (activeGroup?.kanjiIds.includes(targetKanjiId)) {
    return { tab: activeTab, group: activeGroup }
  }
  const tabs: LearnTabKey[] = [activeTab, 'lesson', 'radical', 'topic']
  for (const tab of tabs) {
    const match = getGroupsByTab(data, tab).find((g) => g.kanjiIds.includes(targetKanjiId))
    if (match) return { tab, group: match }
  }
  return null
}

export function resolveEffectiveKanji(
  kanjiId: string,
  kanjisById: Record<string, LearnKanjiDetail>,
  kanjiOverrides: Record<string, UpdatedKanjiInlineData>,
  compoundOverrides: Record<string, LearnCompoundItem>
): LearnKanjiDetail | undefined {
  const base = kanjisById[kanjiId]
  if (!base) return undefined
  const ko = kanjiOverrides[kanjiId]
  const similarKanjis = (ko ? ko.similarKanjis : base.similarKanjis).map((sim) => {
    const target = sim.id ? kanjiOverrides[sim.id] : undefined
    return target ? { ...sim, hanViet: target.hanViet, meaningVi: target.meaningVi } : sim
  })
  const compounds = base.compounds.map((cmp) => compoundOverrides[cmp.id] ?? cmp)
  return {
    ...base,
    ...(ko ? { hanViet: ko.hanViet, meaningVi: ko.meaningVi, mnemonic: ko.mnemonic } : {}),
    similarKanjis,
    compounds,
  }
}

export interface LearnGroupSidebarProps {
  activeTab: LearnTabKey
  activeGroupId: string | null
  lessons: LearnLessonGroup[]
  lessonFolders: LessonFolderRecord[]
  radicals: LearnRadicalGroup[]
  topics: LearnTopicGroup[]
  getGroupLearnedCount: (kanjiIds: string[]) => number
  isKanjiLearned: (kanjiId: string) => boolean
  onTabChange: (nextTab: unknown) => void
  onSelectGroup: (tab: LearnTabKey, groupId: string) => void
}

function getProgressPercent(learned: number, total: number): number {
  return total > 0 ? Math.round((learned / total) * 100) : 0
}

export function LearnGroupSidebar({
  activeTab,
  activeGroupId,
  lessons,
  lessonFolders,
  radicals,
  topics,
  getGroupLearnedCount,
  isKanjiLearned,
  onTabChange,
  onSelectGroup,
}: LearnGroupSidebarProps) {
  const [isFolderManagerOpen, setIsFolderManagerOpen] = React.useState(false)
  const [expandSignal, setExpandSignal] = React.useState<FolderExpandSignal | null>(null)
  const nextExpandMode: 'expand' | 'collapse' =
    expandSignal?.mode === 'collapse' ? 'expand' : 'collapse'

  const handleToggleExpandAll = () => {
    setExpandSignal((prev) => ({
      version: (prev?.version ?? 0) + 1,
      mode: prev?.mode === 'collapse' ? 'expand' : 'collapse',
    }))
  }

  return (
    <>
      <Tabs value={activeTab} onValueChange={onTabChange}>
        <LearnFilterTabsList />

        <TabsContent value="lesson" className="flex flex-col gap-2 pt-2">
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setIsFolderManagerOpen(true)}
            >
              <FolderCogIcon data-icon="inline-start" />
              Quản lý thư mục
            </Button>

            {lessonFolders.length > 0 && (
              <Button type="button" variant="ghost" size="xs" onClick={handleToggleExpandAll}>
                {nextExpandMode === 'expand' ? (
                  <>
                    <ChevronsUpDownIcon data-icon="inline-start" />
                    Mở rộng tất cả
                  </>
                ) : (
                  <>
                    <ChevronsDownUpIcon data-icon="inline-start" />
                    Thu gọn tất cả
                  </>
                )}
              </Button>
            )}
          </div>

          <ScrollArea className="h-[260px] pr-2">
            <LessonFolderTree
              lessons={lessons}
              lessonFolders={lessonFolders}
              activeGroupId={activeGroupId}
              expandSignal={expandSignal}
              getGroupLearnedCount={getGroupLearnedCount}
              isKanjiLearned={isKanjiLearned}
              onSelectLesson={(lessonId) => onSelectGroup('lesson', lessonId)}
            />
          </ScrollArea>
        </TabsContent>

        <TabsContent value="radical" className="pt-2">
          <ScrollArea className="h-[230px] pr-2">
            <div className="flex flex-col gap-1.5">
              {radicals.map((radical) => {
                const isSelected = activeGroupId === radical.id
                const learned = getGroupLearnedCount(radical.kanjiIds)
                const pct = getProgressPercent(learned, radical.totalCount)
                return (
                  <Button
                    key={radical.id}
                    type="button"
                    variant={isSelected ? 'secondary' : 'ghost'}
                    className="h-auto w-full flex-col items-stretch gap-1.5 px-3 py-2 text-left cv-auto"
                    onClick={() => onSelectGroup('radical', radical.id)}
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
              {topics.map((topic) => {
                const isSelected = activeGroupId === topic.id
                const learned = getGroupLearnedCount(topic.kanjiIds)
                const pct = getProgressPercent(learned, topic.totalCount)
                return (
                  <Button
                    key={topic.id}
                    type="button"
                    variant={isSelected ? 'secondary' : 'ghost'}
                    className="h-auto w-full flex-col items-stretch gap-1.5 px-3 py-2 text-left cv-auto"
                    onClick={() => onSelectGroup('topic', topic.id)}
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

      <LessonFolderManagerDialog
        open={isFolderManagerOpen}
        onOpenChange={setIsFolderManagerOpen}
        lessons={lessons}
        lessonFolders={lessonFolders}
      />
    </>
  )
}
