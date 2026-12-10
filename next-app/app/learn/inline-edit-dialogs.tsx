'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircleIcon, InfoIcon, SaveIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import {
  type CompoundInlineEditField,
  type KanjiInlineEditField,
  parseSimilarKanjisInput,
  validateCompoundInlineEdit,
  validateKanjiInlineEdit,
} from '@/lib/learn/inline-edit-schema'
import type { LearnCompoundItem, LearnKanjiDetail } from '@/lib/learn/types'

import { type UpdatedKanjiInlineData, updateCompoundInline, updateKanjiInline } from './actions'

export interface KanjiInlineEditDialogProps {
  kanji: LearnKanjiDetail | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (updated: UpdatedKanjiInlineData) => void
}

export function KanjiInlineEditDialog({
  kanji,
  open,
  onOpenChange,
  onSaved,
}: KanjiInlineEditDialogProps) {
  const router = useRouter()
  const [hanViet, setHanViet] = React.useState(kanji?.hanViet ?? '')
  const [meaningVi, setMeaningVi] = React.useState(kanji?.meaningVi ?? '')
  const [mnemonic, setMnemonic] = React.useState(kanji?.mnemonic ?? '')
  const [similarKanjisInput, setSimilarKanjisInput] = React.useState(
    kanji ? kanji.similarKanjis.map((item) => item.character).join(', ') : ''
  )
  const [fieldErrors, setFieldErrors] = React.useState<
    Partial<Record<KanjiInlineEditField, string>>
  >({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)

  const parsedSimilar = React.useMemo(
    () => parseSimilarKanjisInput(similarKanjisInput, kanji?.character),
    [similarKanjisInput, kanji?.character]
  )

  const clearFieldError = (field: KanjiInlineEditField) => {
    setSubmitError(null)
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!kanji || isSaving) return

    const validated = validateKanjiInlineEdit({
      kanjiId: kanji.id,
      character: kanji.character,
      hanViet,
      meaningVi,
      mnemonic,
      similarKanjisInput,
    })

    if (!validated.ok) {
      setFieldErrors(validated.fieldErrors)
      setSubmitError(validated.error)
      return
    }

    setIsSaving(true)
    setFieldErrors({})
    setSubmitError(null)

    try {
      const result = await updateKanjiInline({
        kanjiId: kanji.id,
        character: kanji.character,
        hanViet,
        meaningVi,
        mnemonic,
        similarKanjisInput,
      })

      if (!result.ok || !result.kanji) {
        setFieldErrors(result.fieldErrors ?? {})
        const message = result.error ?? 'Không thể lưu chỉnh sửa chữ Hán.'
        setSubmitError(message)
        toast.error(message)
        return
      }

      onSaved(result.kanji)
      toast.success(`Đã cập nhật thông tin chữ "${result.kanji.character}".`)
      onOpenChange(false)
      router.refresh()
    } catch {
      const message = 'Đã xảy ra lỗi kết nối khi lưu chỉnh sửa chữ Hán.'
      setSubmitError(message)
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSaving && onOpenChange(nextOpen)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Sửa nhanh chữ {kanji ? `"${kanji.character}"` : 'Hán'}</DialogTitle>
          <DialogDescription>
            Chỉnh sửa trực tiếp âm Hán Việt, nghĩa tiếng Việt, câu chuyện chiết tự và chữ dễ nhìn
            nhầm mà không cần import lại JSON.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          {submitError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Chưa thể lưu thay đổi</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(fieldErrors.hanViet) || undefined}>
              <FieldLabel htmlFor="kanji-inline-han-viet">Âm Hán Việt</FieldLabel>
              <Input
                id="kanji-inline-han-viet"
                value={hanViet}
                onChange={(e) => {
                  setHanViet(e.target.value)
                  clearFieldError('hanViet')
                }}
                placeholder="Ví dụ: ĐIỆN"
                aria-invalid={Boolean(fieldErrors.hanViet) || undefined}
                disabled={isSaving}
              />
              <FieldDescription>
                Hệ thống tự động chuẩn hóa viết hoa âm Hán Việt khi lưu.
              </FieldDescription>
              {fieldErrors.hanViet && <FieldError>{fieldErrors.hanViet}</FieldError>}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.meaningVi) || undefined}>
              <FieldLabel htmlFor="kanji-inline-meaning-vi">Nghĩa tiếng Việt</FieldLabel>
              <Input
                id="kanji-inline-meaning-vi"
                value={meaningVi}
                onChange={(e) => {
                  setMeaningVi(e.target.value)
                  clearFieldError('meaningVi')
                }}
                placeholder="Ví dụ: Điện, tia chớp"
                aria-invalid={Boolean(fieldErrors.meaningVi) || undefined}
                disabled={isSaving}
              />
              {fieldErrors.meaningVi && <FieldError>{fieldErrors.meaningVi}</FieldError>}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.mnemonic) || undefined}>
              <FieldLabel htmlFor="kanji-inline-mnemonic">Câu chuyện chiết tự</FieldLabel>
              <Textarea
                id="kanji-inline-mnemonic"
                value={mnemonic}
                onChange={(e) => {
                  setMnemonic(e.target.value)
                  clearFieldError('mnemonic')
                }}
                rows={4}
                placeholder="Nhập câu chuyện chiết tự tiếng Việt gắn với bộ thủ..."
                aria-invalid={Boolean(fieldErrors.mnemonic) || undefined}
                disabled={isSaving}
              />
              {fieldErrors.mnemonic && <FieldError>{fieldErrors.mnemonic}</FieldError>}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.similarKanjisInput) || undefined}>
              <FieldLabel htmlFor="kanji-inline-similar">Chữ dễ nhìn nhầm</FieldLabel>
              <Input
                id="kanji-inline-similar"
                value={similarKanjisInput}
                onChange={(e) => {
                  setSimilarKanjisInput(e.target.value)
                  clearFieldError('similarKanjisInput')
                }}
                placeholder="Ví dụ: 雷, 雪, 雲"
                aria-invalid={Boolean(fieldErrors.similarKanjisInput) || undefined}
                disabled={isSaving}
              />
              <FieldDescription>
                Nhập từng chữ Hán đơn lẻ, phân cách bằng dấu phẩy, khoảng trắng hoặc xuống dòng.
              </FieldDescription>

              <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border bg-muted/30 px-3 py-2">
                <span className="text-xs text-muted-foreground">Xem trước:</span>
                {parsedSimilar.characters.length === 0 ? (
                  <span className="text-xs text-muted-foreground">Chưa có chữ nào</span>
                ) : (
                  parsedSimilar.characters.map((ch) => (
                    <Badge key={ch} variant="secondary" className="text-sm font-medium">
                      {ch}
                    </Badge>
                  ))
                )}
              </div>

              {parsedSimilar.removedSelf && kanji && (
                <FieldDescription>
                  Hệ thống tự động bỏ chính chữ &quot;{kanji.character}&quot; khỏi danh sách.
                </FieldDescription>
              )}

              {fieldErrors.similarKanjisInput && (
                <FieldError>{fieldErrors.similarKanjisInput}</FieldError>
              )}
            </Field>
          </FieldGroup>

          <Alert>
            <InfoIcon />
            <AlertTitle>Lưu ý khi import lại JSON</AlertTitle>
            <AlertDescription>
              Chỉnh sửa tại đây cập nhật ngay vào kho chữ. Nếu sau này bạn import lại bài học JSON
              chứa chữ này, các trường văn bản từ file JSON mới sẽ ghi đè phần đã sửa tay.
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export interface CompoundInlineEditDialogProps {
  compound: LearnCompoundItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (updated: LearnCompoundItem) => void
}

export function CompoundInlineEditDialog({
  compound,
  open,
  onOpenChange,
  onSaved,
}: CompoundInlineEditDialogProps) {
  const router = useRouter()
  const [hanViet, setHanViet] = React.useState(compound?.hanViet ?? '')
  const [meaningVi, setMeaningVi] = React.useState(compound?.meaningVi ?? '')
  const [note, setNote] = React.useState(compound?.note ?? '')
  const [fieldErrors, setFieldErrors] = React.useState<
    Partial<Record<CompoundInlineEditField, string>>
  >({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)

  const clearFieldError = (field: CompoundInlineEditField) => {
    setSubmitError(null)
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!compound || isSaving) return

    const validated = validateCompoundInlineEdit({
      compoundId: compound.id,
      hanViet,
      meaningVi,
      note,
    })

    if (!validated.ok) {
      setFieldErrors(validated.fieldErrors)
      setSubmitError(validated.error)
      return
    }

    setIsSaving(true)
    setFieldErrors({})
    setSubmitError(null)

    try {
      const result = await updateCompoundInline({
        compoundId: compound.id,
        hanViet,
        meaningVi,
        note,
      })

      if (!result.ok || !result.compound) {
        setFieldErrors(result.fieldErrors ?? {})
        const message = result.error ?? 'Không thể lưu chỉnh sửa từ ghép.'
        setSubmitError(message)
        toast.error(message)
        return
      }

      onSaved(result.compound)
      toast.success(`Đã cập nhật từ ghép "${result.compound.word}".`)
      onOpenChange(false)
      router.refresh()
    } catch {
      const message = 'Đã xảy ra lỗi kết nối khi lưu chỉnh sửa từ ghép.'
      setSubmitError(message)
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSaving && onOpenChange(nextOpen)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sửa từ ghép {compound ? `"${compound.word}"` : ''}</DialogTitle>
          <DialogDescription>
            Cập nhật phiên âm Hán Việt, nghĩa tiếng Việt và ghi chú giải nghĩa ghép từ.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          {submitError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Chưa thể lưu thay đổi</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(fieldErrors.hanViet) || undefined}>
              <FieldLabel htmlFor="compound-inline-han-viet">Phiên âm Hán Việt</FieldLabel>
              <Input
                id="compound-inline-han-viet"
                value={hanViet}
                onChange={(e) => {
                  setHanViet(e.target.value)
                  clearFieldError('hanViet')
                }}
                placeholder="Ví dụ: Điện xa"
                aria-invalid={Boolean(fieldErrors.hanViet) || undefined}
                disabled={isSaving}
              />
              {fieldErrors.hanViet && <FieldError>{fieldErrors.hanViet}</FieldError>}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.meaningVi) || undefined}>
              <FieldLabel htmlFor="compound-inline-meaning-vi">Nghĩa tiếng Việt</FieldLabel>
              <Input
                id="compound-inline-meaning-vi"
                value={meaningVi}
                onChange={(e) => {
                  setMeaningVi(e.target.value)
                  clearFieldError('meaningVi')
                }}
                placeholder="Ví dụ: Tàu điện"
                aria-invalid={Boolean(fieldErrors.meaningVi) || undefined}
                disabled={isSaving}
              />
              {fieldErrors.meaningVi && <FieldError>{fieldErrors.meaningVi}</FieldError>}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.note) || undefined}>
              <FieldLabel htmlFor="compound-inline-note">Ghi chú ghép từ</FieldLabel>
              <Textarea
                id="compound-inline-note"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value)
                  clearFieldError('note')
                }}
                rows={3}
                placeholder="Giải thích cách ghép nghĩa từ các chữ Hán (có thể để trống)..."
                aria-invalid={Boolean(fieldErrors.note) || undefined}
                disabled={isSaving}
              />
              {fieldErrors.note && <FieldError>{fieldErrors.note}</FieldError>}
            </Field>
          </FieldGroup>

          <Alert>
            <InfoIcon />
            <AlertTitle>Lưu ý khi import lại JSON</AlertTitle>
            <AlertDescription>
              Nếu sau này bạn import lại file JSON bài học có chứa từ ghép này, nội dung văn bản từ
              JSON sẽ ghi đè phần đã sửa tay.
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
