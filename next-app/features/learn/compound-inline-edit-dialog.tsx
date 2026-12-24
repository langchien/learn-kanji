'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircleIcon, InfoIcon, SaveIcon } from 'lucide-react'
import { toast } from 'sonner'

import { updateCompoundInline } from '@/lib/learn/actions'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import {
  type CompoundInlineEditField,
  validateCompoundInlineEdit,
} from '@/lib/learn/inline-edit-schema'
import type { LearnCompoundItem } from '@/lib/learn/types'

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

  const handleFieldChange = (
    field: CompoundInlineEditField,
    setter: (value: string) => void,
    value: string
  ) => {
    setter(value)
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

    const payload = { compoundId: compound.id, hanViet, meaningVi, note }
    const validated = validateCompoundInlineEdit(payload)
    if (!validated.ok) {
      setFieldErrors(validated.fieldErrors)
      setSubmitError(validated.error)
      return
    }

    setIsSaving(true)
    setFieldErrors({})
    setSubmitError(null)

    try {
      const result = await updateCompoundInline(payload)
      if (!result.ok) {
        const nextFieldErrors: Partial<Record<CompoundInlineEditField, string>> = {}
        const fields: CompoundInlineEditField[] = ['hanViet', 'meaningVi', 'note']
        for (const field of fields) {
          const msg = result.fieldErrors?.[field]?.[0]
          if (msg) nextFieldErrors[field] = msg
        }
        setFieldErrors(nextFieldErrors)
        const message = result.error || 'Không thể lưu chỉnh sửa từ ghép.'
        setSubmitError(message)
        toast.error(message)
        return
      }

      onSaved(result.data.compound)
      toast.success(`Đã cập nhật từ ghép "${result.data.compound.word}".`)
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
                onChange={(e) => handleFieldChange('hanViet', setHanViet, e.target.value)}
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
                onChange={(e) => handleFieldChange('meaningVi', setMeaningVi, e.target.value)}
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
                onChange={(e) => handleFieldChange('note', setNote, e.target.value)}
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
