'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { DownloadIcon, EyeIcon, Trash2Icon, UploadIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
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
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import {
  BackupPreviewCard,
  BackupReplaceConfirmDialog,
  BackupRestoreResultAlert,
  BackupSummaryGrid,
  formatBackupCount,
} from '@/features/import/backup-preview-card'
import { ValidationIssuesPanel } from '@/features/import/validation-issues-panel'
import {
  MAX_BACKUP_BYTES,
  parseBackupJson,
  type BackupPayload,
  type BackupRestoreMode,
  type BackupSummary,
  type BackupValidationIssue,
} from '@/lib/backup/schema'
import type { BackupOverviewCounts, BackupRestoreResult } from '@/lib/backup/service'

type BackupRestorePanelProps = { initialCounts: BackupOverviewCounts }
type ParsedBackupState = { data: BackupPayload; summary: BackupSummary }
type RestoreApiResponse =
  | { ok: true; data: BackupRestoreResult }
  | { ok: false; error: string; issues?: BackupValidationIssue[] }

const maxBackupMb = Math.round(MAX_BACKUP_BYTES / (1024 * 1024))

function getFilenameFromDisposition(disposition: string | null): string {
  if (!disposition) return 'learn-kanji-backup.json'
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return utf8Match[1].trim()
    }
  }
  const basicMatch =
    disposition.match(/filename="([^"]+)"/i) ?? disposition.match(/filename=([^;]+)/i)
  return basicMatch?.[1]?.trim() || 'learn-kanji-backup.json'
}

export function BackupRestorePanel({ initialCounts }: BackupRestorePanelProps) {
  const router = useRouter()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const [isExporting, setIsExporting] = React.useState(false)
  const [rawJson, setRawJson] = React.useState('')
  const [selectedFileName, setSelectedFileName] = React.useState<string | null>(null)
  const [mode, setMode] = React.useState<BackupRestoreMode>('merge')
  const [errors, setErrors] = React.useState<BackupValidationIssue[]>([])
  const [parsedBackup, setParsedBackup] = React.useState<ParsedBackupState | null>(null)
  const [isRestoring, setIsRestoring] = React.useState(false)
  const [restoreResult, setRestoreResult] = React.useState<BackupRestoreResult | null>(null)
  const [confirmReplaceOpen, setConfirmReplaceOpen] = React.useState(false)

  function validateContent(text: string): boolean {
    setRestoreResult(null)
    if (!text.trim()) {
      setParsedBackup(null)
      setErrors([
        { path: 'backup', message: 'Vui lòng chọn file .json hoặc dán nội dung bản sao lưu.' },
      ])
      return false
    }
    if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
      setParsedBackup(null)
      setErrors([
        { path: 'backup', message: `Dung lượng bản sao lưu vượt quá giới hạn ${maxBackupMb} MB.` },
      ])
      return false
    }
    const result = parseBackupJson(text)
    if (!result.ok) {
      setParsedBackup(null)
      setErrors(result.errors)
      toast.error('File sao lưu không hợp lệ, vui lòng kiểm tra chi tiết lỗi.')
      return false
    }
    setErrors([])
    setParsedBackup({ data: result.data, summary: result.summary })
    toast.success('Bản sao lưu hợp lệ! Kiểm tra thông số xem trước bên dưới.')
    return true
  }

  async function handleExport() {
    setIsExporting(true)
    try {
      const response = await fetch('/api/backup/export', { cache: 'no-store' })
      if (!response.ok) {
        const message = await response.text().catch(() => '')
        throw new Error(message || `Máy chủ trả về mã lỗi ${response.status}.`)
      }
      const blob = await response.blob()
      const filename = getFilenameFromDisposition(response.headers.get('content-disposition'))
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success(`Đã tải xuống bản sao lưu ${filename}.`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Không thể xuất bản sao lưu.'
      toast.error(`Xuất sao lưu thất bại: ${message}`)
    } finally {
      setIsExporting(false)
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setRestoreResult(null)
    setSelectedFileName(file.name)
    if (file.size > MAX_BACKUP_BYTES) {
      setRawJson('')
      setParsedBackup(null)
      const issue = {
        path: 'file',
        message: `File "${file.name}" vượt quá giới hạn tối đa ${maxBackupMb} MB.`,
      }
      setErrors([issue])
      toast.error(issue.message)
      return
    }
    try {
      const text = await file.text()
      setRawJson(text)
      validateContent(text)
    } catch {
      setParsedBackup(null)
      setErrors([{ path: 'file', message: 'Không thể đọc nội dung file đã chọn.' }])
      toast.error('Không thể đọc nội dung file đã chọn.')
    }
  }

  function handleJsonChange(value: string) {
    setRawJson(value)
    setSelectedFileName(null)
    setErrors([])
    setParsedBackup(null)
    setRestoreResult(null)
  }

  function handleClear() {
    setRawJson('')
    setSelectedFileName(null)
    setErrors([])
    setParsedBackup(null)
    setRestoreResult(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function executeRestore(targetMode: BackupRestoreMode) {
    if (!parsedBackup) return
    setIsRestoring(true)
    setErrors([])
    setRestoreResult(null)
    try {
      const response = await fetch('/api/backup/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: targetMode, backup: parsedBackup.data }),
      })
      const payload = (await response.json().catch(() => null)) as RestoreApiResponse | null
      if (!response.ok || !payload?.ok) {
        const errorMsg =
          payload && !payload.ok ? payload.error : `Khôi phục thất bại (mã lỗi ${response.status}).`
        const apiIssues =
          payload && !payload.ok && payload.issues?.length
            ? payload.issues
            : [{ path: 'restore', message: errorMsg }]
        setErrors(apiIssues)
        toast.error(errorMsg)
        return
      }
      setRestoreResult(payload.data)
      setConfirmReplaceOpen(false)
      toast.success(
        targetMode === 'replace'
          ? 'Đã khôi phục nguyên trạng toàn bộ dữ liệu.'
          : 'Đã gộp bổ sung dữ liệu từ bản sao lưu.'
      )
      router.refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Lỗi kết nối khi khôi phục dữ liệu.'
      setErrors([{ path: 'network', message }])
      toast.error(message)
    } finally {
      setIsRestoring(false)
    }
  }

  function handleRestoreClick() {
    if (!parsedBackup || isRestoring) return
    if (mode === 'replace') {
      setConfirmReplaceOpen(true)
      return
    }
    void executeRestore('merge')
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Xuất bản sao lưu toàn bộ dữ liệu</CardTitle>
          <CardDescription>
            Tải về 1 file JSON (v2) gồm thư mục bài học, bài học, chữ Hán, tiến độ đã học, từ ghép,
            bộ thủ, bộ đề Quiz Gemini, thẻ Flashcard SRS và Sổ từ sai.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">JSON · Toàn bộ DB</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <BackupSummaryGrid summary={initialCounts} />
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t">
          <span className="text-xs text-muted-foreground">
            Nên tải bản sao lưu trước khi dùng chế độ Ghi đè toàn bộ.
          </span>
          <Button type="button" onClick={handleExport} disabled={isExporting || isRestoring}>
            {isExporting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" />
            )}
            Tải xuống bản sao lưu (.json)
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Khôi phục từ bản sao lưu</CardTitle>
          <CardDescription>
            Chọn file .json hoặc dán trực tiếp JSON, kiểm tra hợp lệ và chọn chế độ khôi phục.
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={isRestoring || (!rawJson && !selectedFileName && errors.length === 0)}
            >
              <Trash2Icon data-icon="inline-start" />
              Xóa trắng
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="backup-file-input">Chọn file sao lưu (.json)</FieldLabel>
              <Input
                ref={fileInputRef}
                id="backup-file-input"
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                disabled={isRestoring}
              />
              <FieldDescription>
                {selectedFileName
                  ? `Đã chọn: ${selectedFileName} (giới hạn ${maxBackupMb} MB).`
                  : `Hỗ trợ file .json tối đa ${maxBackupMb} MB.`}
              </FieldDescription>
            </Field>
            <Field data-invalid={errors.length > 0 || undefined}>
              <FieldLabel htmlFor="backup-json-input">Nội dung JSON bản sao lưu</FieldLabel>
              <Textarea
                id="backup-json-input"
                value={rawJson}
                onChange={(event) => handleJsonChange(event.target.value)}
                placeholder='Chọn file ở trên hoặc dán JSON ({ "schemaVersion": 2, ... } — hỗ trợ cả v1)'
                aria-invalid={errors.length > 0 || undefined}
                className="min-h-48 font-mono text-xs"
                disabled={isRestoring}
              />
            </Field>
          </FieldGroup>

          <Field>
            <FieldLabel>Chế độ khôi phục</FieldLabel>
            <RadioGroup
              value={mode}
              onValueChange={(value) => {
                if (value === 'merge' || value === 'replace') setMode(value)
              }}
              className="grid gap-3 md:grid-cols-2"
              disabled={isRestoring}
            >
              <FieldLabel htmlFor="backup-mode-merge">
                <Field orientation="horizontal">
                  <RadioGroupItem value="merge" id="backup-mode-merge" />
                  <FieldContent>
                    <FieldTitle>Gộp bổ sung (An toàn)</FieldTitle>
                    <FieldDescription>
                      Giữ tiến độ đã học hiện có, giữ lịch SRS mới hơn, bỏ qua Bộ đề Gemini trùng.
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
              <FieldLabel htmlFor="backup-mode-replace">
                <Field orientation="horizontal">
                  <RadioGroupItem value="replace" id="backup-mode-replace" />
                  <FieldContent>
                    <FieldTitle>Khôi phục nguyên trạng (Ghi đè toàn bộ)</FieldTitle>
                    <FieldDescription>
                      Xóa toàn bộ dữ liệu hiện tại và nạp lại 100% từ file sao lưu trong 1
                      Transaction.
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
            </RadioGroup>
          </Field>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t">
          <span className="text-xs text-muted-foreground">
            {rawJson.trim()
              ? `Độ dài: ${formatBackupCount(rawJson.length)} ký tự`
              : 'Chưa có dữ liệu.'}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => validateContent(rawJson)}
              disabled={isRestoring}
            >
              <EyeIcon data-icon="inline-start" />
              Kiểm tra bản sao lưu
            </Button>
            <Button
              type="button"
              variant={mode === 'replace' ? 'destructive' : 'default'}
              onClick={handleRestoreClick}
              disabled={!parsedBackup || isRestoring}
            >
              {isRestoring ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              Khôi phục dữ liệu
            </Button>
          </div>
        </CardFooter>
      </Card>

      <ValidationIssuesPanel errors={errors} warnings={[]} />

      {restoreResult && <BackupRestoreResultAlert result={restoreResult} />}

      {parsedBackup && (
        <BackupPreviewCard
          exportedAt={parsedBackup.data.exportedAt}
          schemaVersion={parsedBackup.data.schemaVersion}
          summary={parsedBackup.summary}
        />
      )}

      <BackupReplaceConfirmDialog
        open={confirmReplaceOpen}
        onOpenChange={setConfirmReplaceOpen}
        counts={initialCounts}
        isRestoring={isRestoring}
        onConfirm={() => void executeRestore('replace')}
      />
    </div>
  )
}
