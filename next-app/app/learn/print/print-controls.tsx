'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeftIcon, PrinterIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { LearnTabKey } from '@/lib/learn/types'

export interface PrintGroupOption {
  id: string
  label: string
  count: number
}

export interface PrintControlsProps {
  tab: LearnTabKey
  groupId: string
  badgeLabel: string
  groupTitle: string
  groupSubtitle: string | null
  kanjiCount: number
  groupOptions: PrintGroupOption[]
}

export function PrintControls({
  tab,
  groupId,
  badgeLabel,
  groupTitle,
  groupSubtitle,
  kanjiCount,
  groupOptions,
}: PrintControlsProps) {
  const router = useRouter()
  const backHref = `/learn?tab=${tab}&group=${encodeURIComponent(groupId)}`

  const handleGroupChange = (nextGroupId: string) => {
    if (!nextGroupId || nextGroupId === groupId) return
    router.push(`/learn/print?tab=${tab}&group=${encodeURIComponent(nextGroupId)}`)
  }

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 text-zinc-950 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-300 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 dark:hover:text-zinc-950"
            render={<Link href={backHref} />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            Quay lại Học chữ mới
          </Button>
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-2 text-center">
          <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
            {badgeLabel}
          </span>
          <span className="truncate text-sm font-semibold text-zinc-950">{groupTitle}</span>
          <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 tabular-nums">
            {kanjiCount} chữ Hán
          </span>
          {groupSubtitle && (
            <span className="hidden text-xs text-zinc-500 lg:inline">· {groupSubtitle}</span>
          )}
          {groupOptions.length > 1 && (
            <select
              aria-label="Chọn nhóm in khác"
              value={groupId}
              onChange={(event) => handleGroupChange(event.target.value)}
              className="h-7 max-w-56 rounded-lg border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            >
              {groupOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label} ({option.count})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-col items-end gap-0.5">
          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="bg-emerald-700 text-white hover:bg-emerald-800"
          >
            <PrinterIcon data-icon="inline-start" />
            In / Lưu thành PDF
          </Button>
          <span className="text-[11px] text-zinc-500">
            Chọn &quot;Lưu dưới dạng PDF&quot; · Khổ A4
          </span>
        </div>
      </div>
    </header>
  )
}
