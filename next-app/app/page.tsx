import type { Metadata } from 'next'
import Link from 'next/link'
import { FileJsonIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { DashboardStats } from '@/features/dashboard/dashboard-stats'
import { LessonProgressList } from '@/features/dashboard/lesson-progress-list'
import { MistakeSpotlight } from '@/features/dashboard/mistake-spotlight'
import { QuickActions } from '@/features/dashboard/quick-actions'
import { getDashboardData } from '@/lib/dashboard/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Tổng quan',
  description:
    'Theo dõi tiến độ học chữ Hán, Sổ từ sai, lộ trình bài học và vào nhanh các chế độ học tập.',
}

export default async function HomePage() {
  const data = await getDashboardData()
  const flashcardDueTotal = data.flashcardStats.dueCount + data.flashcardStats.newCount

  return (
    <div className="flex flex-col gap-6">
      <DashboardStats data={data} flashcardDueTotal={flashcardDueTotal} />

      <QuickActions
        flashcardDueTotal={flashcardDueTotal}
        activeMistakesCount={data.activeMistakesCount}
      />

      <Separator />

      {data.totalKanjis === 0 ? (
        <Card>
          <CardContent>
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileJsonIcon />
                </EmptyMedia>
                <EmptyTitle>Kho chữ Hán đang trống</EmptyTitle>
                <EmptyDescription>
                  Bạn chưa có bài học nào trong cơ sở dữ liệu. Hãy chuyển sang trang Import để copy
                  Prompt mẫu cho AI và nạp bài học Kanji đầu tiên.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button render={<Link href="/import" />} nativeButton={false}>
                  <FileJsonIcon data-icon="inline-start" />
                  Đi tới trang Import dữ liệu AI
                </Button>
              </EmptyContent>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <section className="grid gap-6 lg:grid-cols-2" aria-label="Chi tiết tiến độ và từ sai">
          <LessonProgressList lessons={data.lessons} lessonFolders={data.lessonFolders} />
          <MistakeSpotlight
            topMistakes={data.topMistakes}
            activeMistakesCount={data.activeMistakesCount}
          />
        </section>
      )}
    </div>
  )
}
