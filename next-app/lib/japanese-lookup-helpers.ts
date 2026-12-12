export interface KanjiDetailItem {
  character: string
  hanViet: string | null
  meaningVi: string | null
  meaningEn: string[]
  onyomi: string[]
  kunyomi: string[]
  jlpt: string | null
  strokeCount: number | null
}

export interface WordLookupEntry {
  word: string
  reading: string
  romaji: string
  jlpt: string[]
  isCommon: boolean
  partsOfSpeech: string[]
  meaningsVi: string[]
  meaningsEn: string[]
  otherReadings: Array<{ word: string; reading: string; romaji: string }>
}

export interface FuriganaSegment {
  text: string
  reading?: string
}

export interface ExampleSentenceItem {
  japanese: string
  segments: FuriganaSegment[]
  english: string
  vietnamese: string | null
}

export interface JapaneseLookupResult {
  query: string
  localCompound: {
    word: string
    hanViet: string
    meaningVi: string
    note: string | null
  } | null
  words: WordLookupEntry[]
  kanjis: KanjiDetailItem[]
  examples: ExampleSentenceItem[]
  directTranslation: {
    vietnamese: string | null
    romaji: string | null
  } | null
  sources: {
    jisho: boolean
    kanjiApi: boolean
    jotobaSentences: boolean
    localDb: boolean
  }
}

export const MAX_LOOKUP_KANJI_CHARS = 6

export function normalizeLookupQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export function extractKanjiCharacters(input: string, limit = MAX_LOOKUP_KANJI_CHARS): string[] {
  const seen = new Set<string>()
  const result: string[] = []

  for (const char of input) {
    if (/\p{Script=Han}/u.test(char) && !seen.has(char)) {
      seen.add(char)
      result.push(char)
      if (result.length >= limit) break
    }
  }

  return result
}

const KANA_DIGRAPHS: Record<string, string> = {
  きゃ: 'kya',
  きゅ: 'kyu',
  きょ: 'kyo',
  しゃ: 'sha',
  しゅ: 'shu',
  しょ: 'sho',
  ちゃ: 'cha',
  ちゅ: 'chu',
  ちょ: 'cho',
  にゃ: 'nya',
  にゅ: 'nyu',
  にょ: 'nyo',
  ひゃ: 'hya',
  ひゅ: 'hyu',
  ひょ: 'hyo',
  みゃ: 'mya',
  みゅ: 'myu',
  みょ: 'myo',
  りゃ: 'rya',
  りゅ: 'ryu',
  りょ: 'ryo',
  ぎゃ: 'gya',
  ぎゅ: 'gyu',
  ぎょ: 'gyo',
  じゃ: 'ja',
  じゅ: 'ju',
  じょ: 'jo',
  ぢゃ: 'ja',
  ぢゅ: 'ju',
  ぢょ: 'jo',
  びゃ: 'bya',
  びゅ: 'byu',
  びょ: 'byo',
  ぴゃ: 'pya',
  ぴゅ: 'pyu',
  ぴょ: 'pyo',
  ふぁ: 'fa',
  ふぃ: 'fi',
  ふぇ: 'fe',
  ふぉ: 'fo',
  てぃ: 'ti',
  でぃ: 'di',
  とぅ: 'tu',
  どぅ: 'du',
  うぃ: 'wi',
  うぇ: 'we',
  うぉ: 'wo',
  ゔぁ: 'va',
  ゔぃ: 'vi',
  ゔぇ: 've',
  ゔぉ: 'vo',
  しぇ: 'she',
  じぇ: 'je',
  ちぇ: 'che',
  つぁ: 'tsa',
  つぃ: 'tsi',
  つぇ: 'tse',
  つぉ: 'tso',
}

const KANA_MONOGRAPHS: Record<string, string> = {
  あ: 'a',
  い: 'i',
  う: 'u',
  え: 'e',
  お: 'o',
  か: 'ka',
  き: 'ki',
  く: 'ku',
  け: 'ke',
  こ: 'ko',
  さ: 'sa',
  し: 'shi',
  す: 'su',
  せ: 'se',
  そ: 'so',
  た: 'ta',
  ち: 'chi',
  つ: 'tsu',
  て: 'te',
  と: 'to',
  な: 'na',
  に: 'ni',
  ぬ: 'nu',
  ね: 'ne',
  の: 'no',
  は: 'ha',
  ひ: 'hi',
  ふ: 'fu',
  へ: 'he',
  ほ: 'ho',
  ま: 'ma',
  み: 'mi',
  む: 'mu',
  め: 'me',
  も: 'mo',
  や: 'ya',
  ゆ: 'yu',
  よ: 'yo',
  ら: 'ra',
  り: 'ri',
  る: 'ru',
  れ: 're',
  ろ: 'ro',
  わ: 'wa',
  ゐ: 'wi',
  ゑ: 'we',
  を: 'o',
  ん: 'n',
  が: 'ga',
  ぎ: 'gi',
  ぐ: 'gu',
  げ: 'ge',
  ご: 'go',
  ざ: 'za',
  じ: 'ji',
  ず: 'zu',
  ぜ: 'ze',
  ぞ: 'zo',
  だ: 'da',
  ぢ: 'ji',
  づ: 'zu',
  で: 'de',
  ど: 'do',
  ば: 'ba',
  び: 'bi',
  ぶ: 'bu',
  べ: 'be',
  ぼ: 'bo',
  ぱ: 'pa',
  ぴ: 'pi',
  ぷ: 'pu',
  ぺ: 'pe',
  ぽ: 'po',
  ゔ: 'vu',
  ぁ: 'a',
  ぃ: 'i',
  ぅ: 'u',
  ぇ: 'e',
  ぉ: 'o',
  ゃ: 'ya',
  ゅ: 'yu',
  ょ: 'yo',
}

function katakanaToHiragana(input: string): string {
  let out = ''
  for (const ch of input) {
    const code = ch.charCodeAt(0)
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60)
    } else {
      out += ch
    }
  }
  return out
}

/**
 * Converts Hiragana/Katakana readings (including kunyomi dot markers like "い.く")
 * into readable Hepburn-style Romaji.
 */
export function kanaToRomaji(input: string): string {
  const cleaned = katakanaToHiragana(input).replace(/[.\-]/g, '')
  const chars = Array.from(cleaned)
  let out = ''

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]
    const next = chars[i + 1]

    if (ch === 'っ') {
      const lookahead =
        next && chars[i + 2] && KANA_DIGRAPHS[next + chars[i + 2]]
          ? KANA_DIGRAPHS[next + chars[i + 2]]
          : next
            ? KANA_MONOGRAPHS[next]
            : undefined
      if (lookahead && /^[a-z]/.test(lookahead)) {
        const consonant = lookahead.startsWith('ch') ? 't' : lookahead[0]
        if (!'aeiou'.includes(consonant)) {
          out += consonant
        }
      }
      continue
    }

    if (ch === 'ー') {
      const lastChar = out[out.length - 1]
      if (lastChar && 'aeiou'.includes(lastChar)) {
        out += lastChar
      }
      continue
    }

    if (next) {
      const pair = ch + next
      if (KANA_DIGRAPHS[pair]) {
        out += KANA_DIGRAPHS[pair]
        i += 1
        continue
      }
    }

    if (ch === 'ん') {
      const nextRomaji = next ? KANA_MONOGRAPHS[next] : undefined
      if (nextRomaji && ('aeiouy'.includes(nextRomaji[0]) || nextRomaji[0] === 'n')) {
        out += "n'"
      } else {
        out += 'n'
      }
      continue
    }

    out += KANA_MONOGRAPHS[ch] ?? ch
  }

  return out
}

/**
 * Parses Jotoba furigana markup like "[電車|でん|しゃ]は[混|こ]んでた？"
 * into clean text and ruby segments.
 */
export function parseFuriganaSegments(furigana: string): {
  japanese: string
  segments: FuriganaSegment[]
} {
  const segments: FuriganaSegment[] = []
  let japanese = ''
  const tokenRegex = /\[([^\]|]+)\|([^\]]+)\]/g
  let lastIndex = 0

  for (const match of furigana.matchAll(tokenRegex)) {
    const matchIndex = match.index ?? 0
    if (matchIndex > lastIndex) {
      const plain = furigana.slice(lastIndex, matchIndex)
      segments.push({ text: plain })
      japanese += plain
    }

    const base = match[1]
    const readings = match[2].split('|').filter(Boolean)
    const baseChars = Array.from(base)
    japanese += base

    if (baseChars.length === readings.length) {
      for (let i = 0; i < baseChars.length; i += 1) {
        segments.push({ text: baseChars[i], reading: readings[i] })
      }
    } else {
      segments.push({ text: base, reading: readings.join('') })
    }

    lastIndex = matchIndex + match[0].length
  }

  if (lastIndex < furigana.length) {
    const tail = furigana.slice(lastIndex)
    segments.push({ text: tail })
    japanese += tail
  }

  return { japanese, segments }
}
