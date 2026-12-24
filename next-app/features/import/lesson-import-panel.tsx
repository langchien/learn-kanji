'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  BookOpenIcon,
  CheckCircle2Icon,
  EyeIcon,
  FileJsonIcon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  confirmLessonImportAction,
  previewLessonImportAction,
  type LessonImportActionState,
  type LessonPreviewActionState,
} from '@/app/import/actions'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { LessonPreviewCard } from '@/features/import/lesson-preview-card'
import { PromptStepCard } from '@/features/import/prompt-step-card'
import { ValidationIssuesPanel } from '@/features/import/validation-issues-panel'
import { LESSON_IMPORT_PROMPT } from '@/lib/import/prompts'

type LessonImportPanelProps = {
  sampleLessonJson: string
}

export function LessonImportPanel({ sampleLessonJson }: LessonImportPanelProps) {
  const [rawJson, setRawJson] = React.useState('')
  const [previewState, setPreviewState] = React.useState<LessonPreviewActionState | null>(null)
  const [importState, setImportState] = React.useState<LessonImportActionState | null>(null)
  const [isPendingPreview, startPreviewTransition] = React.useTransition()
  const [isPendingImport, startImportTransition] = React.useTransition()

  function handleLoadSample() {
    setRawJson(sampleLessonJson)
    setPreviewState(null)
    setImportState(null)
    toast.success('Đã nạp dữ liệu JSON mẫu N5-01.')
  }

  function handleClear() {
    setRawJson('')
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
        toast.error('Dữ liệu JSON chưa hợp lệ, vui lòng kiểm tra lỗi đỏ.')
      } else if (result.warnings.length > 0) {
        toast.warning(`Dữ liệu hợp lệ với ${result.warnings.length} cảnh báo vàng đã tự chuẩn hóa.`)
      } else {
        toast.success('Kiểm tra hợp lệ! Xem trước dữ liệu bên dưới.')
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
        toast.error('Import thất bại, vui lòng kiểm tra chi tiết lỗi.')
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
    Boolean(previewState?.ok && previewState.preview) && !isPendingPreview && !isPendingImport

  return (
    <div className="flex flex-col gap-6">
      <PromptStepCard
        title="Bước 1 · Lấy Prompt chuẩn tạo bài học Kanji"
        description="Sao chép prompt mẫu để yêu cầu AI xuất đúng cấu trúc JSON bài học (âm Hán Việt, chiết tự tiếng Việt, bộ thủ và từ ghép — không âm đọc tiếng Nhật)."
        copyLabel="Copy Prompt mẫu"
        copySuccessMessage="Đã sao chép Prompt mẫu tạo bài học Kanji."
        promptText={LESSON_IMPORT_PROMPT}
      />

      <Card>
        <CardHeader>
          <CardTitle>Bước 2 · Dán JSON bài học &amp; Kiểm tra (Zod)</CardTitle>
          <CardDescription>
            Mỗi file JSON tương ứng với đúng 1 bài học. Bạn có thể nạp nhanh bài mẫu N5-01 để kiểm
            thử luồng import.
          </CardDescription>
          <CardAction>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={handleLoadSample}>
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
              <FieldLabel htmlFor="lesson-json-input">Nội dung JSON bài học Kanji</FieldLabel>
              <Textarea
                id="lesson-json-input"
                value={rawJson}
                onChange={(event) => handleJsonChange(event.target.value)}
                placeholder='Dán khối JSON bài học vào đây (ví dụ: { "lesson": { "code": "N5-01", ... }, "kanjis": [...] })'
                aria-invalid={activeErrors.length > 0 || undefined}
                className="min-h-72 font-mono text-xs"
              />
              <FieldDescription>
                Hệ thống kiểm tra hai mức: tự chuẩn hóa (viết hoa âm Hán Việt, cắt khoảng trắng,
                loại trùng) với cảnh báo vàng và chặn lưu nếu gặp lỗi đỏ.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t">
          <div className="text-xs text-muted-foreground">
            {rawJson.trim()
              ? `Độ dài hiện tại: ${rawJson.length.toLocaleString('vi-VN')} ký tự`
              : 'Chưa có dữ liệu JSON.'}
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
            <Button type="button" onClick={handleConfirmImport} disabled={!canConfirm}>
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
        <Alert className="border-success/40 bg-success-subtle text-success-foreground">
          <CheckCircle2Icon />
          <AlertTitle>
            Import thành công bài {importState.result.lessonCode} — {importState.result.lessonTitle}
          </AlertTitle>
          <AlertDescription>
            <div className="mt-1 flex flex-col gap-2">
              <p>
                Chữ Hán: {importState.result.kanjisCreated} tạo mới,{' '}
                {importState.result.kanjisUpdated} cập nhật · Từ ghép:{' '}
                {importState.result.compoundsCreated} tạo mới, {importState.result.compoundsUpdated}{' '}
                cập nhật · Backfill liên kết: {importState.result.backfilledCompoundLinks} từ
                ghép-chữ, {importState.result.backfilledQuizQuestions} câu hỏi quiz.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" render={<Link href="/learn" />} nativeButton={false}>
                  <BookOpenIcon data-icon="inline-start" />
                  Mở màn hình Học chữ mới
                </Button>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {previewState?.ok && previewState.preview && (
        <LessonPreviewCard
          preview={previewState.preview}
          canConfirm={canConfirm}
          isPendingImport={isPendingImport}
          onConfirmImport={handleConfirmImport}
        />
      )}
    </div>
  )
}
