export const MAX_LESSON_FOLDER_DEPTH = 4

export interface LessonFolderRecord {
  id: string
  name: string
  parentId: string | null
  orderIndex: number
}

export interface LessonFolderNode<TLesson> {
  id: string
  name: string
  parentId: string | null
  orderIndex: number
  depth: number
  pathNames: string[]
  children: LessonFolderNode<TLesson>[]
  directLessons: TLesson[]
  descendantLessonIds: string[]
  totalKanjiCount: number
  learnedKanjiCount: number
  percentage: number
}

export interface LessonTreeResult<TLesson> {
  roots: LessonFolderNode<TLesson>[]
  rootLessons: TLesson[]
  folderById: Map<string, LessonFolderNode<TLesson>>
  pathLabelByFolderId: Map<string, string>
}

export interface BuildLessonFolderTreeOptions<TLesson> {
  getFolderId: (lesson: TLesson) => string | null
  getLessonId: (lesson: TLesson) => string
  getKanjiIds: (lesson: TLesson) => readonly string[]
  getLearnedKanjiIds?: (lesson: TLesson) => readonly string[]
  compareLessons?: (a: TLesson, b: TLesson) => number
}

export interface FolderOption {
  id: string
  name: string
  depth: number
  pathNames: string[]
  pathLabel: string
}

export type FolderCheckboxState = 'checked' | 'indeterminate' | 'unchecked'

export interface CanMoveFolderResult {
  allowed: boolean
  reason?: string
}

export type NormalizeFolderPathResult =
  | { ok: true; hasValue: boolean; path: string[] | null; warnings: string[] }
  | { ok: false; error: string; warnings: string[] }

function compareFolders(a: LessonFolderRecord, b: LessonFolderRecord): number {
  if (a.orderIndex !== b.orderIndex) {
    return a.orderIndex - b.orderIndex
  }
  return a.name.localeCompare(b.name, 'vi')
}

function createFolderLookupMaps(folders: readonly LessonFolderRecord[]) {
  const recordById = new Map<string, LessonFolderRecord>()
  for (const folder of folders) {
    recordById.set(folder.id, folder)
  }

  const childrenByParentId = new Map<string, LessonFolderRecord[]>()
  const rootRecords: LessonFolderRecord[] = []

  for (const folder of folders) {
    if (folder.parentId === null || !recordById.has(folder.parentId)) {
      rootRecords.push(folder)
      continue
    }
    const list = childrenByParentId.get(folder.parentId)
    if (list) {
      list.push(folder)
    } else {
      childrenByParentId.set(folder.parentId, [folder])
    }
  }

  rootRecords.sort(compareFolders)
  for (const list of childrenByParentId.values()) {
    list.sort(compareFolders)
  }

  return { recordById, childrenByParentId, rootRecords }
}

/**
 * Xây dựng cây thư mục bài học đa cấp (tối đa 4 cấp khuyến nghị),
 * gộp tiến độ Kanji khử trùng lặp trên toàn bộ nhánh con cháu.
 */
export function buildLessonFolderTree<TLesson>(
  folders: readonly LessonFolderRecord[],
  lessons: readonly TLesson[],
  options: BuildLessonFolderTreeOptions<TLesson>
): LessonTreeResult<TLesson> {
  const { recordById, childrenByParentId, rootRecords } = createFolderLookupMaps(folders)
  const directLessonsByFolderId = new Map<string, TLesson[]>()
  const rootLessons: TLesson[] = []

  for (const lesson of lessons) {
    const folderId = options.getFolderId(lesson)
    if (!folderId || !recordById.has(folderId)) {
      rootLessons.push(lesson)
      continue
    }
    const list = directLessonsByFolderId.get(folderId)
    if (list) {
      list.push(lesson)
    } else {
      directLessonsByFolderId.set(folderId, [lesson])
    }
  }

  if (options.compareLessons) {
    rootLessons.sort(options.compareLessons)
    for (const list of directLessonsByFolderId.values()) {
      list.sort(options.compareLessons)
    }
  }

  const folderById = new Map<string, LessonFolderNode<TLesson>>()
  const pathLabelByFolderId = new Map<string, string>()
  const visited = new Set<string>()

  const buildNode = (
    record: LessonFolderRecord,
    depth: number,
    parentPathNames: string[]
  ): {
    node: LessonFolderNode<TLesson>
    kanjiSet: Set<string>
    learnedSet: Set<string>
  } => {
    visited.add(record.id)
    const pathNames = [...parentPathNames, record.name]
    const directLessons = directLessonsByFolderId.get(record.id) ?? []

    const kanjiSet = new Set<string>()
    const rawLearnedSet = new Set<string>()
    const seenLessonIds = new Set<string>()
    const descendantLessonIds: string[] = []

    for (const lesson of directLessons) {
      const lessonId = options.getLessonId(lesson)
      if (!seenLessonIds.has(lessonId)) {
        seenLessonIds.add(lessonId)
        descendantLessonIds.push(lessonId)
      }
      for (const kanjiId of options.getKanjiIds(lesson)) {
        kanjiSet.add(kanjiId)
      }
      if (options.getLearnedKanjiIds) {
        for (const learnedId of options.getLearnedKanjiIds(lesson)) {
          rawLearnedSet.add(learnedId)
        }
      }
    }

    const childRecords = childrenByParentId.get(record.id) ?? []
    const children: LessonFolderNode<TLesson>[] = []

    for (const childRecord of childRecords) {
      if (visited.has(childRecord.id)) continue
      const builtChild = buildNode(childRecord, depth + 1, pathNames)
      children.push(builtChild.node)

      for (const lessonId of builtChild.node.descendantLessonIds) {
        if (!seenLessonIds.has(lessonId)) {
          seenLessonIds.add(lessonId)
          descendantLessonIds.push(lessonId)
        }
      }
      for (const kanjiId of builtChild.kanjiSet) {
        kanjiSet.add(kanjiId)
      }
      for (const learnedId of builtChild.learnedSet) {
        rawLearnedSet.add(learnedId)
      }
    }

    let learnedKanjiCount = 0
    for (const learnedId of rawLearnedSet) {
      if (kanjiSet.has(learnedId)) {
        learnedKanjiCount += 1
      }
    }

    const totalKanjiCount = kanjiSet.size
    const percentage =
      totalKanjiCount > 0 ? Math.round((learnedKanjiCount / totalKanjiCount) * 100) : 0

    const node: LessonFolderNode<TLesson> = {
      id: record.id,
      name: record.name,
      parentId: record.parentId,
      orderIndex: record.orderIndex,
      depth,
      pathNames,
      children,
      directLessons,
      descendantLessonIds,
      totalKanjiCount,
      learnedKanjiCount,
      percentage,
    }

    folderById.set(node.id, node)
    pathLabelByFolderId.set(node.id, pathNames.join(' / '))

    return { node, kanjiSet, learnedSet: rawLearnedSet }
  }

  const roots: LessonFolderNode<TLesson>[] = []
  for (const rootRecord of rootRecords) {
    if (visited.has(rootRecord.id)) continue
    roots.push(buildNode(rootRecord, 1, []).node)
  }

  return {
    roots,
    rootLessons,
    folderById,
    pathLabelByFolderId,
  }
}

/** Trả về độ sâu của thư mục (null hoặc không tồn tại -> 0, gốc -> 1..4). Có bảo vệ cycle. */
export function getFolderDepth(
  folderId: string | null,
  folderRecordById: ReadonlyMap<string, LessonFolderRecord>
): number {
  if (!folderId) return 0
  let depth = 0
  let currentId: string | null = folderId
  const visited = new Set<string>()

  while (currentId) {
    if (visited.has(currentId)) break
    const record = folderRecordById.get(currentId)
    if (!record) break
    visited.add(currentId)
    depth += 1
    currentId = record.parentId
  }

  return depth
}

/** Trả về chiều cao cây con tính từ folderId (nút lá -> 1, cha của lá -> 2...). */
export function getSubtreeHeight(
  folderId: string,
  childrenByParentId: ReadonlyMap<string, readonly LessonFolderRecord[]>
): number {
  const measure = (id: string, activePath: Set<string>): number => {
    if (activePath.has(id)) return 0
    activePath.add(id)
    const children = childrenByParentId.get(id) ?? []
    let maxChildHeight = 0
    for (const child of children) {
      if (activePath.has(child.id)) continue
      const childHeight = measure(child.id, activePath)
      if (childHeight > maxChildHeight) {
        maxChildHeight = childHeight
      }
    }
    activePath.delete(id)
    return 1 + maxChildHeight
  }

  return measure(folderId, new Set<string>())
}

/** Kiểm tra xem có được phép di chuyển thư mục tới targetParentId hay không. */
export function canMoveFolder(
  folderId: string,
  targetParentId: string | null,
  folders: readonly LessonFolderRecord[]
): CanMoveFolderResult {
  const { recordById, childrenByParentId } = createFolderLookupMaps(folders)
  if (!recordById.has(folderId)) {
    return { allowed: false, reason: 'Không tìm thấy thư mục cần di chuyển.' }
  }

  if (targetParentId !== null) {
    if (targetParentId === folderId) {
      return { allowed: false, reason: 'Không thể di chuyển thư mục vào chính nó.' }
    }
    if (!recordById.has(targetParentId)) {
      return { allowed: false, reason: 'Không tìm thấy thư mục đích.' }
    }

    const visited = new Set<string>()
    let currentId: string | null = targetParentId
    while (currentId) {
      if (currentId === folderId) {
        return {
          allowed: false,
          reason: 'Không thể di chuyển thư mục vào thư mục con của chính nó.',
        }
      }
      if (visited.has(currentId)) break
      visited.add(currentId)
      currentId = recordById.get(currentId)?.parentId ?? null
    }
  }

  const targetDepth = targetParentId === null ? 0 : getFolderDepth(targetParentId, recordById)
  const subtreeHeight = getSubtreeHeight(folderId, childrenByParentId)
  if (targetDepth + subtreeHeight > MAX_LESSON_FOLDER_DEPTH) {
    return {
      allowed: false,
      reason: `Cây thư mục vượt quá độ sâu tối đa (${MAX_LESSON_FOLDER_DEPTH} cấp).`,
    }
  }

  return { allowed: true }
}

/** Trải phẳng cây thư mục theo thứ tự DFS để hiển thị trong dropdown/select. */
export function flattenFolderOptions<TLesson>(
  roots: readonly LessonFolderNode<TLesson>[]
): FolderOption[] {
  const options: FolderOption[] = []

  const visit = (nodes: readonly LessonFolderNode<TLesson>[]) => {
    for (const node of nodes) {
      options.push({
        id: node.id,
        name: node.name,
        depth: node.depth,
        pathNames: [...node.pathNames],
        pathLabel: node.pathNames.join(' / '),
      })
      if (node.children.length > 0) {
        visit(node.children)
      }
    }
  }

  visit(roots)
  return options
}

/** Xác định trạng thái checkbox tổng hợp của thư mục dựa trên các bài học đã chọn. */
export function getFolderCheckboxState<TLesson>(
  node: LessonFolderNode<TLesson>,
  selectedLessonIds: ReadonlySet<string> | readonly string[]
): FolderCheckboxState {
  const total = node.descendantLessonIds.length
  if (total === 0) return 'unchecked'

  const selectedSet =
    selectedLessonIds instanceof Set ? selectedLessonIds : new Set(selectedLessonIds)

  let selectedCount = 0
  for (const lessonId of node.descendantLessonIds) {
    if (selectedSet.has(lessonId)) {
      selectedCount += 1
    }
  }

  if (selectedCount === 0) return 'unchecked'
  if (selectedCount === total) return 'checked'
  return 'indeterminate'
}

/** Lấy danh sách ID các thư mục tổ tiên theo thứ tự từ gốc tới cha trực tiếp. */
export function getAncestorFolderIds(
  folderId: string | null,
  folderRecordById: ReadonlyMap<string, LessonFolderRecord>
): string[] {
  if (!folderId) return []
  const record = folderRecordById.get(folderId)
  if (!record) return []

  const ancestors: string[] = []
  const visited = new Set<string>([folderId])
  let currentId: string | null = record.parentId

  while (currentId) {
    if (visited.has(currentId)) break
    const parent = folderRecordById.get(currentId)
    if (!parent) break
    visited.add(currentId)
    ancestors.push(parent.id)
    currentId = parent.parentId
  }

  ancestors.reverse()
  return ancestors
}

/** Sinh tên không trùng lặp cùng cấp (so sánh không phân biệt hoa/thường sau trim). */
export function resolveUniqueSiblingName(
  baseName: string,
  existingNames: Iterable<string>
): string {
  const trimmedBase = baseName.trim()
  const taken = new Set<string>()
  for (const existing of existingNames) {
    taken.add(existing.trim().toLowerCase())
  }

  if (!taken.has(trimmedBase.toLowerCase())) {
    return trimmedBase
  }

  let suffix = 2
  while (taken.has(`${trimmedBase} (${suffix})`.toLowerCase())) {
    suffix += 1
  }
  return `${trimmedBase} (${suffix})`
}

/** Chuẩn hóa đường dẫn thư mục từ payload import/backup (hỗ trợ undefined, null, string, string[]). */
export function normalizeFolderPath(raw: unknown): NormalizeFolderPathResult {
  if (raw === undefined) {
    return { ok: true, hasValue: false, path: null, warnings: [] }
  }

  if (raw === null) {
    return { ok: true, hasValue: true, path: null, warnings: [] }
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) {
      return { ok: true, hasValue: true, path: null, warnings: [] }
    }

    const warnings = [`Đường dẫn thư mục "${trimmed}" dạng chuỗi đã được tự tách theo dấu "/".`]
    const segments = trimmed.split('/').map((part) => part.trim())
    if (segments.some((part) => part.length === 0)) {
      return {
        ok: false,
        error: 'Đường dẫn thư mục chứa đoạn rỗng không hợp lệ.',
        warnings,
      }
    }
    if (segments.length > MAX_LESSON_FOLDER_DEPTH) {
      return {
        ok: false,
        error: `Đường dẫn thư mục vượt quá độ sâu tối đa (${MAX_LESSON_FOLDER_DEPTH} cấp).`,
        warnings,
      }
    }

    return { ok: true, hasValue: true, path: segments, warnings }
  }

  if (Array.isArray(raw)) {
    if (raw.length === 0) {
      return { ok: true, hasValue: true, path: null, warnings: [] }
    }

    const segments: string[] = []
    for (const item of raw) {
      if (typeof item !== 'string') {
        return {
          ok: false,
          error: 'Mỗi phần tử trong đường dẫn thư mục phải là chuỗi ký tự.',
          warnings: [],
        }
      }
      const trimmed = item.trim()
      if (!trimmed) {
        return {
          ok: false,
          error: 'Đường dẫn thư mục chứa đoạn rỗng không hợp lệ.',
          warnings: [],
        }
      }
      segments.push(trimmed)
    }

    if (segments.length > MAX_LESSON_FOLDER_DEPTH) {
      return {
        ok: false,
        error: `Đường dẫn thư mục vượt quá độ sâu tối đa (${MAX_LESSON_FOLDER_DEPTH} cấp).`,
        warnings: [],
      }
    }

    return { ok: true, hasValue: true, path: segments, warnings: [] }
  }

  return {
    ok: false,
    error: 'Đường dẫn thư mục phải là mảng chuỗi, chuỗi hoặc null.',
    warnings: [],
  }
}

/** Lấy danh sách ID bài học thuộc thư mục và toàn bộ thư mục con cháu. */
export function getDescendantLessonIds<TLesson>(
  folderId: string,
  folderById: ReadonlyMap<string, LessonFolderNode<TLesson>>
): string[] {
  const node = folderById.get(folderId)
  return node ? [...node.descendantLessonIds] : []
}

/** Xây dựng bản đồ folderId -> mảng tên từ gốc tới chính nó (phục vụ Backup v2). */
export function buildFolderPathMap(folders: readonly LessonFolderRecord[]): Map<string, string[]> {
  const recordById = new Map<string, LessonFolderRecord>()
  for (const folder of folders) {
    recordById.set(folder.id, folder)
  }

  const pathMap = new Map<string, string[]>()

  for (const folder of folders) {
    const segments: string[] = []
    const visited = new Set<string>()
    let currentId: string | null = folder.id

    while (currentId) {
      if (visited.has(currentId)) break
      const current = recordById.get(currentId)
      if (!current) break
      visited.add(currentId)
      segments.push(current.name)
      currentId = current.parentId
    }

    segments.reverse()
    pathMap.set(folder.id, segments)
  }

  return pathMap
}
