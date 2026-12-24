# Refactor Checklist — `learn-kanji`

## Pha 1: Dọn nền, cấu hình & chốt ranh giới Domain

### 1.1 Khóa ranh giới nghiệp vụ `KanjiTranslatorFab`
- [x] Ẩn `KanjiTranslatorFab` trên các route `/quiz`, `/review`, `/flashcards` (`app-shell.tsx`)
- [x] Thêm công tắc `Switch` mặc định ẩn âm đọc Nhật (On/Kun/Kana/Furigana) & cập nhật mô tả (`kanji-translator-fab.tsx`)
- [x] Bổ sung ghi chú ranh giới nghiệp vụ cho `KanjiTranslatorFab` (`docs/01-prd-nghiep-vu.md`)

### 1.2 Xóa dead code & chuẩn hóa module KanjiVG
- [x] Xóa dead shim `next-app/app/review/flashcard-player.tsx`
- [x] Gom module về `next-app/lib/kanjivg/` (`path.ts`, `svg-parser.ts`, `path.test.ts`) không tạo barrel
- [x] Cập nhật direct import tại các file liên quan
- [x] Bỏ dynamic `import()` ghép chuỗi trong `print-data.ts`, thay bằng static import
- [x] Chuyển test runner sang `tsx --test` (`tsx` trong `devDependencies`) để hỗ trợ alias `@/`

### 1.3 Tối ưu Bundle
- [x] Bật `experimental.optimizePackageImports: ['lucide-react']` (`next.config.ts`)
- [x] Lazy-load `KanjiTranslatorFab` bằng `next/dynamic` với `ssr: false` (`app-shell.tsx`)

### 1.4 Chuẩn hóa `package.json` & Script kiểm tra
- [x] Chuyển `shadcn` sang `devDependencies` và đồng bộ `pnpm-lock.yaml`
- [x] Thêm script `"check": "pnpm typecheck && pnpm lint && pnpm test"`

### Nghiệm thu Pha 1
- [x] `pnpm check` pass 100% (typecheck + eslint + 78/78 tests)
- [x] `pnpm build` (`output: 'standalone'`) thành công, hết cảnh báo dynamic import ở `print-data.ts`
- [x] Không còn tham chiếu tới đường dẫn cũ
- [ ] Kiểm tra thủ công trên trình duyệt (`/quiz`, `/review`, `/flashcards`, `/learn`, `/learn/print`, footer)
- [x] Tạo commit riêng cho Pha 1

## Pha 2: Chuẩn hóa Data Layer, Prisma 7 & Server Actions

### 2.1 Tối ưu `lib/learn/queries.ts`
- [x] Thay `.include()` lồng 3 cấp bằng `select` + `satisfies Prisma.KanjiSelect` (`learnKanjiSelect`)
- [x] Chuyển `rawLessons`, `rawBaseRadicals`, `rawTopics` sang `select` tường minh
- [x] Gộp 4 truy vấn vào một `Promise.all` duy nhất
- [x] Xóa truy vấn thừa `existingSimilarKanjis`, thay bằng `Map` dựng từ `rawKanjis`

### 2.2 Xóa waterfall & `React.cache()`
- [x] `app/quiz/page.tsx`: chạy song song `loadQuizWorkspaceData` và truy vấn `mistakeBank` bằng `Promise.all`
- [x] Bọc `cache()` cho `getLearnPageData`, `getDashboardData`, `getFlashcardStats`
- [x] `loadQuizWorkspaceData` dùng wrapper `cache()` nhận tham số nguyên thủy
- [x] Bỏ lớp `cache()` cục bộ ở `app/learn/print/page.tsx`

### 2.3 Chuẩn hóa Server Actions
- [x] Tạo `lib/action-result.ts` (`ActionResult<T>` + `zodFailure`)
- [x] Gộp `app/flashcards/actions.ts` vào `lib/flashcard/actions.ts` và cập nhật import
- [x] Thêm Zod cho `lib/flashcard/actions.ts` (`loadFlashcardDeck`, `gradeFlashcard`, `undoFlashcardGrade`)
- [x] Thêm Zod cho `lib/mistakes/actions.ts` (`recordMistake`, `markMistakesMastered`)
- [x] Thêm Zod `rawJson` cho 4 action trong `app/import/actions.ts`

### 2.4 Gom `revalidatePath`
- [x] Tạo `lib/revalidate.ts` với 4 helper theo domain
- [x] Thay toàn bộ `revalidatePath` rời rạc ở 4 file action bằng helper
- [x] Vá route thiếu: import (`/flashcards`, `/mistakes`), learn (`/flashcards`, `/learn/print`), mistakes (`/`)

### 2.5 `loading.tsx` & `error.tsx`
- [x] Tạo `components/route-error-view.tsx` (`Alert` + nút Thử lại)
- [x] Tạo `components/route-loading-skeleton.tsx` (`Skeleton`)
- [x] Thêm `loading.tsx` / `error.tsx` cho `app`, `learn`, `quiz`, `review`, `flashcards`, `mistakes`

### Xử lý cảnh báo build (bổ sung Pha 2)
- [x] Chuyển hợp đồng import về 
ext-app/lib/import/03-import-contract.json, import tĩnh ở pp/import/page.tsx, cập nhật test, seed-sample.ts và các tham chiếu docs
- [x] Thêm `/*turbopackIgnore: true*/` cho đọc file KanjiVG động trong print-data.ts (public/ đã được Dockerfile copy vào standalone)
- [x] Ghi chú: markMistakesMastered([]) giữ hành vi trả count: 0 (idempotent), chỉ chặn phần tử không hợp lệ

### Nghiệm thu Pha 2
- [x] `pnpm check` pass 100% (typecheck + eslint + 78/78 tests)
- [x] `pnpm build` (`output: 'standalone'`) thành công
- [x] Kiểm tra tĩnh: hết `include` lồng 3 cấp, hết `existingSimilarKanjis`, `revalidatePath` chỉ còn trong `lib/revalidate.ts`
- [ ] Kiểm tra thủ công trên trình duyệt (`/learn`, `/flashcards`, `/quiz`, `/mistakes`, giả lập DB lỗi)
- [x] Tạo commit riêng cho Pha 2

---

## Pha 3 — Design system & giao diện

### 3.1 Semantic status tokens
- [x] Thêm token `success` / `warning` / `info` (`-foreground`, `-subtle`) vào `@theme inline`, `:root` và `.dark` trong `app/globals.css`
- [x] `components/flashcard/flashcard-player.tsx`: nút SRS Hard/Good/Easy + summary + banner → `warning` / `success` / `info`; Forget giữ `destructive`, bỏ `dark:bg-destructive/*`
- [x] `components/quiz-player.tsx`: đúng/sai dùng `success` / `destructive`, bỏ `dark:` override
- [x] `components/matching-question-card.tsx`: ghép đúng dùng `success`, bỏ `dark:` override
- [x] `app/import/import-workspace.tsx`: Alert cảnh báo → `warning`, Alert thành công → `success`
- [x] `app/guide/guide-supplements.tsx`: Alert lưu ý → `warning`
- [x] Giữ nguyên `components/theme-toggle.tsx` (4 class `dark:` rotate/scale là hợp lệ)

### Nghiệm thu 3.1
- [x] `pnpm check` pass (typecheck + eslint + 78/78 tests)
- [x] `pnpm build` thành công
- [x] Kiểm tra tĩnh: 5 file không còn `emerald|amber|sky-\d` và không còn `dark:`
- [ ] Kiểm tra thủ công trên trình duyệt (light/dark: flashcard SRS, quiz, matching, import, guide)
- [x] Tạo commit riêng cho 3.1 (không gồm `docs/refactor_phase_3.md`)

### Sai sót / lưu ý phát hiện ở 3.1
- Nút/ô đúng đặc (`bg-success text-white`) ở quiz & matching: trong dark mode `--success` sáng (L=0.72) nên chữ trắng có độ tương phản thấp — cần xem lại bằng mắt, có thể xử lý ở 3.2+ (ví dụ `text-success-foreground` hoặc token `success-solid`).
- Chữ trạng thái (Hard/Good/Easy) giờ dùng `*-foreground` thay vì `-700`; cần xác nhận thủ công độ tương phản.
- Các file ngoài 5 file trên có thể còn màu thô — thuộc phạm vi 3.2+, chưa xử lý.
- Lỗi quy trình đã tự sửa: lần ghi đầu làm hỏng mã hóa UTF-8 của checklist (đọc/ghi sai encoding); đã khôi phục từ commit trước và ghi lại đúng.
