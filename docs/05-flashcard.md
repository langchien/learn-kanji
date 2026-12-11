# Đặc tả Flashcard & Lặp lại Ngắt quãng (SRS SM-2)

> Tài liệu này mô tả tính năng **Lật thẻ (Flashcard) hoàn chỉnh**: tự chấm 4 mức, lịch ôn kiểu SM-2 lưu trong DB, phím tắt đầy đủ, và nguyên tắc **mọi hành động đều làm được bằng cả chuột lẫn bàn phím**. Bổ sung cho `docs/01-prd-nghiep-vu.md` mục 3.2 và `docs/02-database-schema.md`.

---

## 1. Mục tiêu

- Thay cơ chế tự chấm 2 mức **Nhớ / Quên** cũ bằng **4 mức Quên / Khó / Được / Dễ**.
- Lưu trạng thái học của từng thẻ (chữ Hán hoặc từ ghép) để tính **ngày ôn kế tiếp** theo thuật toán **SM-2** (biến thể gần với Anki).
- Có trang riêng **`/flashcards`** để ôn **thẻ đến hạn** mỗi ngày; chế độ Lật thẻ ở **`/review`** dùng chung cùng component và cũng ghi nhận lịch SRS.
- Người học có thể dùng hoàn toàn bằng bàn phím (tốc độ) hoặc hoàn toàn bằng chuột / cảm ứng.
- **Phạm vi loại trừ:** không có nhiều người dùng, không lưu lịch sử từng lượt chấm (chỉ lưu trạng thái SRS hiện tại của thẻ), không tuỳ chỉnh tham số thuật toán trên giao diện.

---

## 2. Luồng Người dùng

### 2.1. Trang `/flashcards` (ôn theo lịch SRS)

1. Mở `/flashcards` (từ thanh điều hướng **Flashcard** hoặc nút/badge **"Flashcard: N thẻ đến hạn"** trên Dashboard `/`, trong đó `N = dueCount + newCount`).
2. Màn cấu hình hiển thị thống kê: **số thẻ tới lịch (`dueCount`)**, **số thẻ mới (`newCount`)**, **tổng số mục đã học (`learnedTotal`)**.
3. Chọn:
   - **Chế độ:** `Đến hạn (SRS)` (mặc định, phím `D`) hoặc `Tất cả` (phím `A`).
   - **Phạm vi:** Toàn bộ đã học / Một hoặc nhiều bài học / Theo bộ thủ / Theo chủ đề (cùng mẫu chọn phạm vi với `/review`, tái dùng `lib/quiz/scope.ts`).
   - **Số thẻ tối đa:** `10 thẻ` / `20 thẻ` (mặc định) / `50 thẻ` / `Không giới hạn` (server action `loadFlashcardDeck` tại `app/flashcards/actions.ts` bọc `getFlashcardDeck`, chặn trần an toàn `500` thẻ/phiên).
4. Bấm **Bắt đầu** (hoặc `Enter`) → vào trình phát `<FlashcardPlayer/>`.
5. **Trạng thái rỗng:** nếu chưa có chữ Hán nào `is_learned = true`, gợi ý sang `/learn`; nếu không có thẻ đến hạn trong phạm vi đã chọn, hiển thị thông báo kèm nút **Ôn "Tất cả"** (`A`) hoặc **Học chữ mới**.

### 2.2. Chế độ Lật thẻ ở `/review`

- Giữ nguồn dữ liệu của `/review` (chữ `is_learned = true` + từ ghép gắn với ít nhất 1 chữ đã học), thứ tự xáo trộn tự do — **không** lọc theo ngày đến hạn.
- Dùng chung `<FlashcardPlayer/>`; mỗi lần chấm vẫn **cập nhật lịch SRS** của thẻ (ôn sớm hơn lịch cũng được tính là một lần ôn).

### 2.3. Một lượt thẻ

1. **Mặt trước:** chữ Hán (thẻ `KANJI`) hoặc từ ghép (thẻ `COMPOUND`).
2. Người học tự nhớ → **Lật thẻ** (click bề mặt thẻ / nút **Lật thẻ** / `Space` / `Enter`).
3. **Mặt sau:** Âm Hán Việt, Nghĩa, Bộ thủ, Chiết tự (thẻ chữ) hoặc phiên âm Hán Việt, nghĩa, ghi chú (thẻ từ ghép) — giữ đầy đủ nội dung như phiên bản cũ.
4. Hiện **4 nút chấm**, dưới mỗi nút là **khoảng ôn kế tiếp dự kiến** (VD `<10 phút`, `12 giờ`, `1 ngày`, `4 ngày`) và **nhãn phím** (`1`–`4`).
5. Chấm → chuyển ngay sang thẻ tiếp theo (optimistic, các lệnh gọi server được xếp hàng tuần tự chống race condition); lỗi thì báo `toast.error` (sonner).
6. Thẻ chấm **Quên** được đưa **lại cuối hàng đợi trong phiên** để ôn lại trước khi kết thúc phiên (có thêm công tắc tuỳ chọn đưa cả thẻ chấm **Khó** quay lại cuối phiên).
7. Có thể **Hoàn tác** lần chấm gần nhất (`Z` / `Ctrl+Z`), **xem lại** các thẻ đã chấm (`←` / `→`), mở **bảng phím tắt** (`?`).

### 2.4. Màn tổng kết

- Đếm số lượt chấm theo **4 mức** Quên / Khó / Được / Dễ.
- Danh sách các thẻ từng chấm **Quên** trong phiên (loại trùng thẻ, giữ trạng thái SRS mới nhất).
- Nút **"Ôn lại thẻ Quên"** (`R`), **"Ôn vòng mới"** (`Enter`), **Hoàn tác** (`Z` / `Ctrl+Z` để quay lại thẻ vừa chấm cuối cùng) và nút **Thoát**.

---

## 3. Giải thuật SRS (SM-2 rút gọn)

Hiện thực thuần TypeScript tại `next-app/lib/flashcard/srs.ts`, có unit test `srs.test.ts`.

### 3.1. Trạng thái của một thẻ (`FlashcardSrsState`)

| Trường | Kiểu | Ý nghĩa |
| :--- | :--- | :--- |
| `ease` | number | Hệ số dễ (ease factor), mặc định `2.5`, tối thiểu `1.3` |
| `intervalDays` | number | Khoảng ôn hiện tại tính theo ngày (có thể là phân số, VD `10 phút ≈ 0.0069`) |
| `repetitions` | number | Số lần nhớ liên tiếp (reset về `0` khi Quên) |
| `lapses` | number | Tổng số lần quên sau khi đã từng nhớ |
| `dueAt` | ISO string | Thời điểm đến hạn ôn kế tiếp |
| `lastReviewedAt` | ISO string \| null | Thời điểm chấm gần nhất |

### 3.2. Bốn mức tự chấm

| Mức | Mã | Nghĩa | Màu gợi ý |
| :--- | :--- | :--- | :--- |
| Quên | `AGAIN` | Không nhớ ra | Đỏ |
| Khó | `HARD` | Nhớ ra nhưng rất vất vả | Cam |
| Được | `GOOD` | Nhớ ra bình thường | Xanh lá |
| Dễ | `EASY` | Nhớ ngay, quá dễ | Xanh dương |

### 3.3. Công thức `scheduleNext(prev, grade, now)`

Hằng số trong `lib/flashcard/srs.ts`: `DEFAULT_EASE = 2.5`, `MIN_EASE = 1.3`, `MAX_INTERVAL_DAYS = 36500`. Thẻ mới (`prev = null`) khởi đầu với `ease = 2.5, intervalDays = 0, repetitions = 0, lapses = 0`. Hệ số `ease` luôn được kẹp `max(1.3, round(ease × 100) / 100)`; khoảng ôn `≥ 1` ngày được làm tròn thành số nguyên và giới hạn tối đa `36500` ngày.

**Trường hợp 1 — Chấm `AGAIN` (mọi thẻ):**

- `ease = max(1.3, ease − 0.2)`
- `intervalDays = 10 / 1440` (`10 phút`)
- `repetitions = 0`
- `lapses = repetitions_cũ > 0 ? lapses + 1 : lapses` (chỉ tăng khi thẻ đã từng nhớ)

**Trường hợp 2 — Thẻ mới hoặc vừa quên (`repetitions = 0`):**

| Mức | `ease` mới | `intervalDays` mới | `repetitions` mới | `lapses` |
| :--- | :--- | :--- | :--- | :--- |
| `HARD` | `max(1.3, ease − 0.15)` | `0.5` (`12 giờ`) | `0` _(chưa xem là thuộc hẳn)_ | giữ nguyên |
| `GOOD` | giữ nguyên | `1` (`1 ngày`) | `1` | giữ nguyên |
| `EASY` | `ease + 0.15` | `4` (`4 ngày`) | `1` | giữ nguyên |

**Trường hợp 3 — Thẻ đang ôn (`repetitions ≥ 1`):**

Đặt `base = max(intervalDays, 1)` và `goodInterval = max(repetitions === 1 ? 6 : base × ease, base + 1)`:

| Mức | `ease` mới | `intervalDays` mới (làm tròn ngày, tối đa `36500`) | `repetitions` mới | `lapses` |
| :--- | :--- | :--- | :--- | :--- |
| `HARD` | `max(1.3, ease − 0.15)` | `round(max(base × 1.2, base + 1))` | `repetitions + 1` | giữ nguyên |
| `GOOD` | giữ nguyên | `round(goodInterval)` _(lần nhớ thứ 2 là `6 ngày` theo SM-2 cổ điển, sau đó `base × ease`)_ | `repetitions + 1` | giữ nguyên |
| `EASY` | `ease + 0.15` | `round(max(goodInterval × 1.3, round(goodInterval) + 1))` | `repetitions + 1` | giữ nguyên |

- Cuối cùng: `dueAt = new Date(now.getTime() + intervalDays × 86_400_000).toISOString()`, `lastReviewedAt = now.toISOString()`.
- Hàm phụ trợ `isDue(state, now)` trả về `true` khi `!state` (thẻ mới) hoặc `dueAt ≤ now`.

### 3.4. `previewIntervals(prev, now)` & `formatInterval(days)`

`previewIntervals` trả về `Record<FlashcardGrade, string>` hiển thị dưới mỗi nút chấm thông qua `formatInterval(days)`:

- `≤ 10 phút` → `"<10 phút"`
- `< 60 phút` → `"<phút> phút"`
- `< 24 giờ` → `"<giờ> giờ"` (VD `"12 giờ"`)
- `< 30 ngày` → `"<ngày> ngày"` (VD `"1 ngày"`, `"6 ngày"`)
- `< 365 ngày` → `"<tháng> tháng"` (chia 30, làm tròn)
- `≥ 365 ngày` → `"<năm> năm"` (1 chữ số thập phân dùng dấu phẩy tiếng Việt, VD `"1,2 năm"`)

### 3.5. Thẻ Quên (và tuỳ chọn Khó) quay lại trong phiên

- Trong phiên, thẻ chấm `AGAIN` mặc định được **nối lại cuối hàng đợi** (`requeueAgain = true`, chỉ trên client, không tạo thêm bản ghi DB); người học cũng có thể bật công tắc lặp lại cả thẻ `HARD` trong phiên (`requeueHard`).
- Mỗi lần chấm lại thẻ đó vẫn gọi `gradeFlashcard` và cập nhật lịch SRS bình thường; hoàn tác lần chấm vừa rồi cũng tự gỡ slot lặp lại ở cuối hàng đợi.
- Màn tổng kết thống kê tổng số lượt chấm theo 4 mức trong phiên, còn danh sách **Ôn lại thẻ Quên** gom các thẻ từng bị chấm `AGAIN` ít nhất 1 lần (không trùng thẻ).

---

## 4. Mô hình Dữ liệu — bảng `flashcard_srs`

Mỗi chữ Hán / từ ghép có **tối đa 1 dòng**; thẻ chưa có dòng nào = **thẻ mới**.

```prisma
// Trạng thái lặp lại ngắt quãng (SM-2) của Flashcard. Mỗi chữ/từ ghép tối đa 1 dòng.
model FlashcardSrs {
  id             String          @id @default(cuid())
  itemType       MistakeItemType @map("item_type")
  kanjiId        String?         @unique @map("kanji_id")
  compoundId     String?         @unique @map("compound_id")
  ease           Float           @default(2.5)
  intervalDays   Float           @default(0) @map("interval_days")
  repetitions    Int             @default(0)
  lapses         Int             @default(0)
  dueAt          DateTime        @default(now()) @map("due_at")
  lastReviewedAt DateTime?       @map("last_reviewed_at")
  createdAt      DateTime        @default(now()) @map("created_at")
  updatedAt      DateTime        @updatedAt @map("updated_at")

  kanji    Kanji?    @relation(fields: [kanjiId], references: [id], onDelete: Cascade)
  compound Compound? @relation(fields: [compoundId], references: [id], onDelete: Cascade)

  @@index([itemType, dueAt])
  @@map("flashcard_srs")
}
```

- Dùng lại enum `MistakeItemType` (`KANJI` / `COMPOUND`).
- Ràng buộc tầng ứng dụng: đúng **một** trong `kanji_id` / `compound_id` khác null, khớp `item_type` (giống `mistake_bank`).
- Xoá chữ / từ ghép → dòng SRS bị xoá theo (`Cascade`).
- Import lại dữ liệu **không** ảnh hưởng `flashcard_srs`.
- Migration: `prisma/migrations/20261211022902_flashcard_srs`.

---

## 5. API Server (`next-app/lib/flashcard/**`)

### 5.1. Kiểu dùng chung (`types.ts`)

- `FlashcardGrade = "AGAIN" | "HARD" | "GOOD" | "EASY"`, hằng `FLASHCARD_GRADES`.
- `FlashcardItemType = "KANJI" | "COMPOUND"`.
- `FlashcardDeckMode = "due" | "all"`, `FlashcardItemFilter = "all" | "kanji" | "compound"`.
- `FlashcardSrsState` (mục 3.1).
- `FlashcardGradeSnapshot { itemType, itemId: string, previous: FlashcardSrsState | null }` — trạng thái **trước khi chấm**; `previous = null` nghĩa là thẻ mới.
- `FlashcardItem` — thẻ `KANJI` (`key: "kanji-<id>"`, `kanji: ScopedKanjiItem`) hoặc `COMPOUND` (`key: "compound-<id>"`, `compound: ScopedCompoundItem`), kèm `srs?: FlashcardSrsState | null`.
- `GradeFlashcardInput`, `GradeFlashcardResult`, `UndoFlashcardGradeResult`, `GetFlashcardDeckParams { scope?, mode, limit?, filter? }`.
- `FlashcardStats { dueCount, newCount, learnedTotal }` — trong đó `dueCount` là số thẻ **đã từng ôn và đã đến hạn**, `newCount` là số thẻ **chưa từng ôn**, `learnedTotal` là tổng thẻ hợp lệ từ nguồn đã học (tổng cần ôn ở chế độ `"due"` trên toàn kho = `dueCount + newCount`).

> `itemId` là **cuid dạng string** (`kanjis.id` / `compounds.id`).

### 5.2. Server Actions (`actions.ts`, `"use server"`)

| Hàm | Đầu vào | Kết quả | Ghi chú |
| :--- | :--- | :--- | :--- |
| `gradeFlashcard` | `GradeFlashcardInput` (`{ itemType, itemId, grade }`) | `GradeFlashcardResult` (`{ ok: true, state, snapshot } \| { ok: false, error }`) | Trong `prisma.$transaction`: kiểm tra mục tồn tại → đọc trạng thái hiện tại → `scheduleNext` → `upsert` `flashcard_srs`. Trả `snapshot` để hoàn tác. Nếu `grade === "AGAIN"`, gọi `recordMistake` vào `mistake_bank`. Revalidate `/flashcards` và `/`. |
| `undoFlashcardGrade` | `FlashcardGradeSnapshot` | `UndoFlashcardGradeResult` (`{ ok: boolean, error? }`) | `previous = null` → `deleteMany` dòng SRS theo `kanjiId`/`compoundId` (thẻ trở lại "mới"); ngược lại `upsert` khôi phục trạng thái cũ. **Không** gỡ `mistake_bank`. Revalidate `/flashcards` và `/`. |

### 5.3. Truy vấn (`queries.ts`, chạy trên server)

| Hàm | Mô tả |
| :--- | :--- |
| `getFlashcardDeck({ scope?, mode, limit?, filter? })` | Trả `FlashcardItem[]` kèm `srs`. Tái dùng `loadQuizWorkspaceData({ onlyLearned: true })` + `filterQuizScope`; hỗ trợ lọc loại thẻ `filter` (`"all"` \| `"kanji"` \| `"compound"`). `mode = "due"`: lấy thẻ đã ôn có `dueAt ≤ now` (**sắp theo `dueAt` tăng dần** — quá hạn lâu nhất trước) rồi nối thêm các thẻ mới (`srs = null`); `mode = "all"`: toàn bộ thẻ trong phạm vi, **xáo trộn ngẫu nhiên**; cắt theo `limit` nếu có. |
| `getFlashcardStats()` | `{ dueCount, newCount, learnedTotal }` cho Dashboard `/` và trang `/flashcards`. |

---

## 6. Ánh xạ với Sổ từ sai (`mistake_bank`)

| Mức chấm | `flashcard_srs` | `mistake_bank` |
| :--- | :--- | :--- |
| `AGAIN` (Quên) | Cập nhật theo mục 3.3 | **Upsert** như nút "Quên" cũ: `wrong_count + 1`, `last_wrong_at = now()`, `status = ACTIVE` (dùng logic `recordMistake` trong `lib/mistakes/actions.ts`) |
| `HARD` / `GOOD` / `EASY` | Cập nhật theo mục 3.3 | Không thay đổi |
| Hoàn tác | Khôi phục trạng thái cũ | Không gỡ (chấp nhận lệch nhỏ, giống quy tắc "chỉ cộng, không trừ") |

---

## 7. Phím tắt & Hành động Chuột tương ứng

### 7.1. Nguyên tắc

1. **Mọi hành động có cả 2 cách**: bàn phím và chuột/cảm ứng. Không có hành động "chỉ phím" hoặc "chỉ chuột".
2. **Bỏ qua phím tắt** khi đang gõ bộ gõ IME (`e.isComposing` hoặc `keyCode === 229`), khi focus đang ở `input`, `textarea`, `select`, phần tử `contenteditable`, `[role="textbox"]`, `[role="combobox"]`, hoặc khi có phím bổ trợ không liên quan (`Ctrl`/`Alt`/`Meta`/`Shift`, trừ `Ctrl+Z`/`Cmd+Z` và `?` = `Shift+/`).
3. **Không lặp khi giữ phím:** bỏ qua sự kiện có `e.repeat = true` (tránh chấm nhầm nhiều thẻ).
4. `Space` gọi `preventDefault()` để trang không cuộn; riêng khi người học dùng `Tab` focus vào nút/link/công tắc khác (`:focus-visible`), `Space` và `Enter` nhường cho phần tử đang focus xử lý chuẩn trình duyệt.
5. **Phím 1–4 chỉ có tác dụng khi thẻ hiện tại đã lật** và không ở chế độ xem lại; khi chưa lật, phím 1–4 không làm gì (tránh tự chấm mù khi chưa đối chiếu đáp án).
6. **A11y:** mọi nút có `aria-label`/tooltip ghi kèm phím tắt; `focus-visible` rõ ràng; vùng `aria-live="polite"` thông báo khi lật thẻ, khi chấm (kèm khoảng ôn kế tiếp), khi xem lại và khi hoàn tác; nút đủ lớn để bấm bằng cảm ứng; listener `keydown` tự gỡ khi unmount.
7. **Reduced motion:** hiệu ứng lật thẻ nhẹ, tự tôn trọng `prefers-reduced-motion`.

### 7.2. Bảng phím tắt — trình phát thẻ (`<FlashcardPlayer/>`)

| Hành động | Bàn phím | Chuột / cảm ứng |
| :--- | :--- | :--- |
| Lật thẻ / úp lại mặt trước | `Space` hoặc `Enter` | Click bề mặt thẻ hoặc nút **Lật thẻ / Úp thẻ** |
| Chấm Quên (`AGAIN`) | `1` | Nút **Quên** |
| Chấm Khó (`HARD`) | `2` | Nút **Khó** |
| Chấm Được (`GOOD`) | `3` | Nút **Được** |
| Chấm Dễ (`EASY`) | `4` | Nút **Dễ** |
| Xem thẻ đã chấm trước | `←` | Nút **Trước** |
| Xem thẻ sau / tiến về thẻ hiện tại | `→` | Nút **Sau** |
| Hoàn tác lần chấm gần nhất | `Z` hoặc `Ctrl+Z` (`Cmd+Z`) | Nút **Hoàn tác** |
| Mở bảng phím tắt | `?` (`Shift+/`) | Nút **?** |
| Đóng bảng phím tắt / thoát chế độ xem lại | `Esc` | Nút **Đóng** của dialog / nút **Quay về thẻ hiện tại** |
| Bật/tắt lặp lại thẻ Khó cuối phiên | `Tab` tới công tắc + `Space` | Click công tắc lặp lại thẻ **Khó** |

> Ở chế độ **xem lại** (`←` / `→`) thẻ chỉ để xem, **khoá chấm lại**; muốn chấm lại hãy dùng **Hoàn tác**. Khi dialog `?` đang mở, các phím thẻ phía sau bị khoá và chỉ nhận `Esc` để đóng dialog.

### 7.3. Bảng phím tắt — màn tổng kết

| Hành động | Bàn phím | Chuột / cảm ứng |
| :--- | :--- | :--- |
| Ôn vòng mới | `Enter` | Nút **Ôn vòng mới** (hoặc nhãn tương ứng) |
| Ôn lại thẻ Quên | `R` | Nút **Ôn lại thẻ Quên** |
| Hoàn tác lượt chấm cuối để quay lại thẻ | `Z` hoặc `Ctrl+Z` (`Cmd+Z`) | Nút **Hoàn tác** |

### 7.4. Màn cấu hình `/flashcards`

| Hành động | Bàn phím | Chuột / cảm ứng |
| :--- | :--- | :--- |
| Chọn chế độ **Đến hạn (SRS)** | `D` | Click mục **Đến hạn (SRS)** |
| Chọn chế độ **Tất cả** | `A` | Click mục **Tất cả** (hoặc nút **Ôn "Tất cả"** ở màn rỗng) |
| Chuyển giữa các lựa chọn phạm vi / giới hạn | `Tab` / `Shift+Tab`, phím mũi tên / `Space` | Click |
| Bắt đầu phiên | `Enter` | Nút **Bắt đầu** |

---

## 8. Tiêu chí Nghiệm thu (test tay)

### 8.1. Dữ liệu & SRS

- [ ] Chấm một thẻ mới → bảng `flashcard_srs` có đúng 1 dòng cho chữ/từ đó, `due_at` khớp nhãn hiển thị dưới nút đã chấm.
- [ ] Chấm lại cùng thẻ → cập nhật dòng cũ, không tạo dòng mới.
- [ ] Chấm `Quên` → `mistake_bank` tăng `wrong_count` (hoặc tạo mới, `status = ACTIVE`); `lapses` tăng nếu thẻ đã từng nhớ.
- [ ] Hoàn tác → `flashcard_srs` trở về trạng thái trước (thẻ mới thì dòng bị xoá).
- [ ] `/flashcards` chế độ **Đến hạn** chỉ gồm thẻ quá hạn + thẻ mới; thẻ vừa chấm `Được` không xuất hiện lại khi tải lại trang.
- [ ] Số "thẻ đến hạn" trên Dashboard khớp với `/flashcards`.
- [ ] Import lại JSON bài học không làm thay đổi `flashcard_srs`.

### 8.2. Chỉ dùng chuột

- [ ] Click thẻ lật được, click lần nữa lật lại.
- [ ] 4 nút chấm hoạt động, hiện khoảng ôn dự kiến.
- [ ] Thẻ chấm Quên quay lại cuối phiên.
- [ ] Nút Trước / Sau xem lại thẻ đã chấm, không chấm lại được.
- [ ] Nút Hoàn tác đưa thẻ vừa chấm về lại màn hình.
- [ ] Nút `?` mở bảng phím tắt, đóng được bằng nút đóng.
- [ ] Màn tổng kết: nút Ôn lại thẻ Quên và Ôn vòng mới hoạt động.

### 8.3. Chỉ dùng bàn phím

- [ ] Từ màn cấu hình `/flashcards`: phím `D` / `A` đổi chế độ, `Tab` tới các lựa chọn, `Enter` để Bắt đầu.
- [ ] `Space`/`Enter` lật thẻ, trang không cuộn.
- [ ] `1`–`4` chấm khi đã lật; khi chưa lật không có tác dụng.
- [ ] Giữ phím `3` không chấm liên tiếp nhiều thẻ.
- [ ] `←`/`→` xem lại, `Esc` thoát xem lại; `Z`/`Ctrl+Z` hoàn tác; `?` mở và `Esc` đóng bảng phím.
- [ ] Màn tổng kết: `Enter` = vòng mới, `R` = ôn lại thẻ Quên, `Z` = hoàn tác lượt chấm cuối.
- [ ] Khi focus ở ô nhập liệu / combobox chọn bộ thủ hoặc chủ đề, gõ phím không kích hoạt phím tắt ngoài ý muốn.

### 8.4. Trợ năng

- [ ] Trình đọc màn hình thông báo khi lật và khi chấm.
- [ ] Focus ring rõ ràng trên mọi nút.
- [ ] Bật `prefers-reduced-motion` → không còn hiệu ứng xoay thẻ.
