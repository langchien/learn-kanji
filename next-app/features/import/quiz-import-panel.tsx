'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  CheckCircle2Icon,
  ClipboardCheckIcon,
  EyeIcon,
  SparklesIcon,
  Trash2Icon,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  confirmQuizSetImportAction,
  previewQuizSetImportAction,
  type QuizImportActionState,
  type QuizPreviewActionState,
} from '@/lib/import/actions'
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
import { PromptStepCard } from '@/features/import/prompt-step-card'
import { QuizPreviewCard } from '@/features/import/quiz-preview-card'
import { ValidationIssuesPanel } from '@/features/import/validation-issues-panel'
import { GEMINI_QUIZ_EXPORT_PROMPT } from '@/lib/import/prompts'

export function QuizImportPanel() {
  const [rawJson, setRawJson] = React.useState('')
  const [previewState, setPreviewState] = React.useState<QuizPreviewActionState | null>(null)
  const [importState, setImportState] = React.useState<QuizImportActionState | null>(null)
  const [isPendingPreview, startPreviewTransition] = React.useTransition()
  const [isPendingImport, startImportTransition] = React.useTransition()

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
      const result = await previewQuizSetImportAction(rawJson)
      setPreviewState(result)
      if (!result.ok) {
        toast.error('Bộ đề có lỗi đỏ, vui lòng kiểm tra và sửa JSON.')
      } else if (result.warnings.length > 0) {
        toast.warning(`Bộ đề hợp lệ với ${result.warnings.length} cảnh báo vàng.`)
      } else {
        toast.success('Bộ đề hợp lệ! Xem trạng thái khớp kho bên dưới.')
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
        toast.error('Lưu bộ đề thất bại, vui lòng kiểm tra lỗi.')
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
    Boolean(previewState?.ok && previewState.preview) && !isPendingPreview && !isPendingImport

  return (
    <div className="flex flex-col gap-6">
      <PromptStepCard
        title="Bước 1 · Lấy Prompt xuất JSON từ phiên chat Gemini Web"
        description="Dán prompt này vào cuối cuộc trò chuyện luyện trắc nghiệm trên Gemini Web để chuyển toàn bộ câu hỏi kèm gợi ý và giải thích từng đáp án sang JSON chuẩn."
        copyLabel="Copy Prompt xuất JSON từ Gemini"
        copySuccessMessage="Đã sao chép Prompt xuất bộ đề JSON từ Gemini."
        promptText={GEMINI_QUIZ_EXPORT_PROMPT}
      />

      <Card>
        <CardHeader>
          <CardTitle>Bước 2 · Dán JSON Bộ đề Quiz &amp; Kiểm tra</CardTitle>
          <CardDescription>
            Kiểm tra cấu trúc 4 phương án có giải thích (rationale), kiểm tra mã bài học gắn kèm và
            đối chiếu chữ/từ ghép mục tiêu với kho hiện tại.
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
              <FieldLabel htmlFor="quiz-json-input">Nội dung JSON Bộ đề Quiz (Gemini)</FieldLabel>
              <Textarea
                id="quiz-json-input"
                value={rawJson}
                onChange={(event) => handleJsonChange(event.target.value)}
                placeholder='Dán khối JSON bộ đề từ Gemini vào đây (ví dụ: { "title": "...", "questions": [...] })'
                aria-invalid={activeErrors.length > 0 || undefined}
                className="min-h-72 font-mono text-xs"
              />
              <FieldDescription>
                Cảnh báo vàng nếu câu hỏi thiếu gợi ý hoặc chứa ký tự âm đọc tiếng Nhật; câu chưa có
                chữ/từ ghép trong kho vẫn lưu bình thường.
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
            <Button type="button" onClick={handleSaveQuizSet} disabled={!canSave}>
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
        <Alert className="border-success/40 bg-success-subtle text-success-foreground">
          <CheckCircle2Icon />
          <AlertTitle>Đã lưu bộ đề &ldquo;{importState.result.title}&rdquo;</AlertTitle>
          <AlertDescription>
            <div className="mt-1 flex flex-col gap-2">
              <p>
                Tổng cộng {importState.result.questionCount} câu hỏi (
                {importState.result.matchedCount} câu đã khớp mục tiêu trong kho).
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" render={<Link href="/quiz" />} nativeButton={false}>
                  <ClipboardCheckIcon data-icon="inline-start" />
                  Làm bài tại Trắc nghiệm
                </Button>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {previewState?.ok && previewState.preview && (
        <QuizPreviewCard
          preview={previewState.preview}
          canSave={canSave}
          isPendingImport={isPendingImport}
          onSaveQuizSet={handleSaveQuizSet}
        />
      )}
    </div>
  )
}
