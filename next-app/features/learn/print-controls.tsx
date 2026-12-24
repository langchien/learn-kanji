'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeftIcon, PrinterIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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

  const selectItems = groupOptions.map((option) => ({
    value: option.id,
    label: `${option.label} (${option.count})`,
  }))

  const handleGroupChange = (nextGroupId: string) => {
    if (!nextGroupId || nextGroupId === groupId) return
    router.push(`/learn/print?tab=${tab}&group=${encodeURIComponent(nextGroupId)}`)
  }

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 text-foreground backdrop-blur-sm print:hidden">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            render={<Link href={backHref} />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            Quay lại Học chữ mới
          </Button>
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-2 text-center">
          <Badge variant="secondary">{badgeLabel}</Badge>
          <span className="truncate text-sm font-semibold text-foreground">{groupTitle}</span>
          <Badge variant="outline" className="tabular-nums">
            {kanjiCount} chữ Hán
          </Badge>
          {groupSubtitle && (
            <span className="hidden text-xs text-muted-foreground lg:inline">
              · {groupSubtitle}
            </span>
          )}
          {groupOptions.length > 1 && (
            <Select
              items={selectItems}
              value={groupId}
              onValueChange={(value) => {
                if (value) handleGroupChange(value)
              }}
            >
              <SelectTrigger size="sm" aria-label="Chọn nhóm in khác" className="max-w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {selectItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="flex flex-col items-end gap-0.5">
          <Button type="button" size="sm" onClick={() => window.print()}>
            <PrinterIcon data-icon="inline-start" />
            In / Lưu thành PDF
          </Button>
          <span className="text-[11px] text-muted-foreground">
            Chọn &quot;Lưu dưới dạng PDF&quot; · Khổ A4
          </span>
        </div>
      </div>
    </header>
  )
}
