import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const { extractSvgRootMarkup } = (await import(
  new URL('./kanjivg-svg.ts', import.meta.url).href
)) as typeof import('./kanjivg-svg')
const { buildRadicalGroup } = (await import(
  new URL('./radical-group.ts', import.meta.url).href
)) as typeof import('./radical-group')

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
