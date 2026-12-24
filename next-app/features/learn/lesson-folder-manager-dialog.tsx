'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { FolderPlusIcon, LayersIcon, SparklesIcon } from 'lucide-react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import type { ActionResult } from '@/lib/action-result'
import type { LearnLessonGroup } from '@/lib/learn/types'
import {
  autoGroupLessonsByJlptAction,
  createLessonFolderAction,
  deleteLessonFolderAction,
  moveLessonFolderAction,
  moveLessonToFolderAction,
  renameLessonFolderAction,
  reorderLessonFolderAction,
} from '@/lib/lesson-folders/actions'
import { MAX_LESSON_FOLDER_NAME_LENGTH } from '@/lib/lesson-folders/schema'
import {
  buildLessonFolderTree,
  flattenFolderOptions,
  MAX_LESSON_FOLDER_DEPTH,
  type LessonFolderNode,
  type LessonFolderRecord,
} from '@/lib/lesson-folders/tree'
import {
  FolderManagerFolderNode,
  FolderManagerLessonRow,
  ROOT_FOLDER_SENTINEL,
  type SelectOptionItem,
} from './lesson-folder-manager-row'

const JLPT_LEVELS = new Set(['N5', 'N4', 'N3', 'N2', 'N1'])

export interface LessonFolderManagerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  lessons: LearnLessonGroup[]
  lessonFolders: LessonFolderRecord[]
}

export function LessonFolderManagerDialog({
  open,
  onOpenChange,
  lessons,
  lessonFolders,
}: LessonFolderManagerDialogProps) {
  const router = useRouter()
  const [newFolderName, setNewFolderName] = React.useState('')
  const [newParentValue, setNewParentValue] = React.useState(ROOT_FOLDER_SENTINEL)
  const [isBusy, setIsBusy] = React.useState(false)
  const [deleteTarget, setDeleteTarget] = React.useState<LessonFolderNode<LearnLessonGroup> | null>(
    null
  )

  const tree = React.useMemo(
    () =>
      buildLessonFolderTree(lessonFolders, lessons, {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: (lesson) => lesson.kanjiIds,
      }),
    [lessonFolders, lessons]
  )

  const flattenedFolders = React.useMemo(() => flattenFolderOptions(tree.roots), [tree.roots])

  const createParentItems = React.useMemo<SelectOptionItem[]>(() => {
    const items: SelectOptionItem[] = [{ value: ROOT_FOLDER_SENTINEL, label: 'Thư mục gốc' }]
    for (const opt of flattenedFolders) {
      if (opt.depth < MAX_LESSON_FOLDER_DEPTH) {
        items.push({ value: opt.id, label: opt.pathLabel })
      }
    }
    return items
  }, [flattenedFolders])

  const lessonTargetItems = React.useMemo<SelectOptionItem[]>(
    () => [
      { value: ROOT_FOLDER_SENTINEL, label: 'Cấp gốc (Chưa phân loại)' },
      ...flattenedFolders.map((opt) => ({ value: opt.id, label: opt.pathLabel })),
    ],
    [flattenedFolders]
  )

  const eligibleJlptCount = React.useMemo(
    () =>
      tree.rootLessons.filter((lesson) => {
        const level = lesson.jlptLevel?.trim().toUpperCase()
        return Boolean(level && JLPT_LEVELS.has(level))
      }).length,
    [tree.rootLessons]
  )

  const effectiveNewParentValue = createParentItems.some((item) => item.value === newParentValue)
    ? newParentValue
    : ROOT_FOLDER_SENTINEL

  const runAction = async <T,>(
    task: () => Promise<ActionResult<T>>,
    fallbackError: string,
    onSuccess: (data: T) => void
  ): Promise<boolean> => {
    if (isBusy) return false
    setIsBusy(true)
    try {
      const res = await task()
      if (!res.ok) {
        toast.error(res.error || fallbackError)
        return false
      }
      onSuccess(res.data)
      router.refresh()
      return true
    } catch {
      toast.error(fallbackError)
      return false
    } finally {
      setIsBusy(false)
    }
  }

  const handleCreateFolder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = newFolderName.trim()
    if (!trimmed || isBusy) return
    if (trimmed.includes('/')) {
      toast.error('Tên thư mục không được chứa ký tự "/".')
      return
    }
    const parentId =
      effectiveNewParentValue === ROOT_FOLDER_SENTINEL ? null : effectiveNewParentValue
    await runAction(
      () => createLessonFolderAction({ name: trimmed, parentId }),
      'Không thể tạo thư mục.',
      (data) => {
        setNewFolderName('')
        toast.success(`Đã tạo thư mục "${data.name}".`)
      }
    )
  }

  const handleAutoGroupJlpt = () =>
    void runAction(
      () => autoGroupLessonsByJlptAction(),
      'Không thể tự động nhóm theo JLPT.',
      (data) => {
        if (data.movedLessonsCount === 0) {
          toast.info('Không có bài học cấp gốc nào phù hợp để nhóm theo JLPT.')
        } else {
          toast.success(
            `Đã gom ${data.movedLessonsCount} bài học vào ${data.groups.length} thư mục JLPT.`
          )
        }
      }
    )

  const handleReorderFolder = (folderId: string, direction: 'up' | 'down') =>
    void runAction(
      () => reorderLessonFolderAction({ folderId, direction }),
      'Không thể sắp xếp lại thứ tự thư mục.',
      (data) => {
        if (data.reordered) toast.success('Đã cập nhật thứ tự thư mục.')
      }
    )

  const handleRenameFolder = (folderId: string, nextName: string): Promise<boolean> => {
    if (nextName.includes('/')) {
      toast.error('Tên thư mục không được chứa ký tự "/".')
      return Promise.resolve(false)
    }
    return runAction(
      () => renameLessonFolderAction({ folderId, name: nextName }),
      'Không thể đổi tên thư mục.',
      (data) => toast.success(`Đã đổi tên thư mục thành "${data.name}".`)
    )
  }

  const handleMoveFolder = (folderId: string, targetParentId: string | null) =>
    void runAction(
      () => moveLessonFolderAction({ folderId, targetParentId }),
      'Không thể di chuyển thư mục.',
      (data) => toast.success(`Đã di chuyển thư mục "${data.name}".`)
    )

  const handleMoveLesson = (lessonId: string, nextFolderId: string | null) =>
    void runAction(
      () => moveLessonToFolderAction({ lessonId, folderId: nextFolderId }),
      'Không thể chuyển bài học.',
      () => toast.success('Đã cập nhật thư mục cho bài học.')
    )

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    const { id: targetId, name: targetName } = deleteTarget
    void runAction(
      () => deleteLessonFolderAction({ folderId: targetId }),
      'Không thể xóa thư mục.',
      (data) => {
        const renamedNote =
          data.renamedFolders.length > 0
            ? ` Đã tự đổi tên do trùng: ${data.renamedFolders
                .map((item) => `"${item.oldName}" → "${item.newName}"`)
                .join(', ')}.`
            : ''
        toast.success(
          `Đã xóa thư mục "${targetName}". Đã đẩy ${data.promotedFoldersCount} thư mục con và ${data.promotedLessonsCount} bài học lên cấp trên.${renamedNote}`
        )
        setDeleteTarget(null)
      }
    )
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-4 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LayersIcon className="size-4 text-primary" />
              Quản lý thư mục bài học
            </DialogTitle>
            <DialogDescription>
              Sắp xếp bài học theo cây tối đa {MAX_LESSON_FOLDER_DEPTH} cấp. Xóa thư mục không làm
              mất bài học hay chữ Hán.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2.5">
            <form
              onSubmit={(event) => void handleCreateFolder(event)}
              className="flex flex-wrap items-center gap-2"
            >
              <Input
                value={newFolderName}
                onChange={(event) => setNewFolderName(event.target.value)}
                placeholder="Tên thư mục mới (không dùng /)"
                aria-label="Tên thư mục mới"
                maxLength={MAX_LESSON_FOLDER_NAME_LENGTH}
                disabled={isBusy}
                className="min-w-44 flex-1"
              />
              <Select
                value={effectiveNewParentValue}
                items={createParentItems}
                disabled={isBusy}
                onValueChange={(value) => {
                  if (typeof value === 'string') setNewParentValue(value)
                }}
              >
                <SelectTrigger className="w-44 shrink-0" aria-label="Chọn thư mục cha">
                  <SelectValue placeholder="Thư mục gốc" />
                </SelectTrigger>
                <SelectContent align="end" alignItemWithTrigger={false} className="min-w-52">
                  {createParentItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" disabled={isBusy || newFolderName.trim().length === 0}>
                {isBusy ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <FolderPlusIcon data-icon="inline-start" />
                )}
                Tạo thư mục
              </Button>
            </form>

            {eligibleJlptCount > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/30 px-3 py-2">
                <span className="text-xs text-muted-foreground">
                  Có{' '}
                  <span className="font-medium text-foreground tabular-nums">
                    {eligibleJlptCount}
                  </span>{' '}
                  bài học chưa phân loại có nhãn JLPT (N5–N1).
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={handleAutoGroupJlpt}
                >
                  <SparklesIcon data-icon="inline-start" />
                  Tự động nhóm theo JLPT ({eligibleJlptCount})
                </Button>
              </div>
            )}
          </div>

          <Separator />

          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
            {tree.roots.length === 0 && tree.rootLessons.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Chưa có thư mục hoặc bài học nào.
              </p>
            )}

            {tree.roots.map((root, idx) => (
              <FolderManagerFolderNode
                key={root.id}
                node={root}
                siblingIndex={idx}
                siblingCount={tree.roots.length}
                allFolders={lessonFolders}
                flattenedFolders={flattenedFolders}
                lessonTargetItems={lessonTargetItems}
                isBusy={isBusy}
                onReorderFolder={handleReorderFolder}
                onRenameFolder={handleRenameFolder}
                onMoveFolder={handleMoveFolder}
                onRequestDelete={setDeleteTarget}
                onMoveLesson={handleMoveLesson}
              />
            ))}

            {tree.rootLessons.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center gap-2 px-1">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Chưa phân loại
                  </span>
                  <Badge variant="outline" className="tabular-nums">
                    {tree.rootLessons.length} bài
                  </Badge>
                </div>
                {tree.rootLessons.map((lesson) => (
                  <FolderManagerLessonRow
                    key={lesson.id}
                    lesson={lesson}
                    indentPx={0}
                    currentFolderId={null}
                    lessonTargetItems={lessonTargetItems}
                    isBusy={isBusy}
                    onMoveLesson={handleMoveLesson}
                  />
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Đóng</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isBusy) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa thư mục &ldquo;{deleteTarget?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && (
                <>
                  {deleteTarget.children.length} thư mục con trực tiếp và{' '}
                  {deleteTarget.directLessons.length} bài học trực tiếp sẽ được chuyển lên{' '}
                  {deleteTarget.parentId ? 'thư mục cha' : 'cấp gốc (Chưa phân loại)'}. Không có bài
                  học hay chữ Hán nào bị xóa.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBusy}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isBusy}
              onClick={handleConfirmDelete}
            >
              {isBusy && <Spinner data-icon="inline-start" />}
              Xóa thư mục
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
