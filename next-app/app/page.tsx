import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRightIcon,
  BookOpenIcon,
  BookmarkXIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  FileJsonIcon,
  LayersIcon,
  RotateCcwIcon,
  SparklesIcon,
} from 'lucide-react'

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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getDashboardData } from '@/lib/dashboard/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Tổng quan',
  description:
    'Theo dõi tiến độ học chữ Hán, Sổ từ sai, lộ trình bài học và vào nhanh các chế độ học tập.',
}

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

export default async function HomePage() {
  const data = await getDashboardData()
  const flashcardDueTotal =
    data.flashcardStats.dueCount + data.flashcardStats.newCount

  return (
    <div className="flex flex-col gap-6">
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
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/import" />}
              nativeButton={false}
            >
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
              Sổ từ sai ({data.activeMistakesCount})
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
                <Badge variant="secondary">{data.lessons.length} bài</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {data.lessons.length === 0 ? (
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
                data.lessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex flex-col gap-2.5 rounded-2xl border bg-muted/30 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge variant="secondary">{lesson.code}</Badge>
                        {lesson.jlptLevel ? (
                          <Badge variant="outline">{lesson.jlptLevel}</Badge>
                        ) : null}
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

          <Card className="justify-between">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                  <SparklesIcon />
                </div>
                <CardTitle>Từ hay sai gần đây</CardTitle>
              </div>
              <CardDescription>
                Top 5 chữ Hán và từ ghép đang có số lần sai cao nhất trong Sổ từ sai
              </CardDescription>
              <CardAction>
                <Badge variant={data.activeMistakesCount > 0 ? 'destructive' : 'secondary'}>
                  {data.activeMistakesCount} mục
                </Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              {data.topMistakes.length === 0 ? (
                <Empty className="border p-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CheckCircle2Icon />
                    </EmptyMedia>
                    <EmptyTitle>Chưa có từ sai cần xử lý</EmptyTitle>
                    <EmptyDescription>
                      Sổ từ sai hiện đang trống. Khi làm sai ở Trắc nghiệm hoặc bấm Quên ở Ôn bài,
                      mục đó sẽ tự động được gom vào đây.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button variant="outline" render={<Link href="/quiz" />} nativeButton={false}>
                      <ClipboardCheckIcon data-icon="inline-start" />
                      Luyện trắc nghiệm ngay
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Chữ / Từ</TableHead>
                      <TableHead>Hán Việt &amp; Nghĩa</TableHead>
                      <TableHead className="text-right">Tần suất</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.topMistakes.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-semibold">{item.surface}</span>
                            <Badge variant="outline">
                              {item.itemType === 'KANJI' ? 'Chữ đơn' : 'Từ ghép'}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">{item.hanViet}</span>
                            <span className="max-w-48 truncate text-xs text-muted-foreground">
                              {item.meaningVi}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="destructive">Sai {item.wrongCount} lần</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
            {data.topMistakes.length > 0 ? (
              <CardFooter className="justify-between gap-2 border-t">
                <span className="text-xs text-muted-foreground">
                  Hiển thị tối đa 5 mục cần ưu tiên
                </span>
                <Button size="sm" render={<Link href="/mistakes" />} nativeButton={false}>
                  <span>Luyện tập ngay</span>
                  <ArrowRightIcon data-icon="inline-end" />
                </Button>
              </CardFooter>
            ) : null}
          </Card>
        </section>
      )}
    </div>
  )
}
