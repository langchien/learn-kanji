import type {
  DbQuizQuestionType,
  GenerateQuizParams,
  NormalizedQuizQuestion,
  QuizCompoundInput,
  QuizKanjiInput,
  QuizRadicalCatalogItem,
} from '@/lib/quiz/types'

import { buildCompoundToMeaningQuestion } from './compound-to-meaning'
import { buildFillBlankCompoundQuestion } from './fill-blank-compound'
import { buildIdentifyRadicalQuestion } from './identify-radical'
import { buildKanjiToHanVietQuestion } from './kanji-to-han-viet'
import { buildMatchingPairsQuestion } from './matching-pairs'
import { buildMeaningToKanjiQuestion } from './meaning-to-kanji'
import { collectRadicalPool, shuffleArray } from './shared'

interface QuizBucketContext {
  params: GenerateQuizParams
  rng: () => number
  idPrefix: string
  kanjiDistractors: readonly QuizKanjiInput[]
  compoundDistractors: readonly QuizCompoundInput[]
  radicalPool: readonly QuizRadicalCatalogItem[]
  kanjiByChar: ReadonlyMap<string, QuizKanjiInput>
}

type QuizBucketStrategy = (ctx: QuizBucketContext) => NormalizedQuizQuestion[]

const QUIZ_BUCKET_STRATEGIES: Record<DbQuizQuestionType, QuizBucketStrategy> = {
  KANJI_TO_HANVIET: ({ params, kanjiDistractors, rng, idPrefix }) => {
    const shuffledTargets = shuffleArray(params.targetKanjis, rng)
    const bucket: NormalizedQuizQuestion[] = []
    shuffledTargets.forEach((kanji, idx) => {
      const q = buildKanjiToHanVietQuestion(kanji, kanjiDistractors, rng, `${idPrefix}${idx}`)
      if (q) bucket.push(q)
    })
    return bucket
  },
  MEANING_TO_KANJI: ({ params, kanjiDistractors, kanjiByChar, rng, idPrefix }) => {
    const shuffledTargets = shuffleArray(params.targetKanjis, rng)
    const bucket: NormalizedQuizQuestion[] = []
    shuffledTargets.forEach((kanji, idx) => {
      const q = buildMeaningToKanjiQuestion(
        kanji,
        kanjiDistractors,
        kanjiByChar,
        rng,
        `${idPrefix}${idx}`
      )
      if (q) bucket.push(q)
    })
    return bucket
  },
  COMPOUND_TO_MEANING: ({ params, compoundDistractors, rng, idPrefix }) => {
    const shuffledTargets = shuffleArray(params.targetCompounds, rng)
    const bucket: NormalizedQuizQuestion[] = []
    shuffledTargets.forEach((compound, idx) => {
      const q = buildCompoundToMeaningQuestion(
        compound,
        compoundDistractors,
        rng,
        `${idPrefix}${idx}`
      )
      if (q) bucket.push(q)
    })
    return bucket
  },
  FILL_BLANK_COMPOUND: ({ params, kanjiDistractors, kanjiByChar, rng, idPrefix }) => {
    const shuffledTargets = shuffleArray(params.targetCompounds, rng)
    const bucket: NormalizedQuizQuestion[] = []
    shuffledTargets.forEach((compound, idx) => {
      const q = buildFillBlankCompoundQuestion(
        compound,
        kanjiDistractors,
        kanjiByChar,
        rng,
        `${idPrefix}${idx}`
      )
      if (q) bucket.push(q)
    })
    return bucket
  },
  IDENTIFY_RADICAL: ({ params, radicalPool, rng, idPrefix }) => {
    const shuffledTargets = shuffleArray(params.targetKanjis, rng)
    const bucket: NormalizedQuizQuestion[] = []
    shuffledTargets.forEach((kanji, idx) => {
      const q = buildIdentifyRadicalQuestion(kanji, radicalPool, rng, `${idPrefix}${idx}`)
      if (q) bucket.push(q)
    })
    return bucket
  },
  MATCHING_PAIRS: ({ params, rng, idPrefix }) => {
    const canKanjiMatch = params.targetKanjis.length >= 4
    const canCompoundMatch = params.targetCompounds.length >= 4
    if (!canKanjiMatch && !canCompoundMatch) {
      return []
    }

    const bucket: NormalizedQuizQuestion[] = []
    const desiredBucketSize = Math.max(1, Math.ceil(params.count / params.enabledTypes.length))

    let kanjiQueue = canKanjiMatch ? shuffleArray(params.targetKanjis, rng) : []
    let compoundQueue = canCompoundMatch ? shuffleArray(params.targetCompounds, rng) : []
    let preferKanji = canKanjiMatch
    let idx = 0

    while (bucket.length < desiredBucketSize) {
      let generated: NormalizedQuizQuestion | null = null

      if (preferKanji && canKanjiMatch) {
        if (kanjiQueue.length < 4) {
          kanjiQueue = shuffleArray(params.targetKanjis, rng)
        }
        const slice = kanjiQueue.splice(0, 4)
        generated = buildMatchingPairsQuestion(
          { kind: 'KANJI', kanjis: slice },
          rng,
          `${idPrefix}${idx}`
        )
        if (canCompoundMatch) preferKanji = false
      } else if (canCompoundMatch) {
        if (compoundQueue.length < 4) {
          compoundQueue = shuffleArray(params.targetCompounds, rng)
        }
        const slice = compoundQueue.splice(0, 4)
        generated = buildMatchingPairsQuestion(
          { kind: 'COMPOUND', compounds: slice },
          rng,
          `${idPrefix}${idx}`
        )
        if (canKanjiMatch) preferKanji = true
      }

      if (!generated) break
      bucket.push(generated)
      idx += 1
    }

    return bucket
  },
}

export function generateDbQuizQuestions(params: GenerateQuizParams): NormalizedQuizQuestion[] {
  const rng = params.rng ?? Math.random
  const idPrefix = params.idPrefix ?? ''
  const kanjiDistractors = params.distractorKanjis ?? params.targetKanjis
  const compoundDistractors = params.distractorCompounds ?? params.targetCompounds
  const radicalPool = collectRadicalPool(params.allRadicals, kanjiDistractors)

  if (params.count <= 0 || params.enabledTypes.length === 0) {
    return []
  }

  const kanjiByChar = new Map<string, QuizKanjiInput>()
  for (const k of kanjiDistractors) {
    kanjiByChar.set(k.character, k)
  }
  for (const k of params.targetKanjis) {
    kanjiByChar.set(k.character, k)
  }

  const ctx: QuizBucketContext = {
    params,
    rng,
    idPrefix,
    kanjiDistractors,
    compoundDistractors,
    radicalPool,
    kanjiByChar,
  }

  const perTypeBuckets: NormalizedQuizQuestion[][] = []

  for (const type of params.enabledTypes) {
    const strategy = QUIZ_BUCKET_STRATEGIES[type]
    if (!strategy) continue
    const bucket = strategy(ctx)
    if (bucket.length > 0) {
      perTypeBuckets.push(bucket)
    }
  }

  if (perTypeBuckets.length === 0) {
    return []
  }

  // Round-robin across enabled buckets so selected question types are balanced
  const collected: NormalizedQuizQuestion[] = []
  let round = 0
  while (collected.length < params.count) {
    let addedInRound = false
    for (const bucket of perTypeBuckets) {
      if (round < bucket.length) {
        collected.push(bucket[round])
        addedInRound = true
        if (collected.length >= params.count) break
      }
    }
    if (!addedInRound) break
    round += 1
  }

  return shuffleArray(collected, rng)
}
