'use client'

import Link from 'next/link'
import {
  BookOpenIcon,
  CheckCircle2Icon,
  CircleIcon,
  ClipboardCheckIcon,
  PencilIcon,
  PrinterIcon,
} from 'lucide-react'

import { KanjiStrokePlayer } from '@/components/kanji-stroke-player'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import type { LearnCompoundItem, LearnKanjiDetail, LearnTabKey } from '@/lib/learn/types'

import { KanjiRelationsCards } from './kanji-relations-cards'

export interface KanjiDetailPanelProps {
  selectedKanji: LearnKanjiDetail | undefined
  isSelectedKanjiLearned: boolean
  activeTab: LearnTabKey
  hasActiveGroupWithKanjis: boolean
  quizHref: string
  printHref: string
  isPending: boolean
  pendingAction: 'single' | 'bulk' | null
  onToggleLearned: () => void
  onOpenKanjiEdit: () => void
  onJumpToKanji: (kanjiId: string) => void
  onEditCompound: (compound: LearnCompoundItem) => void
}

export function KanjiDetailPanel({
  selectedKanji,
  isSelectedKanjiLearned,
  activeTab,
  hasActiveGroupWithKanjis,
  quizHref,
  printHref,
  isPending,
  pendingAction,
  onToggleLearned,
  onOpenKanjiEdit,
  onJumpToKanji,
  onEditCompound,
}: KanjiDetailPanelProps) {
  if (!selectedKanji) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Chọn một chữ Hán ở cột bên trái để xem chi tiết nét viết và chiết tự.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
          <KanjiStrokePlayer character={selectedKanji.character} />

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isSelectedKanjiLearned ? 'default' : 'outline'}>
                  {isSelectedKanjiLearned ? 'Đã học' : 'Chưa học'}
                </Badge>
                {selectedKanji.jlptLevel && (
                  <Badge variant="secondary">{selectedKanji.jlptLevel}</Badge>
                )}
                {selectedKanji.lessons.map((lesson) => (
                  <Badge key={lesson.id} variant="outline">
                    {lesson.code}
                  </Badge>
                ))}
              </div>

              <Button type="button" variant="outline" size="sm" onClick={onOpenKanjiEdit}>
                <PencilIcon data-icon="inline-start" />
                Sửa nhanh
              </Button>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl border bg-muted/30 text-5xl font-semibold select-none">
                {selectedKanji.character}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-2xl font-bold tracking-wider uppercase">
                  {selectedKanji.hanViet}
                </span>
                <span className="text-base font-medium text-foreground">
                  {selectedKanji.meaningVi}
                </span>
              </div>
            </div>

            {selectedKanji.topics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Chủ đề:</span>
                {selectedKanji.topics.map((topic) => (
                  <Badge key={topic.id} variant="secondary">
                    {topic.name}
                  </Badge>
                ))}
              </div>
            )}

            <Separator />

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant={isSelectedKanjiLearned ? 'secondary' : 'default'}
                disabled={isPending}
                onClick={onToggleLearned}
              >
                {isPending && pendingAction === 'single' ? (
                  <Spinner data-icon="inline-start" />
                ) : isSelectedKanjiLearned ? (
                  <CheckCircle2Icon data-icon="inline-start" />
                ) : (
                  <CircleIcon data-icon="inline-start" />
                )}
                {isSelectedKanjiLearned ? 'Đã học' : 'Đánh dấu đã học'}
              </Button>

              <Button variant="outline" render={<Link href={quizHref} />} nativeButton={false}>
                <ClipboardCheckIcon data-icon="inline-start" />
                Luyện trắc nghiệm nhóm này
              </Button>

              {hasActiveGroupWithKanjis && (
                <Button variant="outline" render={<Link href={printHref} />} nativeButton={false}>
                  <PrinterIcon data-icon="inline-start" />
                  {activeTab === 'lesson' ? 'In PDF bài này' : 'In PDF nhóm này'}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Phân tích cấu tạo &amp; Chiết tự</CardTitle>
          <CardDescription>
            Các bộ thủ cấu thành (đánh dấu bộ chính) và câu chuyện ghi nhớ.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2.5">
            {selectedKanji.radicals.map((rad) => (
              <div
                key={rad.radicalId}
                className="flex items-center gap-3 rounded-2xl border bg-muted/30 px-3.5 py-2.5"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-background text-2xl font-medium">
                  {rad.symbol}
                </span>
                <div className="flex flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-medium">
                      {rad.nameVi} — {rad.meaningVi}
                    </span>
                    {rad.isPrimary && <Badge>Bộ thủ chính</Badge>}
                  </div>
                  {rad.variantOf && (
                    <span className="text-xs text-muted-foreground">
                      (biến thể của {rad.variantOf.symbol} · {rad.variantOf.nameVi})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5 rounded-2xl border bg-muted/40 p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              <BookOpenIcon className="size-3.5" />
              <span>Câu chuyện chiết tự</span>
            </div>
            <p className="text-sm leading-relaxed text-foreground">{selectedKanji.mnemonic}</p>
          </div>
        </CardContent>
      </Card>

      <KanjiRelationsCards
        character={selectedKanji.character}
        similarKanjis={selectedKanji.similarKanjis}
        compounds={selectedKanji.compounds}
        onJumpToKanji={onJumpToKanji}
        onEditCompound={onEditCompound}
      />
    </div>
  )
}
