# Lộ trình Triển khai MVP (Roadmap)

## Mục tiêu Tổng thể

Xây dựng web app chạy ổn định trên máy tính cá nhân, hoàn thiện nhanh vòng lặp lõi (**Import JSON từ AI → Học nét viết & chiết tự → Ôn/Luyện trắc nghiệm → Gom & xử lý từ sai**) để sử dụng học thực tế ngay từ tuần đầu tiên.

**Stack đã chốt:** Next.js 16 (App Router, TypeScript) + Tailwind CSS 4 + shadcn/ui · Prisma 7 + `@prisma/adapter-pg` · PostgreSQL 16 · Zod · pnpm. Mã nguồn app nằm trong thư mục `next-app/`.

---

## Đợt 1: Bản Lõi Chạy Được Ngay (Core MVP)

### Giai đoạn 1.1: Hạ tầng & Cơ sở dữ liệu

- [x] Khởi tạo dự án Next.js (App Router, TypeScript, Tailwind CSS, shadcn/ui) tại `next-app/`.
- [x] Tạo `docker-compose.yml` gồm:
  - Service `db`: PostgreSQL 16 + named volume lưu trữ bền vững, mở cổng `15432:5432` (dùng khi phát triển).
  - Service `app`: build Next.js production (`output: "standalone"`), chạy `prisma migrate deploy` trước khi start, phụ thuộc `db` (dùng khi học thật).
  - Phát triển hằng ngày: `docker compose up db -d` + `pnpm dev`.
- [x] Cài Prisma 7 + `@prisma/adapter-pg` + `pg`, tạo `prisma.config.ts`, `prisma/schema.prisma` theo `docs/02-database-schema.md`, `lib/prisma.ts`; thêm `generated/` vào `.gitignore`; chạy migration khởi tạo.
- [x] Viết script `pnpm kanjivg:sync` tải bản phát hành KanjiVG (main, bỏ biến thể) và giải nén vào `public/kanjivg/`; thêm `public/kanjivg/` vào `.gitignore`.
- [x] Viết hàm tiện ích `getKanjiSvgPath(char: string)` chuyển ký tự sang mã hex 5 chữ số viết thường (kèm unit test nhỏ).
- [x] Thêm footer ghi công KanjiVG (CC BY-SA 3.0).

### Giai đoạn 1.2: Luồng Import Dữ liệu AI (`/import`)

- [x] **Tab 1 — Import Bài học Kanji:**
  - Xây dựng Zod schema khớp 100% với `next-app/lib/import/03-import-contract.json` và bảng đặc tả trường ở `docs/02-database-schema.md` mục 6.
  - Viết bước **chuẩn hoá & kiểm tra nghiệp vụ** trả về 2 mức: cảnh báo vàng (tự sửa) và lỗi đỏ (chặn import), chỉ rõ đường dẫn trường lỗi.
  - Viết **prompt mẫu** cho AI (nhúng cấu trúc JSON, quy tắc bắt buộc, hướng dẫn viết chiết tự tiếng Việt, cách khai báo `variant_of`).
  - Giao diện gồm nút **"Copy Prompt chuẩn cho AI"**, ô nhập JSON, bảng **Preview** (`MỚI` / `CẬP NHẬT`).
  - Server Action thực hiện **1 transaction** Upsert theo đúng thứ tự và quy tắc gộp ở `docs/02-database-schema.md` mục 5, kết thúc bằng bước **Backfill `compound_kanjis`** (và khớp lại `quiz_questions`).
  - Nạp dữ liệu mẫu từ `next-app/lib/import/03-import-contract.json` để kiểm thử toàn bộ luồng; import lại lần 2 để kiểm tra không tạo bản ghi trùng và không mất `is_learned`.
- [x] **Tab 2 — Import Bộ đề Quiz (Gemini):**
  - Xây dựng Zod schema khớp `docs/02-database-schema.md` mục 7, kèm cảnh báo vàng nếu phát hiện Hiragana/Katakana, thiếu `hint`, hoặc `target_kanji` / `target_compound` chưa có trong kho.
  - Nút **"Copy Prompt xuất JSON từ Gemini"** để dán vào cuối phiên chat Gemini Web.
  - Preview câu hỏi & trạng thái khớp kho → Server Action lưu `quiz_sets` và `quiz_questions`.

### Giai đoạn 1.3: Component Chữ Động & Màn hình Học chữ mới (`/learn`)

- [x] Xây dựng component `<KanjiStrokePlayer/>` đọc file SVG từ `public/kanjivg/`, tạo hiệu ứng chạy nét theo thứ tự từng `<path>` (`stroke-dasharray` / `stroke-dashoffset`), có nút **Phát lại**, **Tạm dừng/Tiếp tục**, chỉnh tốc độ (0.5x/1x/2x), bật/tắt số thứ tự nét; hiển thị chữ tĩnh khi thiếu file SVG.
- [x] Xây dựng trang `/learn` với thanh lọc 3 tab: **Bài học** (sắp theo `order_index`), **Bộ thủ** (chỉ bộ gốc, đã gộp biến thể), **Chủ đề**; hiển thị tiến độ đã học / tổng.
- [x] Hiển thị đầy đủ thẻ chữ Hán: Animation nét viết, Âm Hán Việt, Nghĩa Việt, Bộ thủ (đánh dấu bộ chính, ghi chú biến thể), Chiết tự, Chữ dễ nhầm (`similar_kanjis`), Danh sách từ ghép và nút chuyển trạng thái **Đã học (`is_learned`)**.

### Giai đoạn 1.4: Ôn bài (`/review`), Trắc nghiệm (`/quiz`) & Sổ từ sai (`/mistakes`)

- [x] Xây dựng **bộ sinh câu hỏi & Adapter chuẩn Gemini Web** (`NormalizedQuizQuestion`, thuần TypeScript, có unit test) hỗ trợ **3 dạng đề lõi** tự động sinh `hint` và `rationale` cho cả 4 đáp án A/B/C/D:
  1. `Chữ Hán → Âm Hán Việt + Nghĩa` (đáp án nhiễu chỉ từ chữ trong kho)
  2. `Âm Hán Việt + Nghĩa → Chữ Hán` (đáp án nhiễu: `similar_kanjis` → cùng bộ thủ → cùng bài → toàn kho)
  3. `Từ ghép → Nghĩa tiếng Việt`
  - Kiểm tra điều kiện tối thiểu (≥ 4 chữ / ≥ 4 từ ghép), ẩn dạng đề không đủ dữ liệu.
- [x] Xây dựng component `<QuizPlayer/>` dùng chung theo UX Gemini Web: nút Gợi ý (`Hint`) không trừ điểm, chọn xong khóa ở trạng thái Reviewed (tô đỏ sai / tô xanh đúng + mở `rationale` ngay dưới phương án, cho phép bấm xem thêm `rationale` 2 phương án còn lại), nút **"Câu tiếp theo"**, thanh tiến độ `Câu X / N`, tổng kết & nút **"Làm lại các câu vừa sai"** (không cộng dồn `wrong_count`).
- [x] Triển khai trang `/quiz` (chọn nguồn: tất cả / bài học / bộ thủ / chủ đề / **Bộ đề Gemini**, số câu, tùy chọn giữ thứ tự gốc hoặc xáo trộn với Bộ đề Gemini).
- [x] Triển khai trang `/review` với 2 kiểu: **Trắc nghiệm** (dùng `<QuizPlayer/>`, nguồn: chữ đã học + từ ghép gắn với ít nhất 1 chữ đã học) và **Lật thẻ (Flashcard)** tự chấm Nhớ/Quên.
- [x] Tích hợp ghi nhận tự động vào bảng `mistake_bank` ở lần sai đầu tiên trong phiên (hoặc bấm "Quên"), theo bảng ánh xạ ở `docs/01-prd-nghiep-vu.md` mục 4.
- [x] Xây dựng trang `/mistakes`: danh sách từ sai (sắp xếp, lọc theo loại), tick chọn nhiều từ để mở phiên luyện tập riêng và nút **Đánh dấu đã nắm chắc (`MASTERED`)** cho từng từ hoặc hàng loạt.

---

## Đợt 2: Mở rộng Dạng bài & Tinh chỉnh Trải nghiệm

### Giai đoạn 2.1: Mở rộng 3 dạng đề nâng cao & Endless Drill

- [x] Bổ sung dạng đề **4. Điền chữ khuyết vào từ ghép** (dựa trên bảng `compound_kanjis`).
- [x] Bổ sung dạng đề **5. Soi bộ thủ** (dựa trên `kanji_radicals` có `is_primary = true`).
- [x] Bổ sung dạng đề **6. Nối cặp nhanh (Matching)** 4×4 trên một màn hình.
- [x] Thêm chế độ **Luyện vô hạn (Endless Drill)** vào `/quiz` cho phép làm liên tục không giới hạn số câu đến khi tự bấm dừng.

### Giai đoạn 2.2: Sửa nhanh Nội dung & Thống kê Tiến độ

- [x] Thêm tính năng **Sửa nhanh trực tiếp (Inline Edit)** trên thẻ chữ Hán và từ ghép ở `/learn` để chỉnh sửa câu chiết tự (`mnemonic`), Âm Hán Việt, nghĩa Việt hoặc bổ sung `similar_kanjis` mà không cần import lại JSON. _(Ưu tiên cao nhất trong Đợt 2 vì giảm rủi ro nội dung AI sai.)_
- [x] Thêm trang tổng quan `/` (Dashboard) hiển thị: Tổng số chữ đã học trên tổng kho chữ, số từ đang nằm trong Sổ từ sai, và nút vào nhanh 3 chế độ học.

### Giai đoạn 2.3: Flashcard 4 mức & Lặp lại Ngắt quãng (SRS SM-2)

> Đặc tả chi tiết xem tại `docs/05-flashcard.md`.

- [x] Bổ sung bảng `flashcard_srs` (model `FlashcardSrs`) lưu trạng thái SM-2 (`ease`, `interval_days`, `repetitions`, `lapses`, `due_at`, `last_reviewed_at`) cho từng chữ Hán hoặc từ ghép + migration Prisma.
- [x] Xây dựng bộ tính lịch ôn SM-2 thuần TypeScript (`lib/flashcard/srs.ts` — `scheduleNext`, `previewIntervals`, `formatInterval`, `isDue`) kèm unit test (`srs.test.ts`), Server Actions (`gradeFlashcard` đồng bộ `AGAIN` vào `mistake_bank`, `undoFlashcardGrade`) và truy vấn (`getFlashcardDeck` chế độ `due` / `all`, `getFlashcardStats`).
- [x] Nâng cấp `<FlashcardPlayer/>` dùng chung (`components/flashcard/flashcard-player.tsx` + `use-flashcard-shortcuts.ts` + `flashcard-shortcuts-dialog.tsx`): tự chấm 4 mức **Quên / Khó / Được / Dễ** kèm khoảng ôn dự kiến, thẻ Quên (và tuỳ chọn Khó) quay lại cuối phiên, hoàn tác (`Z`/`Ctrl+Z`), xem lại thẻ đã chấm (`←`/`→`), dialog bảng phím tắt (`?`), màn tổng kết theo 4 mức; đảm bảo tương đương 100% chuột & bàn phím, hỗ trợ `aria-live` và `prefers-reduced-motion`; tích hợp vào `/review`.
- [x] Xây dựng trang `/flashcards` (chế độ **Đến hạn (SRS)** / **Tất cả**, chọn phạm vi, số thẻ tối đa `10 / 20 / 50 / Không giới hạn`, điều hướng bàn phím `D` / `A` / `Enter`, trạng thái rỗng), thêm mục **Flashcard** trên thanh điều hướng và nút/badge vào nhanh **"Flashcard: N thẻ đến hạn"** trên Dashboard `/`.

---
