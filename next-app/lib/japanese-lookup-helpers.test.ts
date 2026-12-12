import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

const helpersModuleUrl = new URL('./japanese-lookup-helpers.ts', import.meta.url).href
const { extractKanjiCharacters, kanaToRomaji, normalizeLookupQuery, parseFuriganaSegments } =
  (await import(helpersModuleUrl)) as typeof import('./japanese-lookup-helpers')

describe('japanese-lookup-helpers', () => {
  it('normalizes whitespace in lookup queries', () => {
    assert.equal(normalizeLookupQuery('  電車   駅  '), '電車 駅')
    assert.equal(normalizeLookupQuery('   '), '')
  })

  it('extracts unique Kanji characters in order up to the limit', () => {
    assert.deepEqual(extractKanjiCharacters('電車と電気'), ['電', '車', '気'])
    assert.deepEqual(extractKanjiCharacters('ひらがなカタカナ123'), [])
    assert.deepEqual(extractKanjiCharacters('一二三四五六七八', 4), ['一', '二', '三', '四'])
  })

  it('converts Hiragana and Katakana readings to Romaji', () => {
    assert.equal(kanaToRomaji('でんしゃ'), 'densha')
    assert.equal(kanaToRomaji('べんきょう'), 'benkyou')
    assert.equal(kanaToRomaji('がっこう'), 'gakkou')
    assert.equal(kanaToRomaji('コーヒー'), 'koohii')
    assert.equal(kanaToRomaji('デン'), 'den')
    assert.equal(kanaToRomaji('い.く'), 'iku')
    assert.equal(kanaToRomaji('きんえん'), "kin'en")
  })

  it('parses Jotoba furigana markup into ruby segments', () => {
    const parsed = parseFuriganaSegments('[電車|でん|しゃ]は[混|こ]んでた？')
    assert.equal(parsed.japanese, '電車は混んでた？')
    assert.deepEqual(parsed.segments, [
      { text: '電', reading: 'でん' },
      { text: '車', reading: 'しゃ' },
      { text: 'は' },
      { text: '混', reading: 'こ' },
      { text: 'んでた？' },
    ])

    const compoundParsed = parseFuriganaSegments('[今日|きょう]は晴れ')
    assert.equal(compoundParsed.japanese, '今日は晴れ')
    assert.deepEqual(compoundParsed.segments, [
      { text: '今日', reading: 'きょう' },
      { text: 'は晴れ' },
    ])
  })
})
