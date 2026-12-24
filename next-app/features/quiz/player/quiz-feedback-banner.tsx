'use client'

import { ArrowRightIcon, FlagIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { CardFooter } from '@/components/ui/card'

import { useQuizPlayer } from './quiz-context'

export function QuizFeedbackBanner() {
  const { state, actions } = useQuizPlayer()
  const { isReviewed, isEndlessActive, isMatchingQuestion, currentIndex, totalCount } = state

  if (!isReviewed && !isEndlessActive) {
    return null
  }

  return (
    <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
      <span className="text-xs text-muted-foreground">
        {isReviewed
          ? isMatchingQuestion
            ? 'Đã nối đủ 4 cặp. Bạn có thể xem giải thích chi tiết trước khi chuyển câu.'
            : 'Bấm vào 2 phương án còn lại nếu muốn xem thêm giải thích đối chiếu.'
          : 'Hoàn thành câu hiện tại hoặc bấm dừng bất cứ lúc nào để xem tổng kết.'}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {isEndlessActive && (
          <Button type="button" variant="outline" onClick={actions.handleStopEndless}>
            <FlagIcon data-icon="inline-start" />
            Dừng &amp; Xem tổng kết
          </Button>
        )}
        {isReviewed && (
          <Button type="button" onClick={actions.handleNext}>
            {!isEndlessActive && currentIndex + 1 >= totalCount
              ? 'Xem tổng kết'
              : 'Câu tiếp theo'}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        )}
      </div>
    </CardFooter>
  )
}
