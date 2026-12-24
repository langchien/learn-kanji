'use client'

import { AlertCircleIcon, CheckCheckIcon, CheckIcon, PlayIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export interface MistakeBankRowItem {
  id: string
  itemType: 'KANJI' | 'COMPOUND'
  kanjiId: string | null
  compoundId: string | null
  wrongCount: number
  lastWrongAtMs: number
  lastWrongAtLabel: string
  displaySurface: string
  hanViet: string
  meaningVi: string
}

export type MistakeTypeFilter = 'ALL' | 'KANJI' | 'COMPOUND'
export type MistakeSortMode = 'MOST_WRONG' | 'RECENT'

const SORT_OPTIONS = [
  { value: 'MOST_WRONG', label: 'Sai nhiều nhất' },
  { value: 'RECENT', label: 'Mới sai gần nhất' },
]

export interface MistakesTableSectionProps {
  totalCount: number
  kanjiMistakeCount: number
  compoundMistakeCount: number
  filteredItems: MistakeBankRowItem[]
  typeFilter: MistakeTypeFilter
  onTypeFilterChange: (filter: MistakeTypeFilter) => void
  sortMode: MistakeSortMode
  onSortModeChange: (mode: MistakeSortMode) => void
  selectedIds: string[]
  activeSelectedIds: string[]
  allVisibleSelected: boolean
  onToggleSelectAllVisible: (checked: boolean) => void
  onToggleRow: (id: string, checked: boolean) => void
  pendingIds: Set<string>
  isBulkPending: boolean
  allKanjisCount: number
  allCompoundsCount: number
  onStartDrill: () => void
  onMarkMasteredBulk: () => void
  onMarkMasteredSingle: (id: string) => void
}

export function MistakesTableSection({
  totalCount, kanjiMistakeCount, compoundMistakeCount, filteredItems,
  typeFilter, onTypeFilterChange, sortMode, onSortModeChange,
  selectedIds, activeSelectedIds, allVisibleSelected, onToggleSelectAllVisible, onToggleRow,
  pendingIds, isBulkPending, allKanjisCount, allCompoundsCount,
  onStartDrill, onMarkMasteredBulk, onMarkMasteredSingle,
}: MistakesTableSectionProps) {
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
          <SelectTrigger className="w-56">
            <SelectValue>
              {() =>
                sortMode === 'MOST_WRONG'
                  ? 'Sắp xếp: Sai nhiều nhất'
                  : 'Sắp xếp: Mới sai gần nhất'
              }
            </SelectValue>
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
            checked={allVisibleSelected}
            onCheckedChange={(checked) => onToggleSelectAllVisible(Boolean(checked))}
          />
          <span className="text-sm font-medium">
            Chọn tất cả ({activeSelectedIds.length} mục đã chọn)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={activeSelectedIds.length === 0 || isBulkPending}
            onClick={onStartDrill}
          >
            <PlayIcon data-icon="inline-start" />
            Tạo bài luyện tập từ danh sách đã chọn
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={activeSelectedIds.length === 0 || isBulkPending}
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

      {activeSelectedIds.length > 0 && allKanjisCount < 4 && allCompoundsCount < 4 && (
        <Alert>
          <AlertCircleIcon />
          <AlertTitle>Chưa đủ dữ liệu tạo phương án nhiễu</AlertTitle>
          <AlertDescription>
            Kho hiện có {allKanjisCount} chữ Hán và {allCompoundsCount} từ ghép. Cần tối thiểu 4 chữ
            Hán hoặc 4 từ ghép trong kho để sinh 4 lựa chọn A/B/C/D.
          </AlertDescription>
        </Alert>
      )}

      {filteredItems.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Không có mục nào khớp bộ lọc</EmptyTitle>
            <EmptyDescription>Hãy chuyển sang bộ lọc Tất cả hoặc loại còn lại.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allVisibleSelected}
                  onCheckedChange={(checked) => onToggleSelectAllVisible(Boolean(checked))}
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
            {filteredItems.map((row) => {
              const isChecked = selectedIds.includes(row.id)
              const isRowPending = pendingIds.has(row.id)
              return (
                <TableRow key={row.id} data-state={isChecked ? 'selected' : undefined}>
                  <TableCell>
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={(checked) => onToggleRow(row.id, Boolean(checked))}
                    />
                  </TableCell>
                  <TableCell className="text-2xl font-semibold">{row.displaySurface}</TableCell>
                  <TableCell>
                    <Badge variant={row.itemType === 'KANJI' ? 'secondary' : 'outline'}>
                      {row.itemType === 'KANJI' ? 'Chữ đơn' : 'Từ ghép'}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold">{row.hanViet}</span>
                      <span className="text-xs text-muted-foreground">{row.meaningVi}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="destructive">{row.wrongCount} lần</Badge>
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
                      onClick={() => onMarkMasteredSingle(row.id)}
                    >
                      {isRowPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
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
  )
}
