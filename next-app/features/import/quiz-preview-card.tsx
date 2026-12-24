'use client'

import { SparklesIcon } from 'lucide-react'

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
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { QuizSetImportPreview } from '@/lib/import/import-quiz-set'

type QuizPreviewCardProps = {
  preview: QuizSetImportPreview
  canSave: boolean
  isPendingImport: boolean
  onSaveQuizSet: () => void
}

export function QuizPreviewCard({
  preview,
  canSave,
  isPendingImport,
  onSaveQuizSet,
}: QuizPreviewCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bước 3 · Xem trước Bộ đề ({preview.title})</CardTitle>
        <CardDescription>
          {preview.description || 'Không có mô tả thêm.'}
          {preview.lessonCode
            ? ` · Gắn bài ${preview.lessonCode}${preview.lessonTitle ? ` (${preview.lessonTitle})` : ''}`
            : ''}
        </CardDescription>
        <CardAction>
          <Badge variant="outline">{preview.stats.totalQuestions} câu hỏi</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant="default">Đã khớp kho: {preview.stats.matchedCount}</Badge>
          <Badge variant="secondary">Chưa có trong kho: {preview.stats.unmatchedCount}</Badge>
          {preview.tags.map((tag) => (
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
            {preview.questions.map((q) => (
              <TableRow key={q.index}>
                <TableCell className="font-mono text-xs">{q.index}</TableCell>
                <TableCell className="max-w-md whitespace-normal">{q.prompt}</TableCell>
                <TableCell className="max-w-xs whitespace-normal text-muted-foreground">
                  {q.hint || '—'}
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
                  <Badge variant={q.matchStatus === 'Đã khớp kho' ? 'default' : 'secondary'}>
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
          Các câu chưa khớp kho sẽ tự động liên kết Sổ từ sai sau khi chữ hoặc từ ghép đó được
          import.
        </span>
        <Button type="button" onClick={onSaveQuizSet} disabled={!canSave}>
          {isPendingImport ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SparklesIcon data-icon="inline-start" />
          )}
          Lưu bộ đề
        </Button>
      </CardFooter>
    </Card>
  )
}
