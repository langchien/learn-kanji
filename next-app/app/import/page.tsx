import type { Metadata } from 'next'

import { ImportWorkspace } from '@/features/import/import-workspace'
import { Badge } from '@/components/ui/badge'
import importContract from '@/lib/import/03-import-contract.json'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata: Metadata = {
  title: 'Import dữ liệu AI',
  description: 'Import bài học Kanji và Bộ đề Quiz Gemini bằng JSON kèm kiểm tra Zod hai mức.',
}

const sampleLessonJson = JSON.stringify(importContract, null, 2)

export default function ImportPage() {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Luồng Import Dữ liệu Kết hợp AI</CardTitle>
          <CardDescription>
            Tạo bài học Kanji hoặc xuất bộ đề trắc nghiệm từ Gemini bằng JSON, kiểm tra Zod hai mức
            và lưu toàn bộ trong một Transaction.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">JSON · Zod · Transaction</Badge>
          </CardAction>
        </CardHeader>
      </Card>

      <ImportWorkspace sampleLessonJson={sampleLessonJson} />
    </div>
  )
}
