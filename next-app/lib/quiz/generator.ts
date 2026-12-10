import type {
  AdaptGeminiQuizOptions,
  DbQuizQuestionType,
  GeminiQuizSetInput,
  GenerateQuizParams,
  NormalizedQuizQuestion,
  QuizCompoundInput,
  QuizEligibility,
  QuizEligibilityInput,
  QuizKanjiInput,
  QuizOption,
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

export function getQuizEligibility(
  input: QuizEligibilityInput
): QuizEligibility {
  const totalKanjis = input.totalKanjiCount ?? input.scopeKanjiCount
  const totalCompounds = input.totalCompoundCount ?? input.scopeCompoundCount

  const canGenerateKanjiTypes = input.isMistakeDrill
    ? input.scopeKanjiCount >= 1 && totalKanjis >= 4
    : input.scopeKanjiCount >= 4

  const canGenerateCompoundType = input.isMistakeDrill
    ? input.scopeCompoundCount >= 1 && totalCompounds >= 4
    : input.scopeCompoundCount >= 4

  const availableTypes: DbQuizQuestionType[] = []
  if (canGenerateKanjiTypes) {
    availableTypes.push("KANJI_TO_HANVIET", "MEANING_TO_KANJI")
  }
  if (canGenerateCompoundType) {
    availableTypes.push("COMPOUND_TO_MEANING")
  }

  return {
    kanjiCount: input.scopeKanjiCount,
    compoundCount: input.scopeCompoundCount,
    canGenerateKanjiTypes,
    canGenerateCompoundType,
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

export function generateDbQuizQuestions(
  params: GenerateQuizParams
): NormalizedQuizQuestion[] {
  const rng = params.rng ?? Math.random
  const kanjiDistractors = params.distractorKanjis ?? params.targetKanjis
  const compoundDistractors =
    params.distractorCompounds ?? params.targetCompounds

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
          String(idx)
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
          String(idx)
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
          String(idx)
        )
        if (q) bucket.push(q)
      })
      if (bucket.length > 0) perTypeBuckets.push(bucket)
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
