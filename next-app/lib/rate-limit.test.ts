import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { createRateLimiter } from './rate-limit'

describe('createRateLimiter', () => {
  it('allows requests up to the limit and tracks remaining quota', () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 10_000, maxBuckets: 10 })

    assert.deepEqual(limiter.check('ip-1', 1_000), {
      allowed: true,
      remaining: 2,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
    assert.deepEqual(limiter.check('ip-1', 2_000), {
      allowed: true,
      remaining: 1,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
    assert.deepEqual(limiter.check('ip-1', 3_000), {
      allowed: true,
      remaining: 0,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
  })

  it('blocks requests exceeding the limit and computes retryAfterSeconds', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 5_000, maxBuckets: 10 })

    assert.equal(limiter.check('ip-1', 1_000).allowed, true)
    assert.equal(limiter.check('ip-1', 1_500).allowed, true)

    assert.deepEqual(limiter.check('ip-1', 2_100), {
      allowed: false,
      remaining: 0,
      resetAtMs: 6_000,
      retryAfterSeconds: 4,
    })
    assert.deepEqual(limiter.check('ip-1', 5_900), {
      allowed: false,
      remaining: 0,
      resetAtMs: 6_000,
      retryAfterSeconds: 1,
    })
  })

  it('resets quota once the window expires', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 5_000, maxBuckets: 10 })

    assert.equal(limiter.check('ip-1', 1_000).allowed, true)
    assert.equal(limiter.check('ip-1', 2_000).allowed, true)
    assert.equal(limiter.check('ip-1', 3_000).allowed, false)

    assert.deepEqual(limiter.check('ip-1', 6_000), {
      allowed: true,
      remaining: 1,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
  })

  it('isolates rate limits per key', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 10_000, maxBuckets: 10 })

    assert.equal(limiter.check('client-a', 1_000).allowed, true)
    assert.equal(limiter.check('client-a', 1_500).allowed, false)

    assert.deepEqual(limiter.check('client-b', 1_500), {
      allowed: true,
      remaining: 0,
      resetAtMs: 11_500,
      retryAfterSeconds: 0,
    })
    assert.equal(limiter.check('client-b', 2_000).allowed, false)
  })

  it('evicts expired buckets before evicting the oldest active bucket when reaching maxBuckets', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 10_000, maxBuckets: 2 })

    // Fill maxBuckets with client-a (expires at 11_000) and client-b (expires at 15_000).
    assert.equal(limiter.check('client-a', 1_000).allowed, true)
    assert.equal(limiter.check('client-b', 5_000).allowed, true)

    // At 11_000, client-a is expired and purged, so client-b stays active and blocked.
    assert.equal(limiter.check('client-c', 11_000).allowed, true)
    assert.equal(limiter.check('client-b', 11_500).allowed, false)

    // At 12_000, both client-b and client-c are still active (size === maxBuckets).
    // Inserting client-d must evict the oldest active bucket (client-b).
    assert.equal(limiter.check('client-d', 12_000).allowed, true)
    assert.equal(limiter.check('client-c', 12_500).allowed, false)
    // client-b was evicted, so it gets a fresh bucket.
    assert.equal(limiter.check('client-b', 12_500).allowed, true)
  })
})
