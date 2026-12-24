'use client'

import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_equalsString,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_basic,
  tableFeatures,
} from '@tanstack/react-table'
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, CheckIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Spinner } from '@/components/ui/spinner'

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

export const mistakeTableFeatures = tableFeatures({
  columnFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: {
    equalsString: filterFn_equalsString,
  },
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    basic: sortFn_basic,
  },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
})

const columnHelper = createColumnHelper<typeof mistakeTableFeatures, MistakeBankRowItem>()

export interface CreateMistakeColumnsOptions {
  pendingIds: Set<string>
  isBulkPending: boolean
  onMarkMasteredSingle: (id: string) => void
}

function SortDirectionIcon({ direction }: { direction: false | 'asc' | 'desc' }) {
  if (direction === 'asc') return <ArrowUpIcon data-icon="inline-end" />
  if (direction === 'desc') return <ArrowDownIcon data-icon="inline-end" />
  return <ArrowUpDownIcon data-icon="inline-end" />
}

export function createMistakeColumns({
  pendingIds,
  isBulkPending,
  onMarkMasteredSingle,
}: CreateMistakeColumnsOptions) {
  return columnHelper.columns([
    columnHelper.display({
      id: 'select',
      header: ({ table }) => {
        const filteredRows = table.getFilteredRowModel().rows
        const allFilteredSelected =
          filteredRows.length > 0 && filteredRows.every((row) => row.getIsSelected())
        return (
          <Checkbox
            aria-label="Chọn tất cả mục đang lọc"
            checked={allFilteredSelected}
            onCheckedChange={(checked) => {
              const nextChecked = Boolean(checked)
              table.setRowSelection((prev) => {
                const next = { ...prev }
                for (const row of filteredRows) {
                  if (nextChecked) {
                    next[row.id] = true
                  } else {
                    delete next[row.id]
                  }
                }
                return next
              })
            }}
          />
        )
      },
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Chọn ${row.original.displaySurface}`}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
        />
      ),
    }),
    columnHelper.accessor('displaySurface', {
      header: 'Mặt chữ',
      enableSorting: false,
      cell: ({ getValue }) => <span className="text-2xl font-semibold">{getValue()}</span>,
    }),
    columnHelper.accessor('itemType', {
      header: 'Loại',
      enableSorting: false,
      filterFn: 'equalsString',
      cell: ({ getValue }) => {
        const itemType = getValue()
        return (
          <Badge variant={itemType === 'KANJI' ? 'secondary' : 'outline'}>
            {itemType === 'KANJI' ? 'Chữ đơn' : 'Từ ghép'}
          </Badge>
        )
      },
    }),
    columnHelper.accessor('hanViet', {
      header: 'Âm Hán Việt & Nghĩa',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold">{row.original.hanViet}</span>
          <span className="text-xs text-muted-foreground">{row.original.meaningVi}</span>
        </div>
      ),
    }),
    columnHelper.accessor('wrongCount', {
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2"
          onClick={column.getToggleSortingHandler()}
        >
          Số lần sai
          <SortDirectionIcon direction={column.getIsSorted()} />
        </Button>
      ),
      enableSorting: true,
      sortDescFirst: true,
      sortFn: 'basic',
      cell: ({ getValue }) => <Badge variant="destructive">{getValue()} lần</Badge>,
    }),
    columnHelper.accessor('lastWrongAtMs', {
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2"
          onClick={column.getToggleSortingHandler()}
        >
          Sai gần nhất
          <SortDirectionIcon direction={column.getIsSorted()} />
        </Button>
      ),
      enableSorting: true,
      sortDescFirst: true,
      sortFn: 'basic',
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">{row.original.lastWrongAtLabel}</span>
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Thao tác',
      cell: ({ row }) => {
        const isRowPending = pendingIds.has(row.original.id)
        return (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRowPending || isBulkPending}
            onClick={() => onMarkMasteredSingle(row.original.id)}
          >
            {isRowPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <CheckIcon data-icon="inline-start" />
            )}
            Đánh dấu đã nắm chắc
          </Button>
        )
      },
    }),
  ])
}
