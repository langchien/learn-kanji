import { prisma } from '@/lib/prisma'

import {
  extractKanjiCharacters,
  kanaToRomaji,
  normalizeLookupQuery,
  parseFuriganaSegments,
  type ExampleSentenceItem,
  type JapaneseLookupResult,
  type KanjiDetailItem,
  type WordLookupEntry,
} from './japanese-lookup-helpers'

export * from './japanese-lookup-helpers'

const UPSTREAM_TIMEOUT_MS = 6000
const CACHE_TTL_MS = 15 * 60 * 1000
const MAX_CACHE_ENTRIES = 200

const lookupCache = new Map<string, { expiresAt: number; value: JapaneseLookupResult }>()

interface JishoApiResponse {
  data?: Array<{
    slug?: string
    is_common?: boolean
    jlpt?: string[]
    japanese?: Array<{ word?: string; reading?: string }>
    senses?: Array<{
      english_definitions?: string[]
      parts_of_speech?: string[]
    }>
  }>
}

interface KanjiApiResponse {
  kanji: string
  grade?: number | null
  stroke_count?: number | null
  jlpt?: number | null
  meanings?: string[]
  kun_readings?: string[]
  on_readings?: string[]
}

interface JotobaSentencesResponse {
  sentences?: Array<{
    content?: string
    furigana?: string
    translation?: string
    eng?: string
  }>
}

async function fetchJishoWords(query: string) {
  const url = `https://jisho.org/api/v1/search/words?keyword=${encodeURIComponent(query)}`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'learn-kanji-app/1.0' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`Jisho HTTP ${res.status}`)
  }
  const payload = (await res.json()) as JishoApiResponse
  return payload.data ?? []
}

async function fetchKanjiApiChar(char: string): Promise<KanjiApiResponse | null> {
  const url = `https://kanjiapi.dev/v1/kanji/${encodeURIComponent(char)}`
  const res = await fetch(url, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  })
  if (res.status === 404) return null
  if (!res.ok) {
    throw new Error(`KanjiAPI HTTP ${res.status}`)
  }
  return (await res.json()) as KanjiApiResponse
}

async function fetchJotobaSentences(query: string) {
  const res = await fetch('https://jotoba.de/api/search/sentences', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query, language: 'English' }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`Jotoba HTTP ${res.status}`)
  }
  const payload = (await res.json()) as JotobaSentencesResponse
  return payload.sentences ?? []
}

async function translateText(
  text: string,
  sourceLang: 'en' | 'ja',
  targetLang = 'vi'
): Promise<{ translated: string | null; romaji: string | null }> {
  const trimmed = text.trim()
  if (!trimmed) return { translated: null, romaji: null }

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&dt=rm&q=${encodeURIComponent(trimmed)}`
  const res = await fetch(url, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  })
  if (!res.ok) return { translated: null, romaji: null }

  const payload = (await res.json()) as unknown[]
  const segments = Array.isArray(payload[0]) ? payload[0] : []
  const translatedParts: string[] = []
  let romaji: string | null = null

  for (const seg of segments) {
    if (!Array.isArray(seg)) continue
    if (typeof seg[0] === 'string') {
      translatedParts.push(seg[0])
    }
    if (typeof seg[3] === 'string' && seg[3].trim()) {
      romaji = seg[3].trim()
    }
  }

  const translated = translatedParts.join('').trim() || null
  return { translated, romaji }
}

function formatJlptTag(tag: string): string {
  return tag.replace(/^jlpt-/i, '').toUpperCase()
}

function getCachedResult(key: string): JapaneseLookupResult | null {
  const hit = lookupCache.get(key)
  if (!hit) return null
  if (Date.now() > hit.expiresAt) {
    lookupCache.delete(key)
    return null
  }
  return hit.value
}

function setCachedResult(key: string, value: JapaneseLookupResult): void {
  if (lookupCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = lookupCache.keys().next().value
    if (oldestKey) lookupCache.delete(oldestKey)
  }
  lookupCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value,
  })
}

export async function lookupJapanese(rawQuery: string): Promise<JapaneseLookupResult> {
  const query = normalizeLookupQuery(rawQuery)
  const cached = getCachedResult(query)
  if (cached) return cached

  const kanjiChars = extractKanjiCharacters(query)

  const [localDbOutcome, jishoOutcome, kanjiApiOutcome, jotobaOutcome] = await Promise.allSettled([
    (async () => {
      const [compound, kanjis] = await Promise.all([
        prisma.compound.findFirst({
          where: { word: query },
          select: { word: true, hanViet: true, meaningVi: true, note: true },
        }),
        kanjiChars.length > 0
          ? prisma.kanji.findMany({
              where: { character: { in: kanjiChars } },
              select: {
                character: true,
                hanViet: true,
                meaningVi: true,
              },
            })
          : Promise.resolve([]),
      ])
      return { compound, kanjis }
    })(),
    fetchJishoWords(query),
    Promise.allSettled(kanjiChars.map((ch) => fetchKanjiApiChar(ch))),
    fetchJotobaSentences(query),
  ])

  const localDbOk = localDbOutcome.status === 'fulfilled'
  const localCompound = localDbOk ? localDbOutcome.value.compound : null
  const localKanjiMap = new Map(
    (localDbOk ? localDbOutcome.value.kanjis : []).map((k) => [k.character, k])
  )

  const jishoOk = jishoOutcome.status === 'fulfilled'
  const jishoRaw = jishoOk ? jishoOutcome.value : []

  const sortedJisho = [...jishoRaw].sort((a, b) => {
    const aExact = a.japanese?.some((j) => j.word === query || j.reading === query) ? 1 : 0
    const bExact = b.japanese?.some((j) => j.word === query || j.reading === query) ? 1 : 0
    return bExact - aExact
  })

  const topJisho = sortedJisho.slice(0, 3)

  const kanjiApiOk =
    kanjiApiOutcome.status === 'fulfilled' &&
    kanjiApiOutcome.value.some((r) => r.status === 'fulfilled' && r.value)
  const kanjiApiMap = new Map<string, KanjiApiResponse>()
  if (kanjiApiOutcome.status === 'fulfilled') {
    for (const item of kanjiApiOutcome.value) {
      if (item.status === 'fulfilled' && item.value) {
        kanjiApiMap.set(item.value.kanji, item.value)
      }
    }
  }

  const jotobaOk = jotobaOutcome.status === 'fulfilled'
  const rawSentences = jotobaOk ? jotobaOutcome.value : []
  const topSentences = rawSentences.filter((s) => s.content && (s.eng || s.translation)).slice(0, 2)

  const wordEnSummaries = topJisho.map((entry) => {
    const senses = entry.senses ?? []
    return senses
      .slice(0, 3)
      .flatMap((s) => s.english_definitions ?? [])
      .slice(0, 6)
  })

  const wordTranslationPromises = wordEnSummaries.map((enList) =>
    enList.length > 0
      ? translateText(enList.slice(0, 4).join('; '), 'en', 'vi').catch(() => ({
          translated: null,
          romaji: null,
        }))
      : Promise.resolve({ translated: null, romaji: null })
  )

  const sentenceTranslationPromises = topSentences.map((s) =>
    translateText(s.eng ?? s.translation ?? '', 'en', 'vi').catch(() => ({
      translated: null,
      romaji: null,
    }))
  )

  const missingViKanjis = kanjiChars.filter((ch) => {
    const local = localKanjiMap.get(ch)
    const api = kanjiApiMap.get(ch)
    return !local?.meaningVi && api?.meanings && api.meanings.length > 0
  })

  const kanjiTranslationPromises = missingViKanjis.map((ch) => {
    const api = kanjiApiMap.get(ch)!
    return translateText((api.meanings ?? []).slice(0, 3).join(', '), 'en', 'vi')
      .then((res) => [ch, res.translated] as const)
      .catch(() => [ch, null] as const)
  })

  const directTransPromise =
    topJisho.length === 0
      ? translateText(query, 'ja', 'vi').catch(() => ({
          translated: null,
          romaji: null,
        }))
      : Promise.resolve(null)

  const [wordViResults, sentenceViResults, kanjiViEntries, directTrans] = await Promise.all([
    Promise.all(wordTranslationPromises),
    Promise.all(sentenceTranslationPromises),
    Promise.all(kanjiTranslationPromises),
    directTransPromise,
  ])

  const translatedKanjiViMap = new Map(kanjiViEntries)

  const words: WordLookupEntry[] = topJisho
    .map((entry, idx) => {
      const japaneseForms = entry.japanese ?? []
      const primary =
        japaneseForms.find((f) => f.word === query || f.reading === query) ?? japaneseForms[0]
      const wordText = primary?.word ?? primary?.reading ?? query
      const readingText = primary?.reading ?? primary?.word ?? ''
      const otherReadings = japaneseForms
        .filter((f) => f !== primary && (f.word || f.reading))
        .slice(0, 3)
        .map((f) => {
          const r = f.reading ?? f.word ?? ''
          return {
            word: f.word ?? r,
            reading: r,
            romaji: kanaToRomaji(r),
          }
        })

      const posSet = new Set<string>()
      for (const s of entry.senses ?? []) {
        for (const p of s.parts_of_speech ?? []) {
          if (p) posSet.add(p)
        }
      }

      const viRaw = wordViResults[idx]?.translated
      const meaningsVi = viRaw
        ? viRaw
            .split(/[;；]/)
            .map((part) => part.trim())
            .filter(Boolean)
        : []

      return {
        word: wordText,
        reading: readingText,
        romaji: readingText ? kanaToRomaji(readingText) : '',
        jlpt: (entry.jlpt ?? []).map(formatJlptTag),
        isCommon: Boolean(entry.is_common),
        partsOfSpeech: Array.from(posSet).slice(0, 2),
        meaningsVi,
        meaningsEn: wordEnSummaries[idx] ?? [],
        otherReadings,
      }
    })
    .filter((w) => Boolean(w.word || w.reading))

  const kanjis: KanjiDetailItem[] = kanjiChars
    .map((ch) => {
      const local = localKanjiMap.get(ch)
      const api = kanjiApiMap.get(ch)
      if (!local && !api) return null

      return {
        character: ch,
        hanViet: local?.hanViet ?? null,
        meaningVi: local?.meaningVi ?? translatedKanjiViMap.get(ch) ?? null,
        meaningEn: (api?.meanings ?? []).slice(0, 4),
        onyomi: (api?.on_readings ?? []).slice(0, 4),
        kunyomi: (api?.kun_readings ?? []).slice(0, 4),
        jlpt: api?.jlpt ? `N${api.jlpt}` : null,
        strokeCount: api?.stroke_count ?? null,
      }
    })
    .filter((item): item is KanjiDetailItem => item !== null)

  const examples: ExampleSentenceItem[] = topSentences.map((s, idx) => {
    const parsed = s.furigana
      ? parseFuriganaSegments(s.furigana)
      : {
          japanese: s.content ?? '',
          segments: [{ text: s.content ?? '' }],
        }
    return {
      japanese: s.content ?? parsed.japanese,
      segments: parsed.segments,
      english: s.eng ?? s.translation ?? '',
      vietnamese: sentenceViResults[idx]?.translated ?? null,
    }
  })

  const result: JapaneseLookupResult = {
    query,
    localCompound,
    words,
    kanjis,
    examples,
    directTranslation: directTrans
      ? {
          vietnamese: directTrans.translated,
          romaji: directTrans.romaji,
        }
      : null,
    sources: {
      jisho: jishoOk,
      kanjiApi: kanjiApiOk,
      jotobaSentences: jotobaOk,
      localDb: localDbOk,
    },
  }

  if (
    result.words.length > 0 ||
    result.kanjis.length > 0 ||
    result.localCompound !== null ||
    result.directTranslation?.vietnamese
  ) {
    setCachedResult(query, result)
  }

  return result
}
