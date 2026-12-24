'use client'

import { SparklesIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

import { QuizPlayerProvider, type QuizPlayerProviderProps, useQuizPlayer } from './quiz-context'
import { QuizFeedbackBanner } from './quiz-feedback-banner'
import { QuizQuestionView } from './quiz-question-view'
import { QuizSummary } from './quiz-summary'

export type QuizPlayerProps = Omit<QuizPlayerProviderProps, 'children'>

function QuizPlayerContent() {
  const { state, meta } = useQuizPlayer()

  if (state.activeQuestions.length === 0) {
    return (
      <Card>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SparklesIcon />
              </EmptyMedia>
              <EmptyTitle>Không có câu hỏi nào để hiển thị</EmptyTitle>
              <EmptyDescription>
                Phạm vi hoặc bộ đề bạn chọn hiện chưa có đủ câu hỏi hợp lệ.
              </EmptyDescription>
            </EmptyHeader>
            {meta.onExit && (
              <EmptyContent>
                <Button variant="outline" onClick={meta.onExit}>
                  {meta.exitLabel}
                </Button>
              </EmptyContent>
            )}
          </Empty>
        </CardContent>
      </Card>
    )
  }

  if (state.isFinished) {
    return <QuizSummary />
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <QuizQuestionView />
        <QuizFeedbackBanner />
      </Card>
    </div>
  )
}

function QuizPlayerRoot(props: QuizPlayerProps) {
  return (
    <QuizPlayerProvider {...props}>
      <QuizPlayerContent />
    </QuizPlayerProvider>
  )
}

export const QuizPlayer = Object.assign(QuizPlayerRoot, {
  Provider: QuizPlayerProvider,
  QuestionView: QuizQuestionView,
  FeedbackBanner: QuizFeedbackBanner,
  Summary: QuizSummary,
})
