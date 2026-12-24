'use client'

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'

export type PaginationToken = number | 'ellipsis-left' | 'ellipsis-right'

export function getPaginationTokens(pageIndex: number, pageCount: number): PaginationToken[] {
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

export interface MistakesPaginationProps {
  pageIndex: number
  pageCount: number
  filteredCount: number
  canPrevious: boolean
  canNext: boolean
  onPreviousPage: () => void
  onNextPage: () => void
  onPageIndexChange: (pageIndex: number) => void
}

export function MistakesPagination({
  pageIndex,
  pageCount,
  filteredCount,
  canPrevious,
  canNext,
  onPreviousPage,
  onNextPage,
  onPageIndexChange,
}: MistakesPaginationProps) {
  const paginationTokens = pageCount > 1 ? getPaginationTokens(pageIndex, pageCount) : []

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">
        Trang {pageIndex + 1} / {Math.max(pageCount, 1)} ({filteredCount} mục)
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
                if (canPrevious) onPreviousPage()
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
                    onPageIndexChange(token)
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
                if (canNext) onNextPage()
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
