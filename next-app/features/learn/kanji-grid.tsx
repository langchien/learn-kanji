'use client'

import Link from 'next/link'
import {
  CheckCheckIcon,
  Grid2x2Icon,
  PrinterIcon,
  RotateCcwIcon,
  SearchIcon,
  SearchXIcon,
  XIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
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
  searchQuery: string
  isSearchActive: boolean
  isSearchStale: boolean
  getEffectiveKanji: (kanjiId: string) => LearnKanjiDetail | undefined
  isKanjiLearned: (kanjiId: string) => boolean
  onSearchQueryChange: (value: string) => void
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
  searchQuery,
  isSearchActive,
  isSearchStale,
  getEffectiveKanji,
  isKanjiLearned,
  onSearchQueryChange,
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

  const trimmedQuery = searchQuery.trim()

  return (
    <div className="flex flex-col gap-3">
      <InputGroup>
        <InputGroupAddon align="inline-start">
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="Tìm chữ, Hán Việt, nghĩa..."
          aria-label="Tìm nhanh chữ Kanji"
        />
        {searchQuery.length > 0 && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => onSearchQueryChange('')}
            >
              <XIcon />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {isSearchActive
            ? `Kết quả tìm kiếm (${activeKanjiIds.length})`
            : `Chọn chữ (${activeKanjiIds.length})`}
        </span>
        <Badge variant="outline" className="tabular-nums">
          Đã học {activeLearnedCount}/{activeKanjiIds.length}
        </Badge>
      </div>

      {!isSearchActive && activeKanjiIds.length > 0 && (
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

      {!isSearchActive && hasActiveGroup && activeKanjiIds.length > 0 && (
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

      {activeKanjiIds.length === 0 && isSearchActive ? (
        <Empty
          className={cn(
            'rounded-xl border p-5 transition-opacity',
            isSearchStale && 'opacity-70'
          )}
        >
          <EmptyHeader className="gap-1.5">
            <EmptyMedia variant="icon" className="mb-0 size-9">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle className="text-sm">Không tìm thấy chữ Kanji</EmptyTitle>
            <EmptyDescription className="text-xs">
              {trimmedQuery
                ? `Không có chữ nào khớp với "${trimmedQuery}".`
                : 'Hãy thử từ khóa Hán Việt, nghĩa hoặc ký tự khác.'}
            </EmptyDescription>
          </EmptyHeader>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onSearchQueryChange('')}
          >
            Xóa tìm kiếm
          </Button>
        </Empty>
      ) : (
        <div
          className={cn(
            'grid grid-cols-4 gap-2 transition-opacity',
            isSearchActive && 'max-h-[320px] overflow-y-auto pr-1',
            isSearchStale && 'opacity-70'
          )}
        >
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
                  'cv-auto relative h-auto flex-col gap-0.5 px-1.5 py-2',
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
      )}
    </div>
  )
}
