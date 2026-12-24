import Link from 'next/link'
import { BookOpenIcon, ClipboardCheckIcon, LayersIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import type { DashboardLessonProgress } from '@/lib/dashboard/queries'

interface LessonProgressListProps {
  lessons: DashboardLessonProgress[]
}

export function LessonProgressList({ lessons }: LessonProgressListProps) {
  return (
    <Card className="justify-between">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
            <LayersIcon />
          </div>
          <CardTitle>Tiến độ theo Bài học</CardTitle>
        </div>
        <CardDescription>
          Danh sách bài học sắp theo lộ trình, mở nhanh màn hình học hoặc trắc nghiệm
        </CardDescription>
        <CardAction>
          <Badge variant="secondary">{lessons.length} bài</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {lessons.length === 0 ? (
          <Empty className="border p-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có bài học nào</EmptyTitle>
              <EmptyDescription>
                Kho hiện có chữ Hán nhưng chưa được gán vào bài học cụ thể.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          lessons.map((lesson) => (
            <div
              key={lesson.id}
              className="flex flex-col gap-2.5 rounded-2xl border bg-muted/30 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Badge variant="secondary">{lesson.code}</Badge>
                  {lesson.jlptLevel ? <Badge variant="outline">{lesson.jlptLevel}</Badge> : null}
                  <span className="truncate text-sm font-medium">{lesson.title}</span>
                </div>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  Đã học {lesson.learnedKanjis}/{lesson.totalKanjis}
                </span>
              </div>

              <Progress
                value={lesson.percentage}
                className="gap-0"
                aria-label={`Tiến độ ${lesson.code}`}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground tabular-nums">
                  Hoàn thành {lesson.percentage}%
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="xs"
                    variant="outline"
                    render={<Link href={`/learn?tab=lesson&group=${lesson.id}`} />}
                    nativeButton={false}
                  >
                    <BookOpenIcon data-icon="inline-start" />
                    Học chữ
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    render={<Link href={`/quiz?source=lesson&id=${lesson.id}`} />}
                    nativeButton={false}
                  >
                    <ClipboardCheckIcon data-icon="inline-start" />
                    Trắc nghiệm
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
