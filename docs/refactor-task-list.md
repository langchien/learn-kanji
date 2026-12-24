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

### 3.2 Token in ấn A4 (`/learn/print/*`)

- [x] `app/globals.css`: thêm scope `.print-sheet-scope` ép lại biến semantic (background, foreground, card, muted, border, primary, ...) về giấy trắng mực đen kể cả khi `.dark` bật
- [x] `app/learn/print/page.tsx`: 2 root (`<main>`) dùng `print-sheet-scope`; bỏ màu raw + `dark:`
- [x] `kanji-print-sheet.tsx`, `print-controls.tsx`: thay toàn bộ `zinc-*` / `emerald-*` / `dark:*` bằng token semantic
- [x] `print-controls.tsx`: 2 `<span>` tự chế → `<Badge variant="secondary">` / `<Badge variant="outline">`; nút In dùng `Button` mặc định (primary)

### 3.3 HTML thuần, `space-y-*`, Spinner

- [x] `kanji-translator-fab.tsx`: 3 `<button>` → `<Button variant="outline" size="xs">`
- [x] `kanji-translator-fab.tsx`: 9 `space-y-*` → `flex flex-col gap-*`
- [x] `kanji-translator-fab.tsx`: `Loader2Icon animate-spin` → `<Spinner />`, bỏ import `Loader2Icon`
- [x] `print-controls.tsx`: `<select>` thuần → shadcn `<Select items>` + `SelectGroup`
- [x] Rà `z-index`: không thêm `z-*` lên overlay shadcn

### 3.4 `Select items`, `data-icon`, toast

- [x] Thêm `items={...}` cho toàn bộ `<Select>`: flashcards (2), review (2), quiz (4), mistakes (1), print-controls (1)
- [x] `data-icon="inline-start"` cho `XIcon` / `LanguagesIcon` trong nút FAB; bỏ `size-4` của 4 icon chấm SRS trong `flashcard-player.tsx`
- [x] Toast: toàn bộ dùng `sonner`; không có `asChild`

### Nghiệm thu 3.2–3.4

- [x] `pnpm check` pass (typecheck + eslint + 78/78 tests)
- [x] `pnpm build` thành công
- [x] Kiểm tra tĩnh (`app/`, `components/` trừ `ui/`): 0 `space-x/y-`, 0 `<button|select|input|textarea|label|table|hr>` thuần, 0 màu Tailwind raw, `dark:` chỉ còn 2 dòng rotate/scale của `theme-toggle.tsx`
- [ ] Kiểm tra thủ công trên trình duyệt (light/dark, `/learn/print` + Ctrl+P, FAB, các Select): **chưa làm được** — subagent trình duyệt không kết nối Chrome (thiếu `DevToolsActivePort`, cần bật remote debugging tại `chrome://inspect/#remote-debugging`)
- [x] Tạo commit riêng cho 3.2–3.4 (không gồm `docs/refactor_phase_3.md`)

### Sai sót / lưu ý phát hiện ở 3.2–3.4

- Không kiểm tra trực quan được (lỗi kết nối Chrome) — cần người dùng bật Chrome debugging rồi kiểm tra lại, gồm cả lưu ý tương phản `bg-success text-white` ở 3.1.
- `SelectContent` render qua Portal ngoài `.print-sheet-scope` nên dropdown chọn nhóm in sẽ theo theme của app (tối nếu dark mode); trang giấy và thanh công cụ vẫn trắng.
- Giữ `size-*` trên icon đứng riêng (không nằm trực tiếp trong `Button`/`Badge`): `EyeIcon` pill trong flashcard-player, `BookOpenIcon` trong learn-workspace / kanji-print-sheet, `LanguagesIcon`/`SparklesIcon` trang trí trong FAB. Icon SRS nằm trong `span` của nút cột nên bỏ class size (Button tự đặt `size-4`) nhưng không dùng `data-icon` để tránh lệch padding.
- Prop `items` đã thêm nhưng vẫn giữ `SelectValue` dạng hàm hiện có (không đổi hành vi).

---

## Pha 4 — Tái cấu trúc kiến trúc Feature-based & Compound Components

### 4.3A (Commit 4A): Tách `lib/quiz/generator.ts` sang `features/quiz/generators/`

- [x] Tách các tiện ích dùng chung (`shuffleArray`, `escapeRegex`, `maskHanVietInMnemonic`, `getPrimaryRadical`, `collectRadicalPool`, `getValidCompoundLinks`, `selectKanjiDistractorChars`, `toFourOptions`) sang `features/quiz/generators/shared.ts`
- [x] Tách kiểm tra điều kiện mở khóa dạng câu hỏi (`buildQuizEligibilityInput`, `getQuizEligibility`) sang `features/quiz/generators/eligibility.ts`
- [x] Tách 6 chiến lược sinh đề DB thành các module độc lập: `kanji-to-han-viet.ts`, `meaning-to-kanji.ts`, `compound-to-meaning.ts`, `fill-blank-compound.ts`, `identify-radical.ts`, `matching-pairs.ts`
- [x] Tách bộ chuẩn hóa đề nhập từ Gemini (`parseGeminiOptions`, `adaptGeminiQuizSet`) sang `features/quiz/generators/gemini-adapter.ts`
- [x] Tách bộ điều phối sinh đề cân bằng theo bảng chiến lược `Record<DbQuizQuestionType, QuizBucketStrategy>` sang `features/quiz/generators/generate-db-quiz.ts` (bảo toàn 100% thứ tự gọi `rng()`)
- [x] Cập nhật direct import tại `lib/quiz/generator.test.ts`, `app/quiz/quiz-client.tsx`, `app/review/review-client.tsx`, `app/mistakes/mistakes-client.tsx` (không tạo barrel `index.ts`)
- [x] Xóa file cũ `next-app/lib/quiz/generator.ts`

### Nghiệm thu 4.3A (Commit 4A)

- [x] `pnpm check` pass 100% (typecheck + eslint + 78/78 tests, trong đó 13/13 tests của `generator.test.ts`)
- [x] `pnpm build` thành công
- [x] Kiểm tra tĩnh: 0 tham chiếu còn sót tới `lib/quiz/generator`, không tồn tại barrel `features/quiz/generators/index.ts`, toàn bộ 10 module mới từ 55–205 dòng/file
- [ ] Kiểm tra thủ công trên trình duyệt (`/quiz`, `/review`, `/mistakes`)
- [x] Tạo commit riêng cho 4A (không gồm `docs/refactor_phase_4.md`)

### 4.4 (Commit 4B): Tách `lib/import/upsert-lesson.ts` sang `features/import/pipeline/`

- [x] Tách xem trước bài học và gom từ ghép duy nhất (`collectUniqueCompounds`, `previewLessonImport` cùng các type preview) sang `features/import/pipeline/preview-lesson.ts`
- [x] Tách bước upsert bộ thủ nhận `tx: Prisma.TransactionClient` (`upsertLessonRadicals`: bộ thủ gốc → tự tạo bộ thủ gốc còn thiếu → bộ thủ biến thể) sang `features/import/pipeline/upsert-radicals.ts`
- [x] Tách bước upsert chủ đề và chữ Hán nhận `tx` (`upsertLessonKanjis`: không bao giờ chạm vào `isLearned`, gộp `similarKanjis`, `LessonKanji`, `KanjiTopic`, `KanjiRadical`) sang `features/import/pipeline/upsert-kanjis.ts`
- [x] Tách bước upsert từ ghép và liên kết vị trí chữ Hán nhận `tx` (`upsertLessonCompounds`) sang `features/import/pipeline/upsert-compounds.ts`
- [x] Tách bước backfill cuối pipeline nhận `tx` (`backfillLessonLinks`: luôn chạy backfill `CompoundKanji` toàn kho và soft links `QuizQuestion`) sang `features/import/pipeline/backfill-links.ts`
- [x] Tách bộ điều phối `runLessonImportPipeline` & `executeLessonImport` mở duy nhất 1 `prisma.$transaction(..., { timeout: 30000 })` sang `features/import/pipeline/execute-lesson-import.ts`
- [x] Cập nhật direct import tại `app/import/actions.ts`, `scripts/reset-and-import.ts`, `scripts/seed-sample.ts` và bổ sung unit test in-memory `tx` tại `lib/import/import.test.ts` (không tạo barrel `index.ts`)
- [x] Xóa file cũ `next-app/lib/import/upsert-lesson.ts`

### Nghiệm thu 4.4 (Commit 4B)

- [x] `pnpm check` pass 100% (typecheck + eslint + 81/81 tests, bổ sung 3 test suite cho `collectUniqueCompounds`, `previewLessonImport`, `executeLessonImport` & `runLessonImportPipeline`)
- [x] `pnpm build` và `pnpm exec tsx scripts/reset-and-import.ts --dir lib/import --dry-run` thành công
- [x] Kiểm tra tĩnh: 0 tham chiếu còn sót tới `lib/import/upsert-lesson`, không tồn tại barrel `features/import/pipeline/index.ts`, toàn bộ 6 module mới từ 92–154 dòng/file
- [ ] Kiểm tra thủ công trên trình duyệt (`/import`) và/hoặc `scripts/seed-sample.ts` với DB local
- [x] Tạo commit riêng cho 4B (không gồm `docs/refactor_phase_4.md`)

### 4.1 (Commit 4C): Tách `ScopePicker` & `useScopeSelection` sang `features/scope/`

- [x] Tạo hook `useScopeSelection` cùng `ScopePickerContext` / `useScopePickerContext` (dùng `React.use`, không `useContext`) trong `next-app/features/scope/use-scope-selection.ts` (174 dòng)
- [x] Tạo compound component `ScopePicker` (`Provider`, `SourceToggle`, `SingleLessonSelect`, `MultiLessonChecklist`, `RadicalSelect`, `TopicSelect`, `SummaryBadges`) và 2 explicit variants `LearnedScopePicker`, `QuizSourceScopePicker` trong `next-app/features/scope/scope-picker.tsx` (231 dòng, không tạo barrel `index.ts`)
- [x] Tích hợp vào `app/review/review-client.tsx` (528 dòng), `app/quiz/quiz-client.tsx` (581 dòng), `app/flashcards/flashcards-client.tsx` (508 dòng)
- [x] Giữ nguyên các tùy chọn đặc thù: `gemini` (`selectedQuizSetId`, `geminiOrderMode`, Empty state), `mistakes` (`MistakePreselection`, `isMistakeDrill`), `flashcards` (`due`/`all`, phím tắt `D`/`A`/`Enter`, `emptyResult` theo `currentConfigKey`, khôi phục focus nút Bắt đầu)

### Nghiệm thu 4.1 (Commit 4C)

- [x] `pnpm check` pass 100% (typecheck + eslint + 81/81 tests)
- [x] `pnpm build` thành công
- [x] Kiểm tra tĩnh: 0 `space-y-*`/`space-x-*`, 0 màu Tailwind raw, 0 `dark:*`, 0 `useContext`/`forwardRef`/`asChild`, mọi `<Select>` đều có `items=`, không tồn tại `features/scope/index.ts`
- [ ] Kiểm tra thủ công trên trình duyệt (`/review`, `/quiz`, `/flashcards`)
- [x] Tạo commit riêng cho 4C (không gồm `docs/refactor_phase_4.md`)

### 4.2 & 4.3B (Commit 4D): Compound components cho `FlashcardPlayer` & `QuizPlayer`

- [x] Tách `FlashcardPlayer` sang `next-app/features/flashcards/player/`: pure reducer (`flashcard-queue-reducer.ts`, 427 dòng) + unit tests (`flashcard-queue-reducer.test.ts`, 6/6 tests), `use-flashcard-shortcuts.ts` + test (6/6 tests), `flashcard-shortcuts-dialog.tsx` (172), `flashcard-context.tsx` (299, `React.use`), `flashcard-header.tsx` (240), `flashcard-card-surface.tsx` (98), `flashcard-grade-bar.tsx` (165), `flashcard-summary.tsx` (245), `flashcard-player.tsx` (159, compound object `Provider`/`Header`/`CardSurface`/`GradeBar`/`HardRequeueToggle`/`Summary` + `requeuePolicy`)
- [x] Tách `flashcards-setup.tsx` (282 dòng) để `app/flashcards/flashcards-client.tsx` gọn còn 247 dòng
- [x] Tách `QuizPlayer` sang `next-app/features/quiz/player/`: `quiz-context.tsx` (296, `React.use`, `mode?: 'standard' | 'endless'`), `quiz-question-view.tsx` (220), `quiz-feedback-banner.tsx` (45), `quiz-summary.tsx` (217), `quiz-player.tsx` (80, compound object `Provider`/`QuestionView`/`FeedbackBanner`/`Summary`)
- [x] Tách `features/quiz/gemini-quiz-panel.tsx` (145), `features/quiz/quiz-setup.tsx` (215), `features/quiz/resolve-quiz-search-params.ts` (78), `features/review/review-mode-tabs.tsx` (203), `features/mistakes/mistakes-table-section.tsx` (233)
- [x] Cập nhật 5 file route gọn dưới ngưỡng (`flashcards-client.tsx`: 247, `quiz-client.tsx`: 265, `quiz/page.tsx`: 52, `review-client.tsx`: 287, `mistakes-client.tsx`: 253) và xóa `components/quiz-player.tsx` cùng `components/flashcard/` (4 file)

### Nghiệm thu 4.2 & 4.3B (Commit 4D)

- [x] `pnpm check` pass 100% (typecheck + eslint + 87/87 tests, 20 suites)
- [x] `pnpm build` thành công
- [x] Kiểm tra tĩnh: 0 file `.tsx` > 300 dòng (`app/quiz/page.tsx`: 52 dòng), 0 tham chiếu còn sót tới `components/flashcard` hay `components/quiz-player`, 0 `useContext`/`forwardRef`/`asChild`/`space-y-*`/màu raw/`dark:*`/`endlessMode`, 0 barrel `index.ts`, mọi `<Select>` đều có `items=`
- [ ] Kiểm tra thủ công trên trình duyệt (`/flashcards`, `/quiz`, `/review`, `/mistakes`)
- [x] Tạo commit riêng cho 4D (không gồm `docs/refactor_phase_4.md`)

### 4.5 (Commit 4E): Tách `learn`, `translator`, `import`, `dashboard`, `guide`, `kanji-stroke-player` & `learn/print`

- [x] `features/learn/` (8 file workspace + 2 file print, không tạo `index.ts`): `learn-filter-bar.tsx` (108), `learn-group-sidebar.tsx` (233), `kanji-grid.tsx` (146), `kanji-detail-panel.tsx` (203), `kanji-relations-cards.tsx` (166), `inline-edit-dialogs.tsx` (264), `compound-inline-edit-dialog.tsx` (187), `learn-workspace.tsx` (250), `print-group-options.ts` (35), `print-empty-state.tsx` (30); rút gọn `app/learn/page.tsx` (82) và `app/learn/print/page.tsx` (80); xóa `app/learn/learn-workspace.tsx` & `app/learn/inline-edit-dialogs.tsx`
- [x] `features/translator/` (4 file, không tạo `index.ts`): `translator-popover-header.tsx` (196), `translator-word-card.tsx` (199), `translator-kanji-breakdown.tsx` (151), `kanji-translator-fab.tsx` (241); cập nhật dynamic import `{ ssr: false }` trong `components/app-shell.tsx` (60, vẫn ẩn trên `/quiz`, `/review`, `/flashcards` và mặc định ẩn âm đọc Nhật); xóa `components/kanji-translator-fab.tsx`
- [x] `features/import/` (7 file UI, không tạo `index.ts`, giữ nguyên `pipeline/*`): `validation-issues-panel.tsx` (60), `prompt-step-card.tsx` (75), `lesson-preview-card.tsx` (151), `lesson-import-panel.tsx` (235), `quiz-preview-card.tsx` (118), `quiz-import-panel.tsx` (210), `import-workspace.tsx` (38); rút gọn `app/import/page.tsx` (34); xóa `app/import/import-workspace.tsx`
- [x] `features/dashboard/` (4 file Server Component thuần, không tạo `index.ts`): `dashboard-stats.tsx` (148), `quick-actions.tsx` (133), `lesson-progress-list.tsx` (112), `mistake-spotlight.tsx` (130); rút gọn `app/page.tsx` (79)
- [x] `features/guide/` (4 file, không tạo `index.ts`): `guide-overview.tsx` (204), `guide-import-tab.tsx` (180), `guide-tips-local-tabs.tsx` (233), `guide-supplements.tsx` (33); rút gọn `app/guide/page.tsx` (32); xóa `app/guide/guide-supplements.tsx`
- [x] Tách hook hoạt ảnh SVG `lib/kanjivg/use-kanji-stroke-animation.ts` (197) và rút gọn `components/kanji-stroke-player.tsx` (219)

### Nghiệm thu 4.5 (Commit 4E) & Tổng kết Pha 4

| Tiêu chí | Kết quả |
| --- | --- |
| `pnpm check` (`typecheck` + `lint` + `test`) | PASS — 87/87 tests (20 suites) |
| `pnpm build` (`output: 'standalone'`) | PASS — Turbopack compile 999ms, TypeScript 1955ms |
| `.tsx` > 350 dòng (`app/`, `components/` trừ `ui/`, `features/`) | **0** (lớn nhất: `app/learn/print/kanji-print-sheet.tsx`, 341 dòng) |
| `features/**/*.tsx` > 300 dòng | **0** (lớn nhất: `features/flashcards/player/flashcard-context.tsx`, 299 dòng) |
| `app/**/page.tsx` >= 100 dòng (`app/page.tsx` < 80) | **0** (`learn`: 82, `learn/print`: 80, `page`: 79, `mistakes`: 79, `quiz`: 52, `review`: 34, `import`: 34, `guide`: 32, `flashcards`: 25) |
| Barrel `features/**/index.ts*` | **0** |
| Tham chiếu đường dẫn cũ còn sót | **0** |
| `forwardRef` / `useContext` / `asChild` / `space-y-*` / `space-x-*` / màu Tailwind raw | **0** |
| `dark:*` ngoài `theme-toggle.tsx` | **0** (chỉ 2 dòng rotate/scale Sun/Moon trong `components/theme-toggle.tsx`) |
| `<Select>` thiếu `items=` | **0** (4/4 `<Select>` đều có `items=`) |

- [x] `pnpm check` pass 100% (typecheck + eslint + 87/87 tests)
- [x] `pnpm build` thành công
- [x] Toàn bộ chỉ tiêu tĩnh Pha 4 đạt 100%
- [ ] Kiểm tra thủ công trên trình duyệt (chưa thực hiện do chưa kết nối Chrome DevTools): `/`, `/learn`, `/learn/print`, `/quiz`, `/review`, `/flashcards`, `/mistakes`, `/import`, `/guide`, và FAB tra cứu
- [x] Tạo commit riêng cho 4E (không gồm `docs/refactor_phase_4.md`)

---

## Pha 5 — Hiệu năng Client, Caching & Quy mô Dữ liệu Lớn

### 5.1 Tích hợp TanStack Query v5 (`@tanstack/react-query@5.108.9`)

- [x] Cài `@tanstack/react-query@5.108.9` trong `next-app/package.json` & `pnpm-lock.yaml`
- [x] Tạo `next-app/components/query-provider.tsx` (`'use client'`, khởi tạo `QueryClient` bằng lazy `useState`, `refetchOnWindowFocus: false`) và bọc trong `next-app/app/layout.tsx` (bên trong `ThemeProvider`, giữ nguyên Server Components + Server Actions cho dữ liệu PostgreSQL)
- [x] Tạo `next-app/lib/kanjivg/queries.ts` với `kanjiVgSvgQueryOptions(character)` (`queryKey: ['kanjivg', 'svg', character]`, `staleTime: Infinity`, `gcTime: 1h`, `retry: false`, truyền `signal`)
- [x] Cập nhật `next-app/lib/kanjivg/use-kanji-stroke-animation.ts`: thay fetch/`AbortController`/state thủ công bằng `useQuery(kanjiVgSvgQueryOptions(character))`, khởi tạo `isPlaying = true`, giữ nguyên cơ chế `requestAnimationFrame` + `pathRefs` (không re-render React mỗi frame)
- [x] Tạo `next-app/lib/japanese-lookup-queries.ts` với `normalizeJapaneseLookupQuery` & `japaneseLookupQueryOptions(rawQuery)` (`queryKey: ['japanese-lookup', cleaned]`, `enabled: cleaned.length > 0`, `staleTime: 10m`, `gcTime: 30m`, `retry: false`, truyền `signal`)
- [x] Cập nhật `next-app/features/translator/kanji-translator-fab.tsx`: xóa sạch `abortRef` và state fetch thủ công, dùng `useQuery(japaneseLookupQueryOptions(submittedQuery))` (giữ `getSpeechSynthesis()?.cancel()` khi unmount)

### 5.2 Nâng cấp bảng Sổ từ sai (`/mistakes`) sang TanStack Table v9 (`@tanstack/react-table@9.3.7`)

- [x] Cài `@tanstack/react-table@9.3.7` trong `next-app/package.json` & `pnpm-lock.yaml` (dùng API gốc v9 tree-shakeable `tableFeatures` + `useTable`, không dùng v8 legacy)
- [x] Tạo `next-app/features/mistakes/mistakes-columns.tsx` với `createColumnHelper` và đủ 7 cột (`select`, `displaySurface`, `itemType` lọc `equalsString`, `hanViet`, `wrongCount` sortable, `lastWrongAtMs` sortable, `actions`)
- [x] Tạo `next-app/features/mistakes/mistakes-table.tsx` với `getRowId: (row) => row.id`, controlled `sorting`/`columnFilters`/`rowSelection`/`pagination` (`pageSize: 20`, `autoResetPageIndex: true`), shadcn `Table` + `Pagination` tiếng Việt
- [x] Cập nhật `next-app/app/mistakes/mistakes-client.tsx`: gộp đếm `kanjiMistakeCount` & `compoundMistakeCount` thành 1 vòng lặp `for`, chuyển chọn dòng sang `RowSelectionState` bền vững, giữ nguyên **Ôn các mục đã chọn** và **Đánh dấu đã thuộc**
- [x] Xóa file cũ `next-app/features/mistakes/mistakes-table-section.tsx`

### 5.3 Tối ưu Re-render, Event Listeners & Render danh sách dài

- [x] Thêm `@utility cv-auto` (`content-visibility: auto; contain-intrinsic-size: auto 72px;`) trong `next-app/app/globals.css`, gắn lên từng nút Kanji trong `next-app/features/learn/kanji-grid.tsx` và từng nút nhóm (Bài học, Bộ thủ, Chủ đề) trong `next-app/features/learn/learn-group-sidebar.tsx`
- [x] Bổ sung tìm kiếm nhanh dùng `useDeferredValue` + chuẩn hóa bỏ dấu tiếng Việt (`isSearchStale` giảm opacity) trong `next-app/features/learn/learn-workspace.tsx` và shadcn `InputGroup` + trạng thái rỗng trong `next-app/features/learn/kanji-grid.tsx`
- [x] Ổn định global `keydown` listener bằng `React.useEffectEvent` trong `next-app/features/translator/kanji-translator-fab.tsx` (`[]`), `next-app/app/flashcards/flashcards-client.tsx` (`[session]`), và `next-app/components/theme-provider.tsx` (`[]`)

### 5.4 View Transitions (Tùy chọn)

- [ ] Chưa bật `experimental.viewTransition` / `<ViewTransition>` (hạng mục tùy chọn)

### Nghiệm thu Pha 5

- [x] `pnpm check` pass 100% (`tsc --noEmit` + `eslint` + `tsx --test`: 87/87 tests)
- [x] `pnpm build` (Next.js 16.4.6 Turbopack) pass 100% (11 routes compile sạch)
- [x] Kiểm tra tĩnh 14 file: 0 vi phạm rule shadcn (`space-y-*`, màu raw, HTML `<table>`/`<input>`, `abortRef`)
- [x] Kiểm tra runtime `tsx` cho `queryOptions` và `useTable` TanStack Table v9 (lọc `ALL`/`KANJI`, phân trang 25 → 20+5, giữ `rowSelection` theo `id`) cùng SSR smoke test HTTP `200` (`/`, `/learn`, `/mistakes`, `/kanjivg/096fb.svg`, `/api/japanese-lookup?q=電車`)
- [ ] Kiểm tra thủ công trên trình duyệt (`/learn` cache KanjiVG `電`, tìm kiếm nhanh, `KanjiTranslatorFab` `Alt+J` / `電車`, `/mistakes` lọc/sort/checkbox/phân trang — chưa thực hiện do chưa kết nối Chrome DevTools; người dùng tự kiểm tra sau)
- [x] Tạo commit riêng cho Pha 5 (không gồm `docs/refactor_phase_5.md`)

### Ghi chú nhỏ (Pha 5)

- Ở `next-app/features/translator/kanji-translator-fab.tsx`, nút xóa `X` (`onClear`) hiện chỉ xóa `query` + `validationError`, chưa reset `submittedQuery` nên kết quả cũ vẫn hiển thị cho đến khi tra từ mới.

---

## Pha 6 — Hạ tầng Bảo trì Dài hạn, Testing, Guardrails & Tài liệu Kiến trúc

### 6.1 Mở rộng bộ Unit Test

- [x] Rà soát và bổ sung 2 test mới trong `next-app/features/flashcards/player/flashcard-queue-reducer.test.ts`: khởi tạo mảng rỗng `[]` (khớp hành vi hiện tại `isFinished: false`, các action đều no-op an toàn) và thẻ `COMPOUND` lật/chấm/hoàn thành phiên (`isFinished: true`) + `UNDO` khôi phục `currentIndex`, `isFlipped`, `historyViewIndex`, SRS và `deriveGradeCounts`
- [x] Mở rộng `next-app/lib/quiz/scope.ts` (`onlyLearned?: boolean` và `variantToBaseRadicalMap?: Record<string, string>` tương thích ngược) và tạo mới `next-app/features/scope/scope-filter.test.ts` (7 test: `all`, `lesson`, `lessons`, `radical` gồm gộp biến thể về bộ gốc + `buildRadicalGroup`, `topic`, tổ hợp `onlyLearned`)
- [x] Tách toàn bộ Zod schema từ `next-app/lib/flashcard/actions.ts` và `next-app/lib/mistakes/actions.ts` sang `next-app/lib/action-schemas.ts` (không dùng `'use server'`, bổ sung `.superRefine()` cho `recordMistakeSchema` kiểm tra `itemType` khớp `kanjiId`/`compoundId`) và tạo mới `next-app/lib/action-schemas.test.ts` (12 test)
- [x] Bổ sung test hồi quy trong `next-app/lib/import/import.test.ts` khẳng định pipeline ở `features/import/pipeline/` giữ nguyên `isLearned = true` khi re-import qua nhiều bài học và luôn backfill `CompoundKanji` đúng `position`, không tạo liên kết trùng

### 6.2 Script Guardrails tự động (`scripts/check-rules.mjs`)

- [x] Tạo `next-app/scripts/check-rules.mjs` (Node ESM, chạy ~31ms) quét đệ quy `app/`, `components/`, `features/`, `lib/` (bỏ qua `components/ui/`, `generated/`, `.next/`, `node_modules/`, `*.test.ts`, `*.test.tsx`, `*.d.ts`) với đủ 7 quy tắc:
  - `R1`: Cấm Radix `asChild` (ERROR)
  - `R2`: Cấm `space-x-*` / `space-y-*` (ERROR)
  - `R3`: Cấm phần tử HTML thuần (`<button>`, `<select>`, `<input>`, `<textarea>`, `<label>`, `<table>`, `<hr>`) trong `.tsx` ngoài `components/ui/` (ERROR)
  - `R4`: Cấm màu Tailwind raw & `dark:` color override, ngoại lệ `dark:-?(?:rotate|scale)-` cho `components/theme-toggle.tsx` (ERROR)
  - `R5`: Cấm API React cũ `forwardRef` và `useContext(` (ERROR)
  - `R6`: Khóa ranh giới Domain MVP — cấm `onyomi`/`kunyomi`/`on-yomi`/`kun-yomi`/`hiragana`/`katakana` trong `features/{learn,quiz,review,flashcards}/` (ERROR, bỏ qua comment)
  - `R7`: Cảnh báo file component `.tsx` vượt ngưỡng 400 dòng (WARN)
- [x] Cập nhật `next-app/package.json`: thêm `"check:rules": "node scripts/check-rules.mjs"`, `"check:prisma": "prisma validate"`, và `"check": "pnpm check:prisma && pnpm typecheck && pnpm lint && pnpm check:rules && pnpm test"`

### 6.3 Chuẩn hóa quy trình Prisma 7 CLI, KanjiVG & Docker

- [x] Kiểm tra `.gitignore` gốc và `next-app/.gitignore`: đã ignore đúng `/generated/` (`generated/prisma/`) và `/public/kanjivg/`
- [x] Kiểm tra `next-app/next.config.ts` (`output: 'standalone'`), `next-app/Dockerfile`, `docker-compose.yml` và `next-app/prisma.config.ts`: tương thích Prisma 7 sau refactor (`pnpm exec prisma generate && pnpm build`, copy `standalone`, `.next/static`, `public`, `prisma`, `prisma.config.ts`)
- [x] Kiểm tra `next-app/scripts/reset-and-import.ts` và `next-app/scripts/seed-sample.ts`: đều đã import từ `../features/import/pipeline/execute-lesson-import`, không còn tham chiếu tới `lib/import/upsert-lesson.ts`

### 6.4 Tài liệu kiến trúc & Rà soát Accessibility

- [x] Tạo mới `docs/06-architecture-and-conventions.md` (5 mục tiếng Việt ngắn gọn: phân tầng thư mục, Data & Server Actions, Design System, How-to 3 bước thêm Quiz & luồng Import dùng đúng đường dẫn `next-app/lib/import/03-import-contract.json`, cổng kiểm tra trước commit)
- [x] Rà soát Accessibility 6 màn chính (`/`, `/learn`, `/review`, `/quiz`, `/flashcards`, `/mistakes`): 9/9 `<Button size="icon*">` đều có `aria-label`, 4/4 `<Dialog>` đều có `<DialogTitle>`; bổ sung `aria-label` cho 3 `<SelectTrigger>` còn thiếu tại `next-app/features/mistakes/mistakes-table.tsx:249`, `next-app/features/quiz/gemini-quiz-panel.tsx:86`, `next-app/features/scope/scope-picker.tsx:44`

### Nghiệm thu Pha 6

- [x] `pnpm check` pass 100% (`check:prisma` schema hợp lệ, `typecheck` 0 lỗi, `lint` 0 lỗi, `check:rules` 0 lỗi / 1 WARN R7, `test` 109/109 pass trên 12 file test / 28 suites)
- [x] `pnpm build` (`output: 'standalone'`) pass 100% (Next.js 16.4.6 Turbopack, 5/5 static pages)
- [x] Kiểm thử ngược guardrail: tạm chèn `space-y-2` vào `next-app/components/app-footer.tsx:5` → `pnpm check:rules` trả **exit 1** (`ERROR components/app-footer.tsx:5 [R2-no-space-xy]`) → revert sạch (`git diff` trống) và chạy lại `pnpm check` + `pnpm build` đều pass 100%
- [x] `docs/06-architecture-and-conventions.md` phản ánh đúng cây thư mục và quy ước sau refactor
- [ ] Kiểm thử `docker compose build` (chưa thực hiện trong phiên)
- [x] Tạo commit riêng cho Pha 6 (không gồm `docs/refactor_phase_6.md`)

### Ghi chú nhỏ (Pha 6)

- `next-app/features/mistakes/mistakes-table.tsx` hiện có **409 dòng** (vượt nhẹ ngưỡng cảnh báo 400 dòng của `R7`).
- `ThemeHotkey` trong `next-app/components/theme-provider.tsx` bắt phím `d` toàn cục có thể đè phím `d` chọn chế độ `due` trên màn setup `/flashcards`, và `isTypingTarget` chưa loại trừ `[role="textbox"]`/`[role="combobox"]`.
- `next-app/features/import/prompt-step-card.tsx:70` (`/import`) có `<Textarea readOnly>` chưa có `aria-label`.
