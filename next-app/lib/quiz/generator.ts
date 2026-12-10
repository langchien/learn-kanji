import type {
  AdaptGeminiQuizOptions,
  DbQuizQuestionType,
  GeminiQuizSetInput,
  GenerateQuizParams,
  MatchingPairItem,
  MatchingRightChoice,
  NormalizedQuizQuestion,
  QuizCompoundInput,
  QuizCompoundKanjiLink,
  QuizEligibility,
  QuizEligibilityInput,
  QuizKanjiInput,
  QuizOption,
  QuizRadicalCatalogItem,
} from "./types"

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function maskHanVietInMnemonic(mnemonic: string, hanViet: string): string {
  const trimmedMnemonic = mnemonic.trim()
  const trimmedHanViet = hanViet.trim()
  if (!trimmedMnemonic || !trimmedHanViet) {
    return trimmedMnemonic
  }

  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegex(trimmedHanViet)}(?![\\p{L}\\p{N}])`,
    "giu"
  )
  return trimmedMnemonic.replace(pattern, "[ ? ]")
}

function getPrimaryRadical(kanji: QuizKanjiInput) {
  return kanji.radicals.find((r) => r.isPrimary) ?? kanji.radicals[0] ?? null
}

function formatRadicalOptionLabel(r: {
  symbol: string
  nameVi: string
  meaningVi: string
}): string {
  return `${r.symbol} — Bộ ${r.nameVi} (${r.meaningVi})`
}

function collectRadicalPool(
  allRadicals: readonly QuizRadicalCatalogItem[] | undefined,
  kanjis: readonly QuizKanjiInput[]
): QuizRadicalCatalogItem[] {
  const byId = new Map<string, QuizRadicalCatalogItem>()
  for (const rad of allRadicals ?? []) {
    byId.set(rad.id, rad)
  }
  for (const kanji of kanjis) {
    for (const kr of kanji.radicals) {
      if (!byId.has(kr.radicalId)) {
        byId.set(kr.radicalId, {
          id: kr.radicalId,
          symbol: kr.symbol,
          nameVi: kr.nameVi,
          meaningVi: kr.meaningVi,
          baseRadicalId: kr.baseRadicalId,
        })
      }
    }
  }
  return Array.from(byId.values())
}

function getValidCompoundLinks(
  compound: QuizCompoundInput
): QuizCompoundKanjiLink[] {
  const links = compound.kanjiLinks ?? []
  if (links.length === 0) return []
  const wordChars = Array.from(compound.word)
  return links.filter(
    (link) =>
      link.position >= 0 &&
      link.position < wordChars.length &&
      wordChars[link.position] === link.kanji.character
  )
}

function selectKanjiDistractorChars(
  target: QuizKanjiInput,
  distractorPool: readonly QuizKanjiInput[],
  rng: () => number
): string[] {
  const usedChars = new Set<string>([target.character])
  const distractorChars: string[] = []

  const addCandidateChar = (char: string) => {
    const trimmed = char.trim()
    if (!trimmed || usedChars.has(trimmed) || distractorChars.length >= 3) {
      return
    }
    usedChars.add(trimmed)
    distractorChars.push(trimmed)
  }

  // Priority 1: similarKanjis (allowed even if NOT in DB)
  for (const simChar of shuffleArray(target.similarKanjis, rng)) {
    addCandidateChar(simChar)
  }

  // Priority 2: same radical group (including variants via baseRadicalId)
  if (distractorChars.length < 3) {
    const targetBaseRadicalIds = new Set(
      target.radicals.map((r) => r.baseRadicalId)
    )
    const sameRadicalPool = shuffleArray(
      distractorPool.filter(
        (k) =>
          !usedChars.has(k.character) &&
          k.radicals.some((r) => targetBaseRadicalIds.has(r.baseRadicalId))
      ),
      rng
    )
    for (const k of sameRadicalPool) {
      addCandidateChar(k.character)
    }
  }

  // Priority 3: same lesson
  if (distractorChars.length < 3) {
    const targetLessonIds = new Set(target.lessonIds)
    const sameLessonPool = shuffleArray(
      distractorPool.filter(
        (k) =>
          !usedChars.has(k.character) &&
          k.lessonIds.some((lessonId) => targetLessonIds.has(lessonId))
      ),
      rng
    )
    for (const k of sameLessonPool) {
      addCandidateChar(k.character)
    }
  }

  // Priority 4: any DB kanji
  if (distractorChars.length < 3) {
    const fallbackPool = shuffleArray(
      distractorPool.filter((k) => !usedChars.has(k.character)),
      rng
    )
    for (const k of fallbackPool) {
      addCandidateChar(k.character)
    }
  }

  return distractorChars
}

function toFourOptions(
  questionId: string,
  items: QuizOption[],
  rng: () => number,
  shouldShuffle = true
): [QuizOption, QuizOption, QuizOption, QuizOption] {
  const ordered = shouldShuffle ? shuffleArray(items, rng) : [...items]
  const finalized = ordered.slice(0, 4).map((opt, index) => ({
    ...opt,
    id: `${questionId}-opt-${index}`,
  }))

  return finalized as [QuizOption, QuizOption, QuizOption, QuizOption]
}

export function buildQuizEligibilityInput(params: {
  scopeKanjis: readonly QuizKanjiInput[]
  scopeCompounds: readonly QuizCompoundInput[]
  allKanjis: readonly QuizKanjiInput[]
  allCompounds: readonly QuizCompoundInput[]
  allRadicals?: readonly QuizRadicalCatalogItem[]
  isMistakeDrill?: boolean
}): QuizEligibilityInput {
  const radicalPool = collectRadicalPool(params.allRadicals, params.allKanjis)
  const distinctBaseRadicals = new Set(radicalPool.map((r) => r.baseRadicalId))

  return {
    scopeKanjiCount: params.scopeKanjis.length,
    scopeCompoundCount: params.scopeCompounds.length,
    totalKanjiCount: params.allKanjis.length,
    totalCompoundCount: params.allCompounds.length,
    isMistakeDrill: params.isMistakeDrill,
    scopeFillBlankCompoundCount: params.scopeCompounds.filter(
      (c) => getValidCompoundLinks(c).length > 0
    ).length,
    scopeIdentifyRadicalKanjiCount: params.scopeKanjis.filter(
      (k) => getPrimaryRadical(k) !== null
    ).length,
    distinctBaseRadicalCount: distinctBaseRadicals.size,
  }
}

export function getQuizEligibility(
  input: QuizEligibilityInput
): QuizEligibility {
  const totalKanjis = input.totalKanjiCount ?? input.scopeKanjiCount
  const totalCompounds = input.totalCompoundCount ?? input.scopeCompoundCount
  const scopeFillBlankCount = input.scopeFillBlankCompoundCount ?? 0
  const scopeIdentifyRadicalCount =
    input.scopeIdentifyRadicalKanjiCount ?? input.scopeKanjiCount
  const distinctBaseRadicalCount = input.distinctBaseRadicalCount ?? 0

  const canGenerateKanjiTypes = input.isMistakeDrill
    ? input.scopeKanjiCount >= 1 && totalKanjis >= 4
    : input.scopeKanjiCount >= 4

  const canGenerateCompoundType = input.isMistakeDrill
    ? input.scopeCompoundCount >= 1 && totalCompounds >= 4
    : input.scopeCompoundCount >= 4

  const canGenerateFillBlankType =
    (input.isMistakeDrill
      ? scopeFillBlankCount >= 1
      : input.scopeCompoundCount >= 4 && scopeFillBlankCount >= 1) &&
    totalKanjis >= 4

  const canGenerateIdentifyRadicalType =
    (input.isMistakeDrill
      ? scopeIdentifyRadicalCount >= 1
      : input.scopeKanjiCount >= 4 && scopeIdentifyRadicalCount >= 1) &&
    distinctBaseRadicalCount >= 4

  const canGenerateMatchingType =
    input.scopeKanjiCount >= 4 || input.scopeCompoundCount >= 4

  const availableTypes: DbQuizQuestionType[] = []
  if (canGenerateKanjiTypes) {
    availableTypes.push("KANJI_TO_HANVIET", "MEANING_TO_KANJI")
  }
  if (canGenerateCompoundType) {
    availableTypes.push("COMPOUND_TO_MEANING")
  }
  if (canGenerateFillBlankType) {
    availableTypes.push("FILL_BLANK_COMPOUND")
  }
  if (canGenerateIdentifyRadicalType) {
    availableTypes.push("IDENTIFY_RADICAL")
  }
  if (canGenerateMatchingType) {
    availableTypes.push("MATCHING_PAIRS")
  }

  return {
    kanjiCount: input.scopeKanjiCount,
    compoundCount: input.scopeCompoundCount,
    canGenerateKanjiTypes,
    canGenerateCompoundType,
    canGenerateFillBlankType,
    canGenerateIdentifyRadicalType,
    canGenerateMatchingType,
    availableTypes,
  }
}

export function buildKanjiToHanVietQuestion(
  target: QuizKanjiInput,
  distractorPool: readonly QuizKanjiInput[],
  rng: () => number = Math.random,
  suffix = "0"
): NormalizedQuizQuestion | null {
  const targetLabel = `${target.hanViet} — ${target.meaningVi}`
  const candidates = shuffleArray(
    distractorPool.filter(
      (k) => k.id !== target.id && k.character !== target.character
    ),
    rng
  )

  const picked: QuizKanjiInput[] = []
  const seenLabels = new Set<string>([targetLabel])

  for (const candidate of candidates) {
    const label = `${candidate.hanViet} — ${candidate.meaningVi}`
    if (!seenLabels.has(label)) {
      picked.push(candidate)
      seenLabels.add(label)
    }
    if (picked.length === 3) break
  }

  if (picked.length < 3) {
    for (const candidate of candidates) {
      if (!picked.some((item) => item.id === candidate.id)) {
        picked.push(candidate)
      }
      if (picked.length === 3) break
    }
  }

  if (picked.length < 3) {
    return null
  }

  const primary = getPrimaryRadical(target)
  const maskedMnemonic = maskHanVietInMnemonic(target.mnemonic, target.hanViet)
  const radicalClue = primary
    ? primary.symbol === target.character
      ? `Bộ thủ chính: ${primary.nameVi} (${primary.meaningVi}).`
      : `Bộ thủ chính: ${primary.symbol} (${primary.nameVi} — ${primary.meaningVi}).`
    : ""
  const hintParts = [
    radicalClue,
    maskedMnemonic ? `Chiết tự: ${maskedMnemonic}` : "",
  ].filter(Boolean)

  const questionId = `db-k2hv-${target.id}-${suffix}`
  const rawOptions: QuizOption[] = [
    {
      id: "",
      label: targetLabel,
      isCorrect: true,
      rationale: `Đúng! Chữ「${target.character}」có âm Hán Việt là ${target.hanViet}, nghĩa là "${target.meaningVi}". Chiết tự: ${target.mnemonic}`,
    },
    ...picked.map((d) => ({
      id: "",
      label: `${d.hanViet} — ${d.meaningVi}`,
      isCorrect: false,
      rationale: `Sai. "${d.hanViet} — ${d.meaningVi}" là của chữ「${d.character}」, không phải chữ「${target.character}」.`,
    })),
  ]

  return {
    id: questionId,
    source: "DB_GENERATED",
    questionType: "KANJI_TO_HANVIET",
    prompt: `Chữ Hán「${target.character}」có âm Hán Việt và nghĩa là gì?`,
    hint: hintParts.join(" "),
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetKanjiId: target.id,
  }
}

export function buildMeaningToKanjiQuestion(
  target: QuizKanjiInput,
  distractorPool: readonly QuizKanjiInput[],
  kanjiByChar: ReadonlyMap<string, QuizKanjiInput>,
  rng: () => number = Math.random,
  suffix = "0"
): NormalizedQuizQuestion | null {
  const distractorChars = selectKanjiDistractorChars(
    target,
    distractorPool,
    rng
  )

  if (distractorChars.length < 3) {
    return null
  }

  const primary = getPrimaryRadical(target)
  const hint = primary
    ? primary.symbol === target.character
      ? `Chữ này là bộ thủ chính độc lập mang tên "${primary.nameVi}" (${primary.meaningVi}).`
      : `Bộ thủ chính cấu tạo nên chữ là ${primary.symbol} (${primary.nameVi} — ${primary.meaningVi}).`
    : `Hãy liên hệ âm Hán Việt "${target.hanViet}" với cấu tạo chữ Hán.`

  const questionId = `db-m2k-${target.id}-${suffix}`
  const rawOptions: QuizOption[] = [
    {
      id: "",
      label: target.character,
      isCorrect: true,
      rationale: `Đúng! Chữ「${target.character}」có âm Hán Việt là ${target.hanViet}, nghĩa là "${target.meaningVi}". Chiết tự: ${target.mnemonic}`,
    },
    ...distractorChars.map((ch) => {
      const dbKanji = kanjiByChar.get(ch)
      return {
        id: "",
        label: ch,
        isCorrect: false,
        rationale: dbKanji
          ? `Sai. Chữ「${ch}」là ${dbKanji.hanViet} (${dbKanji.meaningVi}), không phải ${target.hanViet}.`
          : `Sai. Chữ「${ch}」là chữ có mặt chữ gần giống với「${target.character}」(chưa có trong kho dữ liệu).`,
      }
    }),
  ]

  return {
    id: questionId,
    source: "DB_GENERATED",
    questionType: "MEANING_TO_KANJI",
    prompt: `Chữ Hán nào mang âm Hán Việt "${target.hanViet}" với nghĩa "${target.meaningVi}"?`,
    hint,
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetKanjiId: target.id,
  }
}

export function buildCompoundToMeaningQuestion(
  target: QuizCompoundInput,
  distractorPool: readonly QuizCompoundInput[],
  rng: () => number = Math.random,
  suffix = "0"
): NormalizedQuizQuestion | null {
  const candidates = shuffleArray(
    distractorPool.filter((c) => c.id !== target.id && c.word !== target.word),
    rng
  )

  const picked: QuizCompoundInput[] = []
  const seenMeanings = new Set<string>([target.meaningVi])

  for (const candidate of candidates) {
    if (!seenMeanings.has(candidate.meaningVi)) {
      picked.push(candidate)
      seenMeanings.add(candidate.meaningVi)
    }
    if (picked.length === 3) break
  }

  if (picked.length < 3) {
    for (const candidate of candidates) {
      if (!picked.some((item) => item.id === candidate.id)) {
        picked.push(candidate)
      }
      if (picked.length === 3) break
    }
  }

  if (picked.length < 3) {
    return null
  }

  const questionId = `db-c2m-${target.id}-${suffix}`
  const noteText = target.note ? ` Giải thích: ${target.note}` : ""

  const rawOptions: QuizOption[] = [
    {
      id: "",
      label: target.meaningVi,
      isCorrect: true,
      rationale: `Đúng!「${target.word}」(${target.hanViet}) có nghĩa là "${target.meaningVi}".${noteText}`,
    },
    ...picked.map((d) => ({
      id: "",
      label: d.meaningVi,
      isCorrect: false,
      rationale: `Sai. "${d.meaningVi}" là nghĩa của từ ghép「${d.word}」(${d.hanViet}).`,
    })),
  ]

  return {
    id: questionId,
    source: "DB_GENERATED",
    questionType: "COMPOUND_TO_MEANING",
    prompt: `Từ ghép「${target.word}」có nghĩa tiếng Việt là gì?`,
    hint: `Âm Hán Việt của từ ghép: "${target.hanViet}".`,
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetCompoundId: target.id,
  }
}

export function buildFillBlankCompoundQuestion(
  target: QuizCompoundInput,
  distractorKanjiPool: readonly QuizKanjiInput[],
  kanjiByChar: ReadonlyMap<string, QuizKanjiInput>,
  rng: () => number = Math.random,
  suffix = "0"
): NormalizedQuizQuestion | null {
  const validLinks = getValidCompoundLinks(target)
  if (validLinks.length === 0) {
    return null
  }

  const chosenLink = validLinks[Math.floor(rng() * validLinks.length)]
  const missingKanji = chosenLink.kanji
  const distractorChars = selectKanjiDistractorChars(
    missingKanji,
    distractorKanjiPool,
    rng
  )

  if (distractorChars.length < 3) {
    return null
  }

  const wordChars = Array.from(target.word)
  const maskedWord = wordChars
    .map((ch, idx) => (idx === chosenLink.position ? " [ ? ] " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()

  const primary = getPrimaryRadical(missingKanji)
  const radicalClue = primary
    ? primary.symbol === missingKanji.character
      ? `Chữ cần điền là bộ thủ chính độc lập mang tên "${primary.nameVi}" (${primary.meaningVi}).`
      : `Bộ thủ chính của chữ cần điền là ${primary.symbol} (${primary.nameVi} — ${primary.meaningVi}).`
    : ""
  const maskedHanViet = maskHanVietInMnemonic(
    target.hanViet,
    missingKanji.hanViet
  )
  const noteClue =
    target.note && !target.note.includes(missingKanji.character)
      ? `Gợi ý nghĩa: ${target.note}`
      : ""

  const hintParts = [
    radicalClue,
    maskedHanViet ? `Âm Hán Việt từ ghép: "${maskedHanViet}".` : "",
    noteClue,
  ].filter(Boolean)

  const questionId = `db-fbc-${target.id}-${chosenLink.position}-${suffix}`
  const noteText = target.note ? ` Giải thích: ${target.note}` : ""

  const rawOptions: QuizOption[] = [
    {
      id: "",
      label: missingKanji.character,
      isCorrect: true,
      rationale: `Đúng! Chữ「${missingKanji.character}」(${missingKanji.hanViet}) hoàn thành từ ghép「${target.word}」(${target.hanViet} — "${target.meaningVi}").${noteText}`,
    },
    ...distractorChars.map((ch) => {
      const dbKanji = kanjiByChar.get(ch)
      return {
        id: "",
        label: ch,
        isCorrect: false,
        rationale: dbKanji
          ? `Sai. Chữ「${ch}」(${dbKanji.hanViet} — "${dbKanji.meaningVi}") không tạo thành từ ghép「${target.word}」.`
          : `Sai. Chữ「${ch}」là chữ dễ nhìn nhầm với「${missingKanji.character}」(chưa có trong kho dữ liệu).`,
      }
    }),
  ]

  return {
    id: questionId,
    source: "DB_GENERATED",
    questionType: "FILL_BLANK_COMPOUND",
    prompt: `Điền chữ Hán còn thiếu vào từ ghép: "${target.meaningVi}" = ${maskedWord}`,
    hint: hintParts.join(" "),
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetCompoundId: target.id,
  }
}

export function buildIdentifyRadicalQuestion(
  target: QuizKanjiInput,
  allRadicals: readonly QuizRadicalCatalogItem[],
  rng: () => number = Math.random,
  suffix = "0"
): NormalizedQuizQuestion | null {
  const primary = getPrimaryRadical(target)
  if (!primary) {
    return null
  }

  const usedBaseRadicalIds = new Set<string>([primary.baseRadicalId])
  const distractors: QuizRadicalCatalogItem[] = []

  for (const candidate of shuffleArray(allRadicals, rng)) {
    if (usedBaseRadicalIds.has(candidate.baseRadicalId)) {
      continue
    }
    usedBaseRadicalIds.add(candidate.baseRadicalId)
    distractors.push(candidate)
    if (distractors.length === 3) break
  }

  if (distractors.length < 3) {
    return null
  }

  const questionId = `db-rad-${target.id}-${suffix}`
  const rawOptions: QuizOption[] = [
    {
      id: "",
      label: formatRadicalOptionLabel(primary),
      isCorrect: true,
      rationale: `Đúng! Bộ ${primary.nameVi} (${primary.symbol} — ${primary.meaningVi}) là bộ thủ chính cấu thành nên chữ「${target.character}」(${target.hanViet}). Chiết tự: ${target.mnemonic}`,
    },
    ...distractors.map((d) => ({
      id: "",
      label: formatRadicalOptionLabel(d),
      isCorrect: false,
      rationale: `Sai. Bộ ${d.nameVi} (${d.symbol} — ${d.meaningVi}) không phải là bộ thủ chính của chữ「${target.character}」.`,
    })),
  ]

  return {
    id: questionId,
    source: "DB_GENERATED",
    questionType: "IDENTIFY_RADICAL",
    prompt: `Bộ thủ chính cấu thành nên chữ Hán「${target.character}」là bộ nào?`,
    hint: `Chữ「${target.character}」(${target.hanViet} — "${target.meaningVi}"). Chiết tự: ${target.mnemonic}`,
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetKanjiId: target.id,
  }
}

function pickDistinctMatchingItems<T extends { id: string }>(
  pool: readonly T[],
  getLeft: (item: T) => string,
  getRight: (item: T) => string,
  rng: () => number
): T[] {
  const shuffled = shuffleArray(pool, rng)
  const picked: T[] = []
  const seenIds = new Set<string>()
  const seenLefts = new Set<string>()
  const seenRights = new Set<string>()

  for (const item of shuffled) {
    const left = getLeft(item)
    const right = getRight(item)
    if (seenIds.has(item.id) || seenLefts.has(left) || seenRights.has(right)) {
      continue
    }
    seenIds.add(item.id)
    seenLefts.add(left)
    seenRights.add(right)
    picked.push(item)
    if (picked.length === 4) return picked
  }

  if (picked.length < 4) {
    for (const item of shuffled) {
      const left = getLeft(item)
      if (seenIds.has(item.id) || seenLefts.has(left)) {
        continue
      }
      seenIds.add(item.id)
      seenLefts.add(left)
      picked.push(item)
      if (picked.length === 4) return picked
    }
  }

  return picked
}

export function buildMatchingPairsQuestion(
  items:
    | { kind: "KANJI"; kanjis: readonly QuizKanjiInput[] }
    | { kind: "COMPOUND"; compounds: readonly QuizCompoundInput[] },
  rng: () => number = Math.random,
  suffix = "0"
): NormalizedQuizQuestion | null {
  let pairs: MatchingPairItem[] = []
  let prompt = ""
  let hint = ""

  if (items.kind === "KANJI") {
    const picked = pickDistinctMatchingItems(
      items.kanjis,
      (k) => k.character,
      (k) => `${k.hanViet} — ${k.meaningVi}`,
      rng
    )
    if (picked.length < 4) {
      return null
    }

    pairs = picked.map((k) => ({
      pairId: k.id,
      leftLabel: k.character,
      rightLabel: `${k.hanViet} — ${k.meaningVi}`,
      rationale: `「${k.character}」(${k.hanViet} — "${k.meaningVi}"). Chiết tự: ${k.mnemonic}`,
      itemType: "KANJI",
      targetKanjiId: k.id,
    }))

    const radicalSummaries = Array.from(
      new Set(
        picked
          .map((k) => getPrimaryRadical(k))
          .filter((r): r is NonNullable<typeof r> => r !== null)
          .map((r) => `${r.symbol} (${r.nameVi})`)
      )
    )
    prompt =
      "Nối 4 chữ Hán ở cột trái với đúng âm Hán Việt và nghĩa tiếng Việt ở cột phải."
    hint =
      radicalSummaries.length > 0
        ? `Các bộ thủ chính xuất hiện trong 4 chữ: ${radicalSummaries.join(", ")}.`
        : "Quan sát bộ thủ cấu tạo của từng chữ Hán để liên hệ âm Hán Việt và nghĩa tương ứng."
  } else {
    const picked = pickDistinctMatchingItems(
      items.compounds,
      (c) => c.word,
      (c) => `${c.hanViet} — ${c.meaningVi}`,
      rng
    )
    if (picked.length < 4) {
      return null
    }

    pairs = picked.map((c) => {
      const noteText = c.note ? ` Giải thích: ${c.note}` : ""
      return {
        pairId: c.id,
        leftLabel: c.word,
        rightLabel: `${c.hanViet} — ${c.meaningVi}`,
        rationale: `「${c.word}」(${c.hanViet}) có nghĩa là "${c.meaningVi}".${noteText}`,
        itemType: "COMPOUND",
        targetCompoundId: c.id,
      }
    })

    const linkedRadicals = Array.from(
      new Set(
        picked.flatMap((c) =>
          (c.kanjiLinks ?? [])
            .map((link) => getPrimaryRadical(link.kanji))
            .filter((r): r is NonNullable<typeof r> => r !== null)
            .map((r) => `${r.symbol} (${r.nameVi})`)
        )
      )
    ).slice(0, 5)

    prompt =
      "Nối 4 từ ghép ở cột trái với đúng âm Hán Việt và nghĩa tiếng Việt ở cột phải."
    hint =
      linkedRadicals.length > 0
        ? `Chiết tự gợi nhớ: bộ thủ xuất hiện gồm ${linkedRadicals.join(", ")}. Ghép âm Hán Việt từng chữ để suy ra nghĩa.`
        : "Tách từng chữ Hán trong từ ghép để liên hệ âm Hán Việt và nghĩa tiếng Việt tương ứng."
  }

  const leftOrder = shuffleArray(pairs, rng)
  let rightChoices: MatchingRightChoice[] = shuffleArray(
    leftOrder.map((p) => ({ pairId: p.pairId, label: p.rightLabel })),
    rng
  )

  if (
    rightChoices.length === 4 &&
    rightChoices.every((choice, idx) => choice.pairId === leftOrder[idx].pairId)
  ) {
    rightChoices = [
      rightChoices[1],
      rightChoices[2],
      rightChoices[3],
      rightChoices[0],
    ]
  }

  const questionId = `db-match-${items.kind.toLowerCase()}-${suffix}`
  const compatibleOptions = leftOrder.map((pair, idx) => ({
    id: `${questionId}-opt-${idx}`,
    label: `${pair.leftLabel} → ${pair.rightLabel}`,
    isCorrect: idx === 0,
    rationale: pair.rationale,
  })) as [QuizOption, QuizOption, QuizOption, QuizOption]

  return {
    id: questionId,
    source: "DB_GENERATED",
    questionType: "MATCHING_PAIRS",
    prompt,
    hint,
    options: compatibleOptions,
    matchingPairs: leftOrder as [
      MatchingPairItem,
      MatchingPairItem,
      MatchingPairItem,
      MatchingPairItem,
    ],
    matchingRightChoices: rightChoices as [
      MatchingRightChoice,
      MatchingRightChoice,
      MatchingRightChoice,
      MatchingRightChoice,
    ],
  }
}

export function generateDbQuizQuestions(
  params: GenerateQuizParams
): NormalizedQuizQuestion[] {
  const rng = params.rng ?? Math.random
  const idPrefix = params.idPrefix ?? ""
  const kanjiDistractors = params.distractorKanjis ?? params.targetKanjis
  const compoundDistractors =
    params.distractorCompounds ?? params.targetCompounds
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

  const perTypeBuckets: NormalizedQuizQuestion[][] = []

  for (const type of params.enabledTypes) {
    if (type === "KANJI_TO_HANVIET") {
      const shuffledTargets = shuffleArray(params.targetKanjis, rng)
      const bucket: NormalizedQuizQuestion[] = []
      shuffledTargets.forEach((kanji, idx) => {
        const q = buildKanjiToHanVietQuestion(
          kanji,
          kanjiDistractors,
          rng,
          `${idPrefix}${idx}`
        )
        if (q) bucket.push(q)
      })
      if (bucket.length > 0) perTypeBuckets.push(bucket)
    } else if (type === "MEANING_TO_KANJI") {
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
      if (bucket.length > 0) perTypeBuckets.push(bucket)
    } else if (type === "COMPOUND_TO_MEANING") {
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
      if (bucket.length > 0) perTypeBuckets.push(bucket)
    } else if (type === "FILL_BLANK_COMPOUND") {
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
      if (bucket.length > 0) perTypeBuckets.push(bucket)
    } else if (type === "IDENTIFY_RADICAL") {
      const shuffledTargets = shuffleArray(params.targetKanjis, rng)
      const bucket: NormalizedQuizQuestion[] = []
      shuffledTargets.forEach((kanji, idx) => {
        const q = buildIdentifyRadicalQuestion(
          kanji,
          radicalPool,
          rng,
          `${idPrefix}${idx}`
        )
        if (q) bucket.push(q)
      })
      if (bucket.length > 0) perTypeBuckets.push(bucket)
    } else if (type === "MATCHING_PAIRS") {
      const canKanjiMatch = params.targetKanjis.length >= 4
      const canCompoundMatch = params.targetCompounds.length >= 4
      if (canKanjiMatch || canCompoundMatch) {
        const bucket: NormalizedQuizQuestion[] = []
        const desiredBucketSize = Math.max(
          1,
          Math.ceil(params.count / params.enabledTypes.length)
        )

        let kanjiQueue = canKanjiMatch
          ? shuffleArray(params.targetKanjis, rng)
          : []
        let compoundQueue = canCompoundMatch
          ? shuffleArray(params.targetCompounds, rng)
          : []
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
              { kind: "KANJI", kanjis: slice },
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
              { kind: "COMPOUND", compounds: slice },
              rng,
              `${idPrefix}${idx}`
            )
            if (canKanjiMatch) preferKanji = true
          }

          if (!generated) break
          bucket.push(generated)
          idx += 1
        }

        if (bucket.length > 0) perTypeBuckets.push(bucket)
      }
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

interface RawGeminiOption {
  label?: unknown
  isCorrect?: unknown
  rationale?: unknown
}

function parseGeminiOptions(
  questionId: string,
  rawOptions: unknown,
  rng: () => number,
  shuffleOptions: boolean
): [QuizOption, QuizOption, QuizOption, QuizOption] | null {
  if (!Array.isArray(rawOptions) || rawOptions.length !== 4) {
    return null
  }

  const parsed: QuizOption[] = rawOptions.map((item, idx) => {
    const obj = (item ?? {}) as RawGeminiOption
    return {
      id: `${questionId}-opt-${idx}`,
      label: typeof obj.label === "string" ? obj.label : String(obj.label ?? ""),
      isCorrect: Boolean(obj.isCorrect),
      rationale:
        typeof obj.rationale === "string" && obj.rationale.trim().length > 0
          ? obj.rationale.trim()
          : Boolean(obj.isCorrect)
            ? "Đây là đáp án đúng theo bộ đề đã import."
            : "Đây là phương án nhiễu trong bộ đề đã import.",
    }
  })

  if (parsed.filter((o) => o.isCorrect).length !== 1) {
    return null
  }

  return toFourOptions(questionId, parsed, rng, shuffleOptions)
}

export function adaptGeminiQuizSet(
  quizSet: GeminiQuizSetInput,
  options: AdaptGeminiQuizOptions = {}
): NormalizedQuizQuestion[] {
  const rng = options.rng ?? Math.random
  const sortedRows = [...quizSet.questions].sort(
    (a, b) => a.orderIndex - b.orderIndex
  )
  const orderedRows = options.shuffleQuestions
    ? shuffleArray(sortedRows, rng)
    : sortedRows

  const adapted: NormalizedQuizQuestion[] = []

  for (const row of orderedRows) {
    const normalizedOptions = parseGeminiOptions(
      row.id,
      row.options,
      rng,
      Boolean(options.shuffleOptions)
    )
    if (!normalizedOptions) {
      continue
    }

    const isLinked = Boolean(row.targetKanjiId || row.targetCompoundId)
    let unlinkedLabel: string | undefined
    if (!isLinked) {
      if (row.targetKanjiChar) {
        unlinkedLabel = `Chữ「${row.targetKanjiChar}」chưa có trong kho`
      } else if (row.targetCompoundWord) {
        unlinkedLabel = `Từ ghép「${row.targetCompoundWord}」chưa có trong kho`
      } else {
        unlinkedLabel = "Câu hỏi Gemini chưa liên kết kho chữ"
      }
    }

    adapted.push({
      id: row.id,
      source: "GEMINI_IMPORTED",
      questionType: "GEMINI_CUSTOM",
      prompt: row.prompt,
      hint: row.hint?.trim() ? row.hint.trim() : undefined,
      options: normalizedOptions,
      targetKanjiId: row.targetKanjiId ?? undefined,
      targetCompoundId: row.targetCompoundId ?? undefined,
      unlinkedLabel,
    })
  }

  return adapted
}
