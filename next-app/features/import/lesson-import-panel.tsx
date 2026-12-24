'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  BookOpenIcon,
  CheckCircle2Icon,
  EyeIcon,
  FileJsonIcon,
  FolderIcon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  confirmLessonImportAction,
  previewLessonImportAction,
  type LessonImportActionState,
  type LessonPreviewActionState,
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { LessonPreviewCard } from '@/features/import/lesson-preview-card'
import { PromptStepCard } from '@/features/import/prompt-step-card'
import { ValidationIssuesPanel } from '@/features/import/validation-issues-panel'
import { LESSON_IMPORT_PROMPT } from '@/lib/import/prompts'
import {
  buildLessonFolderTree,
  flattenFolderOptions,
  type LessonFolderRecord,
} from '@/lib/lesson-folders/tree'

const TARGET_FOLDER_AUTO = '__auto__'
const TARGET_FOLDER_ROOT = '__root__'

type LessonImportPanelProps = {
  sampleLessonJson: string
  lessonFolders: LessonFolderRecord[]
}

export function LessonImportPanel({ sampleLessonJson, lessonFolders }: LessonImportPanelProps) {
  const router = useRouter()
  const [rawJson, setRawJson] = React.useState('')
  const [targetFolderSelection, setTargetFolderSelection] =
    React.useState<string>(TARGET_FOLDER_AUTO)
  const [previewState, setPreviewState] = React.useState<LessonPreviewActionState | null>(null)
  const [importState, setImportState] = React.useState<LessonImportActionState | null>(null)
  const [isPendingPreview, startPreviewTransition] = React.useTransition()
  const [isPendingImport, startImportTransition] = React.useTransition()

  const folderOptions = React.useMemo(() => {
    const tree = buildLessonFolderTree(lessonFolders, [], {
      getFolderId: () => null,
      getLessonId: () => '',
      getKanjiIds: () => [],
    })
    return flattenFolderOptions(tree.roots)
  }, [lessonFolders])

  const targetFolderItems = React.useMemo(
    () => [
      { value: TARGET_FOLDER_AUTO, label: 'Theo JSON / Giữ nguyên thư mục hiện tại' },
      { value: TARGET_FOLDER_ROOT, label: 'Cấp gốc (Chưa phân loại)' },
      ...folderOptions.map((option) => ({
        value: option.id,
        label: option.pathLabel,
      })),
    ],
    [folderOptions]
  )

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

  function handleTargetFolderChange(value: string | null) {
    setTargetFolderSelection(value ?? TARGET_FOLDER_AUTO)
    setPreviewState(null)
    setImportState(null)
  }

  function handlePreview() {
    setImportState(null)
    startPreviewTransition(async () => {
      const result = await previewLessonImportAction(rawJson, targetFolderSelection)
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
      const result = await confirmLessonImportAction(rawJson, targetFolderSelection)
      setImportState(result)
      if (result.ok && result.result) {
        const folderNote =
          result.result.foldersCreated > 0
            ? `, tạo mới ${result.result.foldersCreated} thư mục`
            : ''
        toast.success(
          `Đã import bài ${result.result.lessonCode} (${result.result.kanjisCreated} chữ mới, ${result.result.kanjisUpdated} cập nhật${folderNote}).`
        )
        router.refresh()
        const refreshed = await previewLessonImportAction(rawJson, targetFolderSelection)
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
            <Field>
              <FieldLabel htmlFor="lesson-target-folder">Thư mục đích (tùy chọn)</FieldLabel>
              <Select
                items={targetFolderItems}
                value={targetFolderSelection}
                onValueChange={handleTargetFolderChange}
                disabled={isPendingPreview || isPendingImport}
              >
                <SelectTrigger
                  id="lesson-target-folder"
                  aria-label="Thư mục đích"
                  className="w-full sm:max-w-lg"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Chế độ mặc định</SelectLabel>
                    <SelectItem value={TARGET_FOLDER_AUTO}>
                      Theo JSON / Giữ nguyên thư mục hiện tại
                    </SelectItem>
                    <SelectItem value={TARGET_FOLDER_ROOT}>Cấp gốc (Chưa phân loại)</SelectItem>
                  </SelectGroup>
                  {folderOptions.length > 0 && (
                    <SelectGroup>
                      <SelectLabel>Thư mục hiện có</SelectLabel>
                      {folderOptions.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          <FolderIcon />
                          <span>{option.pathLabel}</span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                </SelectContent>
              </Select>
              <FieldDescription>
                Chế độ mặc định sẽ ưu tiên trường folder_path trong JSON; nếu JSON không khai báo và
                bài học đã tồn tại thì giữ nguyên thư mục hiện tại.
              </FieldDescription>
            </Field>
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
                ghép-chữ, {importState.result.backfilledQuizQuestions} câu hỏi quiz · Thư mục:{' '}
                {importState.result.folderPathLabel ?? 'Cấp gốc (Chưa phân loại)'}
                {importState.result.foldersCreated > 0
                  ? ` (tạo mới ${importState.result.foldersCreated} thư mục)`
                  : ''}
                .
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
