import { cache } from 'react'

import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

import { buildRadicalGroup } from './radical-group'
import type {
  LearnCompoundItem,
  LearnKanjiDetail,
  LearnLessonGroup,
  LearnPageData,
  LearnRadicalGroup,
  LearnTopicGroup,
} from './types'

const learnKanjiSelect = {
  id: true,
  character: true,
  hanViet: true,
  meaningVi: true,
  mnemonic: true,
  jlptLevel: true,
  similarKanjis: true,
  isLearned: true,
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
          variantOf: {
            select: { id: true, symbol: true, nameVi: true, meaningVi: true },
          },
        },
      },
    },
  },
  topics: {
    select: { topic: { select: { id: true, name: true } } },
  },
  lessons: {
    select: {
      orderIndex: true,
      lesson: { select: { id: true, code: true, title: true, jlptLevel: true, orderIndex: true } },
    },
  },
  compounds: {
    orderBy: [{ compound: { word: 'asc' } }, { position: 'asc' }],
    select: {
      position: true,
      compound: { select: { id: true, word: true, hanViet: true, meaningVi: true, note: true } },
    },
  },
} satisfies Prisma.KanjiSelect
/**
 * Fetch all data needed for `/learn`:
 * - 2D navigation groups (`lessons`, base `radicals` with merged variants, `topics`)
 * - Complete Kanji detail records including `similarKanjis` DB existence lookup
 */
export const getLearnPageData = cache(async function getLearnPageData(): Promise<LearnPageData> {
  const [rawKanjis, rawLessons, rawLessonFolders, rawBaseRadicals, rawTopics] = await Promise.all([
    prisma.kanji.findMany({
      orderBy: [{ createdAt: 'asc' }, { character: 'asc' }],
      select: learnKanjiSelect,
    }),
    prisma.lesson.findMany({
      orderBy: [{ orderIndex: 'asc' }, { code: 'asc' }],
      select: {
        id: true,
        code: true,
        title: true,
        jlptLevel: true,
        orderIndex: true,
        folderId: true,
        kanjis: {
          orderBy: [{ orderIndex: 'asc' }],
          select: { kanjiId: true },
        },
      },
    }),
    prisma.lessonFolder.findMany({
      orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        parentId: true,
        orderIndex: true,
      },
    }),
    prisma.radical.findMany({
      where: { variantOfId: null },
      orderBy: [{ nameVi: 'asc' }, { symbol: 'asc' }],
      select: {
        id: true,
        symbol: true,
        nameVi: true,
        meaningVi: true,
        kanjis: { select: { kanjiId: true } },
        variants: {
          orderBy: [{ symbol: 'asc' }],
          select: {
            id: true,
            symbol: true,
            nameVi: true,
            meaningVi: true,
            kanjis: { select: { kanjiId: true } },
          },
        },
      },
    }),
    prisma.topic.findMany({
      orderBy: [{ name: 'asc' }],
      select: {
        id: true,
        name: true,
        kanjis: { select: { kanjiId: true } },
      },
    }),
  ])

  if (rawKanjis.length === 0) {
    return {
      totalKanjis: 0,
      totalLearned: 0,
      lessons: [],
      lessonFolders: rawLessonFolders,
      radicals: [],
      topics: [],
      kanjisById: {},
    }
  }

  const similarByChar = new Map(
    rawKanjis.map((k) => [
      k.character,
      {
        id: k.id,
        character: k.character,
        hanViet: k.hanViet.toUpperCase(),
        meaningVi: k.meaningVi,
      },
    ])
  )
  const kanjisById: Record<string, LearnKanjiDetail> = {}
  let totalLearned = 0

  for (const k of rawKanjis) {
    if (k.isLearned) {
      totalLearned += 1
    }

    const sortedRadicals = [...k.radicals]
      .sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) {
          return Number(b.isPrimary) - Number(a.isPrimary)
        }
        return a.radical.nameVi.localeCompare(b.radical.nameVi, 'vi')
      })
      .map((kr) => ({
        radicalId: kr.radical.id,
        symbol: kr.radical.symbol,
        nameVi: kr.radical.nameVi,
        meaningVi: kr.radical.meaningVi,
        isPrimary: kr.isPrimary,
        variantOf: kr.radical.variantOf
          ? {
              id: kr.radical.variantOf.id,
              symbol: kr.radical.variantOf.symbol,
              nameVi: kr.radical.variantOf.nameVi,
              meaningVi: kr.radical.variantOf.meaningVi,
            }
          : null,
      }))

    const sortedTopics = [...k.topics]
      .map((kt) => ({ id: kt.topic.id, name: kt.topic.name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))

    const sortedLessons = [...k.lessons]
      .sort((a, b) => {
        if (a.lesson.orderIndex !== b.lesson.orderIndex) {
          return a.lesson.orderIndex - b.lesson.orderIndex
        }
        return a.lesson.code.localeCompare(b.lesson.code)
      })
      .map((lk) => ({
        id: lk.lesson.id,
        code: lk.lesson.code,
        title: lk.lesson.title,
        jlptLevel: lk.lesson.jlptLevel,
      }))

    const seenCompoundIds = new Set<string>()
    const compounds: LearnCompoundItem[] = []
    for (const ck of k.compounds) {
      if (seenCompoundIds.has(ck.compound.id)) continue
      seenCompoundIds.add(ck.compound.id)
      compounds.push({
        id: ck.compound.id,
        word: ck.compound.word,
        hanViet: ck.compound.hanViet,
        meaningVi: ck.compound.meaningVi,
        note: ck.compound.note,
      })
    }

    const seenSimilar = new Set<string>()
    const similarKanjis = k.similarKanjis
      .filter((ch) => {
        if (!ch || ch === k.character || seenSimilar.has(ch)) return false
        seenSimilar.add(ch)
        return true
      })
      .map((ch) => {
        const match = similarByChar.get(ch)
        return {
          character: ch,
          existsInDb: Boolean(match),
          id: match?.id ?? null,
          hanViet: match?.hanViet ?? null,
          meaningVi: match?.meaningVi ?? null,
        }
      })

    kanjisById[k.id] = {
      id: k.id,
      character: k.character,
      hanViet: k.hanViet.toUpperCase(),
      meaningVi: k.meaningVi,
      mnemonic: k.mnemonic,
      jlptLevel: k.jlptLevel,
      isLearned: k.isLearned,
      radicals: sortedRadicals,
      topics: sortedTopics,
      lessons: sortedLessons,
      similarKanjis,
      compounds,
    }
  }

  const lessons: LearnLessonGroup[] = rawLessons
    .map((lesson) => {
      const kanjiIds = lesson.kanjis.map((lk) => lk.kanjiId).filter((id) => Boolean(kanjisById[id]))
      let learnedCount = 0
      for (const id of kanjiIds) {
        if (kanjisById[id]?.isLearned) learnedCount += 1
      }
      return {
        id: lesson.id,
        code: lesson.code,
        title: lesson.title,
        jlptLevel: lesson.jlptLevel,
        orderIndex: lesson.orderIndex,
        folderId: lesson.folderId,
        kanjiIds,
        learnedCount,
        totalCount: kanjiIds.length,
      }
    })
    .filter((lesson) => lesson.totalCount > 0)

  const radicals: LearnRadicalGroup[] = rawBaseRadicals
    .map((radical) => buildRadicalGroup(radical, kanjisById))
    .filter((radical) => radical.totalCount > 0)

  const topics: LearnTopicGroup[] = rawTopics
    .map((topic) => {
      const kanjiIds = Array.from(
        new Set(topic.kanjis.map((kt) => kt.kanjiId).filter((id) => Boolean(kanjisById[id])))
      )
      let learnedCount = 0
      for (const id of kanjiIds) {
        if (kanjisById[id]?.isLearned) learnedCount += 1
      }
      return {
        id: topic.id,
        name: topic.name,
        kanjiIds,
        learnedCount,
        totalCount: kanjiIds.length,
      }
    })
    .filter((topic) => topic.totalCount > 0)

  return {
    totalKanjis: rawKanjis.length,
    totalLearned,
    lessons,
    lessonFolders: rawLessonFolders,
    radicals,
    topics,
    kanjisById,
  }
})
