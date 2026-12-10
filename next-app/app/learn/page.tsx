import type { Metadata } from "next"
import Link from "next/link"
import { BookOpenIcon, FileJsonIcon, LayoutDashboardIcon } from "lucide-react"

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
  title: "Học chữ mới",
  description:
    "Học chữ Hán theo bài học, bộ thủ, chủ đề cùng nét viết KanjiVG và chiết tự.",
}

export default function LearnPage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Không gian Học chữ mới</CardTitle>
          <CardDescription>
            Tổ chức kho chữ theo hai chiều: Lộ trình bài học và Bộ thủ / Chủ đề.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Giai đoạn 1.3</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có dữ liệu bài học để hiển thị</EmptyTitle>
              <EmptyDescription>
                Ở giai đoạn tiếp theo, màn hình này sẽ hiển thị trình phát nét
                viết KanjiVG (0.5x / 1x / 2x), âm Hán Việt in hoa, bộ thủ chính,
                câu chuyện chiết tự, chữ dễ nhầm và từ ghép liên kết.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                <Button render={<Link href="/import" />} nativeButton={false}>
                  <FileJsonIcon data-icon="inline-start" />
                  Đi tới Import dữ liệu AI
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

      <div className="grid gap-4 md:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardTitle>Lọc theo Bài học</CardTitle>
            <CardDescription>
              Sắp xếp tự nhiên theo cấp độ và mã bài (N5-01, N5-02...), kèm
              tiến độ số chữ đã học.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Lọc theo Bộ thủ</CardTitle>
            <CardDescription>
              Gộp các bộ biến thể về bộ gốc khi lọc, đồng thời giữ đúng dạng
              biến thể ở thẻ chi tiết.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Từ ghép &amp; Chữ dễ nhầm</CardTitle>
            <CardDescription>
              Xem toàn bộ từ ghép chứa chữ đang học và bấm chuyển nhanh giữa các
              chữ có mặt chữ tương đồng.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  )
}
