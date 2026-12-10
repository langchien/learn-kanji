import type { Metadata } from "next"
import Link from "next/link"
import {
  BookmarkXIcon,
  ClipboardCheckIcon,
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
  title: "Sổ từ sai",
  description:
    "Quản lý các chữ Hán và từ ghép thường làm sai để luyện tập khắc phục.",
}

export default function MistakesPage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Sổ từ sai</CardTitle>
          <CardDescription>
            Tự động ghi nhận đối tượng trả lời sai ở lần sai đầu tiên trong
            phiên Ôn bài hoặc Trắc nghiệm.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Giai đoạn 1.4</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookmarkXIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có mục nào trong Sổ từ sai</EmptyTitle>
              <EmptyDescription>
                Khi phát sinh câu sai (hoặc bấm Quên ở thẻ Flashcard), chữ Hán
                hay từ ghép sẽ được lưu tại đây để bạn sắp xếp, chọn tạo bài
                luyện riêng hoặc đánh dấu đã nắm chắc.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                <Button render={<Link href="/quiz" />} nativeButton={false}>
                  <ClipboardCheckIcon data-icon="inline-start" />
                  Mở Trắc nghiệm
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
    </div>
  )
}
