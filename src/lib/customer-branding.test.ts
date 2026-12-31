import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { normalizeHexColor, normalizeMoodboardLink, parseCustomerBrandColors } from '@/lib/customer-branding'

describe('customer branding', () => {
  it('keeps at most three valid hex colors', () => {
    assert.equal(normalizeHexColor('abc'), '#AABBCC')
    assert.deepEqual(parseCustomerBrandColors(['#fff', '#112233', 'nope', '#445566', '#778899']), [
      '#FFFFFF',
      '#112233',
      '#445566',
    ])
  })

  it('accepts only http links for the moodboard', () => {
    assert.equal(normalizeMoodboardLink('https://example.test/board'), 'https://example.test/board')
    assert.equal(normalizeMoodboardLink('javascript:alert(1)'), null)
  })
})
