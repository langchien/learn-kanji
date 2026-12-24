# Kiến trúc & Quy ước Phát triển (`learn-kanji`)

Tài liệu này mô tả cấu trúc thực tế của `next-app/` sau chiến dịch refactor Pha 1–6, giúp việc bảo trì và mở rộng tính năng mới nhất quán, an toàn và không làm thoái hóa kiến trúc.

> **Nguồn sự thật nghiệp vụ:** `docs/01-prd-nghiep-vu.md`, `docs/02-database-schema.md`, `next-app/lib/import/03-import-contract.json`, `docs/04-mvp-roadmap.md`.

---

## 1. Sơ đồ phân tầng thư mục

Nguyên tắc phân tầng: **`app/` chỉ giữ routing mỏng & ranh giới Server/Client**, toàn bộ UI + logic theo nghiệp vụ nằm trong **`features/`**, hạ tầng dùng chung & query/schema nằm trong **`lib/`**, và shell + thư viện shadcn/Base UI nằm trong **`components/`**.

```text
.github/
└── workflows/
    └── ci.yml                   # GitHub Actions CI (quality, integration-e2e, docker-build)

next-app/
├── app/                         # Next.js App Router (chỉ routing mỏng: page.tsx, loading.tsx, error.tsx, layout.tsx, route.ts)
│   ├── api/backup/              # Route handlers sao lưu & khôi phục JSON (export, restore)
│   ├── api/japanese-lookup/     # Route handler tra cứu tiếng Nhật (browser-side fetch)
│   ├── flashcards/              # /flashcards (SRS lật thẻ)
│   ├── guide/                   # /guide (hướng dẫn sử dụng)
│   ├── import/                  # /import (import bài học & bộ đề JSON)
│   ├── learn/                   # /learn & /learn/print (in A4)
│   ├── mistakes/                # /mistakes (Sổ từ sai độc lập)
│   ├── quiz/                    # /quiz (trắc nghiệm DB & Gemini)
│   ├── review/                  # /review (ôn bài theo phạm vi đã học)
│   ├── globals.css              # Design tokens Tailwind v4 & .print-sheet-scope
│   ├── layout.tsx               # Root layout, fonts, ThemeProvider, QueryProvider, Toaster
│   └── page.tsx                 # / (Tổng quan)
│
├── features/                    # Module UI (*-client.tsx, print UI) & logic theo từng domain
│   ├── dashboard/               # Stats, tiến độ bài học (lesson-progress-tree.tsx), spotlight từ sai, quick actions
│   ├── flashcards/              # Setup & player/ (context, reducer, shortcuts, card, summary)
│   ├── guide/                   # Nội dung hướng dẫn sử dụng
│   ├── import/                  # Workspace import & pipeline/ (gồm upsert-folder-path.ts & 6 bước xử lý bài học)
│   ├── learn/                   # Workspace học chữ, lưới, chi tiết, dialog sửa nhanh, cây/quản lý thư mục (lesson-folder-*), print UI
│   ├── mistakes/                # MistakesTable, toolbar, pagination & columns (@tanstack/react-table)
│   ├── quiz/                    # Setup, Gemini panel, player/, generators/ (6 dạng câu hỏi)
│   ├── review/                  # Tabs chế độ ôn tập
│   ├── scope/                   # ScopePicker, scope-lesson-tree.tsx & hook lọc phạm vi dùng chung
│   └── translator/              # FAB dịch nhanh Kanji sang tiếng Nhật
│
├── lib/                         # Hạ tầng thuần, Server Actions (<domain>/actions.ts) & truy cập dữ liệu dùng chung
│   ├── backup/                  # schema.ts, service.ts, backup.test.ts (snapshot JSON v2 14 bảng + đọc ngược v1, merge/replace)
│   ├── dashboard/               # queries.ts (React.cache), aggregation.ts, tests
│   ├── flashcard/               # actions.ts, queries.ts, srs.ts (SM-2), types.ts, tests
│   ├── import/                  # actions.ts, 03-import-contract.json, lesson-schema.ts, quiz-set-schema.ts, prompts.ts, import.test.ts
│   ├── kanjivg/                 # path.ts, queries.ts, svg-parser.ts, use-kanji-stroke-animation.ts
│   ├── learn/                   # actions.ts, queries.ts, radical-group.ts, print-data.ts, inline-edit-schema.ts
│   ├── lesson-folders/          # tree.ts, schema.ts, queries.ts, actions.ts, tree.test.ts (cây thư mục tối đa 4 cấp)
│   ├── mistakes/                # actions.ts (độc lập, không tác động thuật toán Ôn bài)
│   ├── quiz/                    # constants.ts, types.ts, scope.ts, queries.ts, generator.test.ts
│   ├── action-result.ts         # Kiểu ActionResult<T> & helper zodFailure()
│   ├── prisma.ts                # Singleton Prisma 7 client (@prisma/adapter-pg)
│   ├── revalidate.ts            # Gom nhóm revalidatePath() theo từng loại mutation
│   ├── japanese-lookup*.ts      # Helper & queryOptions cho tra cứu tiếng Nhật
│   └── utils.ts                 # Helper cn()
│
├── components/                  # Shell dùng chung & design system primitives
│   ├── ui/                      # shadcn/ui (style base-rhea, nền @base-ui/react)
│   ├── app-shell.tsx / app-sidebar.tsx / app-footer.tsx
│   ├── kanji-stroke-player.tsx  # Player animation nét viết KanjiVG
│   ├── matching-question-card.tsx
│   ├── query-provider.tsx / theme-provider.tsx / theme-toggle.tsx
│   └── route-error-view.tsx / route-loading-skeleton.tsx
│
├── prisma/                      # schema.prisma (Prisma 7) & migrations/
├── public/kanjivg/              # SVG KanjiVG local (KHÔNG commit git — đồng bộ qua kanjivg:sync)
└── scripts/                     # check-rules.mjs, sync-kanjivg.mjs, seed-sample.ts, reset-and-import.ts
```

**Bất biến Domain MVP (bắt buộc):**
- Chỉ học mặt chữ Hán, âm Hán Việt, nghĩa tiếng Việt, chiết tự, bộ thủ và nghĩa tiếng Việt của từ ghép.
- **Không** hiển thị hoặc yêu cầu nhập âm đọc tiếng Nhật (`onyomi`, `kunyomi`, `hiragana`, `katakana`) trong `features/learn/`, `features/quiz/`, `features/review/`, `features/flashcards/` (chỉ ngoại lệ công cụ tra cứu riêng `features/translator/`).
- Sổ từ sai (`mistake_bank`) hoạt động độc lập, không ảnh hưởng thứ tự/thuật toán Ôn bài.
- `is_learned` không bao giờ bị ghi đè khi re-import; luôn backfill `compound_kanjis` ở cuối giao dịch import.

---

## 2. Quy ước Data & Server Actions

| Cơ chế | Khi nào dùng | Quy ước & File mẫu |
| :--- | :--- | :--- |
| **Server Component + `React.cache()`** | Đọc dữ liệu DB ban đầu cho các trang SSR (`/`, `/learn`, `/flashcards`, `/quiz`...). | Bọc query read-only bằng `cache()` của React để deduplicate trong cùng request (`lib/dashboard/queries.ts`, `lib/learn/queries.ts`, `lib/lesson-folders/queries.ts`, `lib/flashcard/queries.ts`, `lib/quiz/queries.ts`). |
| **Server Action + `ActionResult<T>` + Zod** | Mọi thao tác ghi/mutate DB (sửa chữ, đánh dấu đã học, quản lý cây thư mục bài học, chấm Flashcard, ghi/đóng Sổ từ sai, import JSON). | Toàn bộ Server Action nằm tại `lib/<domain>/actions.ts` (gồm `mistakes`, `flashcard`, `learn`, `lesson-folders`, `import`). Các action chuẩn (`mistakes`, `flashcard`, `learn`, `lesson-folders`) validate input bằng Zod và trả về `ActionResult<T>` (dùng `zodFailure()` trong `lib/action-result.ts`). **Ngoại lệ có chủ đích:** `lib/import/actions.ts` trả về `ImportActionState` chứa song song `errors`/`warnings` phục vụ báo cáo chi tiết luồng import JSON. Sau khi ghi thành công, gọi hàm tương ứng trong `lib/revalidate.ts` (`revalidateAfterImport`, `revalidateAfterLearnMutation`, `revalidateAfterMistakeMutation`, `revalidateAfterFlashcardMutation`) thay vì rải `revalidatePath()` rời rạc. |
| **TanStack Query (`@tanstack/react-query`)** | **Chỉ** dùng cho fetch phía trình duyệt cần cache/loading state. | Hiện tại dùng cho `/api/japanese-lookup` (`features/translator/kanji-translator-fab.tsx`) và tải SVG KanjiVG local (`lib/kanjivg/use-kanji-stroke-animation.ts`). Không dùng để thay Server Component cho dữ liệu trang DB. |
| **TanStack Table (`@tanstack/react-table`)** | Bảng dữ liệu lớn cần lọc, sắp xếp, phân trang, chọn nhiều dòng phía client. | Dùng tại `/mistakes` (`features/mistakes/mistakes-table.tsx` & `mistakes-columns.tsx`). |

**Prisma 7:**
- Generator `prisma-client` xuất ra `generated/prisma/`.
- Khởi tạo client qua `@prisma/adapter-pg` tại `lib/prisma.ts`. Cấu hình DB nằm trong `prisma.config.ts` (không đặt `url` trong `datasource` của `schema.prisma`).
- Luồng import nhiều bước phải bọc trong **1 transaction duy nhất** (`$transaction` với `runLessonImportPipeline`).

---

## 3. Quy ước Design System

### 3.1 Semantic tokens (`next-app/app/globals.css`)
Luôn dùng biến semantic thay cho màu Tailwind raw (`bg-emerald-500`, `text-amber-*`, `bg-zinc-*`...) và không tự ghi đè `dark:` cho màu sắc:

| Nhóm token | Biến chính (Light & Dark đã định nghĩa sẵn) | Mục đích |
| :--- | :--- | :--- |
| **Thành công** | `--success`, `--success-foreground`, `--success-subtle` | Trạng thái đúng, hoàn thành, chấm Dễ/Được. |
| **Cảnh báo** | `--warning`, `--warning-foreground`, `--warning-subtle` | Chú ý, thẻ Khó, cảnh báo dữ liệu import. |
| **Thông tin** | `--info`, `--info-foreground`, `--info-subtle` | Gợi ý học tập, thông báo trung tính nổi bật. |
| **Hệ thống** | `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--card`, `--popover` | Bề mặt, chữ, nút, viền và lỗi. |
| **In ấn A4** | `.print-sheet-scope` | Ép vùng trang in (`/learn/print`) luôn giữ nền giấy trắng mực đen bất kể app đang ở Dark Mode. |

### 3.2 Quy tắc UI & Base UI (`@base-ui/react`, style `base-rhea`)
- **Không dùng `asChild` (Radix):** Luôn dùng prop `render` của Base UI (kèm `nativeButton={false}` khi `render={<Link ... />}` trên `Button`).
- **`Select` luôn truyền `items`:** Khai báo mảng `{ value, label }` vào `<Select items={...}>` để Base UI hiển thị đúng nhãn đã chọn.
- **Icon trong nút:** Dùng `data-icon="inline-start"` hoặc `data-icon="inline-end"` thay cho margin thủ công trên icon.
- **Spacing:** Cấm `space-x-*` và `space-y-*`; dùng `flex flex-col gap-*` hoặc `grid gap-*`.
- **Cấm thẻ HTML thuần:** Không dùng `<button>`, `<select>`, `<input>`, `<textarea>`, `<label>`, `<table>`, `<hr>` ngoài `components/ui/`. Ưu tiên `Button`, `Select`, `Input`, `Textarea`, `FieldGroup`/`Field`/`FieldLabel`, `Table`, `Separator`, `Alert`, `Empty`, `Badge`, `Spinner`, `ToggleGroup`.
- **React 19:** Không dùng `forwardRef` và không dùng `useContext(...)` trực tiếp (dùng Context làm JSX provider & API React 19 hiện hành).
- **Accessibility:** Mọi `<Button size="icon*">` phải có `aria-label` tiếng Việt rõ nghĩa; mọi `<Dialog>`/`<AlertDialog>`/`<Sheet>` phải có `*Title` (dùng `sr-only` nếu thiết kế ẩn tiêu đề); `<SelectTrigger>` không gắn `htmlFor` phải có `aria-label`.

---

## 4. Sổ tay mở rộng (How-to Guides)

### 4.1 Thêm 1 dạng câu hỏi Quiz mới (3 bước)

1. **Thêm file generator mới** trong `next-app/features/quiz/generators/` (ví dụ `my-new-type.ts`).
   - Tận dụng các helper có sẵn trong `shared.ts` (`shuffleArray`, `collectRadicalPool`, `getPrimaryRadical`, `getValidCompoundLinks`).
   - Trả về `NormalizedQuizQuestion | null` (trả `null` nếu thiếu dữ liệu nhiễu).
2. **Đăng ký vào bộ điều phối & điều kiện sinh đề:**
   - `next-app/lib/quiz/types.ts`: thêm mã dạng đề vào union `DbQuizQuestionType` (và cờ tương ứng trong `QuizEligibilityInput` / `QuizEligibility` nếu có điều kiện riêng).
   - `next-app/lib/quiz/constants.ts`: bổ sung vào `ALL_DB_QUESTION_TYPES` và `DB_QUESTION_TYPE_OPTIONS` (tiêu đề & mô tả tiếng Việt).
   - `next-app/features/quiz/generators/generate-db-quiz.ts`: thêm strategy vào `QUIZ_BUCKET_STRATEGIES`.
   - `next-app/features/quiz/generators/eligibility.ts`: bổ sung kiểm tra số lượng tối thiểu trong `buildQuizEligibilityInput()` và `getQuizEligibility()`.
3. **Bổ sung unit test** trong `next-app/lib/quiz/generator.test.ts` (kiểm tra đủ 4 lựa chọn, đúng 1 đáp án đúng, phân bổ round-robin và edge case thiếu dữ liệu).

### 4.2 Thêm 1 trường dữ liệu vào luồng Import

Đi đúng thứ tự sau để schema DB, hợp đồng JSON, validation, pipeline và test luôn đồng bộ:

1. **Prisma Schema:** Cập nhật `next-app/prisma/schema.prisma`, sau đó chạy `pnpm db:migrate` và `pnpm db:generate` (tại `next-app/`).
2. **Hợp đồng Import JSON:** Cập nhật file nguồn sự thật **`next-app/lib/import/03-import-contract.json`** (và prompt mẫu trong `next-app/lib/import/prompts.ts` nếu cần AI sinh trường mới).
3. **Zod Schema & Chuẩn hóa:** Cập nhật `next-app/lib/import/lesson-schema.ts` (kiểu TS + schema Zod + bước trim/cảnh báo/validate domain).
4. **Pipeline Import:** Cập nhật bước tương ứng trong `next-app/features/import/pipeline/`:
   - `upsert-folder-path.ts` (tạo/tái sử dụng cây thư mục bài học theo đường dẫn `folder_path`, tối đa 4 cấp)
   - `upsert-radicals.ts` (bộ thủ)
   - `upsert-kanjis.ts` (chữ Hán, chủ đề, `similarKanjis` — **giữ nguyên `isLearned`**)
   - `upsert-compounds.ts` (từ ghép)
   - `backfill-links.ts` (liên kết `CompoundKanji` & `QuizQuestion`)
   - `preview-lesson.ts` / `execute-lesson-import.ts` (nếu ảnh hưởng xem trước hoặc thống kê kết quả)
5. **Unit Test:** Cập nhật/bổ sung test hồi quy trong `next-app/lib/import/import.test.ts` (đảm bảo trường mới được validate, lưu đúng và không phá bất biến `isLearned` / `CompoundKanji`).

---

## 5. Sao lưu & Khôi phục JSON (Backup & Restore)

- **Định dạng:** Full snapshot JSON (`format: "learn-kanji-backup"`, `schemaVersion: 2`) chứa toàn bộ **14 bảng** (10 bảng chính: `lesson_folders`, `lessons`, `radicals`, `topics`, `kanjis`, `compounds`, `quiz_sets`, `quiz_questions`, `mistake_bank`, `flashcard_srs` và 4 bảng liên kết: `lesson_kanjis`, `kanji_radicals`, `kanji_topics`, `compound_kanjis`).
  - Các khóa ngoại được xuất/nhập theo **khóa tự nhiên** (`path: string[]` cho `lesson_folders`, `folderPath` trên `lessons`, và `code`, `symbol`, `name`, `character`, `word`) để không phụ thuộc ID nội bộ.
  - **Tương thích ngược `schemaVersion: 1`:** `backupPayloadSchema` (`discriminatedUnion` v1/v2) vẫn đọc và khôi phục được file sao lưu v1 (`lessonFolders: 0`). Khi khôi phục file v1 ở chế độ `merge`, hệ thống **không ghi đè `folderId` hiện có** của các bài học trong DB.
- **Hai chế độ khôi phục** (chạy trong 1 PostgreSQL transaction duy nhất qua `runRestoreBackupTx` / `restoreBackupInDb`):
  - `merge` *(mặc định, an toàn)*: giữ `isLearned` hiện có (`existing || incoming`), giữ `folderId` hiện có khi merge file v1, giữ lịch `flashcard_srs` mới hơn, gộp `mistake_bank` theo `max(wrongCount)` & `lastWrongAt` mới nhất, bỏ qua `quiz_sets` trùng chữ ký (`title` + `lessonId` + danh sách `prompt`).
  - `replace` *(ghi đè toàn bộ)*: xóa sạch dữ liệu theo thứ tự FK (`lessons` trước `lesson_folders`) và nạp lại nguyên trạng 100% từ bản sao lưu (rollback toàn bộ nếu lỗi giữa chừng).
- **Endpoints:**
  - `GET /api/backup/export` — trả file tải xuống `learn-kanji-backup-YYYY-MM-DD-HHmm.json` (`Cache-Control: no-store`).
  - `POST /api/backup/restore` — nhận `{ mode, backup }`, giới hạn dung lượng `15 MB` (`413`), validate Zod (`400`), chạy restore trong transaction và gọi `revalidateAfterImport()`.

---

## 6. Cổng kiểm tra trước khi commit & CI

Chạy trong thư mục `next-app/`:

```bash
pnpm check             # Gồm: check:prisma + typecheck + lint + check:rules + test
pnpm build             # Build production (output: 'standalone')
pnpm test:integration  # Integration test DB (đặt TEST_DATABASE_URL khác DATABASE_URL; tự skip nếu chưa đặt)
pnpm test:e2e          # Playwright smoke test (Light/Dark Mode, /learn/print A4, /import backup & API export)
```

**GitHub Actions CI (`.github/workflows/ci.yml`):**
- Tự động chạy trên `push` (`main`, `master`), `pull_request` và `workflow_dispatch` (kèm `concurrency` tự hủy run cũ trùng nhánh).
- Gồm 3 job song song:
  1. `quality`: cài dependency (`pnpm 11`, Node 24), `pnpm db:generate`, `pnpm check`, `pnpm build`.
  2. `integration-e2e`: service `postgres:16-alpine`, tạo DB `learn_kanji_test` bằng `pg`, migrate cả 2 DB, chạy `pnpm test:integration`, seed mẫu `N5-01`, `pnpm build`, cache Playwright Chromium theo phiên bản trong `pnpm-lock.yaml`, chạy `pnpm test:e2e`, upload `playwright-report` / `test-results` khi fail.
  3. `docker-build`: kiểm tra build multi-stage Docker với `SKIP_KANJIVG_SYNC=1` và cache Buildx GHA (`push: false`).

**Build Docker:**
- Dockerfile tự đồng bộ KanjiVG trong stage `builder` (ưu tiên tarball `.tar.gz`, fallback `unzip` nếu là `.zip`, hỗ trợ biến môi trường `GITHUB_TOKEN` nếu cần tránh rate limit).
- Để bỏ qua bước tải KanjiVG khi build Docker offline hoặc CI nhanh, truyền build arg `SKIP_KANJIVG_SYNC=1`:
  ```bash
  docker build --build-arg SKIP_KANJIVG_SYNC=1 -t learn-kanji ./next-app
  ```

**Dữ liệu nét viết KanjiVG:**
- Thư mục `next-app/public/kanjivg/` **không được commit vào git**.
- Trên máy mới hoặc sau khi dọn dữ liệu, đồng bộ lại bằng lệnh:
  ```bash
  pnpm kanjivg:sync
  ```
- Giữ nguyên thông tin ghi công KanjiVG **CC BY-SA 3.0** trên footer ứng dụng.
