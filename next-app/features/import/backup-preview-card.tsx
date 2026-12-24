'use client'

import {
  CalendarClockIcon,
  CheckCircle2Icon,
  DatabaseBackupIcon,
  ShieldAlertIcon,
} from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import type { BackupSummary } from '@/lib/backup/schema'
import type { BackupOverviewCounts, BackupRestoreResult } from '@/lib/backup/service'

type BackupPreviewCardProps = {
  exportedAt: string
  schemaVersion: number
  summary: BackupSummary
}

const exportedAtFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
})

function formatExportedAt(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : exportedAtFormatter.format(date)
}

export function formatBackupCount(value: number): string {
  return value.toLocaleString('vi-VN')
}

export function BackupSummaryGrid({ summary }: { summary: BackupSummary }) {
  const metrics = [
    { label: 'Thư mục bài học', value: formatBackupCount(summary.lessonFolders) },
    { label: 'Bài học', value: formatBackupCount(summary.lessons) },
    {
      label: 'Chữ Hán / Đã học',
      value: `${formatBackupCount(summary.kanjis)} / ${formatBackupCount(summary.learnedKanjis)}`,
    },
    { label: 'Từ ghép', value: formatBackupCount(summary.compounds) },
    { label: 'Bộ thủ', value: formatBackupCount(summary.radicals) },
    { label: 'Chủ đề', value: formatBackupCount(summary.topics) },
    { label: 'Bộ đề Gemini', value: formatBackupCount(summary.quizSets) },
    { label: 'Câu hỏi Quiz', value: formatBackupCount(summary.quizQuestions) },
    { label: 'Thẻ Flashcard SRS', value: formatBackupCount(summary.flashcardSrs) },
    { label: 'Sổ từ sai', value: formatBackupCount(summary.mistakeBank) },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {metrics.map((metric) => (
        <div key={metric.label} className="flex flex-col gap-1 rounded-xl border bg-muted/40 p-3">
          <span className="text-xs text-muted-foreground">{metric.label}</span>
          <span className="text-lg font-semibold tabular-nums">{metric.value}</span>
        </div>
      ))}
    </div>
  )
}

export function BackupPreviewCard({ exportedAt, schemaVersion, summary }: BackupPreviewCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Xem trước bản sao lưu hợp lệ</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-1.5">
          <CalendarClockIcon className="size-3.5 shrink-0" />
          <span>Thời điểm xuất: {formatExportedAt(exportedAt)}</span>
        </CardDescription>
        <CardAction>
          <Badge variant="secondary">Schema v{schemaVersion}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <BackupSummaryGrid summary={summary} />
      </CardContent>
    </Card>
  )
}

export function BackupRestoreResultAlert({ result }: { result: BackupRestoreResult }) {
  return (
    <Alert className="border-success/40 bg-success-subtle text-success-foreground">
      <CheckCircle2Icon />
      <AlertTitle>
        {result.mode === 'replace'
          ? 'Đã khôi phục nguyên trạng toàn bộ dữ liệu'
          : 'Đã gộp bổ sung dữ liệu thành công'}
      </AlertTitle>
      <AlertDescription>
        <p className="mt-1">
          Thư mục: {formatBackupCount(result.lessonFolders)} · Bài học:{' '}
          {formatBackupCount(result.lessons)} · Chữ Hán: {formatBackupCount(result.kanjis)} (đã học:{' '}
          {formatBackupCount(result.learnedKanjis)}) · Từ ghép:{' '}
          {formatBackupCount(result.compounds)} · Bộ thủ: {formatBackupCount(result.radicals)} · Chủ
          đề: {formatBackupCount(result.topics)} · Bộ đề Gemini:{' '}
          {formatBackupCount(result.quizSetsCreated)} tạo mới /{' '}
          {formatBackupCount(result.quizSetsSkipped)} bỏ qua (
          {formatBackupCount(result.quizQuestions)} câu) · Thẻ SRS:{' '}
          {formatBackupCount(result.flashcardSrsUpserted)} cập nhật /{' '}
          {formatBackupCount(result.flashcardSrsSkipped)} giữ bản mới hơn · Sổ từ sai:{' '}
          {formatBackupCount(result.mistakeBankUpserted)}.
        </p>
      </AlertDescription>
    </Alert>
  )
}

type BackupReplaceConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  counts: BackupOverviewCounts
  isRestoring: boolean
  onConfirm: () => void
}

export function BackupReplaceConfirmDialog({
  open,
  onOpenChange,
  counts,
  isRestoring,
  onConfirm,
}: BackupReplaceConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia>
            <ShieldAlertIcon className="text-destructive" />
          </AlertDialogMedia>
          <AlertDialogTitle>Xác nhận ghi đè toàn bộ dữ liệu?</AlertDialogTitle>
          <AlertDialogDescription>
            Thao tác này sẽ xóa toàn bộ dữ liệu hiện tại gồm{' '}
            <strong>{formatBackupCount(counts.lessonFolders)}</strong> thư mục bài học,{' '}
            <strong>{formatBackupCount(counts.lessons)}</strong> bài học,{' '}
            <strong>{formatBackupCount(counts.kanjis)}</strong> chữ Hán (
            <strong>{formatBackupCount(counts.learnedKanjis)}</strong> đã học),{' '}
            <strong>{formatBackupCount(counts.flashcardSrs)}</strong> thẻ SRS,{' '}
            <strong>{formatBackupCount(counts.mistakeBank)}</strong> mục Sổ từ sai và{' '}
            <strong>{formatBackupCount(counts.quizSets)}</strong> bộ đề Gemini, sau đó thay thế hoàn
            toàn bằng file sao lưu. Hãy tải xuống bản sao lưu trước nếu chưa lưu.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRestoring}>Hủy</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={isRestoring} onClick={onConfirm}>
            {isRestoring ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DatabaseBackupIcon data-icon="inline-start" />
            )}
            Xác nhận ghi đè toàn bộ
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
