import Link from 'next/link'
import { ArrowRightIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'
import type { DashboardData } from '@/lib/dashboard/queries'

interface DashboardStatsProps {
  data: DashboardData
  flashcardDueTotal: number
}

export function DashboardStats({ data, flashcardDueTotal }: DashboardStatsProps) {
  return (
    <section className="grid gap-4 md:grid-cols-3" aria-label="Thống kê tổng quan">
      <Card className="justify-between">
        <CardHeader>
          <CardTitle>Tiến độ kho chữ</CardTitle>
          <CardDescription>Số chữ Hán đã thuộc trên tổng kho dữ liệu</CardDescription>
          <CardAction>
            <Badge variant="secondary">{data.learnedPercentage}%</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-semibold tracking-tight tabular-nums">
                {data.learnedKanjis}
              </span>
              <span className="text-sm text-muted-foreground tabular-nums">
                / {data.totalKanjis} chữ đã học
              </span>
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              Còn {data.unlearnedKanjis} chữ
            </span>
          </div>

          <Progress value={data.learnedPercentage}>
            <ProgressLabel>Hoàn thành kho chữ</ProgressLabel>
            <ProgressValue />
          </Progress>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{data.totalCompounds} từ ghép</Badge>
            <Badge variant="outline">{data.totalRadicals} bộ gốc</Badge>
            <Badge variant="outline">{data.totalTopics} chủ đề</Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="justify-between">
        <CardHeader>
          <CardTitle>Sổ từ sai cần xử lý</CardTitle>
          <CardDescription>Các chữ đơn và từ ghép đang ở trạng thái cần ôn lại</CardDescription>
          <CardAction>
            <Badge variant={data.activeMistakesCount > 0 ? 'destructive' : 'secondary'}>
              {data.activeMistakesCount} mục cần ôn
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold tracking-tight tabular-nums">
              {data.activeMistakesCount}
            </span>
            <span className="text-sm text-muted-foreground">mục đang trong Sổ từ sai</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">Chữ đơn: {data.activeKanjiMistakes}</Badge>
            <Badge variant="outline">Từ ghép: {data.activeCompoundMistakes}</Badge>
            <Badge variant="secondary">Đã nắm chắc: {data.masteredMistakesCount}</Badge>
          </div>
        </CardContent>
        <CardFooter className="border-t">
          <Button
            variant="outline"
            className="w-full justify-between"
            render={<Link href="/mistakes" />}
            nativeButton={false}
          >
            <span>Mở Sổ từ sai</span>
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardFooter>
      </Card>

      <Card className="justify-between">
        <CardHeader>
          <CardTitle>Sẵn sàng Ôn &amp; Luyện</CardTitle>
          <CardDescription>
            Tài nguyên đã mở khóa cho chế độ Ôn bài &amp; Trắc nghiệm
          </CardDescription>
          <CardAction>
            <Badge variant="outline">{data.quizSetsCount} Bộ đề Gemini</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold tracking-tight tabular-nums">
              {data.learnedKanjis}
            </span>
            <span className="text-sm text-muted-foreground tabular-nums">
              chữ &amp; {data.reviewableCompounds} từ ghép mở khóa
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant={flashcardDueTotal > 0 ? 'default' : 'secondary'}>
              Flashcard: {flashcardDueTotal} thẻ đến hạn
            </Badge>
            {data.flashcardStats.newCount > 0 ? (
              <Badge variant="outline">
                {data.flashcardStats.dueCount} tới lịch · {data.flashcardStats.newCount} thẻ mới
              </Badge>
            ) : null}
          </div>

          <p className="text-xs text-muted-foreground">
            Từ ghép được tự động mở khóa để ôn ngay khi liên kết với ít nhất 1 chữ Hán đã học.
          </p>
        </CardContent>
        <CardFooter className="border-t">
          <Button
            variant="outline"
            className="w-full justify-between"
            render={<Link href="/review" />}
            nativeButton={false}
          >
            <span>Vào Ôn bài ngay</span>
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardFooter>
      </Card>
    </section>
  )
}
