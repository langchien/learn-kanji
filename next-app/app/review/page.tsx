import type { Metadata } from "next"
import Link from "next/link"
import { BookOpenIcon, LayoutDashboardIcon, RotateCcwIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export const metadata: Metadata = {
  title: "Ôn bài",
  description:
    "Ôn tập các chữ Hán đã học và từ ghép liên kết bằng trắc nghiệm hoặc lật thẻ.",
}

export default function ReviewPage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Chế độ Ôn bài tự do</CardTitle>
          <CardDescription>
            Chỉ lấy nguồn từ các chữ Hán đã đánh dấu Đã học và những từ ghép có
            chứa ít nhất một chữ đã học.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Giai đoạn 1.4</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <RotateCcwIcon />
              </EmptyMedia>
              <EmptyTitle>Sẵn sàng cho hai kiểu ôn tập</EmptyTitle>
              <EmptyDescription>
                Khi có chữ đã đánh dấu Đã học, bạn có thể chọn ôn theo toàn kho,
                theo Bài học, Bộ thủ hoặc Chủ đề mà không bị ràng buộc bởi lịch
                ôn cố định.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                <Button render={<Link href="/learn" />} nativeButton={false}>
                  <BookOpenIcon data-icon="inline-start" />
                  Đánh dấu chữ ở Học chữ mới
                </Button>
                <Button
                  variant="outline"
                  render={<Link href="/" />}
                  nativeButton={false}
                >
                  <LayoutDashboardIcon data-icon="inline-start" />
                  Về Tổng quan
                </Button>
              </div>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card size="sm">
          <CardHeader>
            <CardTitle>Kiểu 1 · Trắc nghiệm ôn tập</CardTitle>
            <CardDescription>
              Dùng chung trình làm bài chuẩn Gemini Web với nút Gợi ý không trừ
              điểm và giải thích từng đáp án.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Kiểu 2 · Lật thẻ (Flashcard)</CardTitle>
            <CardDescription>
              Nhìn mặt chữ Hán hoặc từ ghép, lật xem âm Hán Việt, nghĩa và chiết
              tự rồi tự chấm Nhớ hoặc Quên.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  )
}
