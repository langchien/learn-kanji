import type { Prisma, PrismaClient } from '@/generated/prisma/client'
import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  type BackupLessonFolder,
  type BackupPayload,
  type BackupPayloadV2,
  type BackupRestoreMode,
  type BackupSummary,
} from '@/lib/backup/schema'
import { buildFolderPathMap } from '@/lib/lesson-folders/tree'
import { prisma } from '@/lib/prisma'

export type BackupOverviewCounts = BackupSummary

export interface BackupRestoreResult {
  mode: BackupRestoreMode
  lessonFolders: number
  lessons: number
  radicals: number
  topics: number
  kanjis: number
  learnedKanjis: number
  compounds: number
  quizSetsCreated: number
  quizSetsSkipped: number
  quizQuestions: number
  flashcardSrsUpserted: number
  flashcardSrsSkipped: number
  mistakeBankUpserted: number
}

function normalizeFolderNameKey(name: string): string {
  return name.trim().toLowerCase()
}

function buildFolderPathKey(segments: readonly string[]): string {
  return segments.map(normalizeFolderNameKey).join('\u0000')
}

function buildSiblingKey(parentId: string | null, name: string): string {
  return `${parentId ?? '__ROOT__'}\u0000${normalizeFolderNameKey(name)}`
}

type QuizOptionPayload = {
  label: string
  isCorrect: boolean
  rationale: string
}

function normalizeQuizOptions(raw: Prisma.JsonValue): QuizOptionPayload[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const record = item as Record<string, unknown>
      return {
        label: typeof record.label === 'string' ? record.label : '',
        isCorrect: Boolean(record.isCorrect),
        rationale: typeof record.rationale === 'string' ? record.rationale : '',
      }
    }
    return { label: '', isCorrect: false, rationale: '' }
  })
}

function buildQuizSetSignature(
  title: string,
  lessonId: string | null,
  prompts: string[]
): string {
  return JSON.stringify({ title, lessonId, prompts })
}

export async function getBackupOverviewCounts(
  db: PrismaClient = prisma
): Promise<BackupOverviewCounts> {
  const [
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    learnedKanjis,
    compounds,
    quizSets,
    quizQuestions,
    flashcardSrs,
    mistakeBank,
  ] = await Promise.all([
    db.lessonFolder.count(),
    db.lesson.count(),
    db.radical.count(),
    db.topic.count(),
    db.kanji.count(),
    db.kanji.count({ where: { isLearned: true } }),
    db.compound.count(),
    db.quizSet.count(),
    db.quizQuestion.count(),
    db.flashcardSrs.count(),
    db.mistakeBank.count(),
  ])

  return {
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    learnedKanjis,
    compounds,
    quizSets,
    quizQuestions,
    flashcardSrs,
    mistakeBank,
  }
}

export async function exportFullBackupFromDb(
  db: PrismaClient = prisma,
  now: Date = new Date()
): Promise<BackupPayloadV2> {
  const [
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    compounds,
    quizSets,
    mistakeBank,
    flashcardSrs,
  ] = await Promise.all([
    db.lessonFolder.findMany({
      orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
    }),
    db.lesson.findMany({
      orderBy: [{ orderIndex: 'asc' }, { code: 'asc' }],
    }),
      db.radical.findMany({
        include: { variantOf: { select: { symbol: true } } },
        orderBy: { symbol: 'asc' },
      }),
      db.topic.findMany({
        orderBy: { name: 'asc' },
      }),
      db.kanji.findMany({
        include: {
          lessons: {
            include: { lesson: { select: { code: true } } },
            orderBy: [{ orderIndex: 'asc' }, { lessonId: 'asc' }],
          },
          radicals: {
            include: { radical: { select: { symbol: true } } },
            orderBy: [{ isPrimary: 'desc' }, { radicalId: 'asc' }],
          },
          topics: {
            include: { topic: { select: { name: true } } },
            orderBy: { topicId: 'asc' },
          },
        },
        orderBy: { character: 'asc' },
      }),
      db.compound.findMany({
        include: {
          kanjis: {
            include: { kanji: { select: { character: true } } },
            orderBy: [{ position: 'asc' }, { kanjiId: 'asc' }],
          },
        },
        orderBy: { word: 'asc' },
      }),
      db.quizSet.findMany({
        include: {
          lesson: { select: { code: true } },
          questions: {
            include: {
              targetKanji: { select: { character: true } },
              targetCompound: { select: { word: true } },
            },
            orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
          },
        },
        orderBy: [{ createdAt: 'asc' }, { title: 'asc' }, { id: 'asc' }],
      }),
      db.mistakeBank.findMany({
        include: {
          kanji: { select: { character: true } },
          compound: { select: { word: true } },
        },
        orderBy: [{ itemType: 'asc' }, { lastWrongAt: 'asc' }, { id: 'asc' }],
      }),
      db.flashcardSrs.findMany({
        include: {
          kanji: { select: { character: true } },
          compound: { select: { word: true } },
        },
        orderBy: [{ itemType: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
    ])

  const folderPathMap = buildFolderPathMap(lessonFolders)
  const exportedLessonFolders: BackupLessonFolder[] = lessonFolders
    .map((folder) => {
      const folderPath = folderPathMap.get(folder.id) ?? [folder.name]
      return {
        path: folderPath,
        pathLabel: folderPath.join(' / '),
        orderIndex: folder.orderIndex,
        createdAt: folder.createdAt.toISOString(),
        updatedAt: folder.updatedAt.toISOString(),
      }
    })
    .sort(
      (a, b) =>
        a.path.length - b.path.length ||
        a.orderIndex - b.orderIndex ||
        a.pathLabel.localeCompare(b.pathLabel, 'vi')
    )
    .map(({ path, orderIndex, createdAt, updatedAt }) => ({
      path,
      orderIndex,
      createdAt,
      updatedAt,
    }))

  const exportedMistakes: BackupPayloadV2['mistakeBank'] = []
  for (const row of mistakeBank) {
    if (row.itemType === 'KANJI') {
      if (!row.kanji) continue
      exportedMistakes.push({
        itemType: 'KANJI',
        kanjiCharacter: row.kanji.character,
        compoundWord: null,
        wrongCount: row.wrongCount,
        lastWrongAt: row.lastWrongAt.toISOString(),
        status: row.status,
      })
    } else {
      if (!row.compound) continue
      exportedMistakes.push({
        itemType: 'COMPOUND',
        kanjiCharacter: null,
        compoundWord: row.compound.word,
        wrongCount: row.wrongCount,
        lastWrongAt: row.lastWrongAt.toISOString(),
        status: row.status,
      })
    }
  }

  const exportedFlashcards: BackupPayloadV2['flashcardSrs'] = []
  for (const row of flashcardSrs) {
    if (row.itemType === 'KANJI') {
      if (!row.kanji) continue
      exportedFlashcards.push({
        itemType: 'KANJI',
        kanjiCharacter: row.kanji.character,
        compoundWord: null,
        ease: row.ease,
        intervalDays: row.intervalDays,
        repetitions: row.repetitions,
        lapses: row.lapses,
        dueAt: row.dueAt.toISOString(),
        lastReviewedAt: row.lastReviewedAt ? row.lastReviewedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    } else {
      if (!row.compound) continue
      exportedFlashcards.push({
        itemType: 'COMPOUND',
        kanjiCharacter: null,
        compoundWord: row.compound.word,
        ease: row.ease,
        intervalDays: row.intervalDays,
        repetitions: row.repetitions,
        lapses: row.lapses,
        dueAt: row.dueAt.toISOString(),
        lastReviewedAt: row.lastReviewedAt ? row.lastReviewedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    }
  }

  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    lessonFolders: exportedLessonFolders,
    lessons: lessons.map((lesson) => ({
      code: lesson.code,
      title: lesson.title,
      jlptLevel: lesson.jlptLevel,
      orderIndex: lesson.orderIndex,
      folderPath: lesson.folderId ? (folderPathMap.get(lesson.folderId) ?? null) : null,
      createdAt: lesson.createdAt.toISOString(),
      updatedAt: lesson.updatedAt.toISOString(),
    })),
    radicals: radicals.map((radical) => ({
      symbol: radical.symbol,
      nameVi: radical.nameVi,
      meaningVi: radical.meaningVi,
      variantOfSymbol: radical.variantOf?.symbol ?? null,
    })),
    topics: topics.map((topic) => ({
      name: topic.name,
    })),
    kanjis: kanjis.map((kanji) => ({
      character: kanji.character,
      hanViet: kanji.hanViet,
      meaningVi: kanji.meaningVi,
      mnemonic: kanji.mnemonic,
      jlptLevel: kanji.jlptLevel,
      similarKanjis: [...kanji.similarKanjis],
      isLearned: kanji.isLearned,
      createdAt: kanji.createdAt.toISOString(),
      updatedAt: kanji.updatedAt.toISOString(),
      lessonLinks: kanji.lessons
        .map((link) => ({
          lessonCode: link.lesson.code,
          orderIndex: link.orderIndex,
        }))
        .sort((a, b) => a.orderIndex - b.orderIndex || a.lessonCode.localeCompare(b.lessonCode)),
      radicalLinks: kanji.radicals
        .map((link) => ({
          radicalSymbol: link.radical.symbol,
          isPrimary: link.isPrimary,
        }))
        .sort(
          (a, b) =>
            Number(b.isPrimary) - Number(a.isPrimary) ||
            a.radicalSymbol.localeCompare(b.radicalSymbol)
        ),
      topicNames: kanji.topics
        .map((link) => link.topic.name)
        .sort((a, b) => a.localeCompare(b)),
    })),
    compounds: compounds.map((compound) => ({
      word: compound.word,
      hanViet: compound.hanViet,
      meaningVi: compound.meaningVi,
      note: compound.note,
      createdAt: compound.createdAt.toISOString(),
      updatedAt: compound.updatedAt.toISOString(),
      kanjiLinks: compound.kanjis
        .map((link) => ({
          kanjiCharacter: link.kanji.character,
          position: link.position,
        }))
        .sort((a, b) => a.position - b.position || a.kanjiCharacter.localeCompare(b.kanjiCharacter)),
    })),
    quizSets: quizSets.map((quizSet) => ({
      title: quizSet.title,
      description: quizSet.description,
      lessonCode: quizSet.lesson?.code ?? null,
      tags: [...quizSet.tags],
      createdAt: quizSet.createdAt.toISOString(),
      updatedAt: quizSet.updatedAt.toISOString(),
      questions: quizSet.questions.map((question) => ({
        orderIndex: question.orderIndex,
        prompt: question.prompt,
        hint: question.hint,
        options: normalizeQuizOptions(question.options),
        targetKanjiChar: question.targetKanji?.character ?? question.targetKanjiChar ?? null,
        targetCompoundWord:
          question.targetCompound?.word ?? question.targetCompoundWord ?? null,
        createdAt: question.createdAt.toISOString(),
      })),
    })),
    mistakeBank: exportedMistakes,
    flashcardSrs: exportedFlashcards,
  }
}

export async function runRestoreBackupTx(
  tx: Prisma.TransactionClient,
  payload: BackupPayload,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  if (mode === 'replace') {
    await tx.quizQuestion.deleteMany()
    await tx.quizSet.deleteMany()
    await tx.flashcardSrs.deleteMany()
    await tx.mistakeBank.deleteMany()
    await tx.compoundKanji.deleteMany()
    await tx.kanjiTopic.deleteMany()
    await tx.kanjiRadical.deleteMany()
    await tx.lessonKanji.deleteMany()
    await tx.compound.deleteMany()
    await tx.kanji.deleteMany()
    await tx.topic.deleteMany()
    await tx.radical.updateMany({ data: { variantOfId: null } })
    await tx.radical.deleteMany()
    await tx.lesson.deleteMany()
    await tx.lessonFolder.deleteMany()
  }

  // Bước 0: Khôi phục cây thư mục bài học (chỉ với Backup v2)
  const folderIdByPathKey = new Map<string, string>()
  const folderIdBySiblingKey = new Map<string, string>()
  const maxOrderByParentKey = new Map<string, number>()
  const restoredFolderKeys = new Set<string>()

  if (mode === 'merge') {
    const existingFolders = await tx.lessonFolder.findMany({
      select: { id: true, name: true, parentId: true, orderIndex: true },
    })
    const existingPathMap = buildFolderPathMap(existingFolders)
    for (const folder of existingFolders) {
      const parentKey = folder.parentId ?? '__ROOT__'
      const currentMax = maxOrderByParentKey.get(parentKey) ?? -1
      if (folder.orderIndex > currentMax) {
        maxOrderByParentKey.set(parentKey, folder.orderIndex)
      }
      folderIdBySiblingKey.set(buildSiblingKey(folder.parentId, folder.name), folder.id)
      const pathNames = existingPathMap.get(folder.id)
      if (pathNames && pathNames.length > 0) {
        folderIdByPathKey.set(buildFolderPathKey(pathNames), folder.id)
      }
    }
  }

  const ensureFolderPath = async (
    segments: readonly string[],
    leafMeta?: Pick<BackupLessonFolder, 'orderIndex' | 'createdAt' | 'updatedAt'>
  ): Promise<string | null> => {
    const normalizedSegments = segments.map((s) => s.trim()).filter((s) => s.length > 0)
    if (normalizedSegments.length === 0) return null

    let parentId: string | null = null
    const walkedSegments: string[] = []

    for (let i = 0; i < normalizedSegments.length; i++) {
      const segment = normalizedSegments[i]
      walkedSegments.push(segment)
      const pathKey = buildFolderPathKey(walkedSegments)
      const siblingKey = buildSiblingKey(parentId, segment)
      const isLeaf = i === normalizedSegments.length - 1

      const existingId = folderIdBySiblingKey.get(siblingKey) ?? folderIdByPathKey.get(pathKey)
      if (existingId) {
        parentId = existingId
        folderIdByPathKey.set(pathKey, existingId)
        restoredFolderKeys.add(pathKey)
        continue
      }

      const parentKey = parentId ?? '__ROOT__'
      const nextOrderIndex =
        isLeaf && leafMeta && mode === 'replace'
          ? leafMeta.orderIndex
          : (maxOrderByParentKey.get(parentKey) ?? -1) + 1

      const created: { id: string; orderIndex: number } = await tx.lessonFolder.create({
        data: {
          name: segment,
          parentId,
          orderIndex: nextOrderIndex,
          ...(isLeaf && leafMeta
            ? {
                createdAt: new Date(leafMeta.createdAt),
                updatedAt: new Date(leafMeta.updatedAt),
              }
            : {}),
        },
        select: { id: true, orderIndex: true },
      })

      const prevMax = maxOrderByParentKey.get(parentKey) ?? -1
      if (created.orderIndex > prevMax) {
        maxOrderByParentKey.set(parentKey, created.orderIndex)
      }

      folderIdBySiblingKey.set(siblingKey, created.id)
      folderIdByPathKey.set(pathKey, created.id)
      restoredFolderKeys.add(pathKey)
      parentId = created.id
    }

    return parentId
  }

  if (payload.schemaVersion === 2) {
    const sortedFolders = [...payload.lessonFolders].sort(
      (a, b) => a.path.length - b.path.length || a.orderIndex - b.orderIndex
    )
    for (const folder of sortedFolders) {
      await ensureFolderPath(folder.path, {
        orderIndex: folder.orderIndex,
        createdAt: folder.createdAt,
        updatedAt: folder.updatedAt,
      })
    }
  }

  // Bước 1: Upsert lessons theo code
  const lessonIdByCode = new Map<string, string>()
  for (const lesson of payload.lessons) {
    const hasV2FolderPath = payload.schemaVersion === 2
    const targetFolderId =
      hasV2FolderPath && 'folderPath' in lesson && lesson.folderPath
        ? await ensureFolderPath(lesson.folderPath)
        : null

    const saved = await tx.lesson.upsert({
      where: { code: lesson.code },
      create: {
        code: lesson.code,
        title: lesson.title,
        jlptLevel: lesson.jlptLevel,
        orderIndex: lesson.orderIndex,
        folderId: hasV2FolderPath ? targetFolderId : null,
        createdAt: new Date(lesson.createdAt),
        updatedAt: new Date(lesson.updatedAt),
      },
      update: {
        title: lesson.title,
        jlptLevel: lesson.jlptLevel,
        orderIndex: lesson.orderIndex,
        // Bất biến tương thích ngược: Backup v1 ở chế độ merge TUYỆT ĐỐI không ghi đè folderId hiện có
        ...(hasV2FolderPath ? { folderId: targetFolderId } : {}),
        updatedAt: new Date(lesson.updatedAt),
      },
      select: { id: true },
    })
    lessonIdByCode.set(lesson.code, saved.id)
  }

  // Bước 2: Upsert radicals theo symbol (2 pass để gán variantOfId)
  const radicalIdBySymbol = new Map<string, string>()
  for (const radical of payload.radicals) {
    const saved = await tx.radical.upsert({
      where: { symbol: radical.symbol },
      create: {
        symbol: radical.symbol,
        nameVi: radical.nameVi,
        meaningVi: radical.meaningVi,
      },
      update: {
        nameVi: radical.nameVi,
        meaningVi: radical.meaningVi,
      },
      select: { id: true },
    })
    radicalIdBySymbol.set(radical.symbol, saved.id)
  }

  for (const radical of payload.radicals) {
    if (!radical.variantOfSymbol) continue
    const selfId = radicalIdBySymbol.get(radical.symbol)
    const parentId = radicalIdBySymbol.get(radical.variantOfSymbol)
    if (!selfId || !parentId || selfId === parentId) continue
    await tx.radical.update({
      where: { id: selfId },
      data: { variantOfId: parentId },
    })
  }

  // Bước 3: Upsert topics theo name
  const topicIdByName = new Map<string, string>()
  for (const topic of payload.topics) {
    const saved = await tx.topic.upsert({
      where: { name: topic.name },
      create: { name: topic.name },
      update: {},
      select: { id: true },
    })
    topicIdByName.set(topic.name, saved.id)
  }

  // Bước 4: Upsert kanjis theo character
  const existingKanjiLearned = new Map<string, boolean>()
  if (mode === 'merge') {
    const existingKanjis = await tx.kanji.findMany({
      select: { character: true, isLearned: true },
    })
    for (const row of existingKanjis) {
      existingKanjiLearned.set(row.character, row.isLearned)
    }
  }

  const kanjiIdByChar = new Map<string, string>()
  const finalLearnedByChar = new Map<string, boolean>()

  for (const kanji of payload.kanjis) {
    const createdAt = new Date(kanji.createdAt)
    const updatedAt = new Date(kanji.updatedAt)

    const mergedIsLearned =
      mode === 'merge'
        ? (existingKanjiLearned.get(kanji.character) ?? false) || kanji.isLearned
        : kanji.isLearned

    const saved = await tx.kanji.upsert({
      where: { character: kanji.character },
      create: {
        character: kanji.character,
        hanViet: kanji.hanViet,
        meaningVi: kanji.meaningVi,
        mnemonic: kanji.mnemonic,
        jlptLevel: kanji.jlptLevel,
        similarKanjis: kanji.similarKanjis,
        isLearned: mergedIsLearned,
        createdAt,
        updatedAt,
      },
      update: {
        hanViet: kanji.hanViet,
        meaningVi: kanji.meaningVi,
        mnemonic: kanji.mnemonic,
        jlptLevel: kanji.jlptLevel,
        similarKanjis: kanji.similarKanjis,
        isLearned: mergedIsLearned,
        updatedAt,
      },
      select: { id: true },
    })

    kanjiIdByChar.set(kanji.character, saved.id)
    finalLearnedByChar.set(kanji.character, mergedIsLearned)
    if (mode === 'merge') {
      existingKanjiLearned.set(kanji.character, mergedIsLearned)
    }
  }

  let learnedKanjis = 0
  for (const isLearned of finalLearnedByChar.values()) {
    if (isLearned) learnedKanjis += 1
  }

  // Bước 5: Upsert compounds theo word
  const compoundIdByWord = new Map<string, string>()
  for (const compound of payload.compounds) {
    const saved = await tx.compound.upsert({
      where: { word: compound.word },
      create: {
        word: compound.word,
        hanViet: compound.hanViet,
        meaningVi: compound.meaningVi,
        note: compound.note,
        createdAt: new Date(compound.createdAt),
        updatedAt: new Date(compound.updatedAt),
      },
      update: {
        hanViet: compound.hanViet,
        meaningVi: compound.meaningVi,
        note: compound.note,
        updatedAt: new Date(compound.updatedAt),
      },
      select: { id: true },
    })
    compoundIdByWord.set(compound.word, saved.id)
  }

  // Bước 6: Tạo/gộp 4 bảng nối
  const lessonKanjiRows: Prisma.LessonKanjiCreateManyInput[] = []
  const kanjiRadicalRows: Prisma.KanjiRadicalCreateManyInput[] = []
  const primaryRadicalPairsToPromote: Array<{ kanjiId: string; radicalId: string }> = []
  const kanjiTopicRows: Prisma.KanjiTopicCreateManyInput[] = []

  for (const kanji of payload.kanjis) {
    const kanjiId = kanjiIdByChar.get(kanji.character)
    if (!kanjiId) continue

    for (const link of kanji.lessonLinks) {
      const lessonId = lessonIdByCode.get(link.lessonCode)
      if (!lessonId) continue
      lessonKanjiRows.push({ lessonId, kanjiId, orderIndex: link.orderIndex })
    }

    for (const link of kanji.radicalLinks) {
      const radicalId = radicalIdBySymbol.get(link.radicalSymbol)
      if (!radicalId) continue
      kanjiRadicalRows.push({ kanjiId, radicalId, isPrimary: link.isPrimary })
      if (mode === 'merge' && link.isPrimary) {
        primaryRadicalPairsToPromote.push({ kanjiId, radicalId })
      }
    }

    for (const topicName of kanji.topicNames) {
      const topicId = topicIdByName.get(topicName)
      if (!topicId) continue
      kanjiTopicRows.push({ kanjiId, topicId })
    }
  }

  const compoundKanjiRows: Prisma.CompoundKanjiCreateManyInput[] = []
  for (const compound of payload.compounds) {
    const compoundId = compoundIdByWord.get(compound.word)
    if (!compoundId) continue

    for (const link of compound.kanjiLinks) {
      const kanjiId = kanjiIdByChar.get(link.kanjiCharacter)
      if (!kanjiId) continue
      compoundKanjiRows.push({ compoundId, kanjiId, position: link.position })
    }
  }

  if (lessonKanjiRows.length > 0) {
    await tx.lessonKanji.createMany({ data: lessonKanjiRows, skipDuplicates: true })
  }
  if (kanjiRadicalRows.length > 0) {
    await tx.kanjiRadical.createMany({ data: kanjiRadicalRows, skipDuplicates: true })
  }
  if (mode === 'merge' && primaryRadicalPairsToPromote.length > 0) {
    const existingPrimary = await tx.kanjiRadical.findMany({
      where: { isPrimary: true },
      select: { kanjiId: true, radicalId: true },
    })
    const alreadyPrimary = new Set(existingPrimary.map((r) => `${r.kanjiId}:${r.radicalId}`))
    for (const pair of primaryRadicalPairsToPromote) {
      const key = `${pair.kanjiId}:${pair.radicalId}`
      if (alreadyPrimary.has(key)) continue
      await tx.kanjiRadical.updateMany({
        where: { kanjiId: pair.kanjiId, radicalId: pair.radicalId, isPrimary: false },
        data: { isPrimary: true },
      })
      alreadyPrimary.add(key)
    }
  }
  if (kanjiTopicRows.length > 0) {
    await tx.kanjiTopic.createMany({ data: kanjiTopicRows, skipDuplicates: true })
  }
  if (compoundKanjiRows.length > 0) {
    await tx.compoundKanji.createMany({ data: compoundKanjiRows, skipDuplicates: true })
  }

  // Bước 7: Quiz sets & quiz questions
  const existingQuizSignatures = new Set<string>()
  if (mode === 'merge') {
    const existingQuizSets = await tx.quizSet.findMany({
      select: {
        title: true,
        lessonId: true,
        questions: {
          orderBy: { orderIndex: 'asc' },
          select: { prompt: true },
        },
      },
    })
    for (const qs of existingQuizSets) {
      existingQuizSignatures.add(
        buildQuizSetSignature(
          qs.title,
          qs.lessonId,
          qs.questions.map((q) => q.prompt)
        )
      )
    }
  }

  let quizSetsCreated = 0
  let quizSetsSkipped = 0
  let quizQuestions = 0

  for (const quizSet of payload.quizSets) {
    const lessonId = quizSet.lessonCode ? (lessonIdByCode.get(quizSet.lessonCode) ?? null) : null
    const sortedQuestions = [...quizSet.questions].sort((a, b) => a.orderIndex - b.orderIndex)
    const signature = buildQuizSetSignature(
      quizSet.title,
      lessonId,
      sortedQuestions.map((q) => q.prompt)
    )

    if (mode === 'merge' && existingQuizSignatures.has(signature)) {
      quizSetsSkipped += 1
      continue
    }

    const createdQuizSet = await tx.quizSet.create({
      data: {
        title: quizSet.title,
        description: quizSet.description,
        lessonId,
        tags: quizSet.tags,
        createdAt: new Date(quizSet.createdAt),
        updatedAt: new Date(quizSet.updatedAt),
      },
      select: { id: true },
    })

    if (sortedQuestions.length > 0) {
      await tx.quizQuestion.createMany({
        data: sortedQuestions.map((q) => ({
          quizSetId: createdQuizSet.id,
          orderIndex: q.orderIndex,
          prompt: q.prompt,
          hint: q.hint,
          options: q.options as unknown as Prisma.InputJsonValue,
          targetKanjiChar: q.targetKanjiChar,
          targetCompoundWord: q.targetCompoundWord,
          targetKanjiId: q.targetKanjiChar ? (kanjiIdByChar.get(q.targetKanjiChar) ?? null) : null,
          targetCompoundId: q.targetCompoundWord
            ? (compoundIdByWord.get(q.targetCompoundWord) ?? null)
            : null,
          createdAt: new Date(q.createdAt),
        })),
      })
      quizQuestions += sortedQuestions.length
    }

    existingQuizSignatures.add(signature)
    quizSetsCreated += 1
  }

  // Bước 8: Flashcard SRS
  const existingFlashcardByKanjiId = new Map<string, { lastReviewedAt: Date | null }>()
  const existingFlashcardByCompoundId = new Map<string, { lastReviewedAt: Date | null }>()

  if (mode === 'merge') {
    const existingFlashcards = await tx.flashcardSrs.findMany({
      select: { kanjiId: true, compoundId: true, lastReviewedAt: true },
    })
    for (const row of existingFlashcards) {
      if (row.kanjiId) {
        existingFlashcardByKanjiId.set(row.kanjiId, { lastReviewedAt: row.lastReviewedAt })
      }
      if (row.compoundId) {
        existingFlashcardByCompoundId.set(row.compoundId, {
          lastReviewedAt: row.lastReviewedAt,
        })
      }
    }
  }

  let flashcardSrsUpserted = 0
  let flashcardSrsSkipped = 0

  for (const item of payload.flashcardSrs) {
    const isKanji = item.itemType === 'KANJI'
    const kanjiId =
      isKanji && item.kanjiCharacter ? (kanjiIdByChar.get(item.kanjiCharacter) ?? null) : null
    const compoundId =
      !isKanji && item.compoundWord ? (compoundIdByWord.get(item.compoundWord) ?? null) : null

    if (isKanji ? !kanjiId : !compoundId) continue

    const incomingLastReviewed = item.lastReviewedAt ? new Date(item.lastReviewedAt) : null
    const dueAt = new Date(item.dueAt)
    const createdAt = new Date(item.createdAt)
    const updatedAt = new Date(item.updatedAt)

    if (mode === 'merge') {
      const existing = isKanji
        ? existingFlashcardByKanjiId.get(kanjiId!)
        : existingFlashcardByCompoundId.get(compoundId!)

      if (
        existing?.lastReviewedAt &&
        (!incomingLastReviewed || existing.lastReviewedAt > incomingLastReviewed)
      ) {
        flashcardSrsSkipped += 1
        continue
      }
    }

    const where = isKanji ? { kanjiId: kanjiId! } : { compoundId: compoundId! }
    await tx.flashcardSrs.upsert({
      where,
      create: {
        itemType: item.itemType,
        kanjiId: isKanji ? kanjiId : null,
        compoundId: isKanji ? null : compoundId,
        ease: item.ease,
        intervalDays: item.intervalDays,
        repetitions: item.repetitions,
        lapses: item.lapses,
        dueAt,
        lastReviewedAt: incomingLastReviewed,
        createdAt,
        updatedAt,
      },
      update: {
        itemType: item.itemType,
        kanjiId: isKanji ? kanjiId : null,
        compoundId: isKanji ? null : compoundId,
        ease: item.ease,
        intervalDays: item.intervalDays,
        repetitions: item.repetitions,
        lapses: item.lapses,
        dueAt,
        lastReviewedAt: incomingLastReviewed,
        updatedAt,
      },
    })

    if (mode === 'merge') {
      if (isKanji) {
        existingFlashcardByKanjiId.set(kanjiId!, { lastReviewedAt: incomingLastReviewed })
      } else {
        existingFlashcardByCompoundId.set(compoundId!, {
          lastReviewedAt: incomingLastReviewed,
        })
      }
    }

    flashcardSrsUpserted += 1
  }

  // Bước 9: Mistake bank
  type MistakeState = {
    wrongCount: number
    lastWrongAt: Date
    status: 'ACTIVE' | 'MASTERED'
  }
  const existingMistakeByKanjiId = new Map<string, MistakeState>()
  const existingMistakeByCompoundId = new Map<string, MistakeState>()

  if (mode === 'merge') {
    const existingMistakes = await tx.mistakeBank.findMany({
      select: {
        kanjiId: true,
        compoundId: true,
        wrongCount: true,
        lastWrongAt: true,
        status: true,
      },
    })
    for (const row of existingMistakes) {
      const state: MistakeState = {
        wrongCount: row.wrongCount,
        lastWrongAt: row.lastWrongAt,
        status: row.status,
      }
      if (row.kanjiId) existingMistakeByKanjiId.set(row.kanjiId, state)
      if (row.compoundId) existingMistakeByCompoundId.set(row.compoundId, state)
    }
  }

  let mistakeBankUpserted = 0

  for (const item of payload.mistakeBank) {
    const isKanji = item.itemType === 'KANJI'
    const kanjiId =
      isKanji && item.kanjiCharacter ? (kanjiIdByChar.get(item.kanjiCharacter) ?? null) : null
    const compoundId =
      !isKanji && item.compoundWord ? (compoundIdByWord.get(item.compoundWord) ?? null) : null

    if (isKanji ? !kanjiId : !compoundId) continue

    const incomingLastWrong = new Date(item.lastWrongAt)
    let nextWrongCount = item.wrongCount
    let nextLastWrongAt = incomingLastWrong
    let nextStatus: 'ACTIVE' | 'MASTERED' = item.status

    if (mode === 'merge') {
      const existing = isKanji
        ? existingMistakeByKanjiId.get(kanjiId!)
        : existingMistakeByCompoundId.get(compoundId!)

      if (existing) {
        nextWrongCount = Math.max(existing.wrongCount, item.wrongCount)
        const incomingTime = incomingLastWrong.getTime()
        const existingTime = existing.lastWrongAt.getTime()

        if (incomingTime > existingTime) {
          nextLastWrongAt = incomingLastWrong
          nextStatus = item.status
        } else if (incomingTime < existingTime) {
          nextLastWrongAt = existing.lastWrongAt
          nextStatus = existing.status
        } else {
          nextLastWrongAt = existing.lastWrongAt
          nextStatus =
            existing.status === 'ACTIVE' || item.status === 'ACTIVE' ? 'ACTIVE' : 'MASTERED'
        }
      }
    }

    const where = isKanji ? { kanjiId: kanjiId! } : { compoundId: compoundId! }
    await tx.mistakeBank.upsert({
      where,
      create: {
        itemType: item.itemType,
        kanjiId: isKanji ? kanjiId : null,
        compoundId: isKanji ? null : compoundId,
        wrongCount: nextWrongCount,
        lastWrongAt: nextLastWrongAt,
        status: nextStatus,
      },
      update: {
        itemType: item.itemType,
        kanjiId: isKanji ? kanjiId : null,
        compoundId: isKanji ? null : compoundId,
        wrongCount: nextWrongCount,
        lastWrongAt: nextLastWrongAt,
        status: nextStatus,
      },
    })

    if (mode === 'merge') {
      const savedState: MistakeState = {
        wrongCount: nextWrongCount,
        lastWrongAt: nextLastWrongAt,
        status: nextStatus,
      }
      if (isKanji) {
        existingMistakeByKanjiId.set(kanjiId!, savedState)
      } else {
        existingMistakeByCompoundId.set(compoundId!, savedState)
      }
    }

    mistakeBankUpserted += 1
  }

  return {
    mode,
    lessonFolders: restoredFolderKeys.size,
    lessons: lessonIdByCode.size,
    radicals: radicalIdBySymbol.size,
    topics: topicIdByName.size,
    kanjis: kanjiIdByChar.size,
    learnedKanjis,
    compounds: compoundIdByWord.size,
    quizSetsCreated,
    quizSetsSkipped,
    quizQuestions,
    flashcardSrsUpserted,
    flashcardSrsSkipped,
    mistakeBankUpserted,
  }
}

export async function restoreBackupInDb(
  payload: BackupPayload,
  mode: BackupRestoreMode,
  db: PrismaClient = prisma
): Promise<BackupRestoreResult> {
  return db.$transaction((tx) => runRestoreBackupTx(tx, payload, mode), {
    timeout: 60000,
  })
}
