import { NextResponse } from 'next/server'

import { lookupJapanese, normalizeLookupQuery } from '@/lib/japanese-lookup'
import { createRateLimiter } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

const MAX_QUERY_LENGTH = 80
const lookupRateLimiter = createRateLimiter({
  limit: 30,
  windowMs: 60 * 1000,
  maxBuckets: 500,
})

function getClientKey(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim()
    if (firstIp) return firstIp
  }

  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp

  return 'local'
}

export async function GET(request: Request) {
  const rateLimit = lookupRateLimiter.check(getClientKey(request))
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Bạn tra cứu quá nhanh. Vui lòng thử lại sau ít giây.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    )
  }

  const { searchParams } = new URL(request.url)
  const rawQuery = searchParams.get('q') ?? ''
  const query = normalizeLookupQuery(rawQuery)

  if (!query) {
    return NextResponse.json(
      { error: 'Vui lòng nhập chữ Kanji hoặc từ tiếng Nhật để tra cứu.' },
      { status: 400 }
    )
  }

  if (query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      { error: `Từ khóa tra cứu tối đa ${MAX_QUERY_LENGTH} ký tự.` },
      { status: 400 }
    )
  }

  try {
    const data = await lookupJapanese(query)
    return NextResponse.json(
      { data },
      { headers: { 'Cache-Control': 'private, max-age=300' } }
    )
  } catch (error) {
    console.error('japanese-lookup error:', error)
    return NextResponse.json(
      { error: 'Không thể tra cứu từ điển lúc này. Vui lòng thử lại.' },
      { status: 500 }
    )
  }
}
