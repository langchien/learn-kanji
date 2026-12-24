import { NextResponse } from 'next/server'

import {
  formatZodPath,
  MAX_BACKUP_BYTES,
  restoreRequestSchema,
  type BackupValidationIssue,
} from '@/lib/backup/schema'
import { restoreBackupInDb } from '@/lib/backup/service'
import { prisma } from '@/lib/prisma'
import { revalidateAfterImport } from '@/lib/revalidate'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const contentLengthHeader = request.headers.get('content-length')
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader)
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_BACKUP_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: `Dung lượng file sao lưu vượt quá giới hạn ${MAX_BACKUP_BYTES / (1024 * 1024)}MB.`,
        },
        { status: 413 }
      )
    }
  }

  let rawBody: string
  try {
    rawBody = await request.text()
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'Không thể đọc nội dung yêu cầu khôi phục.',
        issues: [{ path: 'body', message: 'Nội dung gửi lên không hợp lệ.' }],
      },
      { status: 400 }
    )
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BACKUP_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: `Dung lượng file sao lưu vượt quá giới hạn ${MAX_BACKUP_BYTES / (1024 * 1024)}MB.`,
      },
      { status: 413 }
    )
  }

  let rawJson: unknown
  try {
    rawJson = JSON.parse(rawBody)
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Cú pháp JSON không hợp lệ.'
    return NextResponse.json(
      {
        ok: false,
        error: 'Dữ liệu JSON không hợp lệ.',
        issues: [{ path: 'json', message: `Không thể phân tích cú pháp JSON: ${detail}` }],
      },
      { status: 400 }
    )
  }

  const parsed = restoreRequestSchema.safeParse(rawJson)
  if (!parsed.success) {
    const issues: BackupValidationIssue[] = parsed.error.issues.map((issue) => ({
      path: formatZodPath(issue.path),
      message: issue.message,
    }))
    return NextResponse.json(
      {
        ok: false,
        error: 'Dữ liệu sao lưu không hợp lệ.',
        issues,
      },
      { status: 400 }
    )
  }

  try {
    const result = await restoreBackupInDb(parsed.data.backup, parsed.data.mode, prisma)
    revalidateAfterImport()
    return NextResponse.json({ ok: true, data: result })
  } catch (error) {
    console.error('backup restore error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'Không thể khôi phục dữ liệu lúc này. Toàn bộ thay đổi đã được hoàn tác.',
      },
      { status: 500 }
    )
  }
}
