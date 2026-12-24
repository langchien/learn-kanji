import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpenIcon, FileJsonIcon } from 'lucide-react'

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
import { getLearnPageData } from '@/lib/learn/queries'
import type { LearnTabKey } from '@/lib/learn/types'

import { LearnWorkspace } from '@/features/learn/learn-workspace'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Học chữ mới',
  description: 'Học chữ Hán theo bài học, bộ thủ, chủ đề cùng nét viết KanjiVG và chiết tự.',
}

interface LearnPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

function getSingleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
}

export default async function LearnPage({ searchParams }: LearnPageProps) {
  const [data, params] = await Promise.all([
    getLearnPageData(),
    searchParams ?? Promise.resolve<Record<string, string | string[] | undefined>>({}),
  ])

  if (data.totalKanjis === 0) {
    return (
      <Card>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenIcon />
              </EmptyMedia>
              <EmptyTitle>Kho chữ Hán đang trống</EmptyTitle>
              <EmptyDescription>
                Hãy import bài học JSON đầu tiên để bắt đầu xem nét viết động KanjiVG, âm Hán Việt,
                bộ thủ và câu chuyện chiết tự.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button render={<Link href="/import" />} nativeButton={false}>
                <FileJsonIcon data-icon="inline-start" />
                Đi tới Import dữ liệu AI
              </Button>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    )
  }

  const rawTab = getSingleParam(params.tab)
  const initialTab: LearnTabKey | undefined =
    rawTab === 'lesson' || rawTab === 'radical' || rawTab === 'topic' ? rawTab : undefined
  const initialGroupId = getSingleParam(params.group)
  const initialKanjiId = getSingleParam(params.kanji)

  return (
    <LearnWorkspace
      data={data}
      initialTab={initialTab}
      initialGroupId={initialGroupId}
      initialKanjiId={initialKanjiId}
    />
  )
}
