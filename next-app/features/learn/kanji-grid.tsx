'use client'

import Link from 'next/link'
import { CheckCheckIcon, Grid2x2Icon, PrinterIcon, RotateCcwIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import type { LearnKanjiDetail, LearnTabKey } from '@/lib/learn/types'
import { cn } from '@/lib/utils'

export interface KanjiGridProps {
  activeTab: LearnTabKey
  hasActiveGroup: boolean
  activeKanjiIds: string[]
  activeLearnedCount: number
  resolvedKanjiId: string
  printHref: string
  isAllLearned: boolean
  isPending: boolean
  pendingAction: 'single' | 'bulk' | null
  getEffectiveKanji: (kanjiId: string) => LearnKanjiDetail | undefined
  isKanjiLearned: (kanjiId: string) => boolean
  onToggleGroupLearned: () => void
  onOpenHanVietRecall: () => void
  onSelectKanji: (kanjiId: string) => void
}

export function KanjiGrid({
  activeTab,
  hasActiveGroup,
  activeKanjiIds,
  activeLearnedCount,
  resolvedKanjiId,
  printHref,
  isAllLearned,
  isPending,
  pendingAction,
  getEffectiveKanji,
  isKanjiLearned,
  onToggleGroupLearned,
  onOpenHanVietRecall,
  onSelectKanji,
}: KanjiGridProps) {
  const bulkLabel = isAllLearned
    ? activeTab === 'lesson'
      ? 'Bỏ đánh dấu cả bài'
      : 'Bỏ đánh dấu cả nhóm'
    : activeTab === 'lesson'
      ? 'Đánh dấu đã học cả bài'
      : 'Đánh dấu đã học cả nhóm'

  return (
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
            variant={isAllLearned ? 'secondary' : 'outline'}
            className="min-w-0 flex-1"
            disabled={isPending}
            onClick={onToggleGroupLearned}
          >
            {isPending && pendingAction === 'bulk' ? (
              <Spinner data-icon="inline-start" />
            ) : isAllLearned ? (
              <RotateCcwIcon data-icon="inline-start" />
            ) : (
              <CheckCheckIcon data-icon="inline-start" />
            )}
            <span className="truncate">{bulkLabel}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            title="Mở lưới Hán Việt 4x4 để tưởng tượng cách viết"
            aria-label="Mở lưới Hán Việt 4x4 để tưởng tượng cách viết"
            onClick={onOpenHanVietRecall}
          >
            <Grid2x2Icon data-icon="inline-start" />
            Hán Việt
          </Button>
        </div>
      )}

      {hasActiveGroup && activeKanjiIds.length > 0 && (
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
              onClick={() => onSelectKanji(k.id)}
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
  )
}
