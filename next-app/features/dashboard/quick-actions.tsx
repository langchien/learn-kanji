import Link from 'next/link'
import {
  ArrowRightIcon,
  BookOpenIcon,
  BookmarkXIcon,
  ClipboardCheckIcon,
  FileJsonIcon,
  LayersIcon,
  RotateCcwIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

const CORE_LEARNING_MODES = [
  {
    href: '/learn',
    title: 'Học chữ mới',
    badge: 'Chế độ 1',
    description:
      'Khám phá mặt chữ theo Bài học, Bộ thủ hoặc Chủ đề cùng animation nét viết KanjiVG và câu chuyện chiết tự.',
    cta: 'Bắt đầu học chữ',
    icon: BookOpenIcon,
    variant: 'default' as const,
  },
  {
    href: '/review',
    title: 'Ôn bài',
    badge: 'Chế độ 2',
    description:
      'Ôn tập tự do các chữ Hán đã học và từ ghép liên kết bằng Trắc nghiệm nhanh hoặc Lật thẻ (Flashcard).',
    cta: 'Vào chế độ ôn',
    icon: RotateCcwIcon,
    variant: 'outline' as const,
  },
  {
    href: '/quiz',
    title: 'Trắc nghiệm',
    badge: 'Chế độ 3',
    description:
      'Luyện 6 dạng câu hỏi tự sinh từ kho chữ, chế độ Luyện vô hạn hoặc làm Bộ đề Gemini đã lưu.',
    cta: 'Làm trắc nghiệm',
    icon: ClipboardCheckIcon,
    variant: 'outline' as const,
  },
]

interface QuickActionsProps {
  flashcardDueTotal: number
  activeMistakesCount: number
}

export function QuickActions({ flashcardDueTotal, activeMistakesCount }: QuickActionsProps) {
  return (
    <section className="flex flex-col gap-4" aria-label="Vào nhanh chế độ học">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">
            Vào nhanh 3 chế độ học cốt lõi
          </h2>
          <p className="text-sm text-muted-foreground">
            Học mặt chữ mới, ôn tập các chữ đã thuộc hoặc kiểm tra trắc nghiệm kèm giải thích.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={flashcardDueTotal > 0 ? 'default' : 'outline'}
            size="sm"
            render={<Link href="/flashcards" />}
            nativeButton={false}
          >
            <LayersIcon data-icon="inline-start" />
            Flashcard: {flashcardDueTotal} thẻ đến hạn
          </Button>
          <Button variant="outline" size="sm" render={<Link href="/import" />} nativeButton={false}>
            <FileJsonIcon data-icon="inline-start" />
            Import dữ liệu AI
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/mistakes" />}
            nativeButton={false}
          >
            <BookmarkXIcon data-icon="inline-start" />
            Sổ từ sai ({activeMistakesCount})
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {CORE_LEARNING_MODES.map((mode) => {
          const Icon = mode.icon
          return (
            <Card key={mode.href} className="justify-between">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                    <Icon />
                  </div>
                  <CardTitle>{mode.title}</CardTitle>
                </div>
                <CardAction>
                  <Badge variant="outline">{mode.badge}</Badge>
                </CardAction>
                <CardDescription>{mode.description}</CardDescription>
              </CardHeader>
              <CardFooter className="border-t">
                <Button
                  variant={mode.variant}
                  className="w-full justify-between"
                  render={<Link href={mode.href} />}
                  nativeButton={false}
                >
                  <span>{mode.cta}</span>
                  <ArrowRightIcon data-icon="inline-end" />
                </Button>
              </CardFooter>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
