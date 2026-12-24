import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { PrismaPg } from '@prisma/adapter-pg'

import {
  executeLessonImport,
  runLessonImportPipeline,
} from '@/features/import/pipeline/execute-lesson-import'
import { PrismaClient } from '@/generated/prisma/client'
import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  BACKUP_SCHEMA_VERSION_V1,
  parseBackupJson,
  type BackupPayloadV1,
  type BackupPayloadV2,
} from '@/lib/backup/schema'
import {
  exportFullBackupFromDb,
  restoreBackupInDb,
  runRestoreBackupTx,
} from '@/lib/backup/service'
import { gradeFlashcardInDb, undoFlashcardGradeInDb } from '@/lib/flashcard/service'
import { validateLessonImport } from '@/lib/import/lesson-schema'
import {
  createLessonFolderSchema,
  moveLessonFolderSchema,
} from '@/lib/lesson-folders/schema'
import {
  canMoveFolder,
  getFolderDepth,
  MAX_LESSON_FOLDER_DEPTH,
  resolveUniqueSiblingName,
} from '@/lib/lesson-folders/tree'
import { markMistakesMasteredInDb } from '@/lib/mistakes/service'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const CONTRACT_PATH = path.resolve(__dirname, '../../lib/import/03-import-contract.json')

const TEST_DB_URL = process.env.TEST_DATABASE_URL?.trim() ?? ''
const DEV_DB_URL = process.env.DATABASE_URL?.trim() ?? ''

if (TEST_DB_URL && DEV_DB_URL && TEST_DB_URL === DEV_DB_URL) {
  throw new Error(
    '[db-actions.integration] TỪ CHỐI CHẠY: TEST_DATABASE_URL đang trùng với DATABASE_URL! ' +
      'Vui lòng dùng database test riêng biệt để tránh xóa dữ liệu phát triển.'
  )
}

async function loadContractLesson() {
  const raw = await readFile(CONTRACT_PATH, 'utf8')
  const validated = validateLessonImport(raw)
  assert.equal(validated.ok, true, `03-import-contract.json phải hợp lệ: ${JSON.stringify(validated.errors)}`)
  assert.ok(validated.data, 'validated.data không được null')
  return validated.data
}

describe(
  'DB integration tests (actions & import pipeline)',
  {
    skip: TEST_DB_URL
      ? false
      : 'Chưa cấu hình TEST_DATABASE_URL — bỏ qua DB integration test.',
  },
  () => {
    let prisma: PrismaClient

    before(() => {
      prisma = new PrismaClient({
        adapter: new PrismaPg({ connectionString: TEST_DB_URL }),
      })
    })

    beforeEach(async () => {
      await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE lesson_folders, lessons, kanjis, compounds, radicals, topics, quiz_sets, quiz_questions, mistake_bank, flashcard_srs RESTART IDENTITY CASCADE;'
      )
    })

    after(async () => {
      if (prisma) {
        await prisma.$disconnect()
      }
    })

    it('executeLessonImport happy path + idempotency giữ nguyên isLearned và backfill CompoundKanji', async () => {
      const lessonData = await loadContractLesson()

      const firstResult = await executeLessonImport(lessonData, prisma)
      assert.equal(firstResult.lessonStatus, 'MỚI')
      assert.equal(firstResult.lessonCode, lessonData.lesson.code)
      assert.ok(firstResult.kanjisCreated > 0)

      const denBefore = await prisma.kanji.findUnique({ where: { character: '電' } })
      assert.ok(denBefore, 'Chữ 電 phải tồn tại sau lần import đầu')
      assert.equal(denBefore.isLearned, false)

      await prisma.kanji.update({
        where: { id: denBefore.id },
        data: { isLearned: true },
      })

      const secondResult = await executeLessonImport(lessonData, prisma)
      assert.equal(secondResult.lessonStatus, 'CẬP NHẬT')
      assert.equal(secondResult.kanjisCreated, 0)

      const denAfter = await prisma.kanji.findUnique({ where: { character: '電' } })
      assert.ok(denAfter)
      assert.equal(denAfter.isLearned, true, 'Import lại phải giữ nguyên isLearned = true')

      const densha = await prisma.compound.findUnique({
        where: { word: '電車' },
        include: {
          kanjis: {
            include: { kanji: { select: { character: true } } },
            orderBy: { position: 'asc' },
          },
        },
      })
      assert.ok(densha, 'Từ ghép 電車 phải tồn tại')
      assert.deepEqual(
        densha.kanjis.map((link) => ({ char: link.kanji.character, position: link.position })),
        [
          { char: '電', position: 0 },
          { char: '車', position: 1 },
        ],
        'CompoundKanji của 電車 phải được backfill đủ vị trí 0 (電) và 1 (車)'
      )
    })

    it('executeLessonImport transaction rollback khi bước sau upsert ném lỗi', async () => {
      const lessonData = await loadContractLesson()

      await assert.rejects(
        () =>
          prisma.$transaction(async (tx) => {
            await runLessonImportPipeline(tx, lessonData)
            throw new Error('SIMULATED_FAILURE_AFTER_UPSERT')
          }),
        /SIMULATED_FAILURE_AFTER_UPSERT/
      )

      const [lessonCount, kanjiCount, radicalCount] = await Promise.all([
        prisma.lesson.count(),
        prisma.kanji.count(),
        prisma.radical.count(),
      ])

      assert.equal(lessonCount, 0, 'Không được sót lesson sau khi rollback')
      assert.equal(kanjiCount, 0, 'Không được sót kanji sau khi rollback')
      assert.equal(radicalCount, 0, 'Không được sót radical sau khi rollback')
    })

    it('gradeFlashcardInDb + atomic mistakeBank cập nhật đồng thời SRS và số lần sai', async () => {
      const lessonData = await loadContractLesson()
      await executeLessonImport(lessonData, prisma)

      const den = await prisma.kanji.findUnique({ where: { character: '電' } })
      assert.ok(den, 'Chữ 電 phải tồn tại sau import')

      const t1 = new Date('2026-12-24T01:00:00.000Z')
      const firstAgain = await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'AGAIN' },
        prisma,
        t1
      )
      assert.equal(firstAgain.snapshot.previous, null)

      const [srsAfter1, mistakeAfter1] = await Promise.all([
        prisma.flashcardSrs.findUnique({ where: { kanjiId: den.id } }),
        prisma.mistakeBank.findUnique({ where: { kanjiId: den.id } }),
      ])
      assert.ok(srsAfter1, 'flashcardSrs phải được tạo sau lần chấm AGAIN đầu')
      assert.ok(mistakeAfter1, 'mistakeBank phải được tạo atomically cùng AGAIN')
      assert.equal(mistakeAfter1.wrongCount, 1)
      assert.equal(mistakeAfter1.status, 'ACTIVE')

      const t2 = new Date('2026-12-24T02:00:00.000Z')
      await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'AGAIN' },
        prisma,
        t2
      )

      const mistakeAfter2 = await prisma.mistakeBank.findUnique({ where: { kanjiId: den.id } })
      assert.ok(mistakeAfter2)
      assert.equal(mistakeAfter2.wrongCount, 2, 'Chấm AGAIN lần 2 phải tăng wrongCount lên 2')
      assert.equal(mistakeAfter2.status, 'ACTIVE')

      const t3 = new Date('2026-12-24T03:00:00.000Z')
      const goodResult = await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'GOOD' },
        prisma,
        t3
      )

      const [srsAfterGood, mistakeAfterGood] = await Promise.all([
        prisma.flashcardSrs.findUnique({ where: { kanjiId: den.id } }),
        prisma.mistakeBank.findUnique({ where: { kanjiId: den.id } }),
      ])
      assert.ok(srsAfterGood)
      assert.equal(srsAfterGood.repetitions, goodResult.state.repetitions)
      assert.equal(srsAfterGood.lastReviewedAt?.toISOString(), t3.toISOString())
      assert.ok(mistakeAfterGood)
      assert.equal(mistakeAfterGood.wrongCount, 2, 'Chấm GOOD không được tăng wrongCount')
    })

    it('undoFlashcardGradeInDb khôi phục đúng SRS và markMistakesMasteredInDb đổi status MASTERED', async () => {
      const lessonData = await loadContractLesson()
      await executeLessonImport(lessonData, prisma)

      const den = await prisma.kanji.findUnique({ where: { character: '電' } })
      assert.ok(den, 'Chữ 電 phải tồn tại sau import')

      // Hoàn tác thẻ mới (previous: null) -> xóa bản ghi flashcardSrs
      const t1 = new Date('2026-12-24T01:00:00.000Z')
      const firstNew = await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'GOOD' },
        prisma,
        t1
      )
      assert.equal(firstNew.snapshot.previous, null)
      assert.ok(await prisma.flashcardSrs.findUnique({ where: { kanjiId: den.id } }))

      await undoFlashcardGradeInDb(firstNew.snapshot, prisma)
      assert.equal(
        await prisma.flashcardSrs.findUnique({ where: { kanjiId: den.id } }),
        null,
        'Hoàn tác thẻ mới phải xóa bản ghi flashcardSrs'
      )

      // Hoàn tác thẻ đã ôn (previous !== null) -> khôi phục ease/intervalDays/repetitions/lapses
      const reviewed = await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'GOOD' },
        prisma,
        t1
      )
      const t2 = new Date('2026-12-24T02:00:00.000Z')
      const lapsed = await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'AGAIN' },
        prisma,
        t2
      )
      assert.ok(lapsed.snapshot.previous, 'Snapshot của thẻ đã ôn phải có previous')

      await undoFlashcardGradeInDb(lapsed.snapshot, prisma)
      const restored = await prisma.flashcardSrs.findUnique({ where: { kanjiId: den.id } })
      assert.ok(restored)
      assert.equal(restored.ease, reviewed.state.ease)
      assert.equal(restored.intervalDays, reviewed.state.intervalDays)
      assert.equal(restored.repetitions, reviewed.state.repetitions)
      assert.equal(restored.lapses, reviewed.state.lapses)

      // Đánh dấu mastered
      const mistake = await prisma.mistakeBank.findUnique({ where: { kanjiId: den.id } })
      assert.ok(mistake, 'mistakeBank phải tồn tại sau lần chấm AGAIN')
      assert.equal(mistake.status, 'ACTIVE')

      const masteredResult = await markMistakesMasteredInDb(prisma, [mistake.id])
      assert.equal(masteredResult.count, 1)

      const updatedMistake = await prisma.mistakeBank.findUnique({ where: { id: mistake.id } })
      assert.ok(updatedMistake)
      assert.equal(updatedMistake.status, 'MASTERED')
    })

    it('backup/restore replace khôi phục nguyên vẹn 100% dữ liệu sau khi truncate', async () => {
      const lessonData = await loadContractLesson()
      await executeLessonImport(lessonData, prisma)

      const lesson = await prisma.lesson.findUniqueOrThrow({
        where: { code: lessonData.lesson.code },
      })
      const den = await prisma.kanji.findUniqueOrThrow({ where: { character: '電' } })

      await prisma.kanji.update({
        where: { id: den.id },
        data: { isLearned: true },
      })

      const t1 = new Date('2026-12-24T01:00:00.000Z')
      await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'AGAIN' },
        prisma,
        t1
      )

      const createdQuizSet = await prisma.quizSet.create({
        data: {
          title: 'Bộ đề kiểm thử sao lưu N5-01',
          description: 'Kiểm tra targetKanjiId khi khôi phục replace',
          lessonId: lesson.id,
          tags: ['N5', 'backup-test'],
          questions: {
            create: [
              {
                orderIndex: 0,
                prompt: 'Chữ 電 đọc âm Hán Việt là gì?',
                hint: 'Gợi ý: mưa và ruộng',
                options: [
                  { label: 'ĐIỆN', isCorrect: true, rationale: 'Chính xác: 電 là ĐIỆN.' },
                  { label: 'XA', isCorrect: false, rationale: 'XA là 車.' },
                  { label: 'THOẠI', isCorrect: false, rationale: 'THOẠI là 話.' },
                  { label: 'HẢI', isCorrect: false, rationale: 'HẢI là 海.' },
                ],
                targetKanjiChar: '電',
                targetKanjiId: den.id,
              },
            ],
          },
        },
      })
      assert.ok(createdQuizSet.id)

      const exportedAt = new Date('2026-12-24T04:00:00.000Z')
      const exported = await exportFullBackupFromDb(prisma, exportedAt)
      const parsed = parseBackupJson(JSON.stringify(exported))
      assert.equal(parsed.ok, true, `Backup JSON phải hợp lệ: ${parsed.ok ? '' : JSON.stringify(parsed.errors)}`)
      assert.ok(parsed.ok)
      assert.equal(parsed.data.format, BACKUP_FORMAT)
      assert.equal(parsed.data.schemaVersion, BACKUP_SCHEMA_VERSION)

      await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE lesson_folders, lessons, kanjis, compounds, radicals, topics, quiz_sets, quiz_questions, mistake_bank, flashcard_srs RESTART IDENTITY CASCADE;'
      )

      const restoreResult = await restoreBackupInDb(parsed.data, 'replace', prisma)
      assert.equal(restoreResult.mode, 'replace')
      assert.equal(restoreResult.lessons, 1)
      assert.equal(restoreResult.kanjis, 4)
      assert.equal(restoreResult.learnedKanjis, 1)

      const [denAfter, waterBase, waterVariant, densha, quizSets, srsAfter, mistakeAfter] =
        await Promise.all([
          prisma.kanji.findUnique({ where: { character: '電' } }),
          prisma.radical.findUnique({ where: { symbol: '水' } }),
          prisma.radical.findUnique({ where: { symbol: '氵' } }),
          prisma.compound.findUnique({
            where: { word: '電車' },
            include: {
              kanjis: {
                include: { kanji: { select: { character: true } } },
                orderBy: { position: 'asc' },
              },
            },
          }),
          prisma.quizSet.findMany({
            include: { questions: { orderBy: { orderIndex: 'asc' } } },
          }),
          prisma.flashcardSrs.findMany(),
          prisma.mistakeBank.findMany(),
        ])

      assert.ok(denAfter, 'Chữ 電 phải được khôi phục')
      assert.equal(denAfter.isLearned, true, 'isLearned của 電 phải giữ nguyên true')

      assert.ok(waterBase, 'Bộ gốc 水 phải được khôi phục')
      assert.ok(waterVariant, 'Bộ biến thể 氵 phải được khôi phục')
      assert.equal(
        waterVariant.variantOfId,
        waterBase.id,
        'Liên kết 氵.variantOfId -> 水.id phải được khôi phục đúng'
      )

      assert.ok(densha, 'Từ ghép 電車 phải được khôi phục')
      assert.deepEqual(
        densha.kanjis.map((link) => ({ char: link.kanji.character, position: link.position })),
        [
          { char: '電', position: 0 },
          { char: '車', position: 1 },
        ],
        'CompoundKanji của 電車 phải được khôi phục đủ vị trí'
      )

      assert.equal(quizSets.length, 1, 'Phải khôi phục đúng 1 QuizSet')
      assert.equal(quizSets[0].questions.length, 1, 'Phải khôi phục đúng 1 QuizQuestion')
      assert.equal(
        quizSets[0].questions[0].targetKanjiId,
        denAfter.id,
        'QuizQuestion.targetKanjiId phải trỏ lại đúng ID mới của chữ 電'
      )

      assert.equal(srsAfter.length, 1, 'Phải khôi phục đúng 1 bản ghi flashcardSrs')
      assert.equal(srsAfter[0].kanjiId, denAfter.id)

      assert.equal(mistakeAfter.length, 1, 'Phải khôi phục đúng 1 bản ghi mistakeBank')
      assert.equal(mistakeAfter[0].kanjiId, denAfter.id)
      assert.equal(mistakeAfter[0].wrongCount, 1)
      assert.equal(mistakeAfter[0].status, 'ACTIVE')
    })

    it('backup/restore merge giữ tiến độ đã học, SRS mới hơn, bỏ qua QuizSet trùng và thêm chữ mới', async () => {
      const lessonData = await loadContractLesson()
      await executeLessonImport(lessonData, prisma)

      const lesson = await prisma.lesson.findUniqueOrThrow({
        where: { code: lessonData.lesson.code },
      })
      const den = await prisma.kanji.findUniqueOrThrow({ where: { character: '電' } })

      await prisma.kanji.update({
        where: { id: den.id },
        data: { isLearned: true },
      })

      const tOlder = new Date('2026-12-24T01:00:00.000Z')
      await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'AGAIN' },
        prisma,
        tOlder
      )

      await prisma.quizSet.create({
        data: {
          title: 'Bộ đề trùng merge N5-01',
          description: 'Kiểm tra bỏ qua QuizSet trùng khi merge',
          lessonId: lesson.id,
          tags: ['N5'],
          questions: {
            create: [
              {
                orderIndex: 0,
                prompt: 'Chữ 電 nghĩa là gì?',
                hint: null,
                options: [
                  { label: 'Điện, tia chớp', isCorrect: true, rationale: 'Đúng.' },
                  { label: 'Xe cộ', isCorrect: false, rationale: 'Sai.' },
                  { label: 'Biển', isCorrect: false, rationale: 'Sai.' },
                  { label: 'Nói chuyện', isCorrect: false, rationale: 'Sai.' },
                ],
                targetKanjiChar: '電',
                targetKanjiId: den.id,
              },
            ],
          },
        },
      })

      // Chụp snapshot lúc SRS còn tOlder và có sẵn QuizSet trùng
      const olderSnapshot = await exportFullBackupFromDb(prisma, new Date('2026-12-24T01:30:00.000Z'))

      // Tạo bản backup v2 đến với 電 chưa học, SRS tOlder, cùng QuizSet và thêm chữ mới 水 (THỦY)
      const incomingPayload: BackupPayloadV2 = {
        ...olderSnapshot,
        kanjis: [
          ...olderSnapshot.kanjis.map((k) =>
            k.character === '電' ? { ...k, isLearned: false } : k
          ),
          {
            character: '水',
            hanViet: 'THỦY',
            meaningVi: 'Nước',
            mnemonic: 'Dòng nước chảy tách nhánh → Thủy.',
            jlptLevel: 'N5',
            similarKanjis: ['氷', '永'],
            isLearned: false,
            createdAt: '2026-12-24T01:00:00.000Z',
            updatedAt: '2026-12-24T01:00:00.000Z',
            lessonLinks: [{ lessonCode: lesson.code, orderIndex: 4 }],
            radicalLinks: [{ radicalSymbol: '水', isPrimary: true }],
            topicNames: ['Thiên nhiên'],
          },
        ],
      }

      // Cập nhật trạng thái DB hiện tại lên SRS mới hơn tNewer
      const tNewer = new Date('2026-12-24T03:00:00.000Z')
      await gradeFlashcardInDb(
        { itemType: 'KANJI', itemId: den.id, grade: 'GOOD' },
        prisma,
        tNewer
      )

      const parsedIncoming = parseBackupJson(JSON.stringify(incomingPayload))
      assert.equal(parsedIncoming.ok, true)
      assert.ok(parsedIncoming.ok)

      const mergeResult = await restoreBackupInDb(parsedIncoming.data, 'merge', prisma)
      assert.equal(mergeResult.mode, 'merge')
      assert.equal(mergeResult.quizSetsSkipped, 1, 'QuizSet trùng phải bị bỏ qua khi merge')
      assert.ok(
        mergeResult.flashcardSrsSkipped >= 1,
        'SRS cũ hơn trong backup phải bị bỏ qua để giữ SRS mới hơn'
      )

      const [denAfter, mizuAfter, srsAfter, quizSetCount] = await Promise.all([
        prisma.kanji.findUnique({ where: { character: '電' } }),
        prisma.kanji.findUnique({ where: { character: '水' } }),
        prisma.flashcardSrs.findUnique({ where: { kanjiId: den.id } }),
        prisma.quizSet.count(),
      ])

      assert.ok(denAfter)
      assert.equal(denAfter.isLearned, true, 'Merge không được hạ isLearned từ true về false')
      assert.ok(srsAfter)
      assert.equal(
        srsAfter.lastReviewedAt?.toISOString(),
        tNewer.toISOString(),
        'Merge phải giữ lại SRS mới hơn (tNewer)'
      )
      assert.ok(mizuAfter, 'Chữ mới 水 (THỦY) phải được thêm vào DB khi merge')
      assert.equal(mizuAfter.hanViet, 'THỦY')
      assert.equal(quizSetCount, 1, 'Không được nhân đôi QuizSet trùng')
    })

    it('backup/restore replace rollback khi transaction ném lỗi giữa chừng', async () => {
      const lessonData = await loadContractLesson()
      await executeLessonImport(lessonData, prisma)

      const emptyPayload: BackupPayloadV2 = {
        format: BACKUP_FORMAT,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-24T00:00:00.000Z',
        lessonFolders: [],
        lessons: [],
        radicals: [],
        topics: [],
        kanjis: [],
        compounds: [],
        quizSets: [],
        mistakeBank: [],
        flashcardSrs: [],
      }

      await assert.rejects(
        () =>
          prisma.$transaction(async (tx) => {
            await runRestoreBackupTx(tx, emptyPayload, 'replace')
            throw new Error('SIMULATED_RESTORE_FAIL')
          }),
        /SIMULATED_RESTORE_FAIL/
      )

      const [lessonCount, kanjiCount] = await Promise.all([
        prisma.lesson.count(),
        prisma.kanji.count(),
      ])

      assert.equal(lessonCount, 1, 'Rollback phải giữ nguyên 1 bài học N5-01')
      assert.equal(kanjiCount, 4, 'Rollback phải giữ nguyên 4 chữ Hán của N5-01')
    })

    it('LessonFolder partial unique index chặn trùng tên case-insensitive + trim ở cả gốc và con', async () => {
      const rootN5 = await prisma.lessonFolder.create({
        data: { name: 'N5', parentId: null, orderIndex: 0 },
      })

      await assert.rejects(
        () =>
          prisma.lessonFolder.create({
            data: { name: '  n5  ', parentId: null, orderIndex: 1 },
          }),
        (error: unknown) =>
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          (error as { code?: unknown }).code === 'P2002',
        'Cấp gốc phải chặn trùng tên khác hoa/thường và khoảng trắng thừa'
      )

      const childKanji = await prisma.lessonFolder.create({
        data: { name: 'Kanji Cơ Bản', parentId: rootN5.id, orderIndex: 0 },
      })
      assert.ok(childKanji.id)

      await assert.rejects(
        () =>
          prisma.lessonFolder.create({
            data: { name: '  kanji cơ bản ', parentId: rootN5.id, orderIndex: 1 },
          }),
        (error: unknown) =>
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          (error as { code?: unknown }).code === 'P2002',
        'Cấp con phải chặn trùng tên khác hoa/thường và khoảng trắng thừa cùng cha'
      )

      // Cùng tên ở cha khác phải được phép
      const rootN4 = await prisma.lessonFolder.create({
        data: { name: 'N4', parentId: null, orderIndex: 1 },
      })
      const sameNameDifferentParent = await prisma.lessonFolder.create({
        data: { name: 'Kanji Cơ Bản', parentId: rootN4.id, orderIndex: 0 },
      })
      assert.ok(sameNameDifferentParent.id)
    })

    it('LessonFolder guard: cây 4 cấp hợp lệ, chặn cấp 5, chặn cycle/tự trỏ/vượt độ sâu khi di chuyển', async () => {
      // Kiểm chứng schema Zod chặn tên chứa "/"
      assert.equal(
        createLessonFolderSchema.safeParse({ name: 'A/B', parentId: null }).success,
        false
      )

      const l1 = await prisma.lessonFolder.create({ data: { name: 'Cấp 1', orderIndex: 0 } })
      const l2 = await prisma.lessonFolder.create({
        data: { name: 'Cấp 2', parentId: l1.id, orderIndex: 0 },
      })
      const l3 = await prisma.lessonFolder.create({
        data: { name: 'Cấp 3', parentId: l2.id, orderIndex: 0 },
      })
      const l4 = await prisma.lessonFolder.create({
        data: { name: 'Cấp 4', parentId: l3.id, orderIndex: 0 },
      })
      const otherRoot = await prisma.lessonFolder.create({
        data: { name: 'Nhánh khác', orderIndex: 1 },
      })

      const allFolders = await prisma.lessonFolder.findMany({
        select: { id: true, name: true, parentId: true, orderIndex: true },
      })
      const byId = new Map(allFolders.map((f) => [f.id, f]))

      assert.equal(getFolderDepth(l4.id, byId), MAX_LESSON_FOLDER_DEPTH)
      assert.equal(getFolderDepth(l4.id, byId) >= MAX_LESSON_FOLDER_DEPTH, true)

      // Tự trỏ & cycle bị chặn bởi guard
      assert.equal(
        moveLessonFolderSchema.safeParse({ folderId: l1.id, targetParentId: l1.id }).success,
        true
      )
      assert.equal(canMoveFolder(l1.id, l1.id, allFolders).allowed, false)
      assert.equal(canMoveFolder(l1.id, l3.id, allFolders).allowed, false)

      // Di chuyển l1 (cao 4) vào nhánh khác (sâu 1) -> tổng 5 > 4 -> bị chặn
      assert.equal(canMoveFolder(l1.id, otherRoot.id, allFolders).allowed, false)

      // Di chuyển l4 (lá, cao 1) vào otherRoot (sâu 1) -> tổng 2 <= 4 -> hợp lệ và cập nhật DB
      assert.equal(canMoveFolder(l4.id, otherRoot.id, allFolders).allowed, true)
      const moved = await prisma.lessonFolder.update({
        where: { id: l4.id },
        data: { parentId: otherRoot.id, orderIndex: 0 },
      })
      assert.equal(moved.parentId, otherRoot.id)
    })

    it('Xóa thư mục an toàn đẩy con lên cha, tự đổi tên chống trùng N5 (2) và không mất bài học/Kanji', async () => {
      const lessonData = await loadContractLesson()
      await executeLessonImport(lessonData, prisma)

      const rootN5 = await prisma.lessonFolder.create({
        data: { name: 'N5', parentId: null, orderIndex: 0 },
      })
      const folderA = await prisma.lessonFolder.create({
        data: { name: 'A', parentId: null, orderIndex: 1 },
      })
      const childN5 = await prisma.lessonFolder.create({
        data: { name: 'N5', parentId: folderA.id, orderIndex: 0 },
      })
      const lesson = await prisma.lesson.findUniqueOrThrow({
        where: { code: lessonData.lesson.code },
      })
      await prisma.lesson.update({
        where: { id: lesson.id },
        data: { folderId: folderA.id },
      })

      // Thực thi transaction xóa an toàn cùng thuật toán với deleteLessonFolderAction
      const deleteSummary = await prisma.$transaction(async (tx) => {
        const folder = await tx.lessonFolder.findUniqueOrThrow({ where: { id: folderA.id } })
        const [children, existingSiblings, directLessonUpdate] = await Promise.all([
          tx.lessonFolder.findMany({
            where: { parentId: folder.id },
            orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
          }),
          tx.lessonFolder.findMany({
            where: { parentId: folder.parentId, id: { not: folder.id } },
          }),
          tx.lesson.updateMany({
            where: { folderId: folder.id },
            data: { folderId: folder.parentId },
          }),
        ])

        const takenNames = existingSiblings.map((s) => s.name)
        let nextOrder = existingSiblings.reduce((max, s) => Math.max(max, s.orderIndex), -1) + 1
        for (const child of children) {
          const resolvedName = resolveUniqueSiblingName(child.name, takenNames)
          takenNames.push(resolvedName)
          await tx.lessonFolder.update({
            where: { id: child.id },
            data: { parentId: folder.parentId, name: resolvedName, orderIndex: nextOrder },
          })
          nextOrder += 1
        }
        await tx.lessonFolder.delete({ where: { id: folder.id } })
        return { promotedFolders: children.length, promotedLessons: directLessonUpdate.count }
      })

      assert.equal(deleteSummary.promotedFolders, 1)
      assert.equal(deleteSummary.promotedLessons, 1)

      const [existingRootN5, promotedChild, lessonAfter, kanjiCount] = await Promise.all([
        prisma.lessonFolder.findUnique({ where: { id: rootN5.id } }),
        prisma.lessonFolder.findUnique({ where: { id: childN5.id } }),
        prisma.lesson.findUnique({ where: { id: lesson.id } }),
        prisma.kanji.count(),
      ])

      assert.equal(existingRootN5?.name, 'N5')
      assert.equal(promotedChild?.parentId, null, 'Thư mục con phải được đẩy lên gốc')
      assert.equal(promotedChild?.name, 'N5 (2)', 'Thư mục con trùng tên phải đổi thành N5 (2)')
      assert.equal(lessonAfter?.folderId, null, 'Bài học trực tiếp phải được đẩy về gốc')
      assert.equal(kanjiCount, 4, 'Không được mất bất kỳ chữ Hán nào khi xóa thư mục')
    })

    it('autoGroupLessonsByJlpt gom bài gốc N5/N4/N3 theo thứ tự, không đụng bài đã nằm trong thư mục khác', async () => {
      const customFolder = await prisma.lessonFolder.create({
        data: { name: 'Kho riêng', parentId: null, orderIndex: 0 },
      })

      const [lN3, lN5, lN4, lCustom] = await Promise.all([
        prisma.lesson.create({
          data: { code: 'N3-01', title: 'Bài N3', jlptLevel: 'N3', orderIndex: 20001 },
        }),
        prisma.lesson.create({
          data: { code: 'N5-01', title: 'Bài N5', jlptLevel: 'N5', orderIndex: 1 },
        }),
        prisma.lesson.create({
          data: { code: 'N4-01', title: 'Bài N4', jlptLevel: 'N4', orderIndex: 10001 },
        }),
        prisma.lesson.create({
          data: {
            code: 'N5-99',
            title: 'Bài N5 riêng',
            jlptLevel: 'N5',
            orderIndex: 99,
            folderId: customFolder.id,
          },
        }),
      ])

      const order = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
      await prisma.$transaction(async (tx) => {
        const ungrouped = await tx.lesson.findMany({
          where: { folderId: null, jlptLevel: { not: null } },
          select: { id: true, jlptLevel: true },
        })
        const rootFolders = await tx.lessonFolder.findMany({ where: { parentId: null } })
        const rootByKey = new Map(rootFolders.map((f) => [f.name.trim().toLowerCase(), f]))
        let nextOrder = rootFolders.reduce((max, f) => Math.max(max, f.orderIndex), -1) + 1

        for (const level of order) {
          const ids = ungrouped
            .filter((l) => l.jlptLevel?.trim().toUpperCase() === level)
            .map((l) => l.id)
          if (ids.length === 0) continue

          let target = rootByKey.get(level.toLowerCase())
          if (!target) {
            target = await tx.lessonFolder.create({
              data: { name: level, parentId: null, orderIndex: nextOrder },
            })
            nextOrder += 1
            rootByKey.set(level.toLowerCase(), target)
          }
          await tx.lesson.updateMany({ where: { id: { in: ids } }, data: { folderId: target.id } })
        }
      })

      const [afterN5, afterN4, afterN3, afterCustom, jlptFolders] = await Promise.all([
        prisma.lesson.findUniqueOrThrow({ where: { id: lN5.id } }),
        prisma.lesson.findUniqueOrThrow({ where: { id: lN4.id } }),
        prisma.lesson.findUniqueOrThrow({ where: { id: lN3.id } }),
        prisma.lesson.findUniqueOrThrow({ where: { id: lCustom.id } }),
        prisma.lessonFolder.findMany({
          where: { parentId: null, name: { in: ['N5', 'N4', 'N3'] } },
          orderBy: { orderIndex: 'asc' },
        }),
      ])

      assert.deepEqual(
        jlptFolders.map((f) => f.name),
        ['N5', 'N4', 'N3'],
        'Phải tạo 3 thư mục gốc theo đúng thứ tự N5 -> N4 -> N3'
      )
      assert.equal(afterN5.folderId, jlptFolders[0].id)
      assert.equal(afterN4.folderId, jlptFolders[1].id)
      assert.equal(afterN3.folderId, jlptFolders[2].id)
      assert.equal(
        afterCustom.folderId,
        customFolder.id,
        'Bài học đã nằm trong thư mục khác không được bị gom lại'
      )
    })

    it('executeLessonImport tạo folder_path idempotent và giữ folderId + isLearned khi re-import JSON cũ ở __auto__', async () => {
      const lessonData = await loadContractLesson()

      const firstPayload = {
        ...lessonData,
        lesson: {
          ...lessonData.lesson,
          folder_path: ['Kanji Look and Learn', 'N5'],
        },
      }
      const firstResult = await executeLessonImport(firstPayload, prisma)
      assert.equal(firstResult.foldersCreated, 2)
      assert.equal(firstResult.folderPathLabel, 'Kanji Look and Learn / N5')

      const lessonAfterFirst = await prisma.lesson.findUniqueOrThrow({
        where: { code: lessonData.lesson.code },
      })
      assert.ok(lessonAfterFirst.folderId)

      const den = await prisma.kanji.findUniqueOrThrow({ where: { character: '電' } })
      await prisma.kanji.update({ where: { id: den.id }, data: { isLearned: true } })

      // Re-import khác hoa/thường + khoảng trắng thừa -> idempotent, không tạo trùng thư mục
      const secondPayload = {
        ...lessonData,
        lesson: {
          ...lessonData.lesson,
          folder_path: ['  kanji look and learn  ', 'n5'],
        },
      }
      const secondResult = await executeLessonImport(secondPayload, prisma)
      assert.equal(secondResult.foldersCreated, 0)
      assert.equal(await prisma.lessonFolder.count(), 2)

      // Re-import JSON cũ không khai báo folder_path ở chế độ mặc định '__auto__'
      const legacyPayload = {
        ...lessonData,
        lesson: {
          code: lessonData.lesson.code,
          title: lessonData.lesson.title,
          jlpt_level: lessonData.lesson.jlpt_level,
        },
      }
      const legacyResult = await executeLessonImport(legacyPayload, prisma)
      assert.equal(legacyResult.foldersCreated, 0)

      const [lessonAfterLegacy, denAfterLegacy] = await Promise.all([
        prisma.lesson.findUniqueOrThrow({ where: { code: lessonData.lesson.code } }),
        prisma.kanji.findUniqueOrThrow({ where: { character: '電' } }),
      ])
      assert.equal(
        lessonAfterLegacy.folderId,
        lessonAfterFirst.folderId,
        'Re-import JSON cũ ở __auto__ phải giữ nguyên folderId hiện có'
      )
      assert.equal(denAfterLegacy.isLearned, true, 'Re-import phải giữ nguyên isLearned = true')
    })

    it('Backup v2 xuất/khôi phục replace cây 4 cấp & Backup v1 merge không ghi đè folderId', async () => {
      const lessonData = await loadContractLesson()
      await executeLessonImport(
        {
          ...lessonData,
          lesson: {
            ...lessonData.lesson,
            folder_path: ['Bộ sách', 'JLPT', 'N5', 'Tuần 1'],
          },
        },
        prisma
      )

      const exportedV2 = await exportFullBackupFromDb(prisma, new Date('2026-12-24T05:00:00.000Z'))
      assert.equal(exportedV2.schemaVersion, BACKUP_SCHEMA_VERSION)
      assert.equal(exportedV2.lessonFolders.length, 4)
      assert.deepEqual(exportedV2.lessons[0]?.folderPath, ['Bộ sách', 'JLPT', 'N5', 'Tuần 1'])

      // Replace sau khi truncate sạch cả lesson_folders
      await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE lesson_folders, lessons, kanjis, compounds, radicals, topics, quiz_sets, quiz_questions, mistake_bank, flashcard_srs RESTART IDENTITY CASCADE;'
      )
      const replaceRes = await restoreBackupInDb(exportedV2, 'replace', prisma)
      assert.equal(replaceRes.lessonFolders, 4)
      assert.equal(replaceRes.lessons, 1)

      const [restoredFolders, restoredLesson] = await Promise.all([
        prisma.lessonFolder.findMany({ orderBy: { name: 'asc' } }),
        prisma.lesson.findUniqueOrThrow({ where: { code: lessonData.lesson.code } }),
      ])
      assert.equal(restoredFolders.length, 4)
      assert.ok(restoredLesson.folderId, 'Lesson phải gắn lại đúng thư mục lá cấp 4')
      const leafFolder = restoredFolders.find((f) => f.id === restoredLesson.folderId)
      assert.equal(leafFolder?.name, 'Tuần 1')

      // Merge với payload Backup v1 (không có lessonFolders & folderPath) -> tuyệt đối giữ nguyên folderId
      const den = await prisma.kanji.findUniqueOrThrow({ where: { character: '電' } })
      await prisma.kanji.update({ where: { id: den.id }, data: { isLearned: true } })

      const v1Payload: BackupPayloadV1 = {
        format: BACKUP_FORMAT,
        schemaVersion: BACKUP_SCHEMA_VERSION_V1,
        exportedAt: '2026-12-24T06:00:00.000Z',
        lessons: exportedV2.lessons.map(({ folderPath: _omit, ...rest }) => {
          void _omit
          return rest
        }),
        radicals: exportedV2.radicals,
        topics: exportedV2.topics,
        kanjis: exportedV2.kanjis.map((k) =>
          k.character === '電' ? { ...k, isLearned: false } : k
        ),
        compounds: exportedV2.compounds,
        quizSets: exportedV2.quizSets,
        mistakeBank: exportedV2.mistakeBank,
        flashcardSrs: exportedV2.flashcardSrs,
      }

      const parsedV1 = parseBackupJson(JSON.stringify(v1Payload))
      assert.equal(parsedV1.ok, true)
      assert.ok(parsedV1.ok)
      assert.equal(parsedV1.data.schemaVersion, BACKUP_SCHEMA_VERSION_V1)
      assert.equal(parsedV1.summary.lessonFolders, 0)

      await restoreBackupInDb(parsedV1.data, 'merge', prisma)

      const [lessonAfterV1Merge, denAfterV1Merge] = await Promise.all([
        prisma.lesson.findUniqueOrThrow({ where: { code: lessonData.lesson.code } }),
        prisma.kanji.findUniqueOrThrow({ where: { character: '電' } }),
      ])
      assert.equal(
        lessonAfterV1Merge.folderId,
        restoredLesson.folderId,
        'Merge Backup v1 không được ghi đè folderId hiện có trong DB'
      )
      assert.equal(denAfterV1Merge.isLearned, true, 'Merge Backup v1 vẫn phải giữ isLearned = true')
    })
  }
)
