import type { z } from 'zod'

/** Kiểu trả về chuẩn cho Server Actions mới/được chuẩn hóa. */
export type ActionResult<T = void> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> }

/** Chuyển lỗi Zod thành thông điệp + lỗi theo từng trường. */
export function zodFailure(error: z.ZodError): {
  ok: false
  error: string
  fieldErrors: Record<string, string[]>
} {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_'
    ;(fieldErrors[key] ??= []).push(issue.message)
  }
  return {
    ok: false,
    error: error.issues[0]?.message ?? 'Dữ liệu đầu vào không hợp lệ.',
    fieldErrors,
  }
}
