import type { Metadata } from "next"
import Link from "next/link"
import {
  ClipboardCheckIcon,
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
  title: "Trắc nghiệm",
  description:
    "Luyện trắc nghiệm chữ Hán, từ ghép và Bộ đề Gemini kèm gợi ý và giải thích đáp án.",
}

export default function QuizPage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Kiểm tra &amp; Luyện tập Trắc nghiệm</CardTitle>
          <CardDescription>
            Hỗ trợ cả câu hỏi tự sinh từ kho chữ Hán và các Bộ đề Gemini đã
            import.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Giai đoạn 1.4</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardCheckIcon />
              </EmptyMedia>
              <EmptyTitle>Cấu hình phiên trắc nghiệm</EmptyTitle>
              <EmptyDescription>
                Trình làm bài hỗ trợ Gợi ý (Hint) ẩn mặc định, khóa và đối chiếu
                tức thì từng phương án A/B/C/D cùng nút làm lại các câu vừa sai
                ở cuối phiên.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                <Button render={<Link href="/import" />} nativeButton={false}>
                  <FileJsonIcon data-icon="inline-start" />
                  Import kho chữ hoặc Bộ đề Gemini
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
            <CardTitle>Chữ Hán → Hán Việt</CardTitle>
            <CardDescription>
              Nhìn mặt chữ Hán và chọn đúng cặp âm Hán Việt + nghĩa tiếng Việt.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Nghĩa → Chữ (Bẫy chữ giống)</CardTitle>
            <CardDescription>
              Ưu tiên lấy chữ dễ nhầm và chữ cùng bộ thủ làm phương án nhiễu để
              rèn nhận diện chính xác.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Từ ghép &amp; Bộ đề Gemini</CardTitle>
            <CardDescription>
              Suy luận nghĩa tiếng Việt của từ ghép hoặc làm theo thứ tự gốc /
              xáo trộn từ Bộ đề Gemini.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  )
}
