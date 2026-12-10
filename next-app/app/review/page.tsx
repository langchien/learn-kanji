import type { Metadata } from "next"

import { ReviewClient } from "@/app/review/review-client"
import { loadQuizWorkspaceData } from "@/lib/quiz/queries"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Ôn bài",
  description:
    "Ôn tập các chữ Hán đã học và từ ghép liên kết bằng trắc nghiệm hoặc lật thẻ.",
}

export default async function ReviewPage() {
  const workspace = await loadQuizWorkspaceData({
    onlyLearned: true,
    includeQuizSets: false,
  })

  return <ReviewClient workspace={workspace} />
}
