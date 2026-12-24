import Link from 'next/link'
import { AlertTriangleIcon, FileJsonIcon, OctagonXIcon, SparklesIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { TabsContent } from '@/components/ui/tabs'

export function GuideImportTab() {
  return (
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
              Nạp bài học mới kèm chữ Hán, bộ thủ, chiết tự tiếng Việt và từ ghép liên quan.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            <ol className="flex list-decimal flex-col gap-1.5 pl-4">
              <li>
                Mở{' '}
                <Link
                  href="/import"
                  className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
                >
                  Import dữ liệu AI
                </Link>{' '}
                và bấm <strong className="text-foreground">Copy Prompt mẫu</strong>.
              </li>
              <li>
                Dán Prompt vào AI (kèm danh sách chữ hoặc chủ đề muốn tạo) để nhận JSON chuẩn.
              </li>
              <li>
                Dán JSON vào khung nhập, bấm{' '}
                <strong className="text-foreground">Kiểm tra &amp; Xem trước</strong> để soi nhãn{' '}
                <Badge variant="secondary">MỚI</Badge> / <Badge variant="outline">CẬP NHẬT</Badge>.
              </li>
              <li>
                Bấm <strong className="text-foreground">Xác nhận Import</strong> để lưu toàn bộ bài
                học trong một Transaction.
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
              Chuyển bộ câu hỏi hay từ cuộc trò chuyện Gemini Web thành Bộ đề lưu cục bộ.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            <ol className="flex list-decimal flex-col gap-1.5 pl-4">
              <li>
                Ở tab thứ hai trên trang Import, bấm{' '}
                <strong className="text-foreground">Copy Prompt xuất JSON từ Gemini</strong>.
              </li>
              <li>Dán vào cuối phiên chat Gemini Web đang có bộ câu hỏi muốn lưu.</li>
              <li>
                Dán JSON nhận được vào ứng dụng và bấm{' '}
                <strong className="text-foreground">Kiểm tra &amp; Xem trước</strong> để xem trạng
                thái khớp kho.
              </li>
              <li>
                Bấm <strong className="text-foreground">Lưu bộ đề</strong> rồi mở lại ở mục{' '}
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
                Chữ Hán thiếu hoặc có nhiều hơn 1 bộ thủ chính (<code>is_primary = true</code>).
              </li>
              <li>
                Từ ghép (<code>compounds[].word</code>) không chứa chữ Hán cha đang khai báo.
              </li>
              <li>
                <code>variant_of</code> trỏ về chính bộ thủ đó.
              </li>
              <li>
                Bộ đề Quiz thiếu <code>title</code>/<code>questions</code>, không có đúng 4{' '}
                <code>options</code>, không có đúng 1 <code>isCorrect = true</code>, thiếu{' '}
                <code>rationale</code>, hoặc <code>lesson_code</code> không tồn tại trong kho.
              </li>
            </ul>
          </AlertDescription>
        </Alert>

        <Alert className="border-warning/40 bg-warning-subtle text-warning-foreground">
          <AlertTriangleIcon />
          <AlertTitle>Cảnh báo vàng — Tự chuẩn hóa hoặc nhắc nhở, vẫn cho import</AlertTitle>
          <AlertDescription className="text-foreground/85">
            <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
              <li>
                Tự động viết hoa <code>han_viet</code> của chữ Hán và cắt khoảng trắng thừa.
              </li>
              <li>
                Tự loại phần tử trùng và chính chữ đó khỏi <code>similar_kanjis</code>; bỏ trùng{' '}
                <code>topics</code>; giữ bản đầu tiên nếu chữ Hán bị lặp trong cùng file.
              </li>
              <li>
                Với Bộ đề Quiz: nhắc kiểm tra nếu có ký tự Hiragana/Katakana trong đề, thiếu{' '}
                <code>hint</code>, hoặc <code>target_kanji</code> / <code>target_compound</code>{' '}
                chưa có trong kho.
              </li>
            </ul>
          </AlertDescription>
        </Alert>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quy tắc gộp khi Import lại (CẬP NHẬT)</CardTitle>
          <CardDescription>
            An toàn khi cập nhật thêm từ ghép hoặc bổ sung bài học cho chữ Hán đã có sẵn trong kho.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-2xl border bg-muted/30 p-3">
            <p className="font-medium text-foreground">Ghi đè văn bản</p>
            <p className="mt-1 text-xs text-muted-foreground">
              <code>han_viet</code>, <code>meaning_vi</code>, <code>mnemonic</code>,{' '}
              <code>note</code> và tiêu đề bài học được cập nhật theo file JSON mới nhất.
            </p>
          </div>
          <div className="rounded-2xl border bg-muted/30 p-3">
            <p className="font-medium text-foreground">Gộp thêm liên kết &amp; Backfill</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Bộ thủ, chủ đề, chữ dễ nhìn nhầm và từ ghép được gộp thêm không mất liên kết cũ; tự
              quét nối lại từ ghép trước đó.
            </p>
          </div>
          <div className="rounded-2xl border bg-muted/30 p-3">
            <p className="font-medium text-foreground">Giữ nguyên tiến độ học</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Trạng thái <strong>Đã học</strong> và dữ liệu trong <strong>Sổ từ sai</strong> luôn
              được bảo toàn nguyên vẹn.
            </p>
          </div>
        </CardContent>
      </Card>
    </TabsContent>
  )
}
