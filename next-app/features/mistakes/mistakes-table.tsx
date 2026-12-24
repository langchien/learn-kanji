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
import { AlertCircleIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  createMistakeColumns,
  mistakeTableFeatures,
  type MistakeBankRowItem,
  type MistakeSortMode,
  type MistakeTypeFilter,
} from '@/features/mistakes/mistakes-columns'
import { MistakesPagination } from '@/features/mistakes/mistakes-pagination'
import { MistakesToolbar } from '@/features/mistakes/mistakes-toolbar'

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

  return (
    <div className="flex flex-col gap-5">
      <MistakesToolbar
        totalCount={items.length}
        kanjiMistakeCount={kanjiMistakeCount}
        compoundMistakeCount={compoundMistakeCount}
        typeFilter={typeFilter}
        onTypeFilterChange={handleTypeFilterChange}
        sorting={sorting}
        sortMode={sortMode}
        onSortModeChange={handleSortModeChange}
        allFilteredSelected={allFilteredSelected}
        onToggleAllFiltered={handleToggleAllFiltered}
        activeSelectedCount={activeSelectedCount}
        isBulkPending={isBulkPending}
        onStartDrill={onStartDrill}
        onMarkMasteredBulk={onMarkMasteredBulk}
      />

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

          <MistakesPagination
            pageIndex={table.state.pagination.pageIndex}
            pageCount={table.getPageCount()}
            filteredCount={filteredRows.length}
            canPrevious={table.getCanPreviousPage()}
            canNext={table.getCanNextPage()}
            onPreviousPage={() => table.previousPage()}
            onNextPage={() => table.nextPage()}
            onPageIndexChange={(nextIndex) => table.setPageIndex(nextIndex)}
          />
        </div>
      )}
    </div>
  )
}
