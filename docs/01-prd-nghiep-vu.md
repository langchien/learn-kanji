# Đặc tả Nghiệp vụ (PRD) — Web App Học Chữ Hán (Kanji Hán Việt)

## 1. Mục tiêu & Định vị Sản phẩm

- **Mục tiêu cốt lõi:** Giúp người học nhận diện mặt chữ Hán, ghi nhớ âm Hán Việt, hiểu chiết tự (cấu tạo bộ thủ) và suy luận được nghĩa tiếng Việt của các từ ghép (Jukugo).
- **Phạm vi loại trừ (Non-goals ở bản MVP):**
  - Không hiển thị, không bắt buộc học hay kiểm tra âm đọc tiếng Nhật (Hiragana, Katakana, On-yomi, Kun-yomi) để tránh quá tải thông tin ở giai đoạn làm quen mặt chữ.
  - **Ghi chú về tiện ích tra cứu phụ trợ (`KanjiTranslatorFab`):** Đây là tiện ích tra cứu mở rộng nằm ngoài luồng học và kiểm tra MVP; tự động ẩn trên các route ôn tập/làm bài (`/quiz`, `/review`, `/flashcards`) và mặc định ẩn âm đọc tiếng Nhật (chỉ hiển thị khi người dùng chủ động bật công tắc trong khung tra cứu).
  - Không có đăng nhập / nhiều người dùng.
  - Không lưu lịch sử từng phiên luyện tập hay điểm số (chỉ hiển thị kết quả cuối phiên).
  - Không ép lịch lặp lại ngắt quãng (SRS) lên chế độ Trắc nghiệm (`/quiz` và Trắc nghiệm ở `/review`); riêng **Lật thẻ (Flashcard)** đã được bổ sung lịch ôn SRS kiểu SM-2 ở Đợt 2 (xem `docs/05-flashcard.md`).
- **Người dùng:** **Một người học duy nhất**, chạy cục bộ trên máy cá nhân. Toàn bộ trạng thái học (`is_learned`, Sổ từ sai, lịch SRS Flashcard) là trạng thái chung của cả ứng dụng.
- **Môi trường sử dụng:** Ưu tiên giao diện máy tính (Desktop-first), chạy cục bộ (local):
  - **Khi phát triển:** Chỉ chạy PostgreSQL trong Docker; Next.js chạy trực tiếp trên máy bằng `pnpm dev` (tránh hot reload chậm khi bind mount trên Windows).
  - **Khi sử dụng học thật:** `docker compose up` chạy đầy đủ 2 service `app` (Next.js build production, `output: "standalone"`) + `db` (PostgreSQL 16).

---

## 2. Nguyên tắc Dữ liệu & Hiển thị

1. **Nguồn nét viết động (Stroke Order Animation):**
   - Sử dụng bộ dữ liệu vector mở **KanjiVG** (bản `main`, chỉ file chuẩn, bỏ các biến thể như `-Kaisho`, `-HzFst`...) lưu cục bộ tại `public/kanjivg/`.
   - Dữ liệu **không commit vào git**: tải về bằng script `pnpm kanjivg:sync`; thư mục `public/kanjivg/` nằm trong `.gitignore`.
   - **Giấy phép CC BY-SA 3.0:** Bắt buộc hiển thị dòng ghi công nguồn KanjiVG (Ulrich Apel) ở footer ứng dụng.
   - Ánh xạ tự động từ ký tự Kanji sang tên file SVG theo mã Unicode hex 5 chữ số viết thường (ví dụ: `電` -> `U+96FB` -> `/kanjivg/096fb.svg`).
   - Component hiển thị hỗ trợ: Phát lại (Replay), Tạm dừng/Tiếp tục (Play/Pause), chỉnh tốc độ vẽ (0.5x, 1x, 2x) và bật/tắt số thứ tự nét. Nếu không tìm thấy file SVG, hiển thị chữ Hán tĩnh cỡ lớn kèm thông báo nhỏ "Chưa có dữ liệu nét viết".
2. **Tổ chức kho chữ 2 chiều:**
   - **Chiều 1 — Theo lộ trình bài học (`Lessons`):** Chia theo cấp độ và bài học cố định (ví dụ: `N5-01`, `N5-02`..., mỗi bài 8–10 chữ).
     - **Thứ tự bài:** Sắp xếp theo cấp độ `N5 → N4 → N3 → N2 → N1`, sau đó theo số trong mã bài (natural sort: `N5-02` đứng trước `N5-10`). Bài không có cấp độ xếp cuối.
     - **Thứ tự chữ trong bài:** Theo thứ tự xuất hiện trong mảng `kanjis` của file JSON import.
   - **Chiều 2 — Theo thuộc tính (`Radicals` & `Topics`):** Gom nhóm theo bộ thủ cấu thành (ví dụ: Bộ Thủy `氵`, Bộ Ngôn `言`) hoặc chủ đề (Thời gian, Di chuyển, Công việc). Một chữ Hán có thể thuộc nhiều bài học, nhiều bộ thủ và nhiều chủ đề.
   - **Biến thể bộ thủ:** Một bộ thủ có thể là biến thể của bộ gốc (ví dụ `氵` là biến thể của `水`, `亻` của `人`, `訁` của `言`). Khi lọc theo bộ thủ, các chữ chứa biến thể được **gộp vào nhóm của bộ gốc**; còn ở màn hình chi tiết chữ, bộ thủ vẫn hiển thị **đúng dạng biến thể** (kèm ghi chú "biến thể của 水").

---

## 3. Chi tiết Các Chế độ Hoạt động (Không ép lịch cố định)

### 3.1. Chế độ 1: Học chữ mới (`/learn`)

- **Bộ lọc 2 chiều:** Thanh điều hướng bên trái cho phép chuyển tab xem theo **Bài học**, **Bộ thủ** (đã gộp biến thể), hoặc **Chủ đề**. Hiển thị tiến độ số chữ đã học trên tổng số chữ của nhóm đó.
- **Màn hình chi tiết chữ Hán:**
  - Khung phát animation thứ tự nét viết (KanjiVG).
  - Thông tin chính: Chữ Hán cỡ lớn, **Âm Hán Việt** (in hoa), **Nghĩa tiếng Việt**.
  - Phân tích cấu tạo: Danh sách **Bộ thủ** (đánh dấu bộ thủ chính) + **Câu chuyện chiết tự (`mnemonic`)**.
  - **Chữ dễ nhìn nhầm (`similar_kanjis`):** Hiển thị các chữ gần giống để so sánh trực tiếp cạnh nhau. Chữ nào đã có trong kho thì hiển thị kèm âm Hán Việt và có thể bấm để mở chi tiết; chữ chưa có trong kho chỉ hiển thị mặt chữ.
  - **Danh sách Từ ghép (`compounds`):** Hiển thị tất cả từ ghép có chứa chữ này (lấy từ bảng liên kết `compound_kanjis`), gồm từ ghép (VD: `電車`), phiên âm Hán Việt (`Điện xa`), nghĩa tiếng Việt (`Tàu điện`) và ghi chú giải nghĩa ghép từ.
- **Hành động:** Nút đánh dấu **"Đã học" / "Chưa học"** (`is_learned`), nút chuyển nhanh **"Luyện trắc nghiệm bài này"**.

### 3.2. Chế độ 2: Ôn bài (`/review`) & Flashcard SRS (`/flashcards`)

- **Nguồn dữ liệu:**
  - Chữ Hán: Chỉ lấy các chữ có `is_learned = true`.
  - Từ ghép: Một từ ghép được đưa vào ôn khi nó liên kết với **ít nhất 1 chữ Hán đã học** (giống cách hiển thị dưới thẻ chữ ở `/learn`).
- **Phạm vi ôn:** Toàn bộ chữ đã học, theo một/nhiều Bài học, hoặc theo Bộ thủ/Chủ đề.
- **2 kiểu ôn ở `/review` (ôn tự do, xáo trộn ngẫu nhiên, không khóa theo ngày đến hạn):**
  1. **Trắc nghiệm:** Dùng chung bộ sinh câu hỏi với `/quiz` (mục 3.3), nhưng nguồn dữ liệu bị khóa theo quy tắc ở trên.
  2. **Lật thẻ (Flashcard):** Dùng component chung `<FlashcardPlayer/>` — hiển thị mặt trước là chữ Hán (hoặc từ ghép) → người học tự nhớ → lật thẻ để xem Âm Hán Việt, Nghĩa, Bộ thủ, Chiết tự (hoặc phiên âm Hán Việt, nghĩa và ghi chú của từ ghép) → tự chấm **4 mức Quên (`AGAIN`) / Khó (`HARD`) / Được (`GOOD`) / Dễ (`EASY`)** kèm nhãn khoảng ôn kế tiếp. Mỗi lượt chấm đều cập nhật lịch SRS của thẻ; thẻ chấm **Quên** quay lại cuối hàng đợi trong phiên. Hỗ trợ tương đương 100% giữa chuột và bàn phím (`Space`/`Enter` lật, `1`–`4` chấm, `←`/`→` xem lại, `Z` hoàn tác, `?` bảng phím).
- **Trang riêng `/flashcards` (ôn theo lịch SRS SM-2):** Cho phép ôn mặc định các **thẻ đến hạn + thẻ mới** (chưa từng ôn) trong phạm vi đã học, hoặc chuyển sang chế độ **Tất cả**, kèm giới hạn số thẻ mỗi phiên. Đặc tả chi tiết giải thuật SM-2, API và bảng phím tắt xem tại `docs/05-flashcard.md`.
- Cuối phiên hiển thị tổng kết: số câu đúng/sai (với Trắc nghiệm) hoặc phân bố 4 mức Quên/Khó/Được/Dễ (với Flashcard), danh sách các mục làm sai/Quên và nút ôn lại.

### 3.3. Chế độ 3: Kiểm tra & Luyện tập (`/quiz`)

- **Cấu hình phiên luyện tập:** Chọn nguồn câu hỏi (**Tất cả / Theo bài / Theo bộ thủ / Theo chủ đề** hoặc **Bộ đề Gemini** đã lưu), chọn số lượng câu (10, 20, 30 câu hoặc **Luyện vô hạn - Endless Drill**), chọn dạng câu hỏi muốn luyện. Với **Bộ đề Gemini**, hỗ trợ tùy chọn giữ nguyên thứ tự gốc hoặc xáo trộn ngẫu nhiên.
- **Trải nghiệm làm bài chuẩn Gemini Web (`<QuizPlayer/>`) — áp dụng chung cho cả câu hỏi tự sinh từ kho và Bộ đề Gemini:**
  1. **Nút Gợi ý (`Hint`):** Ẩn mặc định; bấm vào mới hiện manh mối (bộ thủ/chiết tự do Adapter tự sinh hoặc gợi ý từ Gemini), không trừ điểm hay tính sai.
  2. **Giải thích từng đáp án (`Rationale`):** Cả 4 phương án A/B/C/D đều có trường `rationale` riêng (tại sao đúng / tại sao sai). Với câu hỏi tự sinh từ DB, Adapter tự tạo `hint` và `rationale` dựa trên nghĩa, âm Hán Việt, chiết tự và từ nhiễu trong kho.
  3. **Khóa & đối chiếu tức thì (trạng thái Reviewed):** Không tự chuyển câu sau khi bấm chọn. Nếu chọn đúng → tô xanh đáp án đó kèm `rationale`. Nếu chọn sai → tô đỏ đáp án vừa chọn (kèm lý do sai) và tô xanh luôn đáp án đúng (kèm lý do đúng). Ở trạng thái này, người học được phép bấm mở thêm `rationale` của 2 phương án còn lại để đối chiếu, rồi tự bấm **"Câu tiếp theo"**.
  4. **Thanh tiến độ & Tổng kết:** Hiển thị `Câu X / N` (hoặc `Câu X` khi Endless Drill). Cuối phiên hiển thị số đúng/sai, danh sách câu sai (ghi chú nếu có câu thuộc Bộ đề Gemini chưa liên kết kho) và nút **"Làm lại các câu vừa sai"** (lượt làm lại tại chỗ không cộng dồn `wrong_count`).
- **6 dạng câu hỏi trắc nghiệm tự sinh từ kho (4 lựa chọn A/B/C/D hoặc nối cặp):**
  1. **Chữ → Hán Việt:** Cho 1 chữ Hán, chọn đúng `Âm Hán Việt + Nghĩa tiếng Việt`. Đáp án nhiễu **bắt buộc** là chữ đã có trong kho (vì cần có âm Hán Việt và nghĩa).
  2. **Nghĩa → Chữ (Bẫy chữ giống):** Cho `Âm Hán Việt + Nghĩa`, chọn đúng chữ Hán. Đáp án nhiễu lấy theo thứ tự ưu tiên:
     1. Các chữ trong `similar_kanjis` (**được phép dùng cả chữ chưa có trong kho**, vì dạng này chỉ cần hiển thị mặt chữ);
     2. Chữ ngẫu nhiên có cùng bộ thủ (tính cả biến thể);
     3. Chữ ngẫu nhiên cùng bài học;
     4. Chữ ngẫu nhiên trong toàn kho.
  3. **Ghép chữ đoán nghĩa:** Cho từ ghép 2–3 chữ Hán (VD: `注意`), chọn nghĩa tiếng Việt đúng (`Chú ý`).
  4. **Điền chữ khuyết vào từ ghép:** Cho nghĩa tiếng Việt và từ ghép bị khuyết 1 chữ (VD: `"Thư viện" = 図 [ ? ] 館`), chọn chữ Hán còn thiếu (`書`). Vị trí khuyết chỉ chọn trong các chữ đã có trong kho.
  5. **Soi bộ thủ:** Cho 1 chữ Hán, chọn bộ thủ chính cấu thành nên chữ đó.
  6. **Nối cặp nhanh (Matching):** Hiển thị 4 chữ Hán (hoặc từ ghép) ở cột trái và 4 nghĩa tiếng Việt ở cột phải để click nối từng cặp.
- **Điều kiện tối thiểu:** Dạng 1, 2, 5, 6 cần **ít nhất 4 chữ Hán** trong phạm vi đã chọn; dạng 3, 4 cần **ít nhất 4 từ ghép**. Nếu không đủ, ẩn dạng đề đó trong màn cấu hình và hiển thị gợi ý mở rộng phạm vi. (Bộ đề Gemini không bị ràng buộc điều kiện này.)
- Cuối phiên hiển thị tổng kết: số câu đúng/sai và danh sách câu sai (không lưu lại lịch sử).

---

## 4. Cơ chế Sổ từ sai (`/mistakes`)

- **Nguyên tắc tách biệt:** Hoạt động độc lập ở nền, không làm thay đổi thứ tự hay logic của chế độ Ôn bài (`/review`).
- **Tự động ghi nhận:** Khi người dùng trả lời sai bất kỳ câu hỏi nào ở `/review` hoặc `/quiz`, **hoặc chấm "Quên" (`AGAIN`) ở Flashcard (`/review` hoặc `/flashcards`)**, hệ thống tự động `Upsert` đối tượng bị sai vào bảng `mistake_bank` với `status = 'ACTIVE'`, tăng `wrong_count + 1` và cập nhật `last_wrong_at`. Nếu mục đó đang ở trạng thái `MASTERED` thì được chuyển lại về `ACTIVE`.
- **Ánh xạ đối tượng bị ghi nhận theo dạng câu hỏi:**

  | Dạng câu hỏi | Đối tượng ghi vào Sổ từ sai |
  | :--- | :--- |
  | 1. Chữ → Hán Việt, 2. Nghĩa → Chữ, 5. Soi bộ thủ | Chữ Hán của câu hỏi (`KANJI`) |
  | 3. Ghép chữ đoán nghĩa, 4. Điền chữ khuyết | Từ ghép của câu hỏi (`COMPOUND`) |
  | 6. Nối cặp | Mục ở cột trái bị nối sai (`KANJI` hoặc `COMPOUND`) |
  | Lật thẻ (Flashcard) — chấm "Quên" (`AGAIN`) | Chữ Hán hoặc từ ghép của thẻ |
  | Câu hỏi trong Bộ đề Gemini | `KANJI` hoặc `COMPOUND` nếu `target_kanji` / `target_compound` khớp với mục đã có trong kho (nếu chưa có trong kho thì không ghi nhận) |

- **Lưu ý lần sai lặp lại:** Sổ từ sai chỉ ghi nhận ở **lần sai đầu tiên** của câu hỏi trong phiên; bấm **"Làm lại các câu vừa sai"** ở màn tổng kết nếu sai tiếp trong cùng phiên sẽ không cộng dồn `wrong_count`.

- **Quản lý & Luyện tập lại:**
  - Hiển thị danh sách các từ đang `ACTIVE`, hỗ trợ sắp xếp theo _Sai nhiều nhất_ hoặc _Mới sai gần nhất_, lọc theo loại (`Chữ đơn` / `Từ ghép`).
  - Cho phép tick chọn từng từ hoặc **"Chọn tất cả"** để bấm **"Tạo bài luyện tập từ danh sách đã chọn"** (chạy luồng trắc nghiệm y hệt `/quiz` nhưng giới hạn trong tập từ sai).
  - Hỗ trợ nút **"Đánh dấu đã nắm chắc"** (cho từng dòng hoặc hàng loạt các dòng đang tick) để chuyển `status = 'MASTERED'` và ẩn khỏi danh sách cần luyện.

---

## 5. Luồng Import Dữ liệu Kết hợp AI (`/import`)

Trang `/import` gồm 2 tab: **Import Bài học Kanji** (mục 5.1) và **Import Bộ đề Quiz (Gemini)** (mục 5.2).

### 5.1. Import Bài học Kanji

1. **Lấy Prompt chuẩn:** Trang `/import` cung cấp nút **"Copy Prompt mẫu"** (đã nhúng sẵn cấu trúc JSON chuẩn theo `next-app/lib/import/03-import-contract.json`, quy tắc bắt buộc và hướng dẫn AI viết chiết tự tiếng Việt gần gũi). **Mỗi file JSON tương ứng với đúng 1 bài học.**
2. **Dán & Kiểm tra (Validate):** Người dùng dán đoạn JSON từ AI vào khung nhập liệu. Hệ thống dùng **Zod** kiểm tra cú pháp, kiểu dữ liệu và các trường bắt buộc, sau đó kiểm tra nghiệp vụ theo 2 mức:
   - **Cảnh báo vàng — tự sửa, vẫn cho import:**
     - Viết hoa toàn bộ `han_viet` của chữ Hán.
     - Cắt khoảng trắng thừa ở đầu/cuối mọi chuỗi.
     - Loại bỏ phần tử trùng lặp và chính chữ đó khỏi `similar_kanjis`.
     - Loại bỏ chủ đề trùng lặp trong `topics`.
     - Chữ Hán xuất hiện 2 lần trong cùng file: giữ bản xuất hiện đầu tiên.
   - **Lỗi đỏ — chặn import, yêu cầu sửa JSON:**
     - `character` không phải đúng **1 ký tự chữ Hán**.
     - Một chữ Hán **không có** hoặc **có nhiều hơn 1** bộ thủ chính (`is_primary = true`).
     - Từ ghép (`compounds[].word`) **không chứa** chữ Hán cha mà nó được khai báo bên dưới.
     - `variant_of` trỏ tới chính bộ thủ đó.
   - Mọi lỗi/cảnh báo đều chỉ rõ vị trí (ví dụ `kanjis[1].radicals[0].is_primary`).
3. **Xem trước (Preview):** Hiển thị bảng tóm tắt các chữ Hán và từ ghép sắp import, gắn nhãn rõ trạng thái:
   - `MỚI`: Chưa có trong DB, sẽ tạo mới.
   - `CẬP NHẬT`: Đã tồn tại `character` hoặc `word` trong DB, sẽ cập nhật theo quy tắc gộp ở bước 4.
4. **Lưu vào Database:** Bấm **"Xác nhận Import"** để thực thi **1 Transaction duy nhất** gồm:
   1. Upsert bài học (`lesson.code`).
   2. Upsert toàn bộ bộ thủ (bộ gốc trước, biến thể sau) và chủ đề.
   3. Upsert **toàn bộ chữ Hán trước**, rồi mới tới từ ghép.
   4. **Bước liên kết lại (Backfill):** Quét tất cả từ ghép trong DB có chứa các chữ Hán vừa được thêm/cập nhật và bổ sung các liên kết `compound_kanjis` còn thiếu (kể cả từ ghép đã import từ các bài trước).
   - **Quy tắc gộp khi `CẬP NHẬT`:**

     | Loại dữ liệu | Cách xử lý |
     | :--- | :--- |
     | Trường văn bản: `han_viet`, `meaning_vi`, `mnemonic`, `note`, `jlpt_level`, tiêu đề bài | **Ghi đè** bằng giá trị mới |
     | Danh sách: bộ thủ, chủ đề, `similar_kanjis`, bài học chứa chữ, từ ghép | **Gộp thêm**, không xóa liên kết cũ |
     | Bộ thủ chính (`is_primary`) | Lấy theo file mới (bộ thủ chính cũ bị bỏ đánh dấu chính) |
     | Trạng thái học `is_learned`, Sổ từ sai, lịch SRS Flashcard | **Luôn giữ nguyên** |

### 5.2. Import Bộ đề Quiz (Gemini)

1. **Lấy Prompt xuất JSON:** Cung cấp nút **"Copy Prompt xuất JSON từ Gemini"** để người học dán vào cuối phiên chat Gemini Web đang có bộ câu hỏi hay; Gemini chuyển bộ đề sang JSON chuẩn gồm `title`, `description?`, `lesson_code?`, `tags[]`, `questions[]` (`prompt`, `hint?`, `target_kanji?`, `target_compound?`, 4 `options` có `label`, `isCorrect`, `rationale`).
2. **Dán & Kiểm tra (Validate):**
   - **Lỗi đỏ (chặn import):** Thiếu `title` hoặc `questions` rỗng; câu hỏi không có đúng 4 `options`; không có đúng 1 phương án `isCorrect = true`; phương án thiếu `label` hoặc `rationale`; `lesson_code` (nếu có) không tồn tại.
   - **Cảnh báo vàng (không chặn):** Phát hiện ký tự **Hiragana hoặc Katakana** trong `prompt` / `hint` / `options` (nhắc kiểm tra lại quy tắc không dùng âm đọc tiếng Nhật); thiếu `hint`; hoặc `target_kanji` / `target_compound` chưa có trong kho (vẫn lưu bộ đề bình thường nhưng không tự ghi nhận vào Sổ từ sai cho tới khi chữ/từ đó được import).
3. **Xem trước (Preview) & Lưu:** Hiển thị danh sách câu hỏi, trạng thái khớp kho (`Đã khớp kho` / `Chưa có trong kho`), bấm **"Lưu bộ đề"** để ghi vào `quiz_sets` và `quiz_questions`.

---

## 6. Rủi ro nghiệp vụ cần lưu ý

- **Chất lượng nội dung do AI sinh ra** (chiết tự, âm Hán Việt, bộ thủ) là rủi ro lớn nhất vì hệ thống không tự kiểm chứng được. Hướng giảm thiểu: prompt mẫu chặt chẽ, bước kiểm tra nghiệp vụ ở mục 5.2, và tính năng **Sửa nhanh trực tiếp (Inline Edit)** ở Đợt 2.
- Lưu ý: Import lại một chữ Hán sẽ **ghi đè** các trường văn bản đã sửa tay trước đó.
