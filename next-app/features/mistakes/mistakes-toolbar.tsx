'use client'

import type { SortingState } from '@tanstack/react-table'
import { CheckCheckIcon, PlayIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { MistakeSortMode, MistakeTypeFilter } from '@/features/mistakes/mistakes-columns'

export const SORT_OPTIONS: { value: MistakeSortMode; label: string }[] = [
  { value: 'MOST_WRONG', label: 'Sai nhiều nhất' },
  { value: 'RECENT', label: 'Mới sai gần nhất' },
]

export function getSortLabel(sorting: SortingState): string {
  const primary = sorting[0]
  if (!primary) return 'Sắp xếp: Mặc định'
  if (primary.id === 'lastWrongAtMs') {
    return primary.desc ? 'Sắp xếp: Mới sai gần nhất' : 'Sắp xếp: Cũ nhất'
  }
  return primary.desc ? 'Sắp xếp: Sai nhiều nhất' : 'Sắp xếp: Sai ít nhất'
}

export interface MistakesToolbarProps {
  totalCount: number
  kanjiMistakeCount: number
  compoundMistakeCount: number
  typeFilter: MistakeTypeFilter
  onTypeFilterChange: (nextFilter: MistakeTypeFilter) => void
  sorting: SortingState
  sortMode: MistakeSortMode
  onSortModeChange: (mode: MistakeSortMode) => void
  allFilteredSelected: boolean
  onToggleAllFiltered: (checked: boolean) => void
  activeSelectedCount: number
  isBulkPending: boolean
  onStartDrill: () => void
  onMarkMasteredBulk: () => void
}

export function MistakesToolbar({
  totalCount,
  kanjiMistakeCount,
  compoundMistakeCount,
  typeFilter,
  onTypeFilterChange,
  sorting,
  sortMode,
  onSortModeChange,
  allFilteredSelected,
  onToggleAllFiltered,
  activeSelectedCount,
  isBulkPending,
  onStartDrill,
  onMarkMasteredBulk,
}: MistakesToolbarProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          value={[typeFilter]}
          onValueChange={(values) => {
            const next = values[0] as MistakeTypeFilter | undefined
            if (next) onTypeFilterChange(next)
          }}
          variant="outline"
          className="flex-wrap"
        >
          <ToggleGroupItem value="ALL">Tất cả ({totalCount})</ToggleGroupItem>
          <ToggleGroupItem value="KANJI">Chữ đơn ({kanjiMistakeCount})</ToggleGroupItem>
          <ToggleGroupItem value="COMPOUND">Từ ghép ({compoundMistakeCount})</ToggleGroupItem>
        </ToggleGroup>

        <Select
          items={SORT_OPTIONS}
          value={sortMode}
          onValueChange={(val) => {
            if (val === 'MOST_WRONG' || val === 'RECENT') onSortModeChange(val)
          }}
        >
          <SelectTrigger className="w-60" aria-label="Sắp xếp danh sách từ sai">
            <SelectValue>{() => getSortLabel(sorting)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="MOST_WRONG">Sai nhiều nhất</SelectItem>
              <SelectItem value="RECENT">Mới sai gần nhất</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-muted/30 p-3">
        <div className="flex items-center gap-3">
          <Checkbox
            aria-label="Chọn tất cả mục đang lọc"
            checked={allFilteredSelected}
            onCheckedChange={(checked) => onToggleAllFiltered(Boolean(checked))}
          />
          <span className="text-sm font-medium">
            Chọn tất cả ({activeSelectedCount} mục đã chọn)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={activeSelectedCount === 0 || isBulkPending}
            onClick={onStartDrill}
          >
            <PlayIcon data-icon="inline-start" />
            Tạo bài luyện tập từ danh sách đã chọn
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={activeSelectedCount === 0 || isBulkPending}
            onClick={onMarkMasteredBulk}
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
    </>
  )
}
