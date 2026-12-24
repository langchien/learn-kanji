import { LayersIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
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
import { LessonProgressRow, LessonProgressTree } from '@/features/dashboard/lesson-progress-tree'
import type { DashboardLessonProgress } from '@/lib/dashboard/queries'
import type { LessonFolderRecord } from '@/lib/lesson-folders/tree'

interface LessonProgressListProps {
  lessons: DashboardLessonProgress[]
  lessonFolders?: LessonFolderRecord[]
}

export function LessonProgressList({ lessons, lessonFolders = [] }: LessonProgressListProps) {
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
        ) : lessonFolders.length > 0 ? (
          <LessonProgressTree lessons={lessons} lessonFolders={lessonFolders} />
        ) : (
          lessons.map((lesson) => <LessonProgressRow key={lesson.id} lesson={lesson} />)
        )}
      </CardContent>
    </Card>
  )
}
