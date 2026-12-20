import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import {
  AWG_INTERNAL_METRICOOL_BLOG_ID,
  isAwgInternalMetricoolBrand,
  metricoolBrandFetchAllowed,
  metricoolClientBrandsEnabled,
} from '@/lib/metricool-client-brands'

const ORIGINAL = process.env.METRICOOL_CLIENT_BRANDS_ENABLED

afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.METRICOOL_CLIENT_BRANDS_ENABLED
  else process.env.METRICOOL_CLIENT_BRANDS_ENABLED = ORIGINAL
})

describe('metricool client brands flag', () => {
  it('defaults to disabled when unset or not exactly true', () => {
    delete process.env.METRICOOL_CLIENT_BRANDS_ENABLED
    assert.equal(metricoolClientBrandsEnabled(), false)
    process.env.METRICOOL_CLIENT_BRANDS_ENABLED = 'false'
    assert.equal(metricoolClientBrandsEnabled(), false)
    process.env.METRICOOL_CLIENT_BRANDS_ENABLED = 'TRUE'
    assert.equal(metricoolClientBrandsEnabled(), false)
  })

  it('enables client brands only when the env value is true', () => {
    process.env.METRICOOL_CLIENT_BRANDS_ENABLED = 'true'
    assert.equal(metricoolClientBrandsEnabled(), true)
    assert.equal(metricoolBrandFetchAllowed('9999999'), true)
  })

  it('allows only the internal AWG brand while the flag is off', () => {
    delete process.env.METRICOOL_CLIENT_BRANDS_ENABLED
    assert.equal(isAwgInternalMetricoolBrand(AWG_INTERNAL_METRICOOL_BLOG_ID), true)
    assert.equal(metricoolBrandFetchAllowed(AWG_INTERNAL_METRICOOL_BLOG_ID), true)
    assert.equal(metricoolBrandFetchAllowed(' 4012170 '), true)
    assert.equal(metricoolBrandFetchAllowed('1234567'), false)
    assert.equal(metricoolBrandFetchAllowed(null), false)
  })
})
