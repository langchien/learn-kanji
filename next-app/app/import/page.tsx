import type { Metadata } from 'next'

import { ImportWorkspace } from '@/features/import/import-workspace'
import { Badge } from '@/components/ui/badge'
import { getBackupOverviewCounts } from '@/lib/backup/service'
import importContract from '@/lib/import/03-import-contract.json'
import { getLessonFolders } from '@/lib/lesson-folders/queries'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Import & Sao lưu dữ liệu',
  description:
    'Import bài học Kanji, Bộ đề Quiz Gemini bằng JSON kèm kiểm tra Zod hai mức và Sao lưu / Khôi phục toàn bộ dữ liệu học.',
}

const sampleLessonJson = JSON.stringify(importContract, null, 2)

export default async function ImportPage() {
  const [backupCounts, lessonFolders] = await Promise.all([
    getBackupOverviewCounts(),
    getLessonFolders(),
  ])

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Luồng Import &amp; Sao lưu Dữ liệu</CardTitle>
          <CardDescription>
            Tạo bài học Kanji hoặc xuất bộ đề trắc nghiệm từ Gemini bằng JSON, kiểm tra Zod hai mức,
            đồng thời Sao lưu &amp; Khôi phục toàn bộ dữ liệu học trong một Transaction.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">JSON · Zod · Backup</Badge>
          </CardAction>
        </CardHeader>
      </Card>

      <ImportWorkspace
        sampleLessonJson={sampleLessonJson}
        backupCounts={backupCounts}
        lessonFolders={lessonFolders}
      />
    </div>
  )
}
