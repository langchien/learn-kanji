'use client'

import { FolderPlusIcon, FolderIcon, UploadIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { LessonImportPreview } from '@/features/import/pipeline/preview-lesson'

type LessonPreviewCardProps = {
  preview: LessonImportPreview
  canConfirm: boolean
  isPendingImport: boolean
  onConfirmImport: () => void
}

export function LessonPreviewCard({
  preview,
  canConfirm,
  isPendingImport,
  onConfirmImport,
}: LessonPreviewCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bước 3 · Xem trước dữ liệu Import ({preview.lesson.code})</CardTitle>
        <CardDescription>
          {preview.lesson.title}
          {preview.lesson.jlptLevel ? ` · Cấp độ ${preview.lesson.jlptLevel}` : ''} · Thứ tự sắp xếp
          #{preview.lesson.orderIndex}
        </CardDescription>
        <CardAction>
          <Badge variant={preview.lesson.status === 'MỚI' ? 'default' : 'secondary'}>
            Bài học: {preview.lesson.status}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            Chữ Hán: {preview.stats.newKanjis} mới / {preview.stats.updatedKanjis} cập nhật
          </Badge>
          <Badge variant="outline">
            Từ ghép: {preview.stats.newCompounds} mới / {preview.stats.updatedCompounds} cập nhật
          </Badge>
          {preview.lesson.targetFolderStatus && (
            <Badge
              variant={preview.lesson.targetFolderStatus === 'CREATE' ? 'default' : 'outline'}
            >
              {preview.lesson.targetFolderStatus === 'CREATE' ? (
                <FolderPlusIcon data-icon="inline-start" />
              ) : (
                <FolderIcon data-icon="inline-start" />
              )}
              {preview.lesson.targetFolderStatus === 'KEEP'
                ? `Giữ nguyên: ${preview.lesson.targetFolderLabel ?? 'Cấp gốc (Chưa phân loại)'}`
                : preview.lesson.targetFolderStatus === 'ROOT'
                  ? 'Thư mục đích: Cấp gốc (Chưa phân loại)'
                  : preview.lesson.targetFolderStatus === 'CREATE'
                    ? `Thư mục đích (tạo mới): ${preview.lesson.targetFolderLabel}`
                    : `Thư mục đích: ${preview.lesson.targetFolderLabel}`}
            </Badge>
          )}
        </div>

        {preview.lesson.targetFolderMissingSegments.length > 0 && (
          <Alert>
            <FolderPlusIcon />
            <AlertTitle>Sẽ tự động tạo thư mục mới khi xác nhận Import</AlertTitle>
            <AlertDescription>
              Đường dẫn đích: <strong>{preview.lesson.targetFolderLabel}</strong> · Các cấp sẽ tạo
              mới: <strong>{preview.lesson.targetFolderMissingSegments.join(' / ')}</strong>.
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Danh sách Chữ Hán ({preview.kanjis.length})</h3>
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
              {preview.kanjis.map((k) => (
                <TableRow key={k.character}>
                  <TableCell className="text-lg font-semibold">{k.character}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{k.hanViet}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-normal">{k.meaningVi}</TableCell>
                  <TableCell>{k.primaryRadical}</TableCell>
                  <TableCell>{k.compoundCount}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant={k.status === 'MỚI' ? 'default' : 'secondary'}>{k.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {preview.compounds.length > 0 && (
          <>
            <Separator />
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">
                Danh sách Từ ghép ({preview.compounds.length})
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
                  {preview.compounds.map((c) => (
                    <TableRow key={c.word}>
                      <TableCell className="text-base font-semibold">{c.word}</TableCell>
                      <TableCell>{c.hanViet}</TableCell>
                      <TableCell className="whitespace-normal">{c.meaningVi}</TableCell>
                      <TableCell>{c.parentKanjis.join(', ')}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={c.status === 'MỚI' ? 'default' : 'secondary'}>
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
          Khi cập nhật: giữ nguyên trạng thái Đã học và Sổ từ sai; chỉ ghi đè văn bản và gộp thêm
          liên kết mới.
        </span>
        <Button type="button" onClick={onConfirmImport} disabled={!canConfirm}>
          {isPendingImport ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <UploadIcon data-icon="inline-start" />
          )}
          Xác nhận Import
        </Button>
      </CardFooter>
    </Card>
  )
}
