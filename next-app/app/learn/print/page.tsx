import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'
import { ArrowLeftIcon, BookOpenIcon, FileJsonIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { loadKanjiStrokeMap, resolvePrintGroup } from '@/lib/learn/print-data'
import { getLearnPageData } from '@/lib/learn/queries'
import type { LearnPageData, LearnTabKey } from '@/lib/learn/types'

import { KanjiPrintSheets } from './kanji-print-sheet'
import { PrintControls, type PrintGroupOption } from './print-controls'

export const dynamic = 'force-dynamic'

interface LearnPrintPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

const getCachedLearnData = cache(getLearnPageData)

function getSingleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
}

function buildGroupOptions(data: LearnPageData, tab: LearnTabKey): PrintGroupOption[] {
  const countValid = (kanjiIds: readonly string[]) =>
    kanjiIds.reduce((count, id) => (data.kanjisById[id] ? count + 1 : count), 0)

  if (tab === 'lesson') {
    return data.lessons
      .map((lesson) => ({
        id: lesson.id,
        label: lesson.code ? `${lesson.code} · ${lesson.title}` : lesson.title,
        count: countValid(lesson.kanjiIds),
      }))
      .filter((item) => item.count > 0)
  }

  if (tab === 'radical') {
    return data.radicals
      .map((radical) => ({
        id: radical.id,
        label: `${radical.symbol} · ${radical.nameVi}`,
        count: countValid(radical.kanjiIds),
      }))
      .filter((item) => item.count > 0)
  }

  return data.topics
    .map((topic) => ({
      id: topic.id,
      label: topic.name,
      count: countValid(topic.kanjiIds),
    }))
    .filter((item) => item.count > 0)
}

export async function generateMetadata({ searchParams }: LearnPrintPageProps): Promise<Metadata> {
  const [data, params] = await Promise.all([
    getCachedLearnData(),
    searchParams ?? Promise.resolve<Record<string, string | string[] | undefined>>({}),
  ])

  const tab = getSingleParam(params.tab)
  const group = getSingleParam(params.group)
  const resolved = resolvePrintGroup(data, tab, group)

  if (!resolved) {
    return {
      title: {
        absolute: 'In PDF bài học - Kanji Hán Việt',
      },
    }
  }

  return {
    title: {
      absolute: resolved.suggestedDocumentTitle,
    },
    description: `Bản in A4 (${resolved.groupTitle}) gồm ${resolved.kanjis.length} chữ Hán, nét viết KanjiVG, chiết tự và từ ghép.`,
  }
}

export default async function LearnPrintPage({ searchParams }: LearnPrintPageProps) {
  const [data, params] = await Promise.all([
    getCachedLearnData(),
    searchParams ?? Promise.resolve<Record<string, string | string[] | undefined>>({}),
  ])

  const tab = getSingleParam(params.tab)
  const group = getSingleParam(params.group)
  const resolved = resolvePrintGroup(data, tab, group)

  if (!resolved) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-100 p-6 text-zinc-950">
        <div className="w-full max-w-md rounded-2xl border border-zinc-300 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-700">
            <BookOpenIcon className="size-5" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-950">Chưa có dữ liệu để in PDF</h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Kho chữ Hán hiện chưa có nhóm bài học, bộ thủ hoặc chủ đề nào có chữ để xuất bản in.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              variant="outline"
              className="border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-300 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 dark:hover:text-zinc-950"
              render={<Link href="/learn" />}
              nativeButton={false}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              Quay lại Học chữ mới
            </Button>
            <Button
              className="bg-emerald-700 text-white hover:bg-emerald-800"
              render={<Link href="/import" />}
              nativeButton={false}
            >
              <FileJsonIcon data-icon="inline-start" />
              Import dữ liệu AI
            </Button>
          </div>
        </div>
      </main>
    )
  }

  const [strokeMap, groupOptions] = await Promise.all([
    loadKanjiStrokeMap(resolved.kanjis.map((k) => k.character)),
    Promise.resolve(buildGroupOptions(data, resolved.tab)),
  ])

  return (
    <main className="min-h-screen bg-white text-zinc-950">
      <PrintControls
        tab={resolved.tab}
        groupId={resolved.groupId}
        badgeLabel={resolved.badgeLabel}
        groupTitle={resolved.groupTitle}
        groupSubtitle={resolved.groupSubtitle}
        kanjiCount={resolved.kanjis.length}
        groupOptions={groupOptions}
      />
      <KanjiPrintSheets resolved={resolved} strokeMap={strokeMap} />
    </main>
  )
}
