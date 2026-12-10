import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRightIcon,
  BookOpenIcon,
  BookmarkXIcon,
  ClipboardCheckIcon,
  FileJsonIcon,
  KeyboardIcon,
  LayoutDashboardIcon,
  RotateCcwIcon,
} from "lucide-react"

import { GuideSupplements } from "@/app/guide/guide-supplements"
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
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export const metadata: Metadata = {
  title: "Hướng dẫn sử dụng",
  description:
    "Hướng dẫn bắt đầu nhanh 4 bước, bảng tóm tắt các chế độ học, phím tắt, quy trình Import AI và cách chạy cục bộ.",
}

const QUICK_START_STEPS = [
  {
    step: "Bước 1",
    title: "Nạp bài học AI",
    description:
      "Copy Prompt mẫu, dán JSON từ AI, kiểm tra Zod hai mức rồi bấm Xác nhận Import.",
    href: "/import",
    cta: "Mở trang Import",
    icon: FileJsonIcon,
  },
  {
    step: "Bước 2",
    title: "Học chữ & nét viết",
    description:
      "Xem nét viết KanjiVG, bộ thủ, câu chuyện chiết tự và bấm Đánh dấu đã học.",
    href: "/learn",
    cta: "Học chữ mới",
    icon: BookOpenIcon,
  },
  {
    step: "Bước 3",
    title: "Ôn bài & Trắc nghiệm",
    description:
      "Ôn tự do bằng Lật thẻ hoặc luyện 6 dạng trắc nghiệm, Luyện vô hạn và Bộ đề Gemini.",
    href: "/quiz",
    cta: "Làm trắc nghiệm",
    icon: ClipboardCheckIcon,
  },
  {
    step: "Bước 4",
    title: "Xử lý Sổ từ sai",
    description:
      "Gom tự động chữ và từ ghép hay nhầm để tạo bài luyện riêng và đánh dấu Đã nắm chắc.",
    href: "/mistakes",
    cta: "Mở Sổ từ sai",
    icon: BookmarkXIcon,
  },
] as const

const MODE_SUMMARY_ROWS = [
  {
    href: "/",
    name: "Tổng quan",
    route: "/",
    icon: LayoutDashboardIcon,
    summary:
      "Theo dõi tổng chữ đã học, tiến độ theo từng bài, top mục sai nhiều nhất và vào nhanh 3 chế độ lõi.",
  },
  {
    href: "/learn",
    name: "Học chữ mới",
    route: "/learn",
    icon: BookOpenIcon,
    summary:
      "Lọc theo Bài học, Bộ thủ (gộp biến thể về bộ gốc) hoặc Chủ đề; xem KanjiVG, chiết tự, chữ dễ nhầm, từ ghép và Sửa nhanh.",
  },
  {
    href: "/review",
    name: "Ôn bài",
    route: "/review",
    icon: RotateCcwIcon,
    summary:
      "Ôn tự do bằng Trắc nghiệm hoặc Lật thẻ (Flashcard). Chỉ lấy chữ Đã học; từ ghép mở khóa khi gắn với ≥ 1 chữ đã học.",
  },
  {
    href: "/quiz",
    name: "Trắc nghiệm",
    route: "/quiz",
    icon: ClipboardCheckIcon,
    summary:
      "6 dạng đề tự sinh (dạng 1, 2, 5, 6 cần ≥ 4 chữ; dạng 3, 4 cần ≥ 4 từ ghép), Luyện vô hạn và Bộ đề Gemini (không bị giới hạn số lượng).",
  },
  {
    href: "/mistakes",
    name: "Sổ từ sai",
    route: "/mistakes",
    icon: BookmarkXIcon,
    summary:
      "Lọc Chữ đơn / Từ ghép, sắp xếp theo tần suất hoặc mới sai; tick chọn để tạo bài luyện riêng hoặc Đánh dấu đã nắm chắc.",
  },
  {
    href: "/import",
    name: "Import dữ liệu AI",
    route: "/import",
    icon: FileJsonIcon,
    summary:
      "Nhập Bài học Kanji (1 file = 1 bài) hoặc Bộ đề Quiz (Gemini) qua JSON chuẩn có kiểm tra Zod hai mức và xem trước.",
  },
] as const

export default function GuidePage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Hướng dẫn bắt đầu nhanh</CardTitle>
          <CardDescription>
            Kanji Hán Việt giúp bạn nhận diện mặt chữ Hán qua{" "}
            <strong className="font-medium text-foreground">Âm Hán Việt</strong>
            , <strong className="font-medium text-foreground">Bộ thủ</strong>,{" "}
            <strong className="font-medium text-foreground">
              Câu chuyện chiết tự
            </strong>{" "}
            và{" "}
            <strong className="font-medium text-foreground">Từ ghép</strong>.
            Ứng dụng chủ đích không hiển thị âm đọc tiếng Nhật (On/Kun) và không
            ép lịch ôn SRS.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Quick Start · 4 bước</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-wrap gap-2 border-t">
          <Button render={<Link href="/import" />} nativeButton={false}>
            <FileJsonIcon data-icon="inline-start" />
            Import dữ liệu AI
          </Button>
          <Button
            variant="outline"
            render={<Link href="/learn" />}
            nativeButton={false}
          >
            <BookOpenIcon data-icon="inline-start" />
            Học chữ mới
          </Button>
        </CardFooter>
      </Card>

      <section
        className="flex flex-col gap-3"
        aria-label="Lộ trình 4 bước khép kín"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">
            Lộ trình học 4 bước khép kín
          </h2>
          <p className="text-sm text-muted-foreground">
            Hoàn thành vòng lặp từ nạp dữ liệu AI đến luyện tập và xử lý điểm
            yếu.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {QUICK_START_STEPS.map((item) => {
            const Icon = item.icon
            return (
              <Card key={item.step} className="justify-between">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                      <Icon />
                    </div>
                    <CardTitle>{item.title}</CardTitle>
                  </div>
                  <CardAction>
                    <Badge variant="outline">{item.step}</Badge>
                  </CardAction>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
                <CardFooter className="border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-between"
                    render={<Link href={item.href} />}
                    nativeButton={false}
                  >
                    <span>{item.cta}</span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </section>

      <section
        className="grid gap-6 lg:grid-cols-3"
        aria-label="Bảng tóm tắt chế độ và phím tắt"
      >
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Tóm tắt các màn hình &amp; chế độ</CardTitle>
            <CardDescription>
              Chức năng chính và điều kiện dữ liệu của từng khu vực trong ứng
              dụng.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Màn hình</TableHead>
                  <TableHead>Mục đích &amp; Điểm chính</TableHead>
                  <TableHead className="text-right">Mở nhanh</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MODE_SUMMARY_ROWS.map((row) => {
                  const Icon = row.icon
                  return (
                    <TableRow key={row.href}>
                      <TableCell className="align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Icon className="size-4 shrink-0 text-muted-foreground" />
                          <div className="flex flex-col">
                            <span className="font-medium">{row.name}</span>
                            <code className="font-mono text-xs text-muted-foreground">
                              {row.route}
                            </code>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="align-top text-xs leading-relaxed whitespace-normal text-muted-foreground">
                        {row.summary}
                      </TableCell>
                      <TableCell className="text-right align-top">
                        <Button
                          variant="outline"
                          size="xs"
                          render={<Link href={row.href} />}
                          nativeButton={false}
                        >
                          <span>Mở</span>
                          <ArrowRightIcon data-icon="inline-end" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="justify-between lg:col-span-1">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                <KeyboardIcon />
              </div>
              <CardTitle>Phím tắt &amp; Thao tác nhanh</CardTitle>
            </div>
            <CardDescription>
              Các phím tắt toàn cục và mẹo thao tác ngay trên giao diện.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2.5 text-sm">
              <div className="flex items-center justify-between gap-3 rounded-2xl border bg-muted/30 px-3 py-2">
                <span className="text-xs text-muted-foreground">
                  Đóng/mở thanh điều hướng bên
                </span>
                <KbdGroup>
                  <Kbd>Ctrl + B</Kbd>
                  <span className="text-xs text-muted-foreground">/</span>
                  <Kbd>⌘ + B</Kbd>
                </KbdGroup>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl border bg-muted/30 px-3 py-2">
                <span className="text-xs text-muted-foreground">
                  Đổi giao diện Sáng / Tối (khi không nhập chữ)
                </span>
                <Kbd>D</Kbd>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-2 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                Thao tác hữu ích khi học
              </p>
              <ul className="flex list-disc flex-col gap-1.5 pl-4">
                <li>
                  Nút <strong className="text-foreground">Gợi ý (Hint)</strong>{" "}
                  trong Trắc nghiệm không trừ điểm và không ghi nhận sai.
                </li>
                <li>
                  Sau khi chọn đáp án (trạng thái Reviewed), có thể bấm mở thêm
                  giải thích của 2 phương án còn lại trước khi bấm{" "}
                  <strong className="text-foreground">Câu tiếp theo</strong>.
                </li>
                <li>
                  Ở trang Học chữ mới, bấm trực tiếp vào{" "}
                  <strong className="text-foreground">Chữ dễ nhìn nhầm</strong>{" "}
                  đã có trong kho để mở nhanh thẻ chữ đó.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </section>

      <Separator />

      <section
        className="flex flex-col gap-4"
        aria-label="Chi tiết theo chủ đề"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">
            Chi tiết theo chủ đề
          </h2>
          <p className="text-sm text-muted-foreground">
            Tra cứu nhanh quy trình Import AI, mẹo sử dụng và lệnh chạy cục bộ.
          </p>
        </div>

        <GuideSupplements />
      </section>
    </div>
  )
}
