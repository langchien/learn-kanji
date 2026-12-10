import type { Metadata } from "next"
import Link from "next/link"
import {
  BookOpenIcon,
  FileJsonIcon,
  LayoutDashboardIcon,
} from "lucide-react"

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
  title: "Import dữ liệu AI",
  description:
    "Import bài học Kanji và Bộ đề Quiz Gemini bằng JSON kèm kiểm tra Zod hai mức.",
}

export default function ImportPage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Luồng Import Dữ liệu Kết hợp AI</CardTitle>
          <CardDescription>
            Chuẩn bị sẵn Prompt mẫu để AI xuất JSON đúng hợp đồng dữ liệu cho
            bài học Kanji và Bộ đề Quiz Gemini.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Giai đoạn 1.2</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileJsonIcon />
              </EmptyMedia>
              <EmptyTitle>Sẵn sàng tích hợp hai tab Import JSON</EmptyTitle>
              <EmptyDescription>
                Ở Giai đoạn 1.2, trang này sẽ có hai tab: Import Bài học Kanji
                và Import Bộ đề Quiz (Gemini), đi kèm bước kiểm tra Zod, xem
                trước MỚI / CẬP NHẬT và lưu toàn bộ trong một Transaction.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                <Button render={<Link href="/learn" />} nativeButton={false}>
                  <BookOpenIcon data-icon="inline-start" />
                  Xem màn hình Học chữ mới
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
            <CardTitle>Tab 1 · Import Bài học Kanji</CardTitle>
            <CardDescription>
              Copy Prompt chuẩn cho AI, dán JSON, kiểm tra bộ thủ chính và từ
              ghép rồi thực thi Upsert kèm Backfill liên kết tự động.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Tab 2 · Import Bộ đề Quiz (Gemini)</CardTitle>
            <CardDescription>
              Copy Prompt xuất JSON từ phiên chat Gemini Web, kiểm tra 4 phương
              án và đánh dấu trạng thái khớp kho chữ hiện có.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  )
}
