const KANA_REGEX = /[\u3040-\u309f\u30a0-\u30ff]/
const HAN_CHAR_REGEX = /\p{Script=Han}/u
const SIMILAR_SPLIT_REGEX = /[\s,，、;；]+/

export type KanjiInlineEditField =
  'kanjiId' | 'hanViet' | 'meaningVi' | 'mnemonic' | 'similarKanjisInput'

export type CompoundInlineEditField = 'compoundId' | 'hanViet' | 'meaningVi' | 'note'

export interface KanjiInlineEditInput {
  kanjiId: string
  character?: string
  hanViet: string
  meaningVi: string
  mnemonic: string
  similarKanjisInput: string | string[]
}

export interface KanjiInlineEditNormalized {
  kanjiId: string
  hanViet: string
  meaningVi: string
  mnemonic: string
  similarKanjis: string[]
}

export interface CompoundInlineEditInput {
  compoundId: string
  hanViet: string
  meaningVi: string
  note?: string | null
}

export interface CompoundInlineEditNormalized {
  compoundId: string
  hanViet: string
  meaningVi: string
  note: string | null
}

export type InlineEditValidationResult<T, F extends string> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors: Partial<Record<F, string>> }

export interface ParsedSimilarKanjisResult {
  characters: string[]
  invalidTokens: string[]
  hasKana: boolean
  removedSelf: boolean
  removedDuplicate: boolean
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function containsJapaneseKana(text: string): boolean {
  return KANA_REGEX.test(text)
}

export function isSingleHanCharacter(token: string): boolean {
  return Array.from(token).length === 1 && HAN_CHAR_REGEX.test(token)
}

/**
 * Parse `similarKanjisInput` (comma/space/newline-separated string or string array)
 * into unique single Han characters while removing `selfCharacter` and reporting invalid tokens.
 */
export function parseSimilarKanjisInput(
  input: string | string[],
  selfCharacter?: string
): ParsedSimilarKanjisResult {
  const rawParts = Array.isArray(input) ? input : typeof input === 'string' ? [input] : []
  const rawTokens = rawParts
    .flatMap((part) => (typeof part === 'string' ? part.split(SIMILAR_SPLIT_REGEX) : []))
    .map((token) => token.trim())
    .filter((token) => token.length > 0)

  const normalizedSelf = asTrimmedString(selfCharacter)
  const characters: string[] = []
  const seen = new Set<string>()
  const invalidTokens: string[] = []
  let hasKana = false
  let removedSelf = false
  let removedDuplicate = false

  for (const token of rawTokens) {
    if (containsJapaneseKana(token)) {
      hasKana = true
      invalidTokens.push(token)
      continue
    }

    if (!isSingleHanCharacter(token)) {
      invalidTokens.push(token)
      continue
    }

    if (normalizedSelf.length > 0 && token === normalizedSelf) {
      removedSelf = true
      continue
    }

    if (seen.has(token)) {
      removedDuplicate = true
      continue
    }

    seen.add(token)
    characters.push(token)
  }

  return {
    characters,
    invalidTokens,
    hasKana,
    removedSelf,
    removedDuplicate,
  }
}

export function validateKanjiInlineEdit(
  input: KanjiInlineEditInput
): InlineEditValidationResult<KanjiInlineEditNormalized, KanjiInlineEditField> {
  const kanjiId = asTrimmedString(input.kanjiId)
  const hanViet = asTrimmedString(input.hanViet).toUpperCase()
  const meaningVi = asTrimmedString(input.meaningVi)
  const mnemonic = asTrimmedString(input.mnemonic)
  const parsedSimilar = parseSimilarKanjisInput(input.similarKanjisInput, input.character)

  const fieldErrors: Partial<Record<KanjiInlineEditField, string>> = {}

  if (!kanjiId) {
    fieldErrors.kanjiId = 'Thiếu mã chữ Hán.'
  }

  if (!hanViet) {
    fieldErrors.hanViet = 'Âm Hán Việt không được để trống.'
  } else if (containsJapaneseKana(hanViet)) {
    fieldErrors.hanViet = 'Âm Hán Việt không được chứa ký tự tiếng Nhật (Hiragana/Katakana).'
  }

  if (!meaningVi) {
    fieldErrors.meaningVi = 'Nghĩa tiếng Việt không được để trống.'
  } else if (containsJapaneseKana(meaningVi)) {
    fieldErrors.meaningVi = 'Nghĩa tiếng Việt không được chứa ký tự tiếng Nhật (Hiragana/Katakana).'
  }

  if (!mnemonic) {
    fieldErrors.mnemonic = 'Câu chuyện chiết tự không được để trống.'
  } else if (containsJapaneseKana(mnemonic)) {
    fieldErrors.mnemonic =
      'Câu chuyện chiết tự không được chứa ký tự tiếng Nhật (Hiragana/Katakana).'
  }

  if (parsedSimilar.hasKana) {
    fieldErrors.similarKanjisInput =
      'Chữ dễ nhìn nhầm không được chứa ký tự tiếng Nhật (Hiragana/Katakana).'
  } else if (parsedSimilar.invalidTokens.length > 0) {
    fieldErrors.similarKanjisInput = `Chữ dễ nhìn nhầm không hợp lệ (${parsedSimilar.invalidTokens.join(', ')}). Mỗi mục phải là đúng 1 ký tự chữ Hán, phân cách bằng dấu phẩy, khoảng trắng hoặc xuống dòng.`
  }

  const firstError = Object.values(fieldErrors)[0]
  if (firstError) {
    return {
      ok: false,
      error: firstError,
      fieldErrors,
    }
  }

  return {
    ok: true,
    data: {
      kanjiId,
      hanViet,
      meaningVi,
      mnemonic,
      similarKanjis: parsedSimilar.characters,
    },
  }
}

export function validateCompoundInlineEdit(
  input: CompoundInlineEditInput
): InlineEditValidationResult<CompoundInlineEditNormalized, CompoundInlineEditField> {
  const compoundId = asTrimmedString(input.compoundId)
  const hanViet = asTrimmedString(input.hanViet)
  const meaningVi = asTrimmedString(input.meaningVi)
  const trimmedNote = asTrimmedString(input.note)
  const note = trimmedNote.length > 0 ? trimmedNote : null

  const fieldErrors: Partial<Record<CompoundInlineEditField, string>> = {}

  if (!compoundId) {
    fieldErrors.compoundId = 'Thiếu mã từ ghép.'
  }

  if (!hanViet) {
    fieldErrors.hanViet = 'Phiên âm Hán Việt không được để trống.'
  } else if (containsJapaneseKana(hanViet)) {
    fieldErrors.hanViet = 'Phiên âm Hán Việt không được chứa ký tự tiếng Nhật (Hiragana/Katakana).'
  }

  if (!meaningVi) {
    fieldErrors.meaningVi = 'Nghĩa tiếng Việt không được để trống.'
  } else if (containsJapaneseKana(meaningVi)) {
    fieldErrors.meaningVi = 'Nghĩa tiếng Việt không được chứa ký tự tiếng Nhật (Hiragana/Katakana).'
  }

  if (note !== null && containsJapaneseKana(note)) {
    fieldErrors.note = 'Ghi chú ghép từ không được chứa ký tự tiếng Nhật (Hiragana/Katakana).'
  }

  const firstError = Object.values(fieldErrors)[0]
  if (firstError) {
    return {
      ok: false,
      error: firstError,
      fieldErrors,
    }
  }

  return {
    ok: true,
    data: {
      compoundId,
      hanViet,
      meaningVi,
      note,
    },
  }
}
