export interface RateLimiterOptions {
  limit: number
  windowMs: number
  maxBuckets?: number
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAtMs: number
  retryAfterSeconds: number
}

export interface RateLimiter {
  check: (key: string, now?: number) => RateLimitResult
}

interface RateLimitBucket {
  count: number
  resetAtMs: number
}

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const { limit, windowMs, maxBuckets = 500 } = options
  const buckets = new Map<string, RateLimitBucket>()

  function cleanupBeforeInsert(now: number) {
    for (const [bucketKey, bucket] of buckets) {
      if (now >= bucket.resetAtMs) {
        buckets.delete(bucketKey)
      }
    }

    while (buckets.size >= maxBuckets) {
      const oldestKey = buckets.keys().next().value
      if (oldestKey === undefined) break
      buckets.delete(oldestKey)
    }
  }

  return {
    check(key: string, now: number = Date.now()): RateLimitResult {
      const existing = buckets.get(key)
      if (existing && now < existing.resetAtMs) {
        if (existing.count >= limit) {
          const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000))
          return {
            allowed: false,
            remaining: 0,
            resetAtMs: existing.resetAtMs,
            retryAfterSeconds,
          }
        }

        existing.count += 1
        return {
          allowed: true,
          remaining: Math.max(0, limit - existing.count),
          resetAtMs: existing.resetAtMs,
          retryAfterSeconds: 0,
        }
      }

      if (existing) {
        buckets.delete(key)
      }

      cleanupBeforeInsert(now)

      const resetAtMs = now + windowMs
      const allowed = limit > 0
      const count = allowed ? 1 : 0
      if (maxBuckets > 0) {
        buckets.set(key, { count, resetAtMs })
      }

      return {
        allowed,
        remaining: Math.max(0, limit - count),
        resetAtMs,
        retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil(windowMs / 1000)),
      }
    },
  }
}
