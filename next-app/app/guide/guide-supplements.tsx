"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BookmarkXIcon,
  CheckIcon,
  CopyIcon,
  FileJsonIcon,
  OctagonXIcon,
  PencilLineIcon,
  PlayIcon,
  SparklesIcon,
  TerminalIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

function CommandCopyBlock({
  label,
  command,
  note,
}: {
  label: string
  command: string
  note?: string
}) {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      toast.success(`Đã sao chép lệnh: ${command}`)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error("Không thể sao chép vào clipboard.")
    }
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={handleCopy}
          aria-label={`Sao chép lệnh ${command}`}
        >
          {copied ? (
            <>
              <CheckIcon data-icon="inline-start" />
              Đã chép
            </>
          ) : (
            <>
              <CopyIcon data-icon="inline-start" />
              Sao chép
            </>
          )}
        </Button>
      </div>
      <code className="overflow-x-auto rounded-xl bg-background px-3 py-2 font-mono text-xs text-foreground">
        {command}
      </code>
      {note ? (
        <p className="text-xs text-muted-foreground">{note}</p>
      ) : null}
    </div>
  )
}

export function GuideSupplements() {
  return (
    <Tabs defaultValue="import" className="gap-4">
      <TabsList className="flex-wrap">
        <TabsTrigger value="import">
          <FileJsonIcon />
          Import AI &amp; Lỗi JSON
        </TabsTrigger>
        <TabsTrigger value="tips">
          <PencilLineIcon />
          Mẹo học &amp; Sổ từ sai
        </TabsTrigger>
        <TabsTrigger value="local">
          <TerminalIcon />
          Chạy cục bộ &amp; KanjiVG
        </TabsTrigger>
      </TabsList>

      <TabsContent value="import" className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                  <FileJsonIcon />
                </div>
                <CardTitle>Tab 1 · Import Bài học Kanji</CardTitle>
              </div>
              <CardAction>
                <Badge variant="outline">8–10 chữ / bài</Badge>
              </CardAction>
              <CardDescription>
                Nạp bài học mới kèm chữ Hán, bộ thủ, chiết tự tiếng Việt và từ
                ghép liên quan.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
              <ol className="flex list-decimal flex-col gap-1.5 pl-4">
                <li>
                  Mở{" "}
                  <Link
                    href="/import"
                    className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
                  >
                    Import dữ liệu AI
                  </Link>{" "}
                  và bấm <strong className="text-foreground">Copy Prompt mẫu</strong>.
                </li>
                <li>
                  Dán Prompt vào AI (kèm danh sách chữ hoặc chủ đề muốn tạo) để
                  nhận JSON chuẩn.
                </li>
                <li>
                  Dán JSON vào khung nhập, bấm{" "}
                  <strong className="text-foreground">
                    Kiểm tra &amp; Xem trước
                  </strong>{" "}
                  để soi nhãn <Badge variant="secondary">MỚI</Badge> /{" "}
                  <Badge variant="outline">CẬP NHẬT</Badge>.
                </li>
                <li>
                  Bấm <strong className="text-foreground">Xác nhận Import</strong>{" "}
                  để lưu toàn bộ bài học trong một Transaction.
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                  <SparklesIcon />
                </div>
                <CardTitle>Tab 2 · Import Bộ đề Quiz (Gemini)</CardTitle>
              </div>
              <CardAction>
                <Badge variant="outline">4 phương án</Badge>
              </CardAction>
              <CardDescription>
                Chuyển bộ câu hỏi hay từ cuộc trò chuyện Gemini Web thành Bộ đề
                lưu cục bộ.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
              <ol className="flex list-decimal flex-col gap-1.5 pl-4">
                <li>
                  Ở tab thứ hai trên trang Import, bấm{" "}
                  <strong className="text-foreground">
                    Copy Prompt xuất JSON từ Gemini
                  </strong>
                  .
                </li>
                <li>
                  Dán vào cuối phiên chat Gemini Web đang có bộ câu hỏi muốn lưu.
                </li>
                <li>
                  Dán JSON nhận được vào ứng dụng và bấm{" "}
                  <strong className="text-foreground">
                    Kiểm tra &amp; Xem trước
                  </strong>{" "}
                  để xem trạng thái khớp kho.
                </li>
                <li>
                  Bấm <strong className="text-foreground">Lưu bộ đề</strong> rồi
                  mở lại ở mục{" "}
                  <Link
                    href="/quiz"
                    className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
                  >
                    Trắc nghiệm
                  </Link>
                  .
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Alert variant="destructive">
            <OctagonXIcon />
            <AlertTitle>Lỗi đỏ — Chặn import, cần sửa JSON</AlertTitle>
            <AlertDescription>
              <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
                <li>
                  <code>character</code> không phải đúng 1 ký tự chữ Hán.
                </li>
                <li>
                  Chữ Hán thiếu hoặc có nhiều hơn 1 bộ thủ chính (
                  <code>is_primary = true</code>).
                </li>
                <li>
                  Từ ghép (<code>compounds[].word</code>) không chứa chữ Hán cha
                  đang khai báo.
                </li>
                <li>
                  <code>variant_of</code> trỏ về chính bộ thủ đó.
                </li>
                <li>
                  Bộ đề Quiz thiếu <code>title</code>/<code>questions</code>,
                  không có đúng 4 <code>options</code>, không có đúng 1{" "}
                  <code>isCorrect = true</code>, thiếu <code>rationale</code>,
                  hoặc <code>lesson_code</code> không tồn tại trong kho.
                </li>
              </ul>
            </AlertDescription>
          </Alert>

          <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-200">
            <AlertTriangleIcon />
            <AlertTitle>
              Cảnh báo vàng — Tự chuẩn hóa hoặc nhắc nhở, vẫn cho import
            </AlertTitle>
            <AlertDescription className="text-amber-950/85 dark:text-amber-200/85">
              <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
                <li>
                  Tự động viết hoa <code>han_viet</code> của chữ Hán và cắt
                  khoảng trắng thừa.
                </li>
                <li>
                  Tự loại phần tử trùng và chính chữ đó khỏi{" "}
                  <code>similar_kanjis</code>; bỏ trùng <code>topics</code>; giữ
                  bản đầu tiên nếu chữ Hán bị lặp trong cùng file.
                </li>
                <li>
                  Với Bộ đề Quiz: nhắc kiểm tra nếu có ký tự Hiragana/Katakana
                  trong đề, thiếu <code>hint</code>, hoặc{" "}
                  <code>target_kanji</code> / <code>target_compound</code> chưa
                  có trong kho.
                </li>
              </ul>
            </AlertDescription>
          </Alert>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Quy tắc gộp khi Import lại (CẬP NHẬT)</CardTitle>
            <CardDescription>
              An toàn khi cập nhật thêm từ ghép hoặc bổ sung bài học cho chữ Hán
              đã có sẵn trong kho.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-2xl border bg-muted/30 p-3">
              <p className="font-medium text-foreground">Ghi đè văn bản</p>
              <p className="mt-1 text-xs text-muted-foreground">
                <code>han_viet</code>, <code>meaning_vi</code>,{" "}
                <code>mnemonic</code>, <code>note</code> và tiêu đề bài học được
                cập nhật theo file JSON mới nhất.
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-3">
              <p className="font-medium text-foreground">
                Gộp thêm liên kết &amp; Backfill
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Bộ thủ, chủ đề, chữ dễ nhìn nhầm và từ ghép được gộp thêm không
                mất liên kết cũ; tự quét nối lại từ ghép trước đó.
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-3">
              <p className="font-medium text-foreground">
                Giữ nguyên tiến độ học
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Trạng thái <strong>Đã học</strong> và dữ liệu trong{" "}
                <strong>Sổ từ sai</strong> luôn được bảo toàn nguyên vẹn.
              </p>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="tips" className="grid gap-4 md:grid-cols-3">
        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                <PencilLineIcon />
              </div>
              <CardTitle>Sửa nhanh (Inline Edit)</CardTitle>
            </div>
            <CardDescription>
              Chỉnh nội dung AI sinh sai ngay trên màn hình học mà không cần
              import lại JSON.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
            <p>
              Tại{" "}
              <Link
                href="/learn"
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              >
                Học chữ mới
              </Link>
              , bấm nút <strong className="text-foreground">Sửa nhanh</strong>{" "}
              trên thẻ chữ Hán hoặc trên từng dòng từ ghép để sửa Âm Hán Việt,
              Nghĩa tiếng Việt, Câu chuyện chiết tự và Chữ dễ nhìn nhầm.
            </p>
            <p>
              Lưu ý: nếu về sau bạn import lại chính chữ Hán đó từ file JSON, các
              trường văn bản đã sửa tay sẽ bị ghi đè theo file mới.
            </p>
          </CardContent>
        </Card>

        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                <PlayIcon />
              </div>
              <CardTitle>Trình phát nét KanjiVG</CardTitle>
            </div>
            <CardDescription>
              Luyện nhận mặt chữ trực quan qua thứ tự từng nét vẽ chuẩn vector.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
            <ul className="flex list-disc flex-col gap-1.5 pl-4">
              <li>
                Điều khiển <strong className="text-foreground">Phát / Tạm dừng</strong>{" "}
                và <strong className="text-foreground">Phát lại</strong> bất kỳ
                lúc nào.
              </li>
              <li>
                Đổi tốc độ vẽ linh hoạt giữa{" "}
                <Badge variant="outline">0.5x</Badge>{" "}
                <Badge variant="outline">1x</Badge>{" "}
                <Badge variant="outline">2x</Badge>.
              </li>
              <li>
                Bật/tắt <strong className="text-foreground">Số thứ tự nét</strong>{" "}
                tùy mức độ quen mặt chữ. Nếu chưa tải SVG cục bộ, khung tự hiện
                chữ Hán tĩnh cỡ lớn.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground [&>svg]:size-4">
                <BookmarkXIcon />
              </div>
              <CardTitle>Cơ chế Sổ từ sai</CardTitle>
            </div>
            <CardDescription>
              Tự gom điểm yếu ở nền, không làm gián đoạn luồng ôn bài tự do.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
            <ul className="flex list-disc flex-col gap-1.5 pl-4">
              <li>
                Tự ghi nhận khi trả lời sai ở Trắc nghiệm/Ôn bài, nối sai ở bài
                Nối cặp 4×4, hoặc bấm <strong className="text-foreground">Quên</strong>{" "}
                khi Lật thẻ.
              </li>
              <li>
                Chỉ tính ở <strong className="text-foreground">lần sai đầu tiên</strong>{" "}
                trong phiên; bấm{" "}
                <strong className="text-foreground">
                  Làm lại các câu vừa sai
                </strong>{" "}
                sẽ không cộng dồn số lần sai.
              </li>
              <li>
                Câu trong Bộ đề Gemini chỉ ghi vào Sổ từ sai khi chữ/từ mục tiêu
                đã có trong kho. Bấm{" "}
                <strong className="text-foreground">Đánh dấu đã nắm chắc</strong>{" "}
                để ẩn khỏi danh sách cần luyện.
              </li>
            </ul>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="local" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Chạy phát triển cục bộ (Khuyên dùng trên Windows)</CardTitle>
            <CardDescription>
              PostgreSQL 16 chạy trong Docker (cổng 15432), Next.js chạy trực
              tiếp bằng pnpm để phản hồi tức thì.
            </CardDescription>
            <CardAction>
              <Badge variant="secondary">Dev Mode</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <CommandCopyBlock
              label="1. Khởi động Database (tại thư mục gốc repo)"
              command="docker compose up db -d"
              note="Mở PostgreSQL 16 ở cổng 15432 với volume bền vững learn_kanji_pgdata."
            />
            <CommandCopyBlock
              label="2. Đồng bộ nét viết KanjiVG (chạy 1 lần trong next-app/)"
              command="pnpm kanjivg:sync"
              note="Tải SVG nét viết chuẩn từ KanjiVG về next-app/public/kanjivg/ (không commit vào git)."
            />
            <CommandCopyBlock
              label="3. Khởi chạy ứng dụng web (trong next-app/)"
              command="pnpm dev"
              note="Mở http://localhost:3000 sau khi Next.js sẵn sàng."
            />
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Khi cập nhật Prisma schema:</span>
              <div className="flex flex-wrap gap-1.5 font-mono">
                <Badge variant="outline">pnpm db:generate</Badge>
                <Badge variant="outline">pnpm db:migrate</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="justify-between">
          <CardHeader>
            <CardTitle>Chạy học thật trọn bộ bằng Docker Compose</CardTitle>
            <CardDescription>
              Đóng gói Next.js production (standalone) và PostgreSQL 16 cùng một
              lệnh, tự động chạy migration khi khởi động.
            </CardDescription>
            <CardAction>
              <Badge variant="outline">Production Local</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <CommandCopyBlock
              label="Dựng và chạy cả db + app (tại thư mục gốc repo)"
              command="docker compose up -d --build"
              note="Container app tự chạy prisma migrate deploy trước khi phục vụ tại http://localhost:3000."
            />
            <div className="rounded-2xl border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Lưu ý dữ liệu &amp; bản quyền</p>
              <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4">
                <li>
                  Nếu muốn dùng nét viết động khi chạy Docker, hãy chạy{" "}
                  <code>pnpm kanjivg:sync</code> trước khi build image để đóng gói
                  thư mục <code>public/kanjivg/</code>.
                </li>
                <li>
                  Toàn bộ bài học, trạng thái đã học và Sổ từ sai được lưu trong
                  volume <code>learn_kanji_pgdata</code>.
                </li>
              </ul>
            </div>
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                render={<Link href="/" />}
                nativeButton={false}
              >
                <span>Về trang Tổng quan</span>
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  )
}
