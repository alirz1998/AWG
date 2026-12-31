import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  duplicateKundennummerHint,
  formatKundennummerFromDate,
  isEightDigitKundennummer,
} from '@/lib/kundennummer'

describe('kundennummer format', () => {
  it('uses eight digits DDMMYYYY in Europe/Vienna', () => {
    const value = formatKundennummerFromDate(new Date('2026-12-23T10:00:00.000Z'))
    assert.equal(value, '23122026')
    assert.equal(isEightDigitKundennummer(value), true)
  })

  it('switches the number at Vienna midnight, not UTC midnight', () => {
    const before = formatKundennummerFromDate(new Date('2026-12-22T22:59:00.000Z'))
    const after = formatKundennummerFromDate(new Date('2026-12-22T23:00:00.000Z'))
    assert.equal(before, '22122026')
    assert.equal(after, '23122026')
  })

  it('gives two companies on the same Vienna day the same number', () => {
    const morning = formatKundennummerFromDate(new Date('2026-12-23T08:00:00.000Z'))
    const evening = formatKundennummerFromDate(new Date('2026-12-23T18:00:00.000Z'))
    assert.equal(morning, evening)
    assert.equal(morning, '23122026')
  })

  it('hints staff when a number is already used, without treating it as a key', () => {
    const hint = duplicateKundennummerHint(
      '23122026',
      [
        { id: 'a', kundennummer: '23122026' },
        { id: 'b', kundennummer: '23122026' },
      ],
      'a',
    )
    assert.equal(hint, 'Diese Kundennummer ist bereits bei einer anderen Firma vergeben.')
    assert.equal(
      duplicateKundennummerHint('23122026', [{ id: 'a', kundennummer: '23122026' }], 'a'),
      null,
    )
  })
})
