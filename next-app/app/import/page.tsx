import { readFile } from "node:fs/promises"
import path from "node:path"
import type { Metadata } from "next"

import { ImportWorkspace } from "@/app/import/import-workspace"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Import dữ liệu AI",
  description:
    "Import bài học Kanji và Bộ đề Quiz Gemini bằng JSON kèm kiểm tra Zod hai mức.",
}

const FALLBACK_SAMPLE_JSON = `{
  "lesson": {
    "code": "N5-01",
    "title": "Bài 1: Phương tiện & Giao tiếp cơ bản",
    "jlpt_level": "N5"
  },
  "kanjis": [
    {
      "character": "電",
      "han_viet": "ĐIỆN",
      "meaning_vi": "Điện, tia chớp",
      "mnemonic": "Mưa (雨) rơi xuống cánh đồng (田) kéo theo tia chớp lóe đuôi dài bên dưới → Điện.",
      "radicals": [
        { "symbol": "雨", "name_vi": "Vũ", "meaning_vi": "Mưa", "is_primary": true },
        { "symbol": "田", "name_vi": "Điền", "meaning_vi": "Ruộng", "is_primary": false }
      ],
      "topics": ["Đời sống", "Di chuyển"],
      "similar_kanjis": ["雷", "雪", "雲"],
      "compounds": [
        { "word": "電車", "han_viet": "Điện xa", "meaning_vi": "Tàu điện", "note": "Xe (車) chạy bằng điện (電)" },
        { "word": "電話", "han_viet": "Điện thoại", "meaning_vi": "Điện thoại", "note": "Lời nói (話) truyền qua đường điện (電)" }
      ]
    }
  ]
}`

async function loadSampleLessonJson(): Promise<string> {
  const candidatePaths = [
    path.resolve(process.cwd(), "..", "docs", "03-import-contract.json"),
    path.resolve(process.cwd(), "docs", "03-import-contract.json"),
  ]

  for (const filePath of candidatePaths) {
    try {
      return await readFile(filePath, "utf8")
    } catch {
      // Try next candidate
    }
  }

  return FALLBACK_SAMPLE_JSON
}

export default async function ImportPage() {
  const sampleLessonJson = await loadSampleLessonJson()

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Luồng Import Dữ liệu Kết hợp AI</CardTitle>
          <CardDescription>
            Tạo bài học Kanji hoặc xuất bộ đề trắc nghiệm từ Gemini bằng JSON,
            kiểm tra Zod hai mức và lưu toàn bộ trong một Transaction.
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
