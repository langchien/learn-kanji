import { NextResponse } from 'next/server'

import { lookupJapanese, normalizeLookupQuery } from '@/lib/japanese-lookup'

export const dynamic = 'force-dynamic'

const MAX_QUERY_LENGTH = 80

export async function GET(request: Request) {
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
    return NextResponse.json({ data })
  } catch (error) {
    console.error('japanese-lookup error:', error)
    return NextResponse.json(
      { error: 'Không thể tra cứu từ điển lúc này. Vui lòng thử lại.' },
      { status: 500 }
    )
  }
}
