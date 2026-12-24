'use client'

import { DatabaseBackupIcon, FileJsonIcon, SparklesIcon } from 'lucide-react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BackupRestorePanel } from '@/features/import/backup-restore-panel'
import { LessonImportPanel } from '@/features/import/lesson-import-panel'
import { QuizImportPanel } from '@/features/import/quiz-import-panel'
import type { BackupOverviewCounts } from '@/lib/backup/service'
import type { LessonFolderRecord } from '@/lib/lesson-folders/tree'

type ImportWorkspaceProps = {
  sampleLessonJson: string
  backupCounts: BackupOverviewCounts
  lessonFolders: LessonFolderRecord[]
}

export function ImportWorkspace({
  sampleLessonJson,
  backupCounts,
  lessonFolders,
}: ImportWorkspaceProps) {
  return (
    <Tabs defaultValue="lesson" className="gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <TabsList className="h-auto flex-wrap group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="lesson">
            <FileJsonIcon />
            Import Bài học Kanji
          </TabsTrigger>
          <TabsTrigger value="quiz">
            <SparklesIcon />
            Import Bộ đề Quiz (Gemini)
          </TabsTrigger>
          <TabsTrigger value="backup">
            <DatabaseBackupIcon />
            Sao lưu &amp; Khôi phục
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="lesson">
        <LessonImportPanel sampleLessonJson={sampleLessonJson} lessonFolders={lessonFolders} />
      </TabsContent>

      <TabsContent value="quiz">
        <QuizImportPanel />
      </TabsContent>

      <TabsContent value="backup">
        <BackupRestorePanel initialCounts={backupCounts} />
      </TabsContent>
    </Tabs>
  )
}
