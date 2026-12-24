'use client'

import { LayersIcon, ShapesIcon, TagIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { LearnKanjiDetail } from '@/lib/learn/types'

export interface LearnProgressHeaderProps {
  totalLearnedCount: number
  totalKanjis: number
}

export function LearnProgressHeader({ totalLearnedCount, totalKanjis }: LearnProgressHeaderProps) {
  const overallPercent = totalKanjis > 0 ? Math.round((totalLearnedCount / totalKanjis) * 100) : 0

  return (
    <CardHeader className="gap-3">
      <div className="flex items-center justify-between gap-2">
        <CardTitle>Kho chữ Hán</CardTitle>
        <Badge variant="secondary" className="tabular-nums">
          Đã học {totalLearnedCount}/{totalKanjis}
        </Badge>
      </div>
      <Progress value={overallPercent} aria-label="Tiến độ học tổng thể" />
    </CardHeader>
  )
}

export function LearnFilterTabsList() {
  return (
    <TabsList className="grid w-full grid-cols-3">
      <TabsTrigger value="lesson">
        <LayersIcon />
        Bài học
      </TabsTrigger>
      <TabsTrigger value="radical">
        <ShapesIcon />
        Bộ thủ
      </TabsTrigger>
      <TabsTrigger value="topic">
        <TagIcon />
        Chủ đề
      </TabsTrigger>
    </TabsList>
  )
}

export interface HanVietRecallDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeGroupLabel: string
  kanjiIds: string[]
  getEffectiveKanji: (kanjiId: string) => LearnKanjiDetail | undefined
}

export function HanVietRecallDialog({
  open,
  onOpenChange,
  activeGroupLabel,
  kanjiIds,
  getEffectiveKanji,
}: HanVietRecallDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Lưới Hán Việt — {activeGroupLabel}</DialogTitle>
          <DialogDescription>
            Chỉ hiển thị âm Hán Việt ({kanjiIds.length} chữ) để bạn tự hình dung nét viết chữ Hán
            trong đầu.
          </DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[65vh] grid-cols-4 gap-2.5 overflow-y-auto pr-1">
          {kanjiIds.map((kanjiId) => {
            const k = getEffectiveKanji(kanjiId)
            if (!k) return null
            return (
              <div
                key={k.id}
                className="flex min-h-18 items-center justify-center rounded-xl border border-border bg-card px-2 py-3 text-center"
              >
                <span className="text-sm leading-snug font-semibold tracking-wide break-words uppercase">
                  {k.hanViet}
                </span>
              </div>
            )
          })}
        </div>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>Đóng</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
