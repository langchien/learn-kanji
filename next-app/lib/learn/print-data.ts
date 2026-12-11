import { readFile } from 'node:fs/promises'
import path from 'node:path'

import type {
  KanjiVgStrokeNumber,
  KanjiVgStrokePath,
  ParsedKanjiVgSvg,
} from './kanjivg-svg'
import type {
  LearnKanjiDetail,
  LearnLessonGroup,
  LearnPageData,
  LearnRadicalGroup,
  LearnTabKey,
  LearnTopicGroup,
} from './types'

async function loadKanjiVgSvgModule(): Promise<typeof import('./kanjivg-svg')> {
  try {
    return await import('./kanjivg-svg')
  } catch {
    const ext = '.ts'
    return (await import(
      new URL(`./kanjivg-svg${ext}`, import.meta.url).href
    )) as typeof import('./kanjivg-svg')
  }
}

async function loadKanjiVgModule(): Promise<typeof import('../kanjivg')> {
  try {
    return await import('../kanjivg')
  } catch {
    const ext = '.ts'
    return (await import(
      new URL(`../kanjivg${ext}`, import.meta.url).href
    )) as typeof import('../kanjivg')
  }
}

const { extractSvgRootMarkup } = await loadKanjiVgSvgModule()

export interface ResolvedPrintGroup {
  tab: LearnTabKey
  groupId: string
  badgeLabel: string
  groupCode: string | null
  groupTitle: string
  groupSubtitle: string | null
  jlptLevel: string | null
  kanjis: LearnKanjiDetail[]
  suggestedDocumentTitle: string
}

const TAB_FALLBACK_ORDER: readonly LearnTabKey[] = ['lesson', 'radical', 'topic']

function isLearnTabKey(value: string | undefined): value is LearnTabKey {
  return value === 'lesson' || value === 'radical' || value === 'topic'
}

function sanitizeDocumentTitlePart(value: string): string {
  return value
    .replace(/[<>:"/\\|?*]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function resolveGroupKanjis(
  kanjiIds: readonly string[],
  kanjisById: Record<string, LearnKanjiDetail>
): LearnKanjiDetail[] {
  const kanjis: LearnKanjiDetail[] = []
  for (const id of kanjiIds) {
    const detail = kanjisById[id]
    if (detail) {
      kanjis.push(detail)
    }
  }
  return kanjis
}

function formatLessonPrintGroup(
  lesson: LearnLessonGroup,
  kanjis: LearnKanjiDetail[]
): ResolvedPrintGroup {
  const countLabel = `${kanjis.length} chữ Hán`
  const subtitleParts = [lesson.jlptLevel?.trim() || null, countLabel].filter(
    (part): part is string => Boolean(part)
  )
  const cleanCode = sanitizeDocumentTitlePart(lesson.code)
  const cleanTitle = sanitizeDocumentTitlePart(lesson.title)
  const titleParts = [cleanCode, cleanTitle, 'Kanji Hán Việt'].filter(Boolean)

  return {
    tab: 'lesson',
    groupId: lesson.id,
    badgeLabel: 'Bài học',
    groupCode: lesson.code,
    groupTitle: lesson.code ? `${lesson.code} · ${lesson.title}` : lesson.title,
    groupSubtitle: subtitleParts.join(' · '),
    jlptLevel: lesson.jlptLevel,
    kanjis,
    suggestedDocumentTitle: titleParts.join(' - '),
  }
}

function formatRadicalPrintGroup(
  radical: LearnRadicalGroup,
  kanjis: LearnKanjiDetail[]
): ResolvedPrintGroup {
  const countLabel = `${kanjis.length} chữ Hán`
  const variantSymbols = radical.variants
    .map((variant) => variant.symbol.trim())
    .filter(Boolean)
  const groupSubtitle =
    variantSymbols.length > 0
      ? `Biến thể: ${variantSymbols.join(', ')} · ${countLabel}`
      : countLabel

  const meaningSuffix = radical.meaningVi.trim() ? ` — ${radical.meaningVi.trim()}` : ''
  const groupTitle = `${radical.symbol} · ${radical.nameVi}${meaningSuffix}`

  const cleanSymbol = sanitizeDocumentTitlePart(radical.symbol)
  const cleanName = sanitizeDocumentTitlePart(radical.nameVi)
  const cleanMeaning = sanitizeDocumentTitlePart(radical.meaningVi)
  const titleParts = [cleanSymbol, cleanName, cleanMeaning, 'Kanji Hán Việt'].filter(Boolean)

  return {
    tab: 'radical',
    groupId: radical.id,
    badgeLabel: 'Bộ thủ',
    groupCode: radical.symbol,
    groupTitle,
    groupSubtitle,
    jlptLevel: null,
    kanjis,
    suggestedDocumentTitle: titleParts.join(' - '),
  }
}

function formatTopicPrintGroup(
  topic: LearnTopicGroup,
  kanjis: LearnKanjiDetail[]
): ResolvedPrintGroup {
  const cleanName = sanitizeDocumentTitlePart(topic.name)
  const titleParts = [cleanName, 'Kanji Hán Việt'].filter(Boolean)

  return {
    tab: 'topic',
    groupId: topic.id,
    badgeLabel: 'Chủ đề',
    groupCode: null,
    groupTitle: topic.name,
    groupSubtitle: `${kanjis.length} chữ Hán`,
    jlptLevel: null,
    kanjis,
    suggestedDocumentTitle: titleParts.join(' - '),
  }
}

function resolveTabGroup(
  data: LearnPageData,
  tab: LearnTabKey,
  groupId?: string
): ResolvedPrintGroup | null {
  const targetId = groupId?.trim() || undefined

  if (tab === 'lesson') {
    const nonEmpty = data.lessons
      .map((lesson) => ({
        group: lesson,
        kanjis: resolveGroupKanjis(lesson.kanjiIds, data.kanjisById),
      }))
      .filter((entry) => entry.kanjis.length > 0)
    if (nonEmpty.length === 0) return null

    const matched = targetId
      ? nonEmpty.find((entry) => entry.group.id === targetId)
      : undefined
    const chosen = matched ?? nonEmpty[0]
    return formatLessonPrintGroup(chosen.group, chosen.kanjis)
  }

  if (tab === 'radical') {
    const nonEmpty = data.radicals
      .map((radical) => ({
        group: radical,
        kanjis: resolveGroupKanjis(radical.kanjiIds, data.kanjisById),
      }))
      .filter((entry) => entry.kanjis.length > 0)
    if (nonEmpty.length === 0) return null

    const matched = targetId
      ? nonEmpty.find((entry) => entry.group.id === targetId)
      : undefined
    const chosen = matched ?? nonEmpty[0]
    return formatRadicalPrintGroup(chosen.group, chosen.kanjis)
  }

  const nonEmpty = data.topics
    .map((topic) => ({
      group: topic,
      kanjis: resolveGroupKanjis(topic.kanjiIds, data.kanjisById),
    }))
    .filter((entry) => entry.kanjis.length > 0)
  if (nonEmpty.length === 0) return null

  const matched = targetId
    ? nonEmpty.find((entry) => entry.group.id === targetId)
    : undefined
  const chosen = matched ?? nonEmpty[0]
  return formatTopicPrintGroup(chosen.group, chosen.kanjis)
}

/**
 * Resolve which Learn group should be rendered on `/learn/print` from URL search params.
 * Falls back to the first group in the requested tab, then across `lesson -> radical -> topic`.
 */
export function resolvePrintGroup(
  data: LearnPageData,
  tab?: string,
  groupId?: string
): ResolvedPrintGroup | null {
  if (Object.keys(data.kanjisById).length === 0) {
    return null
  }

  const preferredTab: LearnTabKey = isLearnTabKey(tab) ? tab : 'lesson'
  const preferredResolved = resolveTabGroup(data, preferredTab, groupId)
  if (preferredResolved) {
    return preferredResolved
  }

  for (const fallbackTab of TAB_FALLBACK_ORDER) {
    if (fallbackTab === preferredTab) continue
    const fallbackResolved = resolveTabGroup(data, fallbackTab)
    if (fallbackResolved) {
      return fallbackResolved
    }
  }

  return null
}

function parseTagAttributes(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const attrRegex = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
  let match: RegExpExecArray | null
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const name = match[1]
    const value = match[2] ?? match[3] ?? ''
    attrs[name] = value
  }
  return attrs
}

/**
 * Extract the inner markup of the first `<g id="<idPrefix>...">...</g>` element,
 * tracking nested `<g>` tags so grouped KanjiVG strokes are not truncated early.
 */
function extractGroupInnerMarkup(svgMarkup: string, idPrefix: string): string | null {
  const gTagRegex = /<\s*(\/?)\s*g\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi
  let match: RegExpExecArray | null

  while ((match = gTagRegex.exec(svgMarkup)) !== null) {
    const isClosing = match[1] === '/'
    if (isClosing) continue

    const rawAttrs = match[2] ?? ''
    const isSelfClosing = rawAttrs.trimEnd().endsWith('/')
    const attrs = parseTagAttributes(rawAttrs)
    const id = attrs.id?.trim()

    if (!id || !id.startsWith(idPrefix)) {
      continue
    }

    if (isSelfClosing) {
      return ''
    }

    const contentStart = gTagRegex.lastIndex
    let depth = 1

    while ((match = gTagRegex.exec(svgMarkup)) !== null) {
      const innerClosing = match[1] === '/'
      const innerAttrs = match[2] ?? ''
      const innerSelfClosing = innerAttrs.trimEnd().endsWith('/')

      if (innerClosing) {
        depth -= 1
        if (depth === 0) {
          return svgMarkup.slice(contentStart, match.index)
        }
      } else if (!innerSelfClosing) {
        depth += 1
      }
    }

    return null
  }

  return null
}

/**
 * Server-safe KanjiVG SVG parser (no `DOMParser` or browser globals).
 * Uses `extractSvgRootMarkup` and extracts stroke paths and stroke numbers.
 */
export function parseKanjiVgSvgMarkup(raw: string): ParsedKanjiVgSvg | null {
  const svgMarkup = extractSvgRootMarkup(raw)
  if (!svgMarkup) {
    return null
  }

  const strokePathsBlock = extractGroupInnerMarkup(svgMarkup, 'kvg:StrokePaths_')
  if (!strokePathsBlock) {
    return null
  }

  const paths: KanjiVgStrokePath[] = []
  const pathRegex = /<\s*path\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi
  let pathMatch: RegExpExecArray | null

  while ((pathMatch = pathRegex.exec(strokePathsBlock)) !== null) {
    const attrs = parseTagAttributes(pathMatch[1] ?? '')
    const d = attrs.d?.trim()
    if (!d) continue

    paths.push({
      id: attrs.id?.trim() || `stroke-${paths.length + 1}`,
      d,
    })
  }

  if (paths.length === 0) {
    return null
  }

  const numbers: KanjiVgStrokeNumber[] = []
  const strokeNumbersBlock = extractGroupInnerMarkup(svgMarkup, 'kvg:StrokeNumbers_')
  if (strokeNumbersBlock) {
    const textRegex = /<\s*text\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\s*\/\s*text\s*>/gi
    let textMatch: RegExpExecArray | null

    while ((textMatch = textRegex.exec(strokeNumbersBlock)) !== null) {
      const attrs = parseTagAttributes(textMatch[1] ?? '')
      const transform = attrs.transform?.trim() ?? ''
      const rawLabel = (textMatch[2] ?? '').replace(/<[^>]*>/g, '').trim()
      const label = rawLabel || String(numbers.length + 1)

      numbers.push({
        id: attrs.id?.trim() || `number-${numbers.length + 1}`,
        transform,
        label,
      })
    }
  }

  return { paths, numbers }
}

/**
 * Read and parse KanjiVG SVG files on the server for a list of Kanji characters.
 * Missing or invalid files are gracefully mapped to `null`.
 */
export async function loadKanjiStrokeMap(
  characters: string[],
  svgDir?: string
): Promise<Record<string, ParsedKanjiVgSvg | null>> {
  const uniqueChars = Array.from(new Set(characters))
  if (uniqueChars.length === 0) {
    return {}
  }

  const resolvedDir = svgDir ?? path.join(process.cwd(), 'public', 'kanjivg')
  const { getKanjiCodePointHex } = await loadKanjiVgModule()

  const entries = await Promise.all(
    uniqueChars.map(async (char): Promise<readonly [string, ParsedKanjiVgSvg | null]> => {
      try {
        const hex = getKanjiCodePointHex(char)
        const filePath = path.join(resolvedDir, `${hex}.svg`)
        const raw = await readFile(filePath, 'utf8')
        return [char, parseKanjiVgSvgMarkup(raw)]
      } catch {
        return [char, null]
      }
    })
  )

  return Object.fromEntries(entries)
}
