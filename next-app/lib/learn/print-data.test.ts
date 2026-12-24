import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'

import type { LearnKanjiDetail, LearnPageData } from './types'

const { loadKanjiStrokeMap, parseKanjiVgSvgMarkup, resolvePrintGroup } = (await import(
  new URL('./print-data.ts', import.meta.url).href
)) as typeof import('./print-data')
const { buildGroupOptions } = (await import(
  new URL('../../features/learn/print-group-options.ts', import.meta.url).href
)) as typeof import('../../features/learn/print-group-options')

function makeKanji(
  id: string,
  character: string,
  hanViet: string,
  meaningVi: string
): LearnKanjiDetail {
  return {
    id,
    character,
    hanViet,
    meaningVi,
    mnemonic: `Gợi nhớ ${character}`,
    jlptLevel: 'N5',
    isLearned: false,
    radicals: [],
    topics: [],
    lessons: [],
    similarKanjis: [],
    compounds: [],
  }
}

function makeSampleData(): LearnPageData {
  const k1 = makeKanji('k1', '一', 'NHẤT', 'Một')
  const k2 = makeKanji('k2', '二', 'NHỊ', 'Hai')
  const k3 = makeKanji('k3', '電', 'ĐIỆN', 'Điện')

  return {
    totalKanjis: 3,
    totalLearned: 0,
    lessonFolders: [],
    lessons: [
      {
        id: 'lesson-1',
        code: 'N5-01',
        title: 'Bài 1: Số đếm cơ bản',
        jlptLevel: 'N5',
        orderIndex: 1,
        folderId: null,
        kanjiIds: ['k2', 'missing-id', 'k1'],
        learnedCount: 0,
        totalCount: 2,
      },
      {
        id: 'lesson-2',
        code: 'N5-02',
        title: 'Bài 2: Thời tiết',
        jlptLevel: null,
        orderIndex: 2,
        folderId: null,
        kanjiIds: ['k3'],
        learnedCount: 0,
        totalCount: 1,
      },
    ],
    radicals: [
      {
        id: 'rad-1',
        symbol: '一',
        nameVi: 'Nhất',
        meaningVi: 'Một',
        variants: [{ id: 'rad-1-v', symbol: '氵', nameVi: 'Thủy', meaningVi: 'Nước' }],
        kanjiIds: ['k1', 'k2'],
        learnedCount: 0,
        totalCount: 2,
      },
      {
        id: 'rad-2',
        symbol: '雨',
        nameVi: 'Vũ',
        meaningVi: 'Mưa',
        variants: [],
        kanjiIds: ['k3'],
        learnedCount: 0,
        totalCount: 1,
      },
    ],
    topics: [
      {
        id: 'topic-1',
        name: 'Số đếm & Thời gian',
        kanjiIds: ['k1', 'k3'],
        learnedCount: 0,
        totalCount: 2,
      },
    ],
    kanjisById: {
      k1,
      k2,
      k3,
    },
  }
}

describe('resolvePrintGroup', () => {
  it('resolves lesson group preserving kanjiIds order and filtering missing IDs', () => {
    const data = makeSampleData()
    const resolved = resolvePrintGroup(data, 'lesson', 'lesson-1')

    assert.ok(resolved)
    assert.equal(resolved.tab, 'lesson')
    assert.equal(resolved.groupId, 'lesson-1')
    assert.equal(resolved.badgeLabel, 'Bài học')
    assert.equal(resolved.groupCode, 'N5-01')
    assert.equal(resolved.groupTitle, 'N5-01 · Bài 1: Số đếm cơ bản')
    assert.equal(resolved.groupSubtitle, 'N5 · 2 chữ Hán')
    assert.equal(resolved.jlptLevel, 'N5')
    assert.equal(resolved.suggestedDocumentTitle, 'N5-01 - Bài 1 Số đếm cơ bản - Kanji Hán Việt')
    assert.deepEqual(
      resolved.kanjis.map((k) => k.id),
      ['k2', 'k1']
    )
  })

  it('resolves radical group with and without variants', () => {
    const data = makeSampleData()
    const withVariants = resolvePrintGroup(data, 'radical', 'rad-1')

    assert.ok(withVariants)
    assert.equal(withVariants.tab, 'radical')
    assert.equal(withVariants.badgeLabel, 'Bộ thủ')
    assert.equal(withVariants.groupCode, '一')
    assert.equal(withVariants.groupTitle, '一 · Nhất — Một')
    assert.equal(withVariants.groupSubtitle, 'Biến thể: 氵 · 2 chữ Hán')
    assert.equal(withVariants.jlptLevel, null)
    assert.deepEqual(
      withVariants.kanjis.map((k) => k.id),
      ['k1', 'k2']
    )

    const withoutVariants = resolvePrintGroup(data, 'radical', 'rad-2')
    assert.ok(withoutVariants)
    assert.equal(withoutVariants.groupSubtitle, '1 chữ Hán')
  })

  it('resolves topic group cleanly', () => {
    const data = makeSampleData()
    const resolved = resolvePrintGroup(data, 'topic', 'topic-1')

    assert.ok(resolved)
    assert.equal(resolved.tab, 'topic')
    assert.equal(resolved.badgeLabel, 'Chủ đề')
    assert.equal(resolved.groupCode, null)
    assert.equal(resolved.groupTitle, 'Số đếm & Thời gian')
    assert.equal(resolved.groupSubtitle, '2 chữ Hán')
    assert.equal(resolved.jlptLevel, null)
    assert.deepEqual(
      resolved.kanjis.map((k) => k.id),
      ['k1', 'k3']
    )
  })

  it('falls back to first group in tab, then across lesson -> radical -> topic', () => {
    const data = makeSampleData()

    const unknownGroup = resolvePrintGroup(data, 'lesson', 'nonexistent')
    assert.equal(unknownGroup?.groupId, 'lesson-1')

    const invalidTab = resolvePrintGroup(data, 'unknown-tab', undefined)
    assert.equal(invalidTab?.tab, 'lesson')
    assert.equal(invalidTab?.groupId, 'lesson-1')

    const emptyLessonsData: LearnPageData = {
      ...data,
      lessons: [],
    }
    const fallbackToRadical = resolvePrintGroup(emptyLessonsData, 'lesson')
    assert.equal(fallbackToRadical?.tab, 'radical')
    assert.equal(fallbackToRadical?.groupId, 'rad-1')

    const onlyTopicsData: LearnPageData = {
      ...data,
      lessons: [],
      radicals: [],
    }
    const fallbackToTopic = resolvePrintGroup(onlyTopicsData, 'radical')
    assert.equal(fallbackToTopic?.tab, 'topic')
    assert.equal(fallbackToTopic?.groupId, 'topic-1')
  })

  it('returns null when data has zero groups or zero kanjis', () => {
    const data = makeSampleData()
    assert.equal(
      resolvePrintGroup({
        ...data,
        lessons: [],
        radicals: [],
        topics: [],
      }),
      null
    )

    assert.equal(
      resolvePrintGroup({
        ...data,
        totalKanjis: 0,
        kanjisById: {},
      }),
      null
    )
  })
})

describe('parseKanjiVgSvgMarkup', () => {
  it('parses real KanjiVG SVG 04e00.svg (1 stroke)', () => {
    const svgPath = path.resolve(process.cwd(), 'public', 'kanjivg', '04e00.svg')
    const raw = readFileSync(svgPath, 'utf8')
    const parsed = parseKanjiVgSvgMarkup(raw)

    assert.ok(parsed)
    assert.equal(parsed.paths.length, 1)
    assert.equal(parsed.paths[0]?.id, 'kvg:04e00-s1')
    assert.ok(parsed.paths[0]?.d.startsWith('M11,54.25'))
    assert.equal(parsed.numbers.length, 1)
    assert.equal(parsed.numbers[0]?.label, '1')
    assert.equal(parsed.numbers[0]?.transform, 'matrix(1 0 0 1 4.25 54.13)')
  })

  it('parses real KanjiVG SVG 096fb.svg with nested <g> stroke groups (13 strokes)', () => {
    const svgPath = path.resolve(process.cwd(), 'public', 'kanjivg', '096fb.svg')
    const raw = readFileSync(svgPath, 'utf8')
    const parsed = parseKanjiVgSvgMarkup(raw)

    assert.ok(parsed)
    assert.equal(parsed.paths.length, 13)
    assert.equal(parsed.paths[0]?.id, 'kvg:096fb-s1')
    assert.equal(parsed.paths[12]?.id, 'kvg:096fb-s13')
    assert.equal(parsed.numbers.length, 13)
    assert.equal(parsed.numbers[0]?.label, '1')
    assert.equal(parsed.numbers[12]?.label, '13')
  })

  it('handles attributes in arbitrary order and single quotes', () => {
    const customSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109">
        <g style='fill:none' id='kvg:StrokePaths_custom'>
          <g id='kvg:custom-inner'>
            <path d='M10,10 L90,10' kvg:type='㇐' id='s-first'/>
            <path d="M50,10 L50,90" />
          </g>
        </g>
        <g id='kvg:StrokeNumbers_custom'>
          <text transform='matrix(1 0 0 1 5 15)'>1</text>
          <text transform="matrix(1 0 0 1 45 15)">2</text>
        </g>
      </svg>
    `
    const parsed = parseKanjiVgSvgMarkup(customSvg)
    assert.ok(parsed)
    assert.deepEqual(parsed.paths, [
      { id: 's-first', d: 'M10,10 L90,10' },
      { id: 'stroke-2', d: 'M50,10 L50,90' },
    ])
    assert.deepEqual(parsed.numbers, [
      { id: 'number-1', transform: 'matrix(1 0 0 1 5 15)', label: '1' },
      { id: 'number-2', transform: 'matrix(1 0 0 1 45 15)', label: '2' },
    ])
  })

  it('returns null for malformed markup or SVGs without stroke paths', () => {
    assert.equal(parseKanjiVgSvgMarkup(''), null)
    assert.equal(parseKanjiVgSvgMarkup('<div>not svg</div>'), null)
    assert.equal(parseKanjiVgSvgMarkup('<svg><g id="kvg:StrokePaths_00001"></g></svg>'), null)
    assert.equal(
      parseKanjiVgSvgMarkup('<svg><g id="kvg:StrokePaths_00001"><path id="s1"/></g></svg>'),
      null
    )
    assert.equal(
      parseKanjiVgSvgMarkup('<svg><g id="kvg:StrokePaths_00001"><path d="M0,0 L10,10"/>'),
      null
    )
  })
})

describe('loadKanjiStrokeMap', () => {
  it('loads and deduplicates existing KanjiVG files and maps missing ones to null', async () => {
    const strokeMap = await loadKanjiStrokeMap(['一', '電', '一', '𠮷'])

    assert.deepEqual(Object.keys(strokeMap), ['一', '電', '𠮷'])
    assert.equal(strokeMap['一']?.paths.length, 1)
    assert.equal(strokeMap['電']?.paths.length, 13)
    assert.equal(strokeMap['𠮷'], null)
  })

  it('uses custom svgDir and handles invalid files gracefully', async () => {
    const tempDir = mkdtempSync(path.join(os.tmpdir(), 'kanjivg-print-test-'))
    try {
      const realOne = readFileSync(
        path.resolve(process.cwd(), 'public', 'kanjivg', '04e00.svg'),
        'utf8'
      )
      writeFileSync(path.join(tempDir, '04e00.svg'), realOne, 'utf8')
      writeFileSync(path.join(tempDir, '04e8c.svg'), '<svg><bad></svg>', 'utf8')

      const strokeMap = await loadKanjiStrokeMap(['一', '二', '三', 'invalid'], tempDir)
      assert.equal(strokeMap['一']?.paths.length, 1)
      assert.equal(strokeMap['二'], null)
      assert.equal(strokeMap['三'], null)
      assert.equal(strokeMap['invalid'], null)
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('returns empty object for empty character array', async () => {
    assert.deepEqual(await loadKanjiStrokeMap([]), {})
  })
})

describe('buildGroupOptions', () => {
  it('returns flat lesson labels without prefix when lessonFolders is empty', () => {
    const data = makeSampleData()
    assert.deepEqual(buildGroupOptions(data, 'lesson'), [
      { id: 'lesson-1', label: 'N5-01 · Bài 1: Số đếm cơ bản', count: 2 },
      { id: 'lesson-2', label: 'N5-02 · Bài 2: Thời tiết', count: 1 },
    ])
  })

  it('orders lessons in DFS tree order and prefixes nested folder pathLabel', () => {
    const base = makeSampleData()
    const data: LearnPageData = {
      ...base,
      lessonFolders: [
        { id: 'f-n5', name: 'N5', parentId: null, orderIndex: 0 },
        { id: 'f-week1', name: 'Tuần 1', parentId: 'f-n5', orderIndex: 0 },
        { id: 'f-n4', name: 'N4', parentId: null, orderIndex: 1 },
      ],
      lessons: [
        {
          id: 'l-root',
          code: 'EXT-01',
          title: 'Bài ngoài thư mục',
          jlptLevel: null,
          orderIndex: 0,
          folderId: null,
          kanjiIds: ['k1'],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: 'l-orphan',
          code: 'EXT-02',
          title: 'Bài folder mồ côi',
          jlptLevel: null,
          orderIndex: 1,
          folderId: 'missing-folder',
          kanjiIds: ['k2'],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: 'l-n4',
          code: 'N4-01',
          title: 'Bài N4 đầu tiên',
          jlptLevel: 'N4',
          orderIndex: 2,
          folderId: 'f-n4',
          kanjiIds: ['k3'],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: 'l-n5-direct',
          code: 'N5-00',
          title: 'Giới thiệu',
          jlptLevel: 'N5',
          orderIndex: 0,
          folderId: 'f-n5',
          kanjiIds: ['k1'],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: 'l-n5-w1',
          code: 'N5-01',
          title: 'Số đếm',
          jlptLevel: 'N5',
          orderIndex: 1,
          folderId: 'f-week1',
          kanjiIds: ['k1', 'k2'],
          learnedCount: 0,
          totalCount: 2,
        },
        {
          id: 'l-empty',
          code: 'N5-99',
          title: 'Bài trống',
          jlptLevel: 'N5',
          orderIndex: 9,
          folderId: 'f-week1',
          kanjiIds: ['does-not-exist'],
          learnedCount: 0,
          totalCount: 0,
        },
      ],
    }

    assert.deepEqual(buildGroupOptions(data, 'lesson'), [
      { id: 'l-n5-direct', label: '[N5] N5-00 · Giới thiệu', count: 1 },
      { id: 'l-n5-w1', label: '[N5 / Tuần 1] N5-01 · Số đếm', count: 2 },
      { id: 'l-n4', label: '[N4] N4-01 · Bài N4 đầu tiên', count: 1 },
      { id: 'l-root', label: 'EXT-01 · Bài ngoài thư mục', count: 1 },
      { id: 'l-orphan', label: 'EXT-02 · Bài folder mồ côi', count: 1 },
    ])
  })
})
