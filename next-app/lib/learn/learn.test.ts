import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const { extractSvgRootMarkup } = (await import(
  new URL('../kanjivg/svg-parser.ts', import.meta.url).href
)) as typeof import('../kanjivg/svg-parser')
const { buildRadicalGroup } = (await import(
  new URL('./radical-group.ts', import.meta.url).href
)) as typeof import('./radical-group')
const { parseSimilarKanjisInput, validateCompoundInlineEdit, validateKanjiInlineEdit } =
  (await import(
    new URL('./inline-edit-schema.ts', import.meta.url).href
  )) as typeof import('./inline-edit-schema')
const { dedupeNonEmptyKanjiIds, getBulkLearnedActionState } = (await import(
  new URL('./bulk-learned.ts', import.meta.url).href
)) as typeof import('./bulk-learned')

test('extractSvgRootMarkup strips XML declaration and DOCTYPE DTD block from KanjiVG SVG', () => {
  const svgPath = path.resolve(process.cwd(), 'public', 'kanjivg', '096fb.svg')
  const raw = readFileSync(svgPath, 'utf8')
  const stripped = extractSvgRootMarkup(raw)

  assert.ok(stripped !== null, 'Expected extracted SVG markup')
  assert.ok(stripped.startsWith('<svg'), 'Must start directly with <svg')
  assert.ok(stripped.endsWith('</svg>'), 'Must end with </svg>')
  assert.equal(stripped.includes('<!DOCTYPE'), false)
  assert.equal(stripped.includes('<!ATTLIST'), false)
  assert.equal(stripped.includes('<?xml'), false)
  assert.ok(stripped.includes('kvg:StrokePaths_096fb'))
  assert.ok(stripped.includes('kvg:StrokeNumbers_096fb'))
})

test('extractSvgRootMarkup returns null for non-SVG input', () => {
  assert.equal(extractSvgRootMarkup('<html><body>Not SVG</body></html>'), null)
})

test('buildRadicalGroup merges direct and variant radical kanjis without duplicates', () => {
  const kanjisById = {
    k1: { id: 'k1', isLearned: true },
    k2: { id: 'k2', isLearned: false },
    k3: { id: 'k3', isLearned: true },
  }

  const group = buildRadicalGroup(
    {
      id: 'rad-water',
      symbol: '水',
      nameVi: 'Thủy',
      meaningVi: 'Nước',
      kanjis: [{ kanjiId: 'k1' }, { kanjiId: 'k2' }],
      variants: [
        {
          id: 'rad-water-var',
          symbol: '氵',
          nameVi: 'Thủy',
          meaningVi: 'Nước',
          kanjis: [{ kanjiId: 'k2' }, { kanjiId: 'k3' }],
        },
      ],
    },
    kanjisById
  )

  assert.deepEqual(group.kanjiIds, ['k1', 'k2', 'k3'])
  assert.equal(group.totalCount, 3)
  assert.equal(group.learnedCount, 2)
  assert.deepEqual(
    group.variants.map((v) => v.symbol),
    ['氵']
  )
})

test('validateKanjiInlineEdit trims strings, uppercases hanViet, deduplicates similarKanjis and removes self', () => {
  const result = validateKanjiInlineEdit({
    kanjiId: ' kanji-1 ',
    character: '電',
    hanViet: '  điện ',
    meaningVi: '  Điện, tia chớp  ',
    mnemonic: '  Trời mưa (雨) đánh xuống ruộng (田) phát ra điện.  ',
    similarKanjisInput: ' 雷, 雪 雲\n雷、電，𠮷 ',
  })

  assert.equal(result.ok, true)
  if (result.ok) {
    assert.deepEqual(result.data, {
      kanjiId: 'kanji-1',
      hanViet: 'ĐIỆN',
      meaningVi: 'Điện, tia chớp',
      mnemonic: 'Trời mưa (雨) đánh xuống ruộng (田) phát ra điện.',
      similarKanjis: ['雷', '雪', '雲', '𠮷'],
    })
  }
})

test('validateKanjiInlineEdit accepts array similarKanjisInput and empty input', () => {
  const fromArray = validateKanjiInlineEdit({
    kanjiId: 'k1',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện',
    mnemonic: 'Chiết tự chữ Điện',
    similarKanjisInput: [' 雷 ', '電', '雪', '雷'],
  })

  assert.equal(fromArray.ok, true)
  if (fromArray.ok) {
    assert.deepEqual(fromArray.data.similarKanjis, ['雷', '雪'])
  }

  const emptySimilar = validateKanjiInlineEdit({
    kanjiId: 'k1',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện',
    mnemonic: 'Chiết tự chữ Điện',
    similarKanjisInput: '   ',
  })

  assert.equal(emptySimilar.ok, true)
  if (emptySimilar.ok) {
    assert.deepEqual(emptySimilar.data.similarKanjis, [])
  }
})

test('validateKanjiInlineEdit rejects empty required fields', () => {
  const result = validateKanjiInlineEdit({
    kanjiId: ' ',
    character: '電',
    hanViet: '   ',
    meaningVi: '',
    mnemonic: ' \n ',
    similarKanjisInput: '',
  })

  assert.equal(result.ok, false)
  if (!result.ok) {
    assert.ok(result.fieldErrors.kanjiId)
    assert.ok(result.fieldErrors.hanViet)
    assert.ok(result.fieldErrors.meaningVi)
    assert.ok(result.fieldErrors.mnemonic)
  }
})

test('validateKanjiInlineEdit rejects Hiragana and Katakana in any field', () => {
  const hiraganaMnemonic = validateKanjiInlineEdit({
    kanjiId: 'k1',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện',
    mnemonic: 'Đọc là でん',
    similarKanjisInput: '',
  })

  assert.equal(hiraganaMnemonic.ok, false)
  if (!hiraganaMnemonic.ok) {
    assert.ok(hiraganaMnemonic.fieldErrors.mnemonic?.includes('Hiragana/Katakana'))
  }

  const katakanaMeaning = validateKanjiInlineEdit({
    kanjiId: 'k1',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'デン',
    mnemonic: 'Mưa và ruộng',
    similarKanjisInput: '',
  })

  assert.equal(katakanaMeaning.ok, false)
  if (!katakanaMeaning.ok) {
    assert.ok(katakanaMeaning.fieldErrors.meaningVi?.includes('Hiragana/Katakana'))
  }

  const kanaSimilar = validateKanjiInlineEdit({
    kanjiId: 'k1',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện',
    mnemonic: 'Mưa và ruộng',
    similarKanjisInput: '雷, あ',
  })

  assert.equal(kanaSimilar.ok, false)
  if (!kanaSimilar.ok) {
    assert.ok(kanaSimilar.fieldErrors.similarKanjisInput?.includes('Hiragana/Katakana'))
  }
})

test('validateKanjiInlineEdit rejects invalid non-Han or multi-character tokens in similarKanjisInput', () => {
  const withLatin = validateKanjiInlineEdit({
    kanjiId: 'k1',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện',
    mnemonic: 'Mưa và ruộng',
    similarKanjisInput: '雷, abc, 123',
  })

  assert.equal(withLatin.ok, false)
  if (!withLatin.ok) {
    assert.ok(withLatin.fieldErrors.similarKanjisInput?.includes('abc'))
    assert.ok(withLatin.fieldErrors.similarKanjisInput?.includes('123'))
  }

  const mergedToken = validateKanjiInlineEdit({
    kanjiId: 'k1',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện',
    mnemonic: 'Mưa và ruộng',
    similarKanjisInput: '雷雪',
  })

  assert.equal(mergedToken.ok, false)
  if (!mergedToken.ok) {
    assert.ok(mergedToken.fieldErrors.similarKanjisInput?.includes('雷雪'))
  }
})

test('parseSimilarKanjisInput reports removedSelf and removedDuplicate flags for live preview', () => {
  const parsed = parseSimilarKanjisInput('雷, 電, 雷, 雪', '電')
  assert.deepEqual(parsed.characters, ['雷', '雪'])
  assert.deepEqual(parsed.invalidTokens, [])
  assert.equal(parsed.removedSelf, true)
  assert.equal(parsed.removedDuplicate, true)
  assert.equal(parsed.hasKana, false)
})

test('validateCompoundInlineEdit trims fields, converts empty note to null, and preserves hanViet casing', () => {
  const withNote = validateCompoundInlineEdit({
    compoundId: ' cmp-1 ',
    hanViet: '  Điện xa  ',
    meaningVi: '  Tàu điện  ',
    note: '  Xe chạy bằng điện  ',
  })

  assert.equal(withNote.ok, true)
  if (withNote.ok) {
    assert.deepEqual(withNote.data, {
      compoundId: 'cmp-1',
      hanViet: 'Điện xa',
      meaningVi: 'Tàu điện',
      note: 'Xe chạy bằng điện',
    })
  }

  const withoutNote = validateCompoundInlineEdit({
    compoundId: 'cmp-1',
    hanViet: 'Điện xa',
    meaningVi: 'Tàu điện',
    note: '   ',
  })

  assert.equal(withoutNote.ok, true)
  if (withoutNote.ok) {
    assert.equal(withoutNote.data.note, null)
  }
})

test('validateCompoundInlineEdit rejects empty required fields and Japanese Kana', () => {
  const emptyResult = validateCompoundInlineEdit({
    compoundId: '',
    hanViet: ' ',
    meaningVi: '',
    note: '',
  })

  assert.equal(emptyResult.ok, false)
  if (!emptyResult.ok) {
    assert.ok(emptyResult.fieldErrors.compoundId)
    assert.ok(emptyResult.fieldErrors.hanViet)
    assert.ok(emptyResult.fieldErrors.meaningVi)
  }

  const kanaResult = validateCompoundInlineEdit({
    compoundId: 'cmp-1',
    hanViet: 'でんしゃ',
    meaningVi: 'Tàu điện',
    note: 'カタカナ',
  })

  assert.equal(kanaResult.ok, false)
  if (!kanaResult.ok) {
    assert.ok(kanaResult.fieldErrors.hanViet?.includes('Hiragana/Katakana'))
    assert.ok(kanaResult.fieldErrors.note?.includes('Hiragana/Katakana'))
  }
})

test('dedupeNonEmptyKanjiIds trims, removes empty values, and deduplicates preserving order', () => {
  assert.deepEqual(dedupeNonEmptyKanjiIds([' k1 ', '', 'k2', 'k1', '   ', 'k3', ' k2 ']), [
    'k1',
    'k2',
    'k3',
  ])
})

test('getBulkLearnedActionState marks remaining unlearned kanjis when group is incomplete', () => {
  const learnedMap: Record<string, boolean> = {
    k1: true,
    k2: false,
    k3: true,
    k4: false,
  }

  const state = getBulkLearnedActionState(['k1', 'k2', 'k3', 'k4'], (id) => Boolean(learnedMap[id]))

  assert.equal(state.totalCount, 4)
  assert.equal(state.learnedCount, 2)
  assert.equal(state.isAllLearned, false)
  assert.equal(state.nextLearned, true)
  assert.deepEqual(state.changedKanjiIds, ['k2', 'k4'])
})

test('getBulkLearnedActionState switches to unmark all when group is 100% learned', () => {
  const learnedMap: Record<string, boolean> = {
    k1: true,
    k2: true,
    k3: true,
  }

  const state = getBulkLearnedActionState(['k1', 'k2', 'k3'], (id) => Boolean(learnedMap[id]))

  assert.equal(state.totalCount, 3)
  assert.equal(state.learnedCount, 3)
  assert.equal(state.isAllLearned, true)
  assert.equal(state.nextLearned, false)
  assert.deepEqual(state.changedKanjiIds, ['k1', 'k2', 'k3'])
})

test('getBulkLearnedActionState handles empty group safely', () => {
  const state = getBulkLearnedActionState([], () => false)

  assert.equal(state.totalCount, 0)
  assert.equal(state.learnedCount, 0)
  assert.equal(state.isAllLearned, false)
  assert.equal(state.nextLearned, true)
  assert.deepEqual(state.changedKanjiIds, [])
})
