"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  CopyIcon,
  EyeIcon,
  FileJsonIcon,
  OctagonXIcon,
  SparklesIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  confirmLessonImportAction,
  confirmQuizSetImportAction,
  previewLessonImportAction,
  previewQuizSetImportAction,
  type LessonImportActionState,
  type LessonPreviewActionState,
  type QuizImportActionState,
  type QuizPreviewActionState,
} from "@/app/import/actions"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  GEMINI_QUIZ_EXPORT_PROMPT,
  LESSON_IMPORT_PROMPT,
} from "@/lib/import/prompts"
import type { ValidationIssue } from "@/lib/import/lesson-schema"

type ImportWorkspaceProps = {
  sampleLessonJson: string
}

function ValidationIssuesPanel({
  errors,
  warnings,
}: {
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}) {
  if (errors.length === 0 && warnings.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-3">
      {errors.length > 0 && (
        <Alert variant="destructive">
          <OctagonXIcon />
          <AlertTitle>
            Phát hiện {errors.length} lỗi đỏ (chặn import)
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-1 flex flex-col gap-1.5">
              {errors.map((issue, idx) => (
                <li key={`${issue.path}-${idx}`} className="flex flex-wrap items-baseline gap-2">
                  <Badge variant="outline" className="font-mono">
                    {issue.path}
                  </Badge>
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {warnings.length > 0 && (
        <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-200">
          <AlertTriangleIcon />
          <AlertTitle>
            {warnings.length} cảnh báo vàng (vẫn cho phép import)
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-1 flex flex-col gap-1.5">
              {warnings.map((issue, idx) => (
                <li key={`${issue.path}-${idx}`} className="flex flex-wrap items-baseline gap-2">
                  <Badge variant="outline" className="font-mono">
                    {issue.path}
                  </Badge>
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

function LessonImportTab({ sampleLessonJson }: { sampleLessonJson: string }) {
  const [rawJson, setRawJson] = React.useState("")
  const [showPrompt, setShowPrompt] = React.useState(false)
  const [previewState, setPreviewState] =
    React.useState<LessonPreviewActionState | null>(null)
  const [importState, setImportState] =
    React.useState<LessonImportActionState | null>(null)
  const [isPendingPreview, startPreviewTransition] = React.useTransition()
  const [isPendingImport, startImportTransition] = React.useTransition()

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(LESSON_IMPORT_PROMPT)
      toast.success("Đã sao chép Prompt mẫu tạo bài học Kanji.")
    } catch {
      toast.error("Không thể truy cập clipboard. Hãy mở xem và sao chép thủ công.")
      setShowPrompt(true)
    }
  }

  function handleLoadSample() {
    setRawJson(sampleLessonJson)
    setPreviewState(null)
    setImportState(null)
    toast.success("Đã nạp dữ liệu JSON mẫu N5-01.")
  }

  function handleClear() {
    setRawJson("")
    setPreviewState(null)
    setImportState(null)
  }

  function handleJsonChange(value: string) {
    setRawJson(value)
    setPreviewState(null)
    setImportState(null)
  }

  function handlePreview() {
    setImportState(null)
    startPreviewTransition(async () => {
      const result = await previewLessonImportAction(rawJson)
      setPreviewState(result)
      if (!result.ok) {
        toast.error("Dữ liệu JSON chưa hợp lệ, vui lòng kiểm tra lỗi đỏ.")
      } else if (result.warnings.length > 0) {
        toast.warning(
          `Dữ liệu hợp lệ với ${result.warnings.length} cảnh báo vàng đã tự chuẩn hóa.`
        )
      } else {
        toast.success("Kiểm tra hợp lệ! Xem trước dữ liệu bên dưới.")
      }
    })
  }

  function handleConfirmImport() {
    startImportTransition(async () => {
      const result = await confirmLessonImportAction(rawJson)
      setImportState(result)
      if (result.ok && result.result) {
        toast.success(
          `Đã import bài ${result.result.lessonCode} (${result.result.kanjisCreated} chữ mới, ${result.result.kanjisUpdated} cập nhật).`
        )
        const refreshed = await previewLessonImportAction(rawJson)
        setPreviewState(refreshed)
      } else {
        toast.error("Import thất bại, vui lòng kiểm tra chi tiết lỗi.")
      }
    })
  }

  const activeErrors = importState?.errors.length
    ? importState.errors
    : (previewState?.errors ?? [])
  const activeWarnings = importState?.warnings.length
    ? importState.warnings
    : (previewState?.warnings ?? [])
  const canConfirm =
    Boolean(previewState?.ok && previewState.preview) &&
    !isPendingPreview &&
    !isPendingImport

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Bước 1 · Lấy Prompt chuẩn tạo bài học Kanji</CardTitle>
          <CardDescription>
            Sao chép prompt mẫu để yêu cầu AI xuất đúng cấu trúc JSON bài học
            (âm Hán Việt, chiết tự tiếng Việt, bộ thủ và từ ghép — không âm đọc
            tiếng Nhật).
          </CardDescription>
          <CardAction>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowPrompt((prev) => !prev)}
              >
                <EyeIcon data-icon="inline-start" />
                {showPrompt ? "Ẩn nội dung" : "Xem nội dung"}
              </Button>
              <Button type="button" size="sm" onClick={handleCopyPrompt}>
                <CopyIcon data-icon="inline-start" />
                Copy Prompt mẫu
              </Button>
            </div>
          </CardAction>
        </CardHeader>
        {showPrompt && (
          <CardContent>
            <Textarea
              readOnly
              value={LESSON_IMPORT_PROMPT}
              className="min-h-64 font-mono text-xs"
            />
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bước 2 · Dán JSON bài học &amp; Kiểm tra (Zod)</CardTitle>
          <CardDescription>
            Mỗi file JSON tương ứng với đúng 1 bài học. Bạn có thể nạp nhanh
            bài mẫu N5-01 để kiểm thử luồng import.
          </CardDescription>
          <CardAction>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleLoadSample}
              >
                <FileJsonIcon data-icon="inline-start" />
                Nạp JSON mẫu N5-01
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                disabled={!rawJson && !previewState && !importState}
              >
                <Trash2Icon data-icon="inline-start" />
                Xóa trắng
              </Button>
            </div>
          </CardAction>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={activeErrors.length > 0 || undefined}>
              <FieldLabel htmlFor="lesson-json-input">
                Nội dung JSON bài học Kanji
              </FieldLabel>
              <Textarea
                id="lesson-json-input"
                value={rawJson}
                onChange={(event) => handleJsonChange(event.target.value)}
                placeholder='Dán khối JSON bài học vào đây (ví dụ: { "lesson": { "code": "N5-01", ... }, "kanjis": [...] })'
                aria-invalid={activeErrors.length > 0 || undefined}
                className="min-h-72 font-mono text-xs"
              />
              <FieldDescription>
                Hệ thống kiểm tra hai mức: tự chuẩn hóa (viết hoa âm Hán Việt,
                cắt khoảng trắng, loại trùng) với cảnh báo vàng và chặn lưu nếu
                gặp lỗi đỏ.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t">
          <div className="text-xs text-muted-foreground">
            {rawJson.trim()
              ? `Độ dài hiện tại: ${rawJson.length.toLocaleString("vi-VN")} ký tự`
              : "Chưa có dữ liệu JSON."}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handlePreview}
              disabled={isPendingPreview || isPendingImport}
            >
              {isPendingPreview ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <EyeIcon data-icon="inline-start" />
              )}
              Kiểm tra &amp; Xem trước
            </Button>
            <Button
              type="button"
              onClick={handleConfirmImport}
              disabled={!canConfirm}
            >
              {isPendingImport ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              Xác nhận Import
            </Button>
          </div>
        </CardFooter>
      </Card>

      <ValidationIssuesPanel errors={activeErrors} warnings={activeWarnings} />

      {importState?.ok && importState.result && (
        <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-200">
          <CheckCircle2Icon />
          <AlertTitle>
            Import thành công bài {importState.result.lessonCode} —{" "}
            {importState.result.lessonTitle}
          </AlertTitle>
          <AlertDescription>
            <div className="mt-1 flex flex-col gap-2">
              <p>
                Chữ Hán: {importState.result.kanjisCreated} tạo mới,{" "}
                {importState.result.kanjisUpdated} cập nhật · Từ ghép:{" "}
                {importState.result.compoundsCreated} tạo mới,{" "}
                {importState.result.compoundsUpdated} cập nhật · Backfill liên
                kết: {importState.result.backfilledCompoundLinks} từ ghép-chữ,{" "}
                {importState.result.backfilledQuizQuestions} câu hỏi quiz.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  render={<Link href="/learn" />}
                  nativeButton={false}
                >
                  <BookOpenIcon data-icon="inline-start" />
                  Mở màn hình Học chữ mới
                </Button>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {previewState?.ok && previewState.preview && (
        <Card>
          <CardHeader>
            <CardTitle>
              Bước 3 · Xem trước dữ liệu Import ({previewState.preview.lesson.code})
            </CardTitle>
            <CardDescription>
              {previewState.preview.lesson.title}
              {previewState.preview.lesson.jlptLevel
                ? ` · Cấp độ ${previewState.preview.lesson.jlptLevel}`
                : ""}{" "}
              · Thứ tự sắp xếp #{previewState.preview.lesson.orderIndex}
            </CardDescription>
            <CardAction>
              <Badge
                variant={
                  previewState.preview.lesson.status === "MỚI"
                    ? "default"
                    : "secondary"
                }
              >
                Bài học: {previewState.preview.lesson.status}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                Chữ Hán: {previewState.preview.stats.newKanjis} mới /{" "}
                {previewState.preview.stats.updatedKanjis} cập nhật
              </Badge>
              <Badge variant="outline">
                Từ ghép: {previewState.preview.stats.newCompounds} mới /{" "}
                {previewState.preview.stats.updatedCompounds} cập nhật
              </Badge>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">
                Danh sách Chữ Hán ({previewState.preview.kanjis.length})
              </h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Chữ</TableHead>
                    <TableHead>Âm Hán Việt</TableHead>
                    <TableHead>Nghĩa tiếng Việt</TableHead>
                    <TableHead>Bộ thủ chính</TableHead>
                    <TableHead>Từ ghép</TableHead>
                    <TableHead className="text-right">Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewState.preview.kanjis.map((k) => (
                    <TableRow key={k.character}>
                      <TableCell className="text-lg font-semibold">
                        {k.character}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{k.hanViet}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {k.meaningVi}
                      </TableCell>
                      <TableCell>{k.primaryRadical}</TableCell>
                      <TableCell>{k.compoundCount}</TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            k.status === "MỚI" ? "default" : "secondary"
                          }
                        >
                          {k.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {previewState.preview.compounds.length > 0 && (
              <>
                <Separator />
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-medium">
                    Danh sách Từ ghép ({previewState.preview.compounds.length})
                  </h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Từ ghép</TableHead>
                        <TableHead>Hán Việt</TableHead>
                        <TableHead>Nghĩa tiếng Việt</TableHead>
                        <TableHead>Chữ cha</TableHead>
                        <TableHead className="text-right">Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewState.preview.compounds.map((c) => (
                        <TableRow key={c.word}>
                          <TableCell className="text-base font-semibold">
                            {c.word}
                          </TableCell>
                          <TableCell>{c.hanViet}</TableCell>
                          <TableCell className="whitespace-normal">
                            {c.meaningVi}
                          </TableCell>
                          <TableCell>{c.parentKanjis.join(", ")}</TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant={
                                c.status === "MỚI" ? "default" : "secondary"
                              }
                            >
                              {c.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
          <CardFooter className="justify-between border-t">
            <span className="text-xs text-muted-foreground">
              Khi cập nhật: giữ nguyên trạng thái Đã học và Sổ từ sai; chỉ ghi
              đè văn bản và gộp thêm liên kết mới.
            </span>
            <Button
              type="button"
              onClick={handleConfirmImport}
              disabled={!canConfirm}
            >
              {isPendingImport ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              Xác nhận Import
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  )
}

function QuizSetImportTab() {
  const [rawJson, setRawJson] = React.useState("")
  const [showPrompt, setShowPrompt] = React.useState(false)
  const [previewState, setPreviewState] =
    React.useState<QuizPreviewActionState | null>(null)
  const [importState, setImportState] =
    React.useState<QuizImportActionState | null>(null)
  const [isPendingPreview, startPreviewTransition] = React.useTransition()
  const [isPendingImport, startImportTransition] = React.useTransition()

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(GEMINI_QUIZ_EXPORT_PROMPT)
      toast.success("Đã sao chép Prompt xuất bộ đề JSON từ Gemini.")
    } catch {
      toast.error("Không thể truy cập clipboard. Hãy mở xem và sao chép thủ công.")
      setShowPrompt(true)
    }
  }

  function handleClear() {
    setRawJson("")
    setPreviewState(null)
    setImportState(null)
  }

  function handleJsonChange(value: string) {
    setRawJson(value)
    setPreviewState(null)
    setImportState(null)
  }

  function handlePreview() {
    setImportState(null)
    startPreviewTransition(async () => {
      const result = await previewQuizSetImportAction(rawJson)
      setPreviewState(result)
      if (!result.ok) {
        toast.error("Bộ đề có lỗi đỏ, vui lòng kiểm tra và sửa JSON.")
      } else if (result.warnings.length > 0) {
        toast.warning(
          `Bộ đề hợp lệ với ${result.warnings.length} cảnh báo vàng.`
        )
      } else {
        toast.success("Bộ đề hợp lệ! Xem trạng thái khớp kho bên dưới.")
      }
    })
  }

  function handleSaveQuizSet() {
    startImportTransition(async () => {
      const result = await confirmQuizSetImportAction(rawJson)
      setImportState(result)
      if (result.ok && result.result) {
        toast.success(
          `Đã lưu bộ đề "${result.result.title}" (${result.result.questionCount} câu hỏi).`
        )
      } else {
        toast.error("Lưu bộ đề thất bại, vui lòng kiểm tra lỗi.")
      }
    })
  }

  const activeErrors = importState?.errors.length
    ? importState.errors
    : (previewState?.errors ?? [])
  const activeWarnings = importState?.warnings.length
    ? importState.warnings
    : (previewState?.warnings ?? [])
  const canSave =
    Boolean(previewState?.ok && previewState.preview) &&
    !isPendingPreview &&
    !isPendingImport

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            Bước 1 · Lấy Prompt xuất JSON từ phiên chat Gemini Web
          </CardTitle>
          <CardDescription>
            Dán prompt này vào cuối cuộc trò chuyện luyện trắc nghiệm trên Gemini
            Web để chuyển toàn bộ câu hỏi kèm gợi ý và giải thích từng đáp án
            sang JSON chuẩn.
          </CardDescription>
          <CardAction>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowPrompt((prev) => !prev)}
              >
                <EyeIcon data-icon="inline-start" />
                {showPrompt ? "Ẩn nội dung" : "Xem nội dung"}
              </Button>
              <Button type="button" size="sm" onClick={handleCopyPrompt}>
                <CopyIcon data-icon="inline-start" />
                Copy Prompt xuất JSON từ Gemini
              </Button>
            </div>
          </CardAction>
        </CardHeader>
        {showPrompt && (
          <CardContent>
            <Textarea
              readOnly
              value={GEMINI_QUIZ_EXPORT_PROMPT}
              className="min-h-64 font-mono text-xs"
            />
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bước 2 · Dán JSON Bộ đề Quiz &amp; Kiểm tra</CardTitle>
          <CardDescription>
            Kiểm tra cấu trúc 4 phương án có giải thích (rationale), kiểm tra mã
            bài học gắn kèm và đối chiếu chữ/từ ghép mục tiêu với kho hiện tại.
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={!rawJson && !previewState && !importState}
            >
              <Trash2Icon data-icon="inline-start" />
              Xóa trắng
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={activeErrors.length > 0 || undefined}>
              <FieldLabel htmlFor="quiz-json-input">
                Nội dung JSON Bộ đề Quiz (Gemini)
              </FieldLabel>
              <Textarea
                id="quiz-json-input"
                value={rawJson}
                onChange={(event) => handleJsonChange(event.target.value)}
                placeholder='Dán khối JSON bộ đề từ Gemini vào đây (ví dụ: { "title": "...", "questions": [...] })'
                aria-invalid={activeErrors.length > 0 || undefined}
                className="min-h-72 font-mono text-xs"
              />
              <FieldDescription>
                Cảnh báo vàng nếu câu hỏi thiếu gợi ý hoặc chứa ký tự âm đọc
                tiếng Nhật; câu chưa có chữ/từ ghép trong kho vẫn lưu bình
                thường.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t">
          <div className="text-xs text-muted-foreground">
            {rawJson.trim()
              ? `Độ dài hiện tại: ${rawJson.length.toLocaleString("vi-VN")} ký tự`
              : "Chưa có dữ liệu JSON."}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handlePreview}
              disabled={isPendingPreview || isPendingImport}
            >
              {isPendingPreview ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <EyeIcon data-icon="inline-start" />
              )}
              Kiểm tra &amp; Xem trước
            </Button>
            <Button
              type="button"
              onClick={handleSaveQuizSet}
              disabled={!canSave}
            >
              {isPendingImport ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SparklesIcon data-icon="inline-start" />
              )}
              Lưu bộ đề
            </Button>
          </div>
        </CardFooter>
      </Card>

      <ValidationIssuesPanel errors={activeErrors} warnings={activeWarnings} />

      {importState?.ok && importState.result && (
        <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-200">
          <CheckCircle2Icon />
          <AlertTitle>
            Đã lưu bộ đề &ldquo;{importState.result.title}&rdquo;
          </AlertTitle>
          <AlertDescription>
            <div className="mt-1 flex flex-col gap-2">
              <p>
                Tổng cộng {importState.result.questionCount} câu hỏi (
                {importState.result.matchedCount} câu đã khớp mục tiêu trong
                kho).
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  render={<Link href="/quiz" />}
                  nativeButton={false}
                >
                  <ClipboardCheckIcon data-icon="inline-start" />
                  Làm bài tại Trắc nghiệm
                </Button>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {previewState?.ok && previewState.preview && (
        <Card>
          <CardHeader>
            <CardTitle>
              Bước 3 · Xem trước Bộ đề ({previewState.preview.title})
            </CardTitle>
            <CardDescription>
              {previewState.preview.description || "Không có mô tả thêm."}
              {previewState.preview.lessonCode
                ? ` · Gắn bài ${previewState.preview.lessonCode}${previewState.preview.lessonTitle ? ` (${previewState.preview.lessonTitle})` : ""}`
                : ""}
            </CardDescription>
            <CardAction>
              <Badge variant="outline">
                {previewState.preview.stats.totalQuestions} câu hỏi
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="default">
                Đã khớp kho: {previewState.preview.stats.matchedCount}
              </Badge>
              <Badge variant="secondary">
                Chưa có trong kho: {previewState.preview.stats.unmatchedCount}
              </Badge>
              {previewState.preview.tags.map((tag) => (
                <Badge key={tag} variant="outline">
                  #{tag}
                </Badge>
              ))}
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Nội dung câu hỏi</TableHead>
                  <TableHead>Gợi ý</TableHead>
                  <TableHead>Mục tiêu</TableHead>
                  <TableHead className="text-right">Trạng thái kho</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewState.preview.questions.map((q) => (
                  <TableRow key={q.index}>
                    <TableCell className="font-mono text-xs">
                      {q.index}
                    </TableCell>
                    <TableCell className="max-w-md whitespace-normal">
                      {q.prompt}
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal text-muted-foreground">
                      {q.hint || "—"}
                    </TableCell>
                    <TableCell>
                      {q.targetLabel ? (
                        <Badge variant="outline" className="font-medium">
                          {q.targetLabel}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          q.matchStatus === "Đã khớp kho"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {q.matchStatus}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="justify-between border-t">
            <span className="text-xs text-muted-foreground">
              Các câu chưa khớp kho sẽ tự động liên kết Sổ từ sai sau khi chữ
              hoặc từ ghép đó được import.
            </span>
            <Button
              type="button"
              onClick={handleSaveQuizSet}
              disabled={!canSave}
            >
              {isPendingImport ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SparklesIcon data-icon="inline-start" />
              )}
              Lưu bộ đề
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  )
}

export function ImportWorkspace({ sampleLessonJson }: ImportWorkspaceProps) {
  return (
    <Tabs defaultValue="lesson" className="gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <TabsList>
          <TabsTrigger value="lesson">
            <FileJsonIcon />
            Import Bài học Kanji
          </TabsTrigger>
          <TabsTrigger value="quiz">
            <SparklesIcon />
            Import Bộ đề Quiz (Gemini)
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="lesson">
        <LessonImportTab sampleLessonJson={sampleLessonJson} />
      </TabsContent>

      <TabsContent value="quiz">
        <QuizSetImportTab />
      </TabsContent>
    </Tabs>
  )
}
