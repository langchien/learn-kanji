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
  }
)
