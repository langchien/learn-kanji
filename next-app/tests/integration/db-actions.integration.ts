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
  parseBackupJson,
  type BackupPayloadV1,
} from '@/lib/backup/schema'
import {
  exportFullBackupFromDb,
  restoreBackupInDb,
  runRestoreBackupTx,
} from '@/lib/backup/service'
import { gradeFlashcardInDb, undoFlashcardGradeInDb } from '@/lib/flashcard/service'
import { validateLessonImport } from '@/lib/import/lesson-schema'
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
        'TRUNCATE TABLE lessons, kanjis, compounds, radicals, topics, quiz_sets, quiz_questions, mistake_bank, flashcard_srs RESTART IDENTITY CASCADE;'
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
        'TRUNCATE TABLE lessons, kanjis, compounds, radicals, topics, quiz_sets, quiz_questions, mistake_bank, flashcard_srs RESTART IDENTITY CASCADE;'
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

      // Tạo bản backup đến với 電 chưa học, SRS tOlder, cùng QuizSet và thêm chữ mới 水 (THỦY)
      const incomingPayload: BackupPayloadV1 = {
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

      const emptyPayload: BackupPayloadV1 = {
        format: BACKUP_FORMAT,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-24T00:00:00.000Z',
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
  }
)
