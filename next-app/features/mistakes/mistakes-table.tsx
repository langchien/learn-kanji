'use client'

import * as React from 'react'
import {
  flexRender,
  useTable,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table'
import { AlertCircleIcon, CheckCheckIcon, PlayIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  createMistakeColumns,
  mistakeTableFeatures,
  type MistakeBankRowItem,
  type MistakeSortMode,
  type MistakeTypeFilter,
} from '@/features/mistakes/mistakes-columns'

const SORT_OPTIONS: { value: MistakeSortMode; label: string }[] = [
  { value: 'MOST_WRONG', label: 'Sai nhiều nhất' },
  { value: 'RECENT', label: 'Mới sai gần nhất' },
]

const HEADER_CLASS_BY_ID: Record<string, string> = {
  select: 'w-10',
  actions: 'text-right',
}

const CELL_CLASS_BY_ID: Record<string, string> = {
  hanViet: 'whitespace-normal',
  actions: 'text-right',
}

const DEFAULT_SORTING: SortingState = [
  { id: 'wrongCount', desc: true },
  { id: 'lastWrongAtMs', desc: true },
]

function getSortLabel(sorting: SortingState): string {
  const primary = sorting[0]
  if (!primary) return 'Sắp xếp: Mặc định'
  if (primary.id === 'lastWrongAtMs') {
    return primary.desc ? 'Sắp xếp: Mới sai gần nhất' : 'Sắp xếp: Cũ nhất'
  }
  return primary.desc ? 'Sắp xếp: Sai nhiều nhất' : 'Sắp xếp: Sai ít nhất'
}

type PaginationToken = number | 'ellipsis-left' | 'ellipsis-right'

function getPaginationTokens(pageIndex: number, pageCount: number): PaginationToken[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, i) => i)
  }

  const tokens: PaginationToken[] = [0]
  const start = Math.max(1, pageIndex - 1)
  const end = Math.min(pageCount - 2, pageIndex + 1)

  if (start > 1) tokens.push('ellipsis-left')
  for (let i = start; i <= end; i += 1) {
    tokens.push(i)
  }
  if (end < pageCount - 2) tokens.push('ellipsis-right')
  tokens.push(pageCount - 1)

  return tokens
}

export interface MistakesTableProps {
  items: MistakeBankRowItem[]
  kanjiMistakeCount: number
  compoundMistakeCount: number
  rowSelection: RowSelectionState
  onRowSelectionChange: OnChangeFn<RowSelectionState>
  activeSelectedCount: number
  pendingIds: Set<string>
  isBulkPending: boolean
  allKanjisCount: number
  allCompoundsCount: number
  onStartDrill: () => void
  onMarkMasteredBulk: () => void
  onMarkMasteredSingle: (id: string) => void
}

export function MistakesTable({
  items,
  kanjiMistakeCount,
  compoundMistakeCount,
  rowSelection,
  onRowSelectionChange,
  activeSelectedCount,
  pendingIds,
  isBulkPending,
  allKanjisCount,
  allCompoundsCount,
  onStartDrill,
  onMarkMasteredBulk,
  onMarkMasteredSingle,
}: MistakesTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>(DEFAULT_SORTING)
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 20,
  })

  const data = React.useMemo(() => items, [items])
  const columns = React.useMemo(
    () =>
      createMistakeColumns({
        pendingIds,
        isBulkPending,
        onMarkMasteredSingle,
      }),
    [pendingIds, isBulkPending, onMarkMasteredSingle]
  )

  const table = useTable({
    features: mistakeTableFeatures,
    data,
    columns,
    getRowId: (row) => row.id,
    state: {
      sorting,
      columnFilters,
      rowSelection,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange,
    onPaginationChange: setPagination,
    enableRowSelection: true,
    enableSortingRemoval: false,
    autoResetPageIndex: true,
  })

  const itemTypeFilterValue = columnFilters.find((filter) => filter.id === 'itemType')?.value
  const typeFilter: MistakeTypeFilter =
    itemTypeFilterValue === 'KANJI' || itemTypeFilterValue === 'COMPOUND'
      ? itemTypeFilterValue
      : 'ALL'

  const handleTypeFilterChange = (nextFilter: MistakeTypeFilter) => {
    setColumnFilters((prev) => {
      const rest = prev.filter((filter) => filter.id !== 'itemType')
      return nextFilter === 'ALL' ? rest : [...rest, { id: 'itemType', value: nextFilter }]
    })
  }

  const sortMode: MistakeSortMode =
    sorting[0]?.id === 'lastWrongAtMs' ? 'RECENT' : 'MOST_WRONG'

  const handleSortModeChange = (mode: MistakeSortMode) => {
    if (mode === 'RECENT') {
      setSorting([
        { id: 'lastWrongAtMs', desc: true },
        { id: 'wrongCount', desc: true },
      ])
      return
    }
    setSorting(DEFAULT_SORTING)
  }

  const filteredRows = table.getFilteredRowModel().rows
  const paginatedRows = table.getRowModel().rows
  const allFilteredSelected =
    filteredRows.length > 0 && filteredRows.every((row) => row.getIsSelected())

  const handleToggleAllFiltered = (checked: boolean) => {
    onRowSelectionChange((prev) => {
      const next = { ...prev }
      for (const row of filteredRows) {
        if (checked) {
          next[row.id] = true
        } else {
          delete next[row.id]
        }
      }
      return next
    })
  }

  const pageIndex = table.state.pagination.pageIndex
  const pageCount = table.getPageCount()
  const canPrevious = table.getCanPreviousPage()
  const canNext = table.getCanNextPage()
  const paginationTokens = pageCount > 1 ? getPaginationTokens(pageIndex, pageCount) : []

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          value={[typeFilter]}
          onValueChange={(values) => {
            const next = values[0] as MistakeTypeFilter | undefined
            if (next) handleTypeFilterChange(next)
          }}
          variant="outline"
          className="flex-wrap"
        >
          <ToggleGroupItem value="ALL">Tất cả ({items.length})</ToggleGroupItem>
          <ToggleGroupItem value="KANJI">Chữ đơn ({kanjiMistakeCount})</ToggleGroupItem>
          <ToggleGroupItem value="COMPOUND">Từ ghép ({compoundMistakeCount})</ToggleGroupItem>
        </ToggleGroup>

        <Select
          items={SORT_OPTIONS}
          value={sortMode}
          onValueChange={(val) => {
            if (val === 'MOST_WRONG' || val === 'RECENT') handleSortModeChange(val)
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
            onCheckedChange={(checked) => handleToggleAllFiltered(Boolean(checked))}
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

      {activeSelectedCount > 0 && allKanjisCount < 4 && allCompoundsCount < 4 && (
        <Alert>
          <AlertCircleIcon />
          <AlertTitle>Chưa đủ dữ liệu tạo phương án nhiễu</AlertTitle>
          <AlertDescription>
            Kho hiện có {allKanjisCount} chữ Hán và {allCompoundsCount} từ ghép. Cần tối thiểu 4 chữ
            Hán hoặc 4 từ ghép trong kho để sinh 4 lựa chọn A/B/C/D.
          </AlertDescription>
        </Alert>
      )}

      {filteredRows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Không có mục nào khớp bộ lọc</EmptyTitle>
            <EmptyDescription>Hãy chuyển sang bộ lọc Tất cả hoặc loại còn lại.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id} className={HEADER_CLASS_BY_ID[header.column.id]}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {paginatedRows.map((row) => (
                <TableRow key={row.id} data-state={row.getIsSelected() ? 'selected' : undefined}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id} className={CELL_CLASS_BY_ID[cell.column.id]}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Trang {pageIndex + 1} / {Math.max(pageCount, 1)} ({filteredRows.length} mục)
            </p>
            <Pagination aria-label="Phân trang Sổ từ sai" className="mx-0 w-auto justify-end">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    text="Trước"
                    aria-label="Trang trước"
                    aria-disabled={!canPrevious}
                    tabIndex={canPrevious ? undefined : -1}
                    className={!canPrevious ? 'pointer-events-none opacity-50' : undefined}
                    onClick={(event) => {
                      event.preventDefault()
                      if (canPrevious) table.previousPage()
                    }}
                  />
                </PaginationItem>

                {paginationTokens.map((token) =>
                  typeof token === 'number' ? (
                    <PaginationItem key={token}>
                      <PaginationLink
                        href="#"
                        isActive={token === pageIndex}
                        aria-label={`Trang ${token + 1}`}
                        onClick={(event) => {
                          event.preventDefault()
                          table.setPageIndex(token)
                        }}
                      >
                        {token + 1}
                      </PaginationLink>
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={token}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  )
                )}

                <PaginationItem>
                  <PaginationNext
                    href="#"
                    text="Sau"
                    aria-label="Trang sau"
                    aria-disabled={!canNext}
                    tabIndex={canNext ? undefined : -1}
                    className={!canNext ? 'pointer-events-none opacity-50' : undefined}
                    onClick={(event) => {
                      event.preventDefault()
                      if (canNext) table.nextPage()
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      )}
    </div>
  )
}
