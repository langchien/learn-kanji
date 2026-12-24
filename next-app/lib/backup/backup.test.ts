import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  BACKUP_SCHEMA_VERSION_V1,
  parseBackupJson,
  restoreRequestSchema,
  summarizeBackupPayload,
  type BackupPayloadV1,
  type BackupPayloadV2,
} from '@/lib/backup/schema'

function makeValidBackupPayloadV1(): BackupPayloadV1 {
  const ts = '2026-12-24T10:00:00.000Z'
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION_V1,
    exportedAt: ts,
    lessons: [
      {
        code: 'N5-01',
        title: 'Bài 1: Thiên nhiên',
        jlptLevel: 'N5',
        orderIndex: 1,
        createdAt: ts,
        updatedAt: ts,
      },
    ],
    radicals: [
      {
        symbol: '水',
        nameVi: 'Thủy',
        meaningVi: 'Nước',
        variantOfSymbol: null,
      },
      {
        symbol: '氵',
        nameVi: 'Thủy',
        meaningVi: 'Nước (biến thể)',
        variantOfSymbol: '水',
      },
    ],
    topics: [{ name: 'Thiên nhiên' }],
    kanjis: [
      {
        character: '海',
        hanViet: 'HẢI',
        meaningVi: 'Biển',
        mnemonic: 'Nước (氵) mỗi ngày (毎) tạo thành biển.',
        jlptLevel: 'N5',
        similarKanjis: ['梅', '毎'],
        isLearned: true,
        createdAt: ts,
        updatedAt: ts,
        lessonLinks: [{ lessonCode: 'N5-01', orderIndex: 0 }],
        radicalLinks: [{ radicalSymbol: '氵', isPrimary: true }],
        topicNames: ['Thiên nhiên'],
      },
      {
        character: '電',
        hanViet: 'ĐIỆN',
        meaningVi: 'Điện, tia chớp',
        mnemonic: 'Mưa rơi kèm tia chớp là điện.',
        jlptLevel: 'N5',
        similarKanjis: ['雷'],
        isLearned: false,
        createdAt: ts,
        updatedAt: ts,
        lessonLinks: [{ lessonCode: 'N5-01', orderIndex: 1 }],
        radicalLinks: [],
        topicNames: ['Thiên nhiên'],
      },
    ],
    compounds: [
      {
        word: '電車',
        hanViet: 'Điện xa',
        meaningVi: 'Tàu điện',
        note: 'Xe chạy bằng điện',
        createdAt: ts,
        updatedAt: ts,
        kanjiLinks: [{ kanjiCharacter: '電', position: 0 }],
      },
    ],
    quizSets: [
      {
        title: 'Ôn tập Bài 1',
        description: 'Bộ câu hỏi mẫu',
        lessonCode: 'N5-01',
        tags: ['N5', 'Thiên nhiên'],
        createdAt: ts,
        updatedAt: ts,
        questions: [
          {
            orderIndex: 0,
            prompt: 'Chữ 海 có nghĩa là gì?',
            hint: 'Liên quan tới nước (氵)',
            options: [
              { label: 'Biển', isCorrect: true, rationale: 'Chính xác, 海 nghĩa là biển.' },
              { label: 'Núi', isCorrect: false, rationale: 'Núi là 山.' },
              { label: 'Sông', isCorrect: false, rationale: 'Sông là 川.' },
              { label: 'Mưa', isCorrect: false, rationale: 'Mưa là 雨.' },
            ],
            targetKanjiChar: '海',
            targetCompoundWord: null,
            createdAt: ts,
          },
        ],
      },
    ],
    mistakeBank: [
      {
        itemType: 'KANJI',
        kanjiCharacter: '電',
        compoundWord: null,
        wrongCount: 2,
        lastWrongAt: ts,
        status: 'ACTIVE',
      },
      {
        itemType: 'COMPOUND',
        kanjiCharacter: null,
        compoundWord: '電車',
        wrongCount: 1,
        lastWrongAt: ts,
        status: 'MASTERED',
      },
    ],
    flashcardSrs: [
      {
        itemType: 'KANJI',
        kanjiCharacter: '海',
        compoundWord: null,
        ease: 2.5,
        intervalDays: 6,
        repetitions: 2,
        lapses: 0,
        dueAt: '2026-12-30T10:00:00.000Z',
        lastReviewedAt: ts,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        itemType: 'COMPOUND',
        kanjiCharacter: null,
        compoundWord: '電車',
        ease: 1.3,
        intervalDays: 0,
        repetitions: 0,
        lapses: 1,
        dueAt: ts,
        lastReviewedAt: null,
        createdAt: ts,
        updatedAt: ts,
      },
    ],
  }
}

function makeValidBackupPayload(): BackupPayloadV2 {
  const ts = '2026-12-24T10:00:00.000Z'
  const base = makeValidBackupPayloadV1()
  return {
    ...base,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    lessonFolders: [
      {
        path: ['Kanji Look and Learn'],
        orderIndex: 0,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        path: ['Kanji Look and Learn', 'N5'],
        orderIndex: 0,
        createdAt: ts,
        updatedAt: ts,
      },
    ],
    lessons: base.lessons.map((lesson) => ({
      ...lesson,
      folderPath: ['Kanji Look and Learn', 'N5'],
    })),
  }
}

describe('backup schema', () => {
  it('chấp nhận payload v2 hợp lệ đầy đủ và tóm tắt đúng 11 chỉ số', () => {
    const payload = makeValidBackupPayload()
    const result = parseBackupJson(JSON.stringify(payload))

    assert.equal(result.ok, true)
    if (!result.ok) return

    assert.equal(result.data.schemaVersion, 2)
    assert.deepEqual(result.summary, {
      lessonFolders: 2,
      lessons: 1,
      radicals: 2,
      topics: 1,
      kanjis: 2,
      learnedKanjis: 1,
      compounds: 1,
      quizSets: 1,
      quizQuestions: 1,
      flashcardSrs: 2,
      mistakeBank: 2,
    })
    assert.deepEqual(summarizeBackupPayload(result.data), result.summary)
  })

  it('tương thích ngược: chấp nhận payload v1 hợp lệ với lessonFolders = 0', () => {
    const payload = makeValidBackupPayloadV1()
    const result = parseBackupJson(JSON.stringify(payload))

    assert.equal(result.ok, true)
    if (!result.ok) return

    assert.equal(result.data.schemaVersion, 1)
    assert.equal(result.summary.lessonFolders, 0)
    assert.equal(result.summary.lessons, 1)
  })

  it('từ chối v2 có lessonFolders vượt quá 4 cấp hoặc tên thư mục rỗng', () => {
    const payload = makeValidBackupPayload()
    payload.lessonFolders[0].path = ['A', 'B', 'C', 'D', 'E']
    payload.lessons[0].folderPath = ['N5', '   ']

    const result = parseBackupJson(JSON.stringify(payload))
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.ok(result.errors.some((e) => e.path.startsWith('lessonFolders[0].path')))
    assert.ok(result.errors.some((e) => e.path.startsWith('lessons[0].folderPath')))
  })

  it('từ chối chuỗi rỗng hoặc chỉ chứa khoảng trắng', () => {
    const result = parseBackupJson('   \n\t  ')
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.equal(result.errors[0]?.path, 'json')
  })

  it('từ chối chuỗi JSON sai cú pháp', () => {
    const result = parseBackupJson('{invalid json')
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.equal(result.errors[0]?.path, 'json')
    assert.match(result.errors[0]?.message ?? '', /JSON/)
  })

  it('từ chối sai format', () => {
    const payload = { ...makeValidBackupPayload(), format: 'wrong-format' }
    const result = parseBackupJson(JSON.stringify(payload))
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.ok(result.errors.some((e) => e.path === 'format'))
  })

  it('từ chối sai schemaVersion', () => {
    const payload = { ...makeValidBackupPayload(), schemaVersion: 3 }
    const result = parseBackupJson(JSON.stringify(payload))
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.ok(result.errors.some((e) => e.path === 'schemaVersion'))
  })

  it('từ chối ngày ISO không hợp lệ', () => {
    const payload = makeValidBackupPayload()
    payload.exportedAt = 'not-a-date'
    payload.lessons[0].createdAt = '2026-02-30T10:00:00.000Z'
    const result = parseBackupJson(JSON.stringify(payload))
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.ok(result.errors.some((e) => e.path === 'exportedAt'))
    assert.ok(result.errors.some((e) => e.path === 'lessons[0].createdAt'))
  })

  it('từ chối ease nhỏ hơn 1.3 trong flashcardSrs', () => {
    const payload = makeValidBackupPayload()
    payload.flashcardSrs[0].ease = 1.29
    const result = parseBackupJson(JSON.stringify(payload))
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.ok(result.errors.some((e) => e.path === 'flashcardSrs[0].ease'))
  })

  it('từ chối itemType lệch trường ở mistakeBank và flashcardSrs', () => {
    const payload = makeValidBackupPayload()
    payload.mistakeBank[0] = {
      ...payload.mistakeBank[0],
      itemType: 'KANJI',
      kanjiCharacter: null,
      compoundWord: '電車',
    }
    payload.flashcardSrs[1] = {
      ...payload.flashcardSrs[1],
      itemType: 'COMPOUND',
      kanjiCharacter: '海',
      compoundWord: '   ',
    }

    const result = parseBackupJson(JSON.stringify(payload))
    assert.equal(result.ok, false)
    if (result.ok) return
    assert.ok(result.errors.some((e) => e.path === 'mistakeBank[0].kanjiCharacter'))
    assert.ok(result.errors.some((e) => e.path === 'mistakeBank[0].compoundWord'))
    assert.ok(result.errors.some((e) => e.path === 'flashcardSrs[1].compoundWord'))
    assert.ok(result.errors.some((e) => e.path === 'flashcardSrs[1].kanjiCharacter'))
  })

  it('từ chối câu hỏi quiz sai số lượng phương án hoặc sai số đáp án đúng', () => {
    const payload = makeValidBackupPayload()
    payload.quizSets[0].questions[0].options = payload.quizSets[0].questions[0].options.slice(0, 3)

    const wrongLenResult = parseBackupJson(JSON.stringify(payload))
    assert.equal(wrongLenResult.ok, false)
    if (!wrongLenResult.ok) {
      assert.ok(wrongLenResult.errors.some((e) => e.path === 'quizSets[0].questions[0].options'))
    }

    const twoCorrect = makeValidBackupPayload()
    twoCorrect.quizSets[0].questions[0].options[1].isCorrect = true
    const twoCorrectResult = parseBackupJson(JSON.stringify(twoCorrect))
    assert.equal(twoCorrectResult.ok, false)
    if (!twoCorrectResult.ok) {
      assert.ok(twoCorrectResult.errors.some((e) => e.path === 'quizSets[0].questions[0].options'))
    }

    const zeroCorrect = makeValidBackupPayload()
    zeroCorrect.quizSets[0].questions[0].options[0].isCorrect = false
    const zeroCorrectResult = parseBackupJson(JSON.stringify(zeroCorrect))
    assert.equal(zeroCorrectResult.ok, false)
    if (!zeroCorrectResult.ok) {
      assert.ok(zeroCorrectResult.errors.some((e) => e.path === 'quizSets[0].questions[0].options'))
    }
  })

  it('validate restoreRequestSchema cho mode replace/merge (cả v1 và v2) và từ chối mode lạ', () => {
    const backupV2 = makeValidBackupPayload()
    const backupV1 = makeValidBackupPayloadV1()
    assert.equal(
      restoreRequestSchema.safeParse({ mode: 'replace', backup: backupV2 }).success,
      true
    )
    assert.equal(restoreRequestSchema.safeParse({ mode: 'merge', backup: backupV2 }).success, true)
    assert.equal(restoreRequestSchema.safeParse({ mode: 'merge', backup: backupV1 }).success, true)
    assert.equal(
      restoreRequestSchema.safeParse({ mode: 'append', backup: backupV2 }).success,
      false
    )
  })
})
