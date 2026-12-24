import type { Prisma } from '@/generated/prisma/client'
import { MAX_LESSON_FOLDER_DEPTH } from '@/lib/lesson-folders/tree'

export type UpsertFolderPathResult = {
  folderId: string | null
  createdCount: number
  pathNames: string[]
}

export type FolderPathPreviewDbClient = Pick<Prisma.TransactionClient, 'lessonFolder'>

export type FolderPathPreviewResult = {
  existingPrefixCount: number
  existingLeafId: string | null
  missingSegments: string[]
  pathNames: string[]
  pathLabel: string
}

function normalizeSegment(segment: string): string {
  return segment.trim()
}

function normalizeSegmentKey(segment: string): string {
  return segment.trim().toLowerCase()
}

function validateSegments(segments: readonly string[]): string[] {
  if (segments.length > MAX_LESSON_FOLDER_DEPTH) {
    throw new Error(
      `Đường dẫn thư mục vượt quá độ sâu tối đa (${MAX_LESSON_FOLDER_DEPTH} cấp).`
    )
  }

  const normalized: string[] = []
  for (const raw of segments) {
    const trimmed = normalizeSegment(raw)
    if (!trimmed) {
      throw new Error('Đường dẫn thư mục chứa đoạn rỗng không hợp lệ.')
    }
    normalized.push(trimmed)
  }
  return normalized
}

/**
 * Tạo hoặc tái sử dụng tuần tự từng cấp thư mục bài học trong transaction.
 * So khớp không phân biệt hoa/thường sau khi trim; idempotent 100%.
 */
export async function upsertFolderPath(
  tx: Prisma.TransactionClient,
  segments: readonly string[]
): Promise<UpsertFolderPathResult> {
  const normalizedSegments = validateSegments(segments)
  if (normalizedSegments.length === 0) {
    return { folderId: null, createdCount: 0, pathNames: [] }
  }

  let parentId: string | null = null
  let createdCount = 0
  const pathNames: string[] = []

  for (const segment of normalizedSegments) {
    const siblings: Array<{ id: string; name: string; orderIndex: number }> =
      await tx.lessonFolder.findMany({
        where: { parentId },
        select: { id: true, name: true, orderIndex: true },
      })

    const targetKey = normalizeSegmentKey(segment)
    const matched = siblings.find(
      (folder) => normalizeSegmentKey(folder.name) === targetKey
    )

    if (matched) {
      parentId = matched.id
      pathNames.push(matched.name)
      continue
    }

    const maxOrderIndex = siblings.reduce(
      (max, folder) => Math.max(max, folder.orderIndex),
      -1
    )
    const created: { id: string; name: string } = await tx.lessonFolder.create({
      data: {
        name: segment,
        parentId,
        orderIndex: maxOrderIndex + 1,
      },
      select: { id: true, name: true },
    })

    createdCount += 1
    parentId = created.id
    pathNames.push(created.name)
  }

  return {
    folderId: parentId,
    createdCount,
    pathNames,
  }
}

/**
 * Kiểm tra read-only các đoạn thư mục đã tồn tại và các đoạn sẽ cần tạo mới khi import.
 */
export async function resolveFolderPathPreview(
  db: FolderPathPreviewDbClient,
  segments: readonly string[]
): Promise<FolderPathPreviewResult> {
  const normalizedSegments = validateSegments(segments)
  if (normalizedSegments.length === 0) {
    return {
      existingPrefixCount: 0,
      existingLeafId: null,
      missingSegments: [],
      pathNames: [],
      pathLabel: '',
    }
  }

  let parentId: string | null = null
  let existingPrefixCount = 0
  let existingLeafId: string | null = null
  let foundMissing = false
  const missingSegments: string[] = []
  const pathNames: string[] = []

  for (const segment of normalizedSegments) {
    if (foundMissing) {
      missingSegments.push(segment)
      pathNames.push(segment)
      continue
    }

    const siblings: Array<{ id: string; name: string }> =
      await db.lessonFolder.findMany({
        where: { parentId },
        select: { id: true, name: true },
      })

    const targetKey = normalizeSegmentKey(segment)
    const matched = siblings.find(
      (folder) => normalizeSegmentKey(folder.name) === targetKey
    )

    if (matched) {
      existingPrefixCount += 1
      existingLeafId = matched.id
      parentId = matched.id
      pathNames.push(matched.name)
    } else {
      foundMissing = true
      missingSegments.push(segment)
      pathNames.push(segment)
    }
  }

  return {
    existingPrefixCount,
    existingLeafId,
    missingSegments,
    pathNames,
    pathLabel: pathNames.join(' / '),
  }
}
