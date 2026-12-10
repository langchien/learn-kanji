import Link from "next/link"
import {
  ArrowRightIcon,
  BookOpenIcon,
  BookmarkXIcon,
  ClipboardCheckIcon,
  FileJsonIcon,
  RotateCcwIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const MODE_CARDS = [
  {
    href: "/learn",
    title: "Học chữ mới",
    badge: "Giai đoạn 1.3",
    description:
      "Khám phá mặt chữ theo Bài học, Bộ thủ hoặc Chủ đề kèm animation nét viết KanjiVG.",
    highlights: [
      "Âm Hán Việt in hoa và nghĩa tiếng Việt trọng tâm",
      "Phân tích bộ thủ chính, biến thể và câu chuyện chiết tự",
      "Đối chiếu chữ dễ nhầm và danh sách từ ghép liên quan",
    ],
    cta: "Mở màn hình học",
    icon: BookOpenIcon,
  },
  {
    href: "/review",
    title: "Ôn bài",
    badge: "Giai đoạn 1.4",
    description:
      "Ôn tập tự do các chữ đã học và từ ghép liên kết theo nhịp học cá nhân.",
    highlights: [
      "Hai chế độ: Trắc nghiệm nhanh và Lật thẻ (Flashcard)",
      "Không ép lịch SRS cố định làm gián đoạn luồng ôn",
      "Tự động ghi nhận mục cần chú ý vào Sổ từ sai",
    ],
    cta: "Vào chế độ ôn",
    icon: RotateCcwIcon,
  },
  {
    href: "/quiz",
    title: "Trắc nghiệm",
    badge: "Giai đoạn 1.4",
    description:
      "Luyện tập câu hỏi tự sinh từ kho chữ hoặc làm Bộ đề Gemini đã lưu.",
    highlights: [
      "Gợi ý (Hint) ẩn mặc định, bấm xem không trừ điểm",
      "Giải thích chi tiết cho từng phương án A, B, C, D",
      "Làm lại ngay các câu vừa sai ở cuối phiên luyện tập",
    ],
    cta: "Mở trắc nghiệm",
    icon: ClipboardCheckIcon,
  },
  {
    href: "/mistakes",
    title: "Sổ từ sai",
    badge: "Giai đoạn 1.4",
    description:
      "Gom riêng các chữ Hán và từ ghép hay nhầm để lọc, luyện lại và đánh dấu nắm chắc.",
    highlights: [
      "Hoạt động độc lập ở nền, tách biệt khỏi luồng Ôn bài",
      "Sắp xếp theo số lần sai hoặc thời điểm sai gần nhất",
      "Chọn nhiều mục để tạo phiên trắc nghiệm khắc phục lỗi",
    ],
    cta: "Xem sổ từ sai",
    icon: BookmarkXIcon,
  },
  {
    href: "/import",
    title: "Import dữ liệu AI",
    badge: "Giai đoạn 1.2",
    description:
      "Nạp bài học Kanji và Bộ đề Quiz JSON từ AI vào PostgreSQL chỉ với một lần dán.",
    highlights: [
      "Sẵn Prompt mẫu chuẩn cấu trúc JSON và quy tắc chiết tự",
      "Kiểm tra Zod hai mức (cảnh báo tự sửa & lỗi chặn)",
      "Xem trước MỚI / CẬP NHẬT và tự liên kết lại từ ghép",
    ],
    cta: "Đi tới trang Import",
    icon: FileJsonIcon,
  },
]

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Giai đoạn 1.1 · Nền tảng</Badge>
            <Badge variant="outline">Desktop-first · Local</Badge>
          </div>
          <CardTitle className="text-xl">
            Học Kanji qua Âm Hán Việt, Bộ thủ &amp; Chiết tự
          </CardTitle>
          <CardDescription>
            Vòng lặp học tập cốt lõi: Import bài học JSON từ AI → Quan sát nét
            viết và chiết tự → Ôn bài &amp; Trắc nghiệm kèm giải thích → Xử lý
            lỗi trong Sổ từ sai.
          </CardDescription>
          <CardAction>
            <Badge variant="outline">1 người dùng</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-1 rounded-2xl border bg-muted/40 p-4">
              <span className="text-xs font-medium text-muted-foreground">
                Nguyên tắc hiển thị
              </span>
              <span className="text-sm font-semibold">
                Chỉ chữ Hán &amp; Hán Việt
              </span>
              <p className="text-xs text-muted-foreground">
                Tập trung tuyệt đối vào mặt chữ, bộ thủ, chiết tự và nghĩa tiếng
                Việt của từ ghép để tránh quá tải thông tin.
              </p>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl border bg-muted/40 p-4">
              <span className="text-xs font-medium text-muted-foreground">
                Ví dụ chữ đơn
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold">電</span>
                <Badge variant="secondary">ĐIỆN</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Nghĩa: Sấm chớp, dòng điện · Bộ thủ chính: 雨 (VŨ)
              </p>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl border bg-muted/40 p-4">
              <span className="text-xs font-medium text-muted-foreground">
                Ví dụ từ ghép
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold">電車</span>
                <Badge variant="secondary">ĐIỆN XA</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Nghĩa: Tàu điện (xe chạy bằng điện)
              </p>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-3 border-t">
          <Button render={<Link href="/import" />} nativeButton={false}>
            <FileJsonIcon data-icon="inline-start" />
            Bắt đầu Import bài học
          </Button>
          <Button
            variant="outline"
            render={<Link href="/learn" />}
            nativeButton={false}
          >
            <BookOpenIcon data-icon="inline-start" />
            Xem luồng Học chữ mới
          </Button>
        </CardFooter>
      </Card>

      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">
            Các chế độ trong ứng dụng
          </h2>
          <p className="text-sm text-muted-foreground">
            Chọn một phân hệ bên dưới hoặc từ thanh điều hướng bên trái.
          </p>
        </div>
      </div>

      <Separator />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {MODE_CARDS.map((mode) => {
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
              <CardContent>
                <ul className="flex flex-col gap-2 text-xs text-muted-foreground">
                  {mode.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="border-t">
                <Button
                  variant="ghost"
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
    </div>
  )
}
