import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

const kanjivgModuleUrl = new URL('./kanjivg.ts', import.meta.url).href
const { getKanjiCodePointHex, getKanjiSvgPath } = (await import(
  kanjivgModuleUrl
)) as typeof import('./kanjivg')

describe('KanjiVG code point and SVG path helpers', () => {
  it('maps standard Kanji characters to 5-digit lowercase hex SVG paths', () => {
    assert.equal(getKanjiCodePointHex('電'), '096fb')
    assert.equal(getKanjiSvgPath('電'), '/kanjivg/096fb.svg')
    assert.equal(getKanjiSvgPath('車'), '/kanjivg/08eca.svg')
    assert.equal(getKanjiSvgPath('話'), '/kanjivg/08a71.svg')
    assert.equal(getKanjiSvgPath('海'), '/kanjivg/06d77.svg')
  })

  it('trims surrounding whitespace before resolving a single Kanji character', () => {
    assert.equal(getKanjiSvgPath(' 電 '), '/kanjivg/096fb.svg')
  })

  it('handles surrogate-pair CJK characters above U+FFFF', () => {
    // U+20BB7 (𠮷): UTF-16 length is 2, Unicode code point count is 1
    assert.equal(getKanjiCodePointHex('𠮷'), '20bb7')
    assert.equal(getKanjiSvgPath('𠮷'), '/kanjivg/20bb7.svg')
  })

  it('throws on empty, whitespace-only, or multi-character inputs', () => {
    assert.throws(() => getKanjiCodePointHex(''), /Expected exactly 1 Unicode code point/)
    assert.throws(() => getKanjiSvgPath(''), /Expected exactly 1 Unicode code point/)
    assert.throws(() => getKanjiSvgPath('   '), /Expected exactly 1 Unicode code point/)
    assert.throws(() => getKanjiCodePointHex('電車'), /Expected exactly 1 Unicode code point/)
    assert.throws(() => getKanjiSvgPath('電車'), /Expected exactly 1 Unicode code point/)
  })
})
