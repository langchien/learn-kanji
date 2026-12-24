'use client'

import { FileJsonIcon, SparklesIcon } from 'lucide-react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LessonImportPanel } from '@/features/import/lesson-import-panel'
import { QuizImportPanel } from '@/features/import/quiz-import-panel'

type ImportWorkspaceProps = {
  sampleLessonJson: string
}

export function ImportWorkspace({ sampleLessonJson }: ImportWorkspaceProps) {
  return (
    <Tabs defaultValue="lesson" className="gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <TabsList>
          <TabsTrigger value="lesson">
            <FileJsonIcon />
            Import Bài học Kanji
          </TabsTrigger>
          <TabsTrigger value="quiz">
            <SparklesIcon />
            Import Bộ đề Quiz (Gemini)
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="lesson">
        <LessonImportPanel sampleLessonJson={sampleLessonJson} />
      </TabsContent>

      <TabsContent value="quiz">
        <QuizImportPanel />
      </TabsContent>
    </Tabs>
  )
}
