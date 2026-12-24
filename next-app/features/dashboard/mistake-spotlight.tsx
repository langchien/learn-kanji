import Link from 'next/link'
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DashboardMistakeItem } from '@/lib/dashboard/queries'

interface MistakeSpotlightProps {
  topMistakes: DashboardMistakeItem[]
  activeMistakesCount: number
}

export function MistakeSpotlight({ topMistakes, activeMistakesCount }: MistakeSpotlightProps) {
  return (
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
          <Badge variant={activeMistakesCount > 0 ? 'destructive' : 'secondary'}>
            {activeMistakesCount} mục
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        {topMistakes.length === 0 ? (
          <Empty className="border p-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CheckCircle2Icon />
              </EmptyMedia>
              <EmptyTitle>Chưa có từ sai cần xử lý</EmptyTitle>
              <EmptyDescription>
                Sổ từ sai hiện đang trống. Khi làm sai ở Trắc nghiệm hoặc bấm Quên ở Ôn bài, mục đó
                sẽ tự động được gom vào đây.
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
              {topMistakes.map((item) => (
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
      {topMistakes.length > 0 ? (
        <CardFooter className="justify-between gap-2 border-t">
          <span className="text-xs text-muted-foreground">Hiển thị tối đa 5 mục cần ưu tiên</span>
          <Button size="sm" render={<Link href="/mistakes" />} nativeButton={false}>
            <span>Luyện tập ngay</span>
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}
