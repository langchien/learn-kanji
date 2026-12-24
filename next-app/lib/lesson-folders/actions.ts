'use server'

import { type ActionResult, zodFailure } from '@/lib/action-result'
import { prisma } from '@/lib/prisma'
import { revalidateAfterLearnMutation } from '@/lib/revalidate'

import {
  type BatchMoveLessonsInput,
  batchMoveLessonsSchema,
  type CreateLessonFolderInput,
  createLessonFolderSchema,
  type DeleteLessonFolderInput,
  deleteLessonFolderSchema,
  type MoveLessonFolderInput,
  moveLessonFolderSchema,
  type MoveLessonToFolderInput,
  moveLessonToFolderSchema,
  type RenameLessonFolderInput,
  renameLessonFolderSchema,
  type ReorderLessonFolderInput,
  reorderLessonFolderSchema,
} from './schema'
import {
  canMoveFolder,
  getFolderDepth,
  type LessonFolderRecord,
  MAX_LESSON_FOLDER_DEPTH,
  resolveUniqueSiblingName,
} from './tree'

const JLPT_AUTO_GROUP_ORDER = ['N5', 'N4', 'N3', 'N2', 'N1'] as const

const folderSelect = {
  id: true,
  name: true,
  parentId: true,
  orderIndex: true,
} as const

export interface RenamedFolderSummary {
  id: string
  oldName: string
  newName: string
}

export interface DeleteLessonFolderResult {
  promotedFoldersCount: number
  promotedLessonsCount: number
  renamedFolders: RenamedFolderSummary[]
}

export interface AutoGroupJlptGroupSummary {
  level: string
  folderId: string
  movedCount: number
}

export interface AutoGroupLessonsByJlptResult {
  createdFoldersCount: number
  movedLessonsCount: number
  groups: AutoGroupJlptGroupSummary[]
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase()
}

function hasSiblingNameConflict(
  siblings: readonly { id: string; name: string }[],
  candidateName: string,
  excludeId?: string
): boolean {
  const key = normalizeNameKey(candidateName)
  return siblings.some(
    (sibling) => sibling.id !== excludeId && normalizeNameKey(sibling.name) === key
  )
}

function getNextOrderIndex(siblings: readonly { orderIndex: number }[]): number {
  let maxOrder = -1
  for (const sibling of siblings) {
    if (sibling.orderIndex > maxOrder) {
      maxOrder = sibling.orderIndex
    }
  }
  return maxOrder + 1
}

export async function createLessonFolderAction(
  input: CreateLessonFolderInput
): Promise<ActionResult<LessonFolderRecord>> {
  const parsed = createLessonFolderSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const { name, parentId } = parsed.data

  try {
    const result = await prisma.$transaction<ActionResult<LessonFolderRecord>>(async (tx) => {
      const allFolders = await tx.lessonFolder.findMany({
        select: folderSelect,
      })
      const recordById = new Map(allFolders.map((folder) => [folder.id, folder]))

      if (parentId !== null) {
        if (!recordById.has(parentId)) {
          return { ok: false, error: 'Không tìm thấy thư mục cha.' }
        }
        const parentDepth = getFolderDepth(parentId, recordById)
        if (parentDepth >= MAX_LESSON_FOLDER_DEPTH) {
          return {
            ok: false,
            error: `Cây thư mục vượt quá độ sâu tối đa (${MAX_LESSON_FOLDER_DEPTH} cấp).`,
          }
        }
      }

      const siblings = allFolders.filter((folder) => folder.parentId === parentId)
      if (hasSiblingNameConflict(siblings, name)) {
        return {
          ok: false,
          error: `Thư mục "${name}" đã tồn tại ở cùng cấp.`,
        }
      }

      const created = await tx.lessonFolder.create({
        data: {
          name,
          parentId,
          orderIndex: getNextOrderIndex(siblings),
        },
        select: folderSelect,
      })

      return { ok: true, data: created }
    })

    if (result.ok) {
      revalidateAfterLearnMutation()
    }
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { ok: false, error: `Thư mục "${name}" đã tồn tại ở cùng cấp.` }
    }
    return { ok: false, error: 'Không thể tạo thư mục bài học.' }
  }
}

export async function renameLessonFolderAction(
  input: RenameLessonFolderInput
): Promise<ActionResult<LessonFolderRecord>> {
  const parsed = renameLessonFolderSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const { folderId, name } = parsed.data

  try {
    const result = await prisma.$transaction<ActionResult<LessonFolderRecord>>(async (tx) => {
      const folder = await tx.lessonFolder.findUnique({
        where: { id: folderId },
        select: folderSelect,
      })
      if (!folder) {
        return { ok: false, error: 'Không tìm thấy thư mục cần đổi tên.' }
      }

      const siblings = await tx.lessonFolder.findMany({
        where: { parentId: folder.parentId },
        select: folderSelect,
      })
      if (hasSiblingNameConflict(siblings, name, folder.id)) {
        return {
          ok: false,
          error: `Thư mục "${name}" đã tồn tại ở cùng cấp.`,
        }
      }

      const updated = await tx.lessonFolder.update({
        where: { id: folder.id },
        data: { name },
        select: folderSelect,
      })

      return { ok: true, data: updated }
    })

    if (result.ok) {
      revalidateAfterLearnMutation()
    }
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { ok: false, error: `Thư mục "${name}" đã tồn tại ở cùng cấp.` }
    }
    return { ok: false, error: 'Không thể đổi tên thư mục bài học.' }
  }
}

export async function moveLessonFolderAction(
  input: MoveLessonFolderInput
): Promise<ActionResult<LessonFolderRecord>> {
  const parsed = moveLessonFolderSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const { folderId, targetParentId } = parsed.data

  try {
    const result = await prisma.$transaction<ActionResult<LessonFolderRecord>>(async (tx) => {
      const allFolders = await tx.lessonFolder.findMany({
        select: folderSelect,
      })
      const folder = allFolders.find((item) => item.id === folderId)
      if (!folder) {
        return { ok: false, error: 'Không tìm thấy thư mục cần di chuyển.' }
      }

      if (folder.parentId === targetParentId) {
        return { ok: true, data: folder }
      }

      const check = canMoveFolder(folderId, targetParentId, allFolders)
      if (!check.allowed) {
        return {
          ok: false,
          error: check.reason ?? 'Không thể di chuyển thư mục tới vị trí đã chọn.',
        }
      }

      const targetSiblings = allFolders.filter(
        (item) => item.parentId === targetParentId && item.id !== folder.id
      )
      if (hasSiblingNameConflict(targetSiblings, folder.name)) {
        return {
          ok: false,
          error: `Thư mục đích đã có thư mục trùng tên "${folder.name}".`,
        }
      }

      const updated = await tx.lessonFolder.update({
        where: { id: folder.id },
        data: {
          parentId: targetParentId,
          orderIndex: getNextOrderIndex(targetSiblings),
        },
        select: folderSelect,
      })

      return { ok: true, data: updated }
    })

    if (result.ok) {
      revalidateAfterLearnMutation()
    }
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { ok: false, error: 'Thư mục đích đã có thư mục trùng tên.' }
    }
    return { ok: false, error: 'Không thể di chuyển thư mục bài học.' }
  }
}

export async function reorderLessonFolderAction(
  input: ReorderLessonFolderInput
): Promise<ActionResult<{ reordered: boolean }>> {
  const parsed = reorderLessonFolderSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const { folderId, direction } = parsed.data

  try {
    const result = await prisma.$transaction<ActionResult<{ reordered: boolean }>>(async (tx) => {
      const folder = await tx.lessonFolder.findUnique({
        where: { id: folderId },
        select: folderSelect,
      })
      if (!folder) {
        return { ok: false, error: 'Không tìm thấy thư mục cần sắp xếp.' }
      }

      const siblings = await tx.lessonFolder.findMany({
        where: { parentId: folder.parentId },
        orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
        select: folderSelect,
      })

      const currentIndex = siblings.findIndex((item) => item.id === folder.id)
      if (currentIndex === -1) {
        return { ok: false, error: 'Không tìm thấy thư mục trong danh sách cùng cấp.' }
      }

      const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1
      if (targetIndex < 0 || targetIndex >= siblings.length) {
        return { ok: true, data: { reordered: false } }
      }

      const ordered = [...siblings]
      const current = ordered[currentIndex]
      const swap = ordered[targetIndex]
      if (!current || !swap) {
        return { ok: true, data: { reordered: false } }
      }
      ordered[currentIndex] = swap
      ordered[targetIndex] = current

      for (let i = 0; i < ordered.length; i += 1) {
        const item = ordered[i]
        if (item && item.orderIndex !== i) {
          await tx.lessonFolder.update({
            where: { id: item.id },
            data: { orderIndex: i },
          })
        }
      }

      return { ok: true, data: { reordered: true } }
    })

    if (result.ok && result.data.reordered) {
      revalidateAfterLearnMutation()
    }
    return result
  } catch {
    return { ok: false, error: 'Không thể sắp xếp lại thứ tự thư mục.' }
  }
}

export async function deleteLessonFolderAction(
  input: DeleteLessonFolderInput
): Promise<ActionResult<DeleteLessonFolderResult>> {
  const parsed = deleteLessonFolderSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const { folderId } = parsed.data

  try {
    const result = await prisma.$transaction<ActionResult<DeleteLessonFolderResult>>(async (tx) => {
      const folder = await tx.lessonFolder.findUnique({
        where: { id: folderId },
        select: folderSelect,
      })
      if (!folder) {
        return { ok: false, error: 'Không tìm thấy thư mục cần xóa.' }
      }

      const [children, existingSiblings, directLessonUpdate] = await Promise.all([
        tx.lessonFolder.findMany({
          where: { parentId: folder.id },
          orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
          select: folderSelect,
        }),
        tx.lessonFolder.findMany({
          where: { parentId: folder.parentId, id: { not: folder.id } },
          select: folderSelect,
        }),
        tx.lesson.updateMany({
          where: { folderId: folder.id },
          data: { folderId: folder.parentId },
        }),
      ])

      const takenNames = existingSiblings.map((sibling) => sibling.name)
      let nextOrderIndex = getNextOrderIndex(existingSiblings)
      const renamedFolders: RenamedFolderSummary[] = []

      for (const child of children) {
        const resolvedName = resolveUniqueSiblingName(child.name, takenNames)
        takenNames.push(resolvedName)

        if (resolvedName !== child.name) {
          renamedFolders.push({
            id: child.id,
            oldName: child.name,
            newName: resolvedName,
          })
        }

        await tx.lessonFolder.update({
          where: { id: child.id },
          data: {
            parentId: folder.parentId,
            name: resolvedName,
            orderIndex: nextOrderIndex,
          },
        })
        nextOrderIndex += 1
      }

      await tx.lessonFolder.delete({
        where: { id: folder.id },
      })

      return {
        ok: true,
        data: {
          promotedFoldersCount: children.length,
          promotedLessonsCount: directLessonUpdate.count,
          renamedFolders,
        },
      }
    })

    if (result.ok) {
      revalidateAfterLearnMutation()
    }
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { ok: false, error: 'Xung đột tên thư mục khi đẩy thư mục con lên cấp trên.' }
    }
    return { ok: false, error: 'Không thể xóa thư mục bài học.' }
  }
}

export async function moveLessonToFolderAction(
  input: MoveLessonToFolderInput
): Promise<ActionResult<{ lessonId: string; folderId: string | null }>> {
  const parsed = moveLessonToFolderSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const { lessonId, folderId } = parsed.data

  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true },
    })
    if (!lesson) {
      return { ok: false, error: 'Không tìm thấy bài học cần di chuyển.' }
    }

    if (folderId !== null) {
      const folder = await prisma.lessonFolder.findUnique({
        where: { id: folderId },
        select: { id: true },
      })
      if (!folder) {
        return { ok: false, error: 'Không tìm thấy thư mục đích.' }
      }
    }

    const updated = await prisma.lesson.update({
      where: { id: lesson.id },
      data: { folderId },
      select: { id: true, folderId: true },
    })

    revalidateAfterLearnMutation()

    return {
      ok: true,
      data: {
        lessonId: updated.id,
        folderId: updated.folderId,
      },
    }
  } catch {
    return { ok: false, error: 'Không thể di chuyển bài học vào thư mục.' }
  }
}

export async function batchMoveLessonsToFolderAction(
  input: BatchMoveLessonsInput
): Promise<ActionResult<{ movedCount: number; folderId: string | null }>> {
  const parsed = batchMoveLessonsSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const uniqueLessonIds = Array.from(new Set(parsed.data.lessonIds))
  const { folderId } = parsed.data

  try {
    if (folderId !== null) {
      const folder = await prisma.lessonFolder.findUnique({
        where: { id: folderId },
        select: { id: true },
      })
      if (!folder) {
        return { ok: false, error: 'Không tìm thấy thư mục đích.' }
      }
    }

    const result = await prisma.lesson.updateMany({
      where: { id: { in: uniqueLessonIds } },
      data: { folderId },
    })

    if (result.count === 0) {
      return { ok: false, error: 'Không tìm thấy bài học phù hợp để di chuyển.' }
    }

    revalidateAfterLearnMutation()

    return {
      ok: true,
      data: {
        movedCount: result.count,
        folderId,
      },
    }
  } catch {
    return { ok: false, error: 'Không thể di chuyển hàng loạt bài học.' }
  }
}

export async function autoGroupLessonsByJlptAction(): Promise<
  ActionResult<AutoGroupLessonsByJlptResult>
> {
  try {
    const result = await prisma.$transaction<ActionResult<AutoGroupLessonsByJlptResult>>(
      async (tx) => {
        const ungroupedLessons = await tx.lesson.findMany({
          where: {
            folderId: null,
            jlptLevel: { not: null },
          },
          select: {
            id: true,
            jlptLevel: true,
          },
        })

        const lessonsByLevel = new Map<string, string[]>()
        for (const lesson of ungroupedLessons) {
          const normalized = lesson.jlptLevel?.trim().toUpperCase()
          if (!normalized) continue
          if (
            !JLPT_AUTO_GROUP_ORDER.includes(normalized as (typeof JLPT_AUTO_GROUP_ORDER)[number])
          ) {
            continue
          }
          const list = lessonsByLevel.get(normalized)
          if (list) {
            list.push(lesson.id)
          } else {
            lessonsByLevel.set(normalized, [lesson.id])
          }
        }

        if (lessonsByLevel.size === 0) {
          return {
            ok: true,
            data: {
              createdFoldersCount: 0,
              movedLessonsCount: 0,
              groups: [],
            },
          }
        }

        const rootFolders = await tx.lessonFolder.findMany({
          where: { parentId: null },
          select: folderSelect,
        })
        const rootByKey = new Map(
          rootFolders.map((folder) => [normalizeNameKey(folder.name), folder])
        )
        let nextOrderIndex = getNextOrderIndex(rootFolders)

        let createdFoldersCount = 0
        let movedLessonsCount = 0
        const groups: AutoGroupJlptGroupSummary[] = []

        for (const level of JLPT_AUTO_GROUP_ORDER) {
          const lessonIds = lessonsByLevel.get(level)
          if (!lessonIds || lessonIds.length === 0) continue

          const key = normalizeNameKey(level)
          let targetFolder = rootByKey.get(key)
          if (!targetFolder) {
            targetFolder = await tx.lessonFolder.create({
              data: {
                name: level,
                parentId: null,
                orderIndex: nextOrderIndex,
              },
              select: folderSelect,
            })
            nextOrderIndex += 1
            createdFoldersCount += 1
            rootByKey.set(key, targetFolder)
          }

          const updated = await tx.lesson.updateMany({
            where: { id: { in: lessonIds } },
            data: { folderId: targetFolder.id },
          })

          movedLessonsCount += updated.count
          groups.push({
            level,
            folderId: targetFolder.id,
            movedCount: updated.count,
          })
        }

        return {
          ok: true,
          data: {
            createdFoldersCount,
            movedLessonsCount,
            groups,
          },
        }
      }
    )

    if (result.ok && (result.data.createdFoldersCount > 0 || result.data.movedLessonsCount > 0)) {
      revalidateAfterLearnMutation()
    }
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { ok: false, error: 'Xung đột tên thư mục JLPT khi tự động gom nhóm.' }
    }
    return { ok: false, error: 'Không thể tự động gom bài học theo cấp JLPT.' }
  }
}
