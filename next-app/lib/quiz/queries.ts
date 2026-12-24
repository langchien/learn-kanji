import { cache } from 'react'

import { prisma } from '@/lib/prisma'

import type {
  QuizLessonOption,
  QuizRadicalOption,
  QuizSetOption,
  QuizTopicOption,
  QuizWorkspaceData,
  ScopedCompoundItem,
  ScopedKanjiItem,
} from './scope'
import type { QuizKanjiInput, QuizRadicalCatalogItem } from './types'

const kanjiQuizSelect = {
  id: true,
  character: true,
  hanViet: true,
  meaningVi: true,
  mnemonic: true,
  similarKanjis: true,
  lessons: {
    select: { lessonId: true },
  },
  radicals: {
    select: {
      isPrimary: true,
      radical: {
        select: {
          id: true,
          symbol: true,
          nameVi: true,
          meaningVi: true,
          variantOfId: true,
        },
      },
    },
  },
} as const

interface RawKanjiSelection {
  id: string
  character: string
  hanViet: string
  meaningVi: string
  mnemonic: string
  similarKanjis: string[]
  lessons: Array<{ lessonId: string }>
  radicals: Array<{
    isPrimary: boolean
    radical: {
      id: string
      symbol: string
      nameVi: string
      meaningVi: string
      variantOfId: string | null
    }
  }>
}

function mapKanjiToInput(k: RawKanjiSelection): QuizKanjiInput {
  return {
    id: k.id,
    character: k.character,
    hanViet: k.hanViet,
    meaningVi: k.meaningVi,
    mnemonic: k.mnemonic,
    similarKanjis: k.similarKanjis,
    lessonIds: k.lessons.map((l) => l.lessonId),
    radicals: k.radicals.map((kr) => ({
      radicalId: kr.radical.id,
      symbol: kr.radical.symbol,
      nameVi: kr.radical.nameVi,
      meaningVi: kr.radical.meaningVi,
      isPrimary: kr.isPrimary,
      baseRadicalId: kr.radical.variantOfId ?? kr.radical.id,
    })),
  }
}

async function fetchQuizWorkspaceData(options?: {
  onlyLearned?: boolean
  includeQuizSets?: boolean
}): Promise<QuizWorkspaceData> {
  const onlyLearned = Boolean(options?.onlyLearned)
  const includeQuizSets = options?.includeQuizSets ?? true

  const [lessons, radicals, topics, kanjis, compounds, quizSets] = await Promise.all([
    prisma.lesson.findMany({
      orderBy: { orderIndex: 'asc' },
      select: {
        id: true,
        code: true,
        title: true,
        jlptLevel: true,
      },
    }),
    prisma.radical.findMany({
      orderBy: { nameVi: 'asc' },
      select: {
        id: true,
        symbol: true,
        nameVi: true,
        meaningVi: true,
        variantOfId: true,
      },
    }),
    prisma.topic.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
      },
    }),
    prisma.kanji.findMany({
      where: onlyLearned ? { isLearned: true } : undefined,
      orderBy: { createdAt: 'asc' },
      select: {
        ...kanjiQuizSelect,
        isLearned: true,
        topics: {
          select: { topicId: true },
        },
      },
    }),
    prisma.compound.findMany({
      where: onlyLearned
        ? {
            kanjis: {
              some: {
                kanji: {
                  isLearned: true,
                },
              },
            },
          }
        : undefined,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        word: true,
        hanViet: true,
        meaningVi: true,
        note: true,
        kanjis: {
          orderBy: { position: 'asc' },
          select: {
            position: true,
            kanjiId: true,
            kanji: {
              select: kanjiQuizSelect,
            },
          },
        },
      },
    }),
    includeQuizSets
      ? prisma.quizSet.findMany({
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            description: true,
            tags: true,
            lesson: {
              select: { code: true },
            },
            questions: {
              orderBy: { orderIndex: 'asc' },
              select: {
                id: true,
                orderIndex: true,
                prompt: true,
                hint: true,
                options: true,
                targetKanjiChar: true,
                targetCompoundWord: true,
                targetKanjiId: true,
                targetCompoundId: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ])

  const variantToBaseRadicalMap: Record<string, string> = {}
  for (const rad of radicals) {
    variantToBaseRadicalMap[rad.id] = rad.variantOfId ?? rad.id
  }

  const allRadicals: QuizRadicalCatalogItem[] = radicals.map((r) => ({
    id: r.id,
    symbol: r.symbol,
    nameVi: r.nameVi,
    meaningVi: r.meaningVi,
    baseRadicalId: r.variantOfId ?? r.id,
  }))

  const mappedKanjis: ScopedKanjiItem[] = kanjis.map((k) => {
    const baseInput = mapKanjiToInput(k)
    return {
      ...baseInput,
      isLearned: k.isLearned,
      topicIds: k.topics.map((t) => t.topicId),
      baseRadicalIds: Array.from(new Set(baseInput.radicals.map((r) => r.baseRadicalId))),
    }
  })

  const mappedCompounds: ScopedCompoundItem[] = compounds.map((c) => ({
    id: c.id,
    word: c.word,
    hanViet: c.hanViet,
    meaningVi: c.meaningVi,
    note: c.note,
    kanjiIds: Array.from(new Set(c.kanjis.map((ck) => ck.kanjiId))),
    kanjiLinks: c.kanjis.map((ck) => ({
      position: ck.position,
      kanji: mapKanjiToInput(ck.kanji),
    })),
  }))

  const lessonCounts = new Map<string, number>()
  const radicalCounts = new Map<string, number>()
  const topicCounts = new Map<string, number>()

  for (const k of mappedKanjis) {
    for (const lessonId of k.lessonIds) {
      lessonCounts.set(lessonId, (lessonCounts.get(lessonId) ?? 0) + 1)
    }
    for (const baseRadId of k.baseRadicalIds) {
      radicalCounts.set(baseRadId, (radicalCounts.get(baseRadId) ?? 0) + 1)
    }
    for (const topicId of k.topicIds) {
      topicCounts.set(topicId, (topicCounts.get(topicId) ?? 0) + 1)
    }
  }

  const lessonOptions: QuizLessonOption[] = lessons.map((l) => ({
    id: l.id,
    code: l.code,
    title: l.title,
    jlptLevel: l.jlptLevel,
    kanjiCount: lessonCounts.get(l.id) ?? 0,
  }))

  // Base radicals only (variantOfId IS NULL) per DB doc §5.5
  const radicalOptions: QuizRadicalOption[] = radicals
    .filter((r) => r.variantOfId === null)
    .map((r) => ({
      id: r.id,
      symbol: r.symbol,
      nameVi: r.nameVi,
      meaningVi: r.meaningVi,
      kanjiCount: radicalCounts.get(r.id) ?? 0,
    }))

  const topicOptions: QuizTopicOption[] = topics.map((t) => ({
    id: t.id,
    name: t.name,
    kanjiCount: topicCounts.get(t.id) ?? 0,
  }))

  const quizSetOptions: QuizSetOption[] = quizSets.map((qs) => ({
    id: qs.id,
    title: qs.title,
    description: qs.description,
    lessonCode: qs.lesson?.code ?? null,
    tags: qs.tags,
    questions: qs.questions,
  }))

  return {
    kanjis: mappedKanjis,
    compounds: mappedCompounds,
    lessons: lessonOptions,
    radicals: radicalOptions,
    allRadicals,
    topics: topicOptions,
    quizSets: quizSetOptions,
    variantToBaseRadicalMap,
  }
}

// React.cache so sánh tham số bằng Object.is, nên dùng tham số nguyên thủy để cache hit thật sự.
const loadQuizWorkspaceDataCached = cache((onlyLearned: boolean, includeQuizSets: boolean) =>
  fetchQuizWorkspaceData({ onlyLearned, includeQuizSets })
)

export function loadQuizWorkspaceData(options?: {
  onlyLearned?: boolean
  includeQuizSets?: boolean
}): Promise<QuizWorkspaceData> {
  return loadQuizWorkspaceDataCached(
    Boolean(options?.onlyLearned),
    options?.includeQuizSets ?? true
  )
}
