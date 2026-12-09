import { Redis } from '@upstash/redis'

export type RateLimitResult = {
  allowed: boolean
  remaining: number
  resetIn: number
}

const rateLimitMap = new Map<string, { count: number; resetTime: number }>()

const CLEANUP_INTERVAL = 60_000
let lastCleanup = Date.now()

function cleanupMemory() {
  const now = Date.now()
  if (now - lastCleanup < CLEANUP_INTERVAL) return
  lastCleanup = now
  rateLimitMap.forEach((value, key) => {
    if (now > value.resetTime) rateLimitMap.delete(key)
  })
}

function rateLimitMemory(
  identifier: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  cleanupMemory()

  const now = Date.now()
  const record = rateLimitMap.get(identifier)

  if (!record || now > record.resetTime) {
    rateLimitMap.set(identifier, { count: 1, resetTime: now + windowMs })
    return { allowed: true, remaining: limit - 1, resetIn: windowMs }
  }

  if (record.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetIn: record.resetTime - now,
    }
  }

  record.count++
  return {
    allowed: true,
    remaining: limit - record.count,
    resetIn: record.resetTime - now,
  }
}

let redisClient: Redis | null | undefined

/** Shared Upstash REST client; used for rate limits and optional JWT revocation. */
export function getUpstashRedis(): Redis | null {
  if (redisClient !== undefined) return redisClient
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) {
    redisClient = null
    return null
  }
  // No retries: a dead database (e.g. an unresolvable host) otherwise holds
  // every rate-limited request for many seconds of backoff.
  redisClient = new Redis({ url, token, retry: { retries: 0 } })
  return redisClient
}

const UPSTASH_TIMEOUT_MS = 1500
const UPSTASH_COOLDOWN_MS = 5 * 60_000
let upstashDownUntil = 0

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Upstash timeout')), UPSTASH_TIMEOUT_MS)),
  ])
}

/**
 * Fixed window aligned to Unix time (same limit behavior across server instances).
 */
async function rateLimitUpstash(
  identifier: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const redis = getUpstashRedis()
  if (!redis || Date.now() < upstashDownUntil) {
    return rateLimitMemory(identifier, limit, windowMs)
  }

  const now = Date.now()
  const windowStart = Math.floor(now / windowMs) * windowMs
  const key = `rl:v1:${identifier}:${windowStart}`
  try {
    const count = await withTimeout(redis.incr(key))
    if (count === 1) {
      const ttlMs = windowStart + windowMs - now + 500
      await withTimeout(redis.pexpire(key, Math.max(1000, ttlMs)))
    }

    const resetIn = Math.max(0, windowStart + windowMs - now)

    if (count > limit) {
      return { allowed: false, remaining: 0, resetIn }
    }
    return { allowed: true, remaining: limit - count, resetIn }
  } catch (e) {
    // Upstash connection failed (DNS, timeout, etc.) — fall back to
    // in-memory so the request doesn't 500, and skip Upstash for a few
    // minutes so later requests don't each wait for the timeout. Safe for
    // single-instance dev; production multi-instance loses cross-instance
    // rate limiting meanwhile but stays available and fast.
    if (Date.now() >= upstashDownUntil) console.warn('[rate-limit] Upstash unavailable, using in-memory limits:', e instanceof Error ? e.message : e)
    upstashDownUntil = Date.now() + UPSTASH_COOLDOWN_MS
    return rateLimitMemory(identifier, limit, windowMs)
  }
}

/**
 * Returns whether an action is allowed under a fixed window.
 * Uses Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
 * are set; otherwise an in-memory map (single-instance / dev only).
 */
export async function rateLimit(
  identifier: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  if (getUpstashRedis()) {
    return rateLimitUpstash(identifier, limit, windowMs)
  }
  return rateLimitMemory(identifier, limit, windowMs)
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  const real = request.headers.get('x-real-ip')
  if (real) return real
  return '127.0.0.1'
}
