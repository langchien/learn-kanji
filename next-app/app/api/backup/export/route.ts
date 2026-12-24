import { NextResponse } from 'next/server'

import { exportFullBackupFromDb } from '@/lib/backup/service'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

function formatBackupFilename(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const year = date.getUTCFullYear()
  const month = pad(date.getUTCMonth() + 1)
  const day = pad(date.getUTCDate())
  const hours = pad(date.getUTCHours())
  const minutes = pad(date.getUTCMinutes())
  return `learn-kanji-backup-${year}-${month}-${day}-${hours}${minutes}.json`
}

export async function GET() {
  try {
    const now = new Date()
    const payload = await exportFullBackupFromDb(prisma, now)
    const filename = formatBackupFilename(now)

    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('backup export error:', error)
    return NextResponse.json(
      { ok: false, error: 'Không thể xuất dữ liệu sao lưu lúc này. Vui lòng thử lại.' },
      { status: 500 }
    )
  }
}
