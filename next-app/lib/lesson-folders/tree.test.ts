import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildFolderPathMap,
  buildLessonFolderTree,
  canMoveFolder,
  flattenFolderOptions,
  getAncestorFolderIds,
  getDescendantLessonIds,
  getFolderCheckboxState,
  getFolderDepth,
  getSubtreeHeight,
  type LessonFolderRecord,
  MAX_LESSON_FOLDER_DEPTH,
  normalizeFolderPath,
  resolveUniqueSiblingName,
} from './tree'

interface MockLesson {
  id: string
  folderId: string | null
  order: number
  kanjiIds: string[]
  learnedIds: string[]
}

const fourLevelFolders: LessonFolderRecord[] = [
  { id: 'f1', name: 'N5', parentId: null, orderIndex: 0 },
  { id: 'f2', name: 'Học kỳ 1', parentId: 'f1', orderIndex: 0 },
  { id: 'f3', name: 'Tuần 1', parentId: 'f2', orderIndex: 0 },
  { id: 'f4', name: 'Buổi sáng', parentId: 'f3', orderIndex: 0 },
  { id: 'f5', name: 'N4', parentId: null, orderIndex: 1 },
]

test('buildLessonFolderTree builds 4-level hierarchy, sorts siblings, handles orphan folderId, and deduplicates kanji progress', () => {
  const folders: LessonFolderRecord[] = [
    { id: 'n4', name: 'N4', parentId: null, orderIndex: 1 },
    { id: 'n5', name: 'N5', parentId: null, orderIndex: 0 },
    { id: 'b', name: 'Bê', parentId: 'n5', orderIndex: 0 },
    { id: 'a', name: 'An', parentId: 'n5', orderIndex: 0 },
    { id: 'l3', name: 'Tuần 1', parentId: 'a', orderIndex: 0 },
    { id: 'l4', name: 'Sáng', parentId: 'l3', orderIndex: 0 },
  ]

  const lessons: MockLesson[] = [
    { id: 'ls-l4', folderId: 'l4', order: 1, kanjiIds: ['k1', 'k2'], learnedIds: ['k1'] },
    {
      id: 'ls-a',
      folderId: 'a',
      order: 2,
      kanjiIds: ['k2', 'k3', 'k4'],
      learnedIds: ['k2', 'k3', 'outside-kanji'],
    },
    { id: 'ls-b', folderId: 'b', order: 1, kanjiIds: ['k1', 'k5'], learnedIds: ['k1', 'k5'] },
    { id: 'ls-root', folderId: null, order: 2, kanjiIds: ['k6'], learnedIds: [] },
    { id: 'ls-orphan', folderId: 'missing-folder', order: 1, kanjiIds: ['k7'], learnedIds: ['k7'] },
  ]

  const tree = buildLessonFolderTree(folders, lessons, {
    getFolderId: (lesson) => lesson.folderId,
    getLessonId: (lesson) => lesson.id,
    getKanjiIds: (lesson) => lesson.kanjiIds,
    getLearnedKanjiIds: (lesson) => lesson.learnedIds,
    compareLessons: (x, y) => x.order - y.order,
  })

  // Roots sorted by orderIndex
  assert.deepEqual(
    tree.roots.map((r) => r.id),
    ['n5', 'n4']
  )

  // Root lessons include null and orphan folderId, sorted by compareLessons
  assert.deepEqual(
    tree.rootLessons.map((l) => l.id),
    ['ls-orphan', 'ls-root']
  )

  const n5 = tree.folderById.get('n5')
  assert.ok(n5)
  assert.equal(n5.depth, 1)
  // Same orderIndex sorted by Vietnamese localeCompare
  assert.deepEqual(
    n5.children.map((c) => c.id),
    ['a', 'b']
  )
  // Unique kanji across subtree: k1, k2, k3, k4, k5 -> 5 total; learned: k1, k2, k3, k5 -> 4
  assert.equal(n5.totalKanjiCount, 5)
  assert.equal(n5.learnedKanjiCount, 4)
  assert.equal(n5.percentage, 80)
  assert.deepEqual(n5.descendantLessonIds, ['ls-a', 'ls-l4', 'ls-b'])

  const l4 = tree.folderById.get('l4')
  assert.ok(l4)
  assert.equal(l4.depth, 4)
  assert.deepEqual(l4.pathNames, ['N5', 'An', 'Tuần 1', 'Sáng'])
  assert.equal(tree.pathLabelByFolderId.get('l4'), 'N5 / An / Tuần 1 / Sáng')

  const n4 = tree.folderById.get('n4')
  assert.ok(n4)
  assert.equal(n4.totalKanjiCount, 0)
  assert.equal(n4.learnedKanjiCount, 0)
  assert.equal(n4.percentage, 0)
})

test('getFolderDepth and getAncestorFolderIds handle null, hierarchy, missing, and cycle protection', () => {
  const map = new Map(fourLevelFolders.map((f) => [f.id, f]))

  assert.equal(getFolderDepth(null, map), 0)
  assert.equal(getFolderDepth('missing', map), 0)
  assert.equal(getFolderDepth('f1', map), 1)
  assert.equal(getFolderDepth('f4', map), 4)

  assert.deepEqual(getAncestorFolderIds(null, map), [])
  assert.deepEqual(getAncestorFolderIds('f1', map), [])
  assert.deepEqual(getAncestorFolderIds('f4', map), ['f1', 'f2', 'f3'])

  const cycleFolders: LessonFolderRecord[] = [
    { id: 'c1', name: 'C1', parentId: 'c2', orderIndex: 0 },
    { id: 'c2', name: 'C2', parentId: 'c1', orderIndex: 0 },
  ]
  const cycleMap = new Map(cycleFolders.map((f) => [f.id, f]))
  assert.equal(getFolderDepth('c1', cycleMap), 2)
  assert.deepEqual(getAncestorFolderIds('c1', cycleMap), ['c2'])
})

test('getSubtreeHeight measures leaf as 1 and parent height accurately', () => {
  const childrenByParentId = new Map<string, LessonFolderRecord[]>([
    ['f1', [fourLevelFolders[1]!]],
    ['f2', [fourLevelFolders[2]!]],
    ['f3', [fourLevelFolders[3]!]],
  ])

  assert.equal(getSubtreeHeight('f4', childrenByParentId), 1)
  assert.equal(getSubtreeHeight('f3', childrenByParentId), 2)
  assert.equal(getSubtreeHeight('f2', childrenByParentId), 3)
  assert.equal(getSubtreeHeight('f1', childrenByParentId), 4)
})

test('canMoveFolder rejects missing, self, descendant cycle, depth > MAX, and allows depth == MAX', () => {
  assert.equal(canMoveFolder('missing', null, fourLevelFolders).allowed, false)
  assert.equal(canMoveFolder('f1', 'missing', fourLevelFolders).allowed, false)
  assert.equal(canMoveFolder('f1', 'f1', fourLevelFolders).allowed, false)
  assert.equal(canMoveFolder('f1', 'f3', fourLevelFolders).allowed, false)

  // Moving f2 (height 3: f2->f3->f4) under f5 (depth 1) gives total depth 1 + 3 = 4 (ALLOWED)
  assert.equal(MAX_LESSON_FOLDER_DEPTH, 4)
  assert.deepEqual(canMoveFolder('f2', 'f5', fourLevelFolders), { allowed: true })

  // Moving f1 (height 4) under f5 (depth 1) gives total depth 1 + 4 = 5 (REJECTED)
  const tooDeep = canMoveFolder('f1', 'f5', fourLevelFolders)
  assert.equal(tooDeep.allowed, false)
  assert.ok(tooDeep.reason)

  // Moving f4 (height 1) to root (depth 0) gives depth 1 (ALLOWED)
  assert.deepEqual(canMoveFolder('f4', null, fourLevelFolders), { allowed: true })

  // Moving f5 (height 1) under f4 (depth 4) gives depth 5 (REJECTED)
  assert.equal(canMoveFolder('f5', 'f4', fourLevelFolders).allowed, false)

  // Moving f5 (height 1) under f3 (depth 3) gives depth 4 (ALLOWED)
  assert.deepEqual(canMoveFolder('f5', 'f3', fourLevelFolders), { allowed: true })
})

test('flattenFolderOptions returns pre-order DFS options with pathLabel', () => {
  const tree = buildLessonFolderTree(fourLevelFolders, [], {
    getFolderId: () => null,
    getLessonId: () => '',
    getKanjiIds: () => [],
  })

  const flat = flattenFolderOptions(tree.roots)
  assert.deepEqual(
    flat.map((item) => ({ id: item.id, depth: item.depth, pathLabel: item.pathLabel })),
    [
      { id: 'f1', depth: 1, pathLabel: 'N5' },
      { id: 'f2', depth: 2, pathLabel: 'N5 / Học kỳ 1' },
      { id: 'f3', depth: 3, pathLabel: 'N5 / Học kỳ 1 / Tuần 1' },
      { id: 'f4', depth: 4, pathLabel: 'N5 / Học kỳ 1 / Tuần 1 / Buổi sáng' },
      { id: 'f5', depth: 1, pathLabel: 'N4' },
    ]
  )
})

test('getFolderCheckboxState and getDescendantLessonIds behave correctly', () => {
  const lessons: MockLesson[] = [
    { id: 'l1', folderId: 'f1', order: 0, kanjiIds: ['k1'], learnedIds: [] },
    { id: 'l2', folderId: 'f3', order: 1, kanjiIds: ['k2'], learnedIds: [] },
  ]
  const tree = buildLessonFolderTree(fourLevelFolders, lessons, {
    getFolderId: (l) => l.folderId,
    getLessonId: (l) => l.id,
    getKanjiIds: (l) => l.kanjiIds,
  })

  const f1 = tree.folderById.get('f1')!
  const f5 = tree.folderById.get('f5')!

  assert.equal(getFolderCheckboxState(f5, new Set(['l1'])), 'unchecked')
  assert.equal(getFolderCheckboxState(f1, new Set()), 'unchecked')
  assert.equal(getFolderCheckboxState(f1, new Set(['l1'])), 'indeterminate')
  assert.equal(getFolderCheckboxState(f1, new Set(['l1', 'l2'])), 'checked')
  assert.equal(getFolderCheckboxState(f1, ['l2']), 'indeterminate')

  assert.deepEqual(getDescendantLessonIds('f1', tree.folderById), ['l1', 'l2'])
  assert.deepEqual(getDescendantLessonIds('missing', tree.folderById), [])
})

test('resolveUniqueSiblingName performs case-insensitive trimmed collision avoidance', () => {
  assert.equal(resolveUniqueSiblingName('N5', ['N4', 'N3']), 'N5')
  assert.equal(resolveUniqueSiblingName('  Bài 1 ', ['bài 1']), 'Bài 1 (2)')
  assert.equal(resolveUniqueSiblingName('Bài 1', ['bài 1', 'BÀI 1 (2)', 'Bài 1 (3)']), 'Bài 1 (4)')
})

test('normalizeFolderPath handles undefined, null, string with warnings, string[], errors, and depth limit', () => {
  assert.deepEqual(normalizeFolderPath(undefined), {
    ok: true,
    hasValue: false,
    path: null,
    warnings: [],
  })

  assert.deepEqual(normalizeFolderPath(null), {
    ok: true,
    hasValue: true,
    path: null,
    warnings: [],
  })

  assert.deepEqual(normalizeFolderPath('   '), {
    ok: true,
    hasValue: true,
    path: null,
    warnings: [],
  })

  const fromStr = normalizeFolderPath(' N5 / Học kỳ 1 / Tuần 1 ')
  assert.equal(fromStr.ok, true)
  if (fromStr.ok) {
    assert.equal(fromStr.hasValue, true)
    assert.deepEqual(fromStr.path, ['N5', 'Học kỳ 1', 'Tuần 1'])
    assert.equal(fromStr.warnings.length, 1)
  }

  const badStr = normalizeFolderPath('N5//Tuần 1')
  assert.equal(badStr.ok, false)

  assert.deepEqual(normalizeFolderPath([]), {
    ok: true,
    hasValue: true,
    path: null,
    warnings: [],
  })

  assert.deepEqual(normalizeFolderPath([' N5 ', 'Học kỳ 1']), {
    ok: true,
    hasValue: true,
    path: ['N5', 'Học kỳ 1'],
    warnings: [],
  })

  assert.equal(normalizeFolderPath(['N5', '   ']).ok, false)
  assert.equal(normalizeFolderPath(['A', 'B', 'C', 'D', 'E']).ok, false)
  assert.equal(normalizeFolderPath(['A', 'B', 'C', 'D']).ok, true)
  assert.equal(normalizeFolderPath('A/B/C/D/E').ok, false)
  assert.equal(normalizeFolderPath(123).ok, false)
})

test('buildFolderPathMap maps each folder id to its path names from root', () => {
  const pathMap = buildFolderPathMap(fourLevelFolders)
  assert.deepEqual(pathMap.get('f1'), ['N5'])
  assert.deepEqual(pathMap.get('f2'), ['N5', 'Học kỳ 1'])
  assert.deepEqual(pathMap.get('f3'), ['N5', 'Học kỳ 1', 'Tuần 1'])
  assert.deepEqual(pathMap.get('f4'), ['N5', 'Học kỳ 1', 'Tuần 1', 'Buổi sáng'])
  assert.deepEqual(pathMap.get('f5'), ['N4'])
})
