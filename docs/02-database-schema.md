# Thiết kế Cơ sở Dữ liệu (PostgreSQL + Prisma 7)

## 1. Tổng quan Mô hình Quan hệ

Cơ sở dữ liệu được thiết kế theo mô hình quan hệ chuẩn hóa để đáp ứng đồng thời:

- **Một người dùng duy nhất:** Không có bảng `users`; trạng thái học (`is_learned`, `mistake_bank`, `flashcard_srs`) là trạng thái chung của ứng dụng.
- **Gom nhóm 2 chiều (N-N):** Một chữ Hán (`kanjis`) liên kết nhiều-nhiều với Bài học (`lessons`), Bộ thủ (`radicals`), Chủ đề (`topics`) và Từ ghép (`compounds`).
- **Biến thể bộ thủ:** Bảng `radicals` có quan hệ tự tham chiếu (`variant_of_id`) để gộp biến thể (`氵`) vào bộ gốc (`水`) khi lọc.
- **Upsert an toàn khi Import:** Dùng các khóa tự nhiên (`character`, `word`, `lesson.code`, `radical.symbol`, `topic.name`) làm `unique` key để việc import lại dữ liệu từ AI không tạo bản ghi trùng lặp.
- **Cây thư mục bài học:** Bảng `lesson_folders` tổ chức các bài học (`lessons.folder_id`) theo cấu trúc cây đa cấp tối đa 4 cấp, chống trùng tên không phân biệt hoa/thường theo cùng cấp bằng partial unique index.
- **Sổ từ sai độc lập:** Bảng `mistake_bank` lưu tách biệt trạng thái sai của từng chữ Hán hoặc từ ghép.
- **Lặp lại ngắt quãng Flashcard (SRS):** Bảng `flashcard_srs` lưu trạng thái ôn tập theo thuật toán SM-2 (`ease`, `interval_days`, `repetitions`, `lapses`, `due_at`) cho từng chữ Hán hoặc từ ghép (tối đa 1 bản ghi mỗi mục).
- **Bộ đề Quiz (Gemini):** Bảng `quiz_sets` và `quiz_questions` lưu các bộ trắc nghiệm import từ Gemini Web, có liên kết mềm (`target_kanji_id` / `target_compound_id`) tới kho chữ để đồng bộ vào `mistake_bank` khi trả lời sai.
- **Không lưu lịch sử làm bài** ở MVP (không có bảng `quiz_sessions`).

---

## 2. Sơ đồ Quan hệ Thực thể (ERD)

```mermaid
erDiagram
    LESSON_FOLDERS ||--o{ LESSON_FOLDERS : "thư mục con"
    LESSON_FOLDERS ||--o{ LESSONS : "chứa bài"
    KANJIS ||--o{ LESSON_KANJIS : "thuộc bài"
    LESSONS ||--o{ LESSON_KANJIS : "chứa"
    KANJIS ||--o{ KANJI_RADICALS : "cấu tạo từ"
    RADICALS ||--o{ KANJI_RADICALS : "nằm trong"
    RADICALS ||--o{ RADICALS : "có biến thể"
    KANJIS ||--o{ KANJI_TOPICS : "thuộc chủ đề"
    TOPICS ||--o{ KANJI_TOPICS : "gồm"
    KANJIS ||--o{ COMPOUND_KANJIS : "ghép thành"
    COMPOUNDS ||--o{ COMPOUND_KANJIS : "gồm chữ"
    KANJIS ||--o| MISTAKE_BANK : "ghi nhận sai"
    COMPOUNDS ||--o| MISTAKE_BANK : "ghi nhận sai"
    KANJIS ||--o| FLASHCARD_SRS : "lịch ôn SRS"
    COMPOUNDS ||--o| FLASHCARD_SRS : "lịch ôn SRS"
    LESSONS ||--o{ QUIZ_SETS : "gắn bộ đề"
    QUIZ_SETS ||--o{ QUIZ_QUESTIONS : "gồm câu"
    KANJIS ||--o{ QUIZ_QUESTIONS : "mục tiêu"
    COMPOUNDS ||--o{ QUIZ_QUESTIONS : "mục tiêu"
```

---

## 3. Cấu hình Prisma 7

### 3.1. Thư viện cần cài

```bash
pnpm add -D prisma@7
pnpm add @prisma/client@7 @prisma/adapter-pg@7 pg dotenv
```

### 3.2. File `prisma.config.ts` (đặt ở thư mục gốc `next-app/`)

```typescript
import 'dotenv/config'
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
})
```

### 3.3. File `.env`

```env
DATABASE_URL="postgresql://kanji:kanji@localhost:15432/learn_kanji?schema=public"
```

> Khi chạy bằng `docker compose` đầy đủ, service `app` dùng host `db` thay cho `localhost`.

### 3.4. Khởi tạo Prisma Client dùng chung (`lib/prisma.ts`)

```typescript
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
```

> Thư mục `generated/` là code sinh tự động, phải đưa vào `.gitignore` và chạy `prisma generate` sau mỗi lần sửa schema.

---

## 4. File `prisma/schema.prisma` Chuẩn

```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum MistakeItemType {
  KANJI
  COMPOUND
}

enum MistakeStatus {
  ACTIVE
  MASTERED
}

model Kanji {
  id            String   @id @default(cuid())
  character     String   @unique // VD: "電"
  hanViet       String   @map("han_viet") // VD: "ĐIỆN" (luôn in hoa)
  meaningVi     String   @map("meaning_vi") // VD: "Điện, tia chớp"
  mnemonic      String   @db.Text // Câu chuyện chiết tự tiếng Việt
  jlptLevel     String?  @map("jlpt_level") // VD: "N5", "N4"
  similarKanjis String[] @default([]) @map("similar_kanjis") // VD: ["雷", "雪", "雲"] - có thể chứa chữ chưa có trong kho
  isLearned     Boolean  @default(false) @map("is_learned")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  lessons       LessonKanji[]
  radicals      KanjiRadical[]
  topics        KanjiTopic[]
  compounds     CompoundKanji[]
  mistakes      MistakeBank[]
  quizQuestions QuizQuestion[]
  flashcardSrs  FlashcardSrs?

  @@index([isLearned])
  @@map("kanjis")
}

model Compound {
  id        String   @id @default(cuid())
  word      String   @unique // VD: "電車"
  hanViet   String   @map("han_viet") // VD: "Điện xa"
  meaningVi String   @map("meaning_vi") // VD: "Tàu điện"
  note      String?  @db.Text // Giải thích ghép nghĩa
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  kanjis        CompoundKanji[]
  mistakes      MistakeBank[]
  quizQuestions QuizQuestion[]
  flashcardSrs  FlashcardSrs?

  @@map("compounds")
}

model CompoundKanji {
  compoundId String @map("compound_id")
  kanjiId    String @map("kanji_id")
  position   Int    @default(0) // Vị trí chữ Hán trong từ ghép (0, 1, 2...)

  compound Compound @relation(fields: [compoundId], references: [id], onDelete: Cascade)
  kanji    Kanji    @relation(fields: [kanjiId], references: [id], onDelete: Cascade)

  @@id([compoundId, kanjiId, position])
  @@index([kanjiId])
  @@map("compound_kanjis")
}

model LessonFolder {
  id         String   @id @default(cuid())
  name       String
  parentId   String?  @map("parent_id")
  orderIndex Int      @default(0) @map("order_index")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  parent   LessonFolder?  @relation("LessonFolderHierarchy", fields: [parentId], references: [id], onDelete: SetNull)
  children LessonFolder[] @relation("LessonFolderHierarchy")
  lessons  Lesson[]

  @@index([parentId, orderIndex])
  @@map("lesson_folders")
}

model Lesson {
  id         String   @id @default(cuid())
  code       String   @unique // VD: "N5-01"
  title      String // VD: "Bài 1: Thiên nhiên & Thời gian"
  jlptLevel  String?  @map("jlpt_level")
  orderIndex Int      @default(0) @map("order_index") // Tự tính khi import (xem mục 5.4)
  folderId   String?  @map("folder_id")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  folder   LessonFolder? @relation(fields: [folderId], references: [id], onDelete: SetNull)
  kanjis   LessonKanji[]
  quizSets QuizSet[]

  @@index([orderIndex])
  @@index([folderId, orderIndex])
  @@map("lessons")
}

model LessonKanji {
  lessonId   String @map("lesson_id")
  kanjiId    String @map("kanji_id")
  orderIndex Int    @default(0) @map("order_index") // Thứ tự trong mảng kanjis của JSON

  lesson Lesson @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  kanji  Kanji  @relation(fields: [kanjiId], references: [id], onDelete: Cascade)

  @@id([lessonId, kanjiId])
  @@map("lesson_kanjis")
}

model Radical {
  id          String  @id @default(cuid())
  symbol      String  @unique // VD: "氵" hoặc "雨"
  nameVi      String  @map("name_vi") // VD: "Thủy" hoặc "Vũ"
  meaningVi   String  @map("meaning_vi") // VD: "Nước" hoặc "Mưa"
  variantOfId String? @map("variant_of_id") // Trỏ tới bộ gốc nếu đây là biến thể (VD: 氵 -> 水)

  variantOf Radical?       @relation("RadicalVariants", fields: [variantOfId], references: [id], onDelete: SetNull)
  variants  Radical[]      @relation("RadicalVariants")
  kanjis    KanjiRadical[]

  @@index([variantOfId])
  @@map("radicals")
}

model KanjiRadical {
  kanjiId   String  @map("kanji_id")
  radicalId String  @map("radical_id")
  isPrimary Boolean @default(false) @map("is_primary") // Bộ thủ chính dùng cho dạng đề Soi bộ thủ (mỗi chữ đúng 1 bộ chính)

  kanji   Kanji   @relation(fields: [kanjiId], references: [id], onDelete: Cascade)
  radical Radical @relation(fields: [radicalId], references: [id], onDelete: Cascade)

  @@id([kanjiId, radicalId])
  @@index([radicalId])
  @@map("kanji_radicals")
}

model Topic {
  id   String @id @default(cuid())
  name String @unique // VD: "Thời gian", "Di chuyển", "Công sở"

  kanjis KanjiTopic[]

  @@map("topics")
}

model KanjiTopic {
  kanjiId String @map("kanji_id")
  topicId String @map("topic_id")

  kanji Kanji @relation(fields: [kanjiId], references: [id], onDelete: Cascade)
  topic Topic @relation(fields: [topicId], references: [id], onDelete: Cascade)

  @@id([kanjiId, topicId])
  @@index([topicId])
  @@map("kanji_topics")
}

model MistakeBank {
  id          String          @id @default(cuid())
  itemType    MistakeItemType @map("item_type")
  kanjiId     String?         @unique @map("kanji_id")
  compoundId  String?         @unique @map("compound_id")
  wrongCount  Int             @default(1) @map("wrong_count")
  lastWrongAt DateTime        @default(now()) @map("last_wrong_at")
  status      MistakeStatus   @default(ACTIVE)

  kanji    Kanji?    @relation(fields: [kanjiId], references: [id], onDelete: Cascade)
  compound Compound? @relation(fields: [compoundId], references: [id], onDelete: Cascade)

  @@index([status, wrongCount])
  @@index([status, lastWrongAt])
  @@map("mistake_bank")
}

model QuizSet {
  id          String   @id @default(cuid())
  title       String
  description String?  @db.Text
  lessonId    String?  @map("lesson_id")
  tags        String[] @default([])
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  lesson    Lesson?        @relation(fields: [lessonId], references: [id], onDelete: SetNull)
  questions QuizQuestion[]

  @@index([lessonId])
  @@map("quiz_sets")
}

model QuizQuestion {
  id                 String   @id @default(cuid())
  quizSetId          String   @map("quiz_set_id")
  orderIndex         Int      @default(0) @map("order_index")
  prompt             String   @db.Text
  hint               String?  @db.Text
  options            Json     // Mảng 4 phần tử: { label: string, isCorrect: boolean, rationale: string }
  targetKanjiChar    String?  @map("target_kanji_char")
  targetCompoundWord String?  @map("target_compound_word")
  targetKanjiId      String?  @map("target_kanji_id")
  targetCompoundId   String?  @map("target_compound_id")
  createdAt          DateTime @default(now()) @map("created_at")

  quizSet        QuizSet   @relation(fields: [quizSetId], references: [id], onDelete: Cascade)
  targetKanji    Kanji?    @relation(fields: [targetKanjiId], references: [id], onDelete: SetNull)
  targetCompound Compound? @relation(fields: [targetCompoundId], references: [id], onDelete: SetNull)

  @@index([quizSetId, orderIndex])
  @@index([targetKanjiId])
  @@index([targetCompoundId])
  @@map("quiz_questions")
}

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

---

## 5. Quy tắc Nghiệp vụ ở Tầng Dữ liệu

### 5.1. Thứ tự thực thi Transaction Import

Toàn bộ import chạy trong **1 transaction** (`prisma.$transaction(async (tx) => ...)`) theo thứ tự:

1. Upsert `lessons` theo `code` (ghi đè `title`, `jlpt_level`, tính lại `order_index`).
2. Upsert `radicals` theo `symbol`: **bộ gốc trước, biến thể sau** để gán được `variant_of_id`. Nếu `variant_of` trỏ tới bộ gốc chưa có trong DB và cũng không có trong file (VD: `氵` → `水`), tự tạo bộ gốc với `name_vi`, `meaning_vi` lấy từ biến thể.
3. Upsert `topics` theo `name`.
4. Upsert **toàn bộ `kanjis`** theo `character`, kèm liên kết `lesson_kanjis`, `kanji_radicals`, `kanji_topics`.
5. Upsert `compounds` theo `word`, tạo liên kết `compound_kanjis`.
6. **Backfill** liên kết `compound_kanjis` (mục 5.3).

### 5.2. Quy tắc gộp khi bản ghi đã tồn tại

| Bảng / trường | Cách xử lý |
| :--- | :--- |
| `kanjis.han_viet`, `meaning_vi`, `mnemonic`, `jlpt_level` | Ghi đè |
| `kanjis.similar_kanjis` | Gộp hợp (union) mảng cũ và mới, loại trùng và loại chính chữ đó |
| `kanjis.is_learned` | **Không bao giờ thay đổi** khi import |
| `compounds.han_viet`, `meaning_vi`, `note` | Ghi đè |
| `radicals.name_vi`, `meaning_vi` | Ghi đè; `variant_of_id` chỉ cập nhật khi JSON có khai báo `variant_of` |
| `lessons.title`, `jlpt_level` | Ghi đè |
| `lesson_kanjis`, `kanji_topics`, `kanji_radicals`, `compound_kanjis` | Chỉ thêm liên kết mới, **không xóa** liên kết cũ |
| `kanji_radicals.is_primary` | Bộ thủ có `is_primary = true` trong file mới trở thành bộ chính; các liên kết bộ thủ khác của chữ đó được đặt `is_primary = false` |
| `mistake_bank`, `flashcard_srs` | Không bị ảnh hưởng bởi import |

### 5.3. Liên kết và Backfill `compound_kanjis`

- Khi import một `compound.word` (ví dụ `"自動車"`), backend tách từng ký tự theo vị trí (`自`=0, `動`=1, `車`=2). Ký tự nào **đã có** trong bảng `kanjis` thì tạo bản ghi `compound_kanjis` kèm `position`.
- **Backfill:** Sau bước 5, với mỗi chữ Hán vừa được tạo/cập nhật trong lần import này, tìm tất cả `compounds` có `word` chứa ký tự đó (`word LIKE '%<ký tự>%'`) và tạo các liên kết `compound_kanjis` còn thiếu (`createMany` với `skipDuplicates: true`). Nhờ vậy, từ ghép `会話` đã import trước đó sẽ tự liên kết với chữ `会` khi chữ này được import sau.
- Tương tự, bước backfill cũng cập nhật `quiz_questions.target_kanji_id` và `target_compound_id` cho các câu hỏi thuộc Bộ đề Gemini có `target_kanji_char` / `target_compound_word` khớp với chữ/từ vừa được import.

### 5.4. Tính `lessons.order_index`

- `order_index = hạng cấp độ × 10000 + số bài`, trong đó hạng cấp độ: `N5 = 0`, `N4 = 1`, `N3 = 2`, `N2 = 3`, `N1 = 4`, không có cấp độ = `9`.
- Số bài lấy từ cụm chữ số cuối cùng trong `code` (VD: `N5-02` → `2`, `N5-10` → `10`); không có số thì dùng `9999`.
- Ví dụ: `N5-02` → `2`, `N5-10` → `10`, `N4-01` → `10001`.

### 5.5. Lọc theo bộ thủ có gộp biến thể

- Khi lọc theo bộ gốc `R`, lấy các chữ Hán có liên kết tới `R` **hoặc** tới bất kỳ radical nào có `variant_of_id = R.id`.
- Danh sách bộ thủ ở thanh điều hướng chỉ hiển thị bộ gốc (`variant_of_id IS NULL`); số lượng chữ đã bao gồm chữ của các biến thể.

### 5.6. Logic Upsert cho `mistake_bank`

- Ràng buộc ở tầng ứng dụng: mỗi bản ghi có **đúng một** trong hai `kanji_id` / `compound_id` khác null, khớp với `item_type`.
- Sai câu hỏi liên quan đến chữ Hán (`KANJI`): tìm theo `kanjiId`; nếu đã có thì cập nhật `wrongCount = wrongCount + 1`, `lastWrongAt = now()`, `status = ACTIVE`; nếu chưa có thì tạo mới với `wrongCount = 1`.
- Sai câu hỏi liên quan đến từ ghép (`COMPOUND`): xử lý tương tự theo `compoundId`.
- Ánh xạ dạng câu hỏi → đối tượng ghi nhận xem tại `docs/01-prd-nghiep-vu.md` mục 4.

### 5.7. Logic Upsert & Hoàn tác cho `flashcard_srs`

- Ràng buộc ở tầng ứng dụng (giống `mistake_bank`): mỗi bản ghi có **đúng một** trong hai `kanji_id` / `compound_id` khác null, khớp với `item_type` (`KANJI` hoặc `COMPOUND`). Mục chưa có bản ghi trong `flashcard_srs` được xem là **thẻ mới**.
- Khi chấm thẻ (`gradeFlashcard`): đọc bản ghi hiện tại (nếu có) để chụp `FlashcardGradeSnapshot`, tính trạng thái mới qua `scheduleNext`, rồi `upsert` theo `kanjiId` hoặc `compoundId`. Nếu mức chấm là `AGAIN` (Quên), gọi thêm logic `mistake_bank` ở mục 5.6.
- Khi hoàn tác (`undoFlashcardGrade`): nếu `snapshot.previous = null` (trước đó là thẻ mới) thì xóa bản ghi vừa tạo; ngược lại cập nhật các trường `ease`, `interval_days`, `repetitions`, `lapses`, `due_at`, `last_reviewed_at` về giá trị cũ (không can thiệp `mistake_bank`).
- Công thức SM-2 và luồng chi tiết xem tại `docs/05-flashcard.md`.

### 5.8. Cây Thư mục Bài học (`lesson_folders` & `lessons.folder_id`)

- **Cấu trúc bảng `lesson_folders`:** `id`, `name`, `parent_id` (tự tham chiếu `ON DELETE SET NULL`), `order_index`, `created_at`, `updated_at`, cùng chỉ mục `(parent_id, order_index)`.
- **Liên kết từ `lessons`:** cột `folder_id` (`ON DELETE SET NULL`), chỉ mục `(folder_id, order_index)`. Bài học có `folder_id = NULL` (hoặc trỏ tới thư mục không tồn tại) được xếp ở cấp gốc (**Chưa phân loại**).
- **2 partial unique index chống trùng tên không phân biệt hoa/thường & khoảng trắng:**
  ```sql
  CREATE UNIQUE INDEX "lesson_folders_root_name_ci_key"
    ON "lesson_folders" (LOWER(BTRIM("name")))
    WHERE "parent_id" IS NULL;

  CREATE UNIQUE INDEX "lesson_folders_parent_name_ci_key"
    ON "lesson_folders" ("parent_id", LOWER(BTRIM("name")))
    WHERE "parent_id" IS NOT NULL;
  ```
- **Giới hạn độ sâu tối đa 4 cấp** (`MAX_LESSON_FOLDER_DEPTH = 4`): kiểm tra ở tầng ứng dụng khi tạo thư mục, di chuyển nhánh (`targetDepth + subtreeHeight <= 4`, đồng thời chặn tự trỏ và cycle) và khi chuẩn hóa `folder_path` trong import/backup.
- **Xóa thư mục an toàn (đẩy con lên cha):** chạy trong 1 transaction — toàn bộ bài học trực tiếp (`folder_id = A`) và thư mục con trực tiếp (`parent_id = A`) được đẩy lên `A.parent_id`. Nếu tên thư mục con bị trùng không phân biệt hoa/thường với anh em ở cấp cha, hệ thống tự động đổi tên kèm hậu tố tăng dần (`"Tên (2)"`, `"Tên (3)"`, ...) qua `resolveUniqueSiblingName`. Không bao giờ xóa bài học hay chữ Hán.
- **Tiến độ cộng dồn khử trùng lặp `kanji_id`:** khi dựng cây (`buildLessonFolderTree`), tổng số chữ Hán của một thư mục là kích thước tập hợp (`Set`) `kanji_id` của toàn bộ bài học thuộc nhánh con cháu; số chữ đã học chỉ đếm các `kanji_id` thuộc tập hợp đó để tránh đếm trùng chữ xuất hiện ở nhiều bài.

---

## 6. Đặc tả Trường JSON Import (`next-app/lib/import/03-import-contract.json`)

Mỗi file JSON tương ứng **đúng 1 bài học**.

| Đường dẫn | Kiểu | Bắt buộc | Ràng buộc |
| :--- | :--- | :--- | :--- |
| `lesson.code` | string | Có | Duy nhất, VD `N5-01` |
| `lesson.title` | string | Có | |
| `lesson.jlpt_level` | string | Không | Một trong `N5`, `N4`, `N3`, `N2`, `N1` |
| `lesson.folder_path` | string[] \| string \| null | Không | Tối đa 4 cấp; mảng tên thư mục từ gốc tới lá (VD `["Kanji Look and Learn", "N5"]`). Chuỗi có `/` sẽ tự tách kèm cảnh báo vàng. Nếu không khai báo (`undefined`) khi re-import ở chế độ mặc định (`__auto__`), giữ nguyên `folder_id` hiện có. |
| `kanjis[]` | array | Có | Ít nhất 1 phần tử |
| `kanjis[].character` | string | Có | **Đúng 1 ký tự chữ Hán** (lỗi đỏ nếu sai) |
| `kanjis[].han_viet` | string | Có | Tự viết hoa (cảnh báo vàng) |
| `kanjis[].meaning_vi` | string | Có | |
| `kanjis[].mnemonic` | string | Có | |
| `kanjis[].radicals[]` | array | Có | Ít nhất 1 phần tử; **đúng 1** phần tử `is_primary = true` (lỗi đỏ nếu sai) |
| `kanjis[].radicals[].symbol` | string | Có | |
| `kanjis[].radicals[].name_vi` | string | Có | |
| `kanjis[].radicals[].meaning_vi` | string | Có | |
| `kanjis[].radicals[].is_primary` | boolean | Có | |
| `kanjis[].radicals[].variant_of` | string | Không | Ký hiệu bộ gốc, khác chính `symbol` (lỗi đỏ nếu trùng) |
| `kanjis[].topics[]` | string[] | Không | Mặc định `[]`, tự loại trùng |
| `kanjis[].similar_kanjis[]` | string[] | Không | Mặc định `[]`, tự loại trùng và loại chính chữ đó |
| `kanjis[].compounds[]` | array | Không | Mặc định `[]` |
| `kanjis[].compounds[].word` | string | Có | Phải **chứa chữ Hán cha** (lỗi đỏ nếu không) |
| `kanjis[].compounds[].han_viet` | string | Có | |
| `kanjis[].compounds[].meaning_vi` | string | Có | |
| `kanjis[].compounds[].note` | string | Không | |

---

## 7. Đặc tả Trường JSON Import Bộ đề Quiz (Gemini)

| Đường dẫn | Kiểu | Bắt buộc | Ràng buộc |
| :--- | :--- | :--- | :--- |
| `title` | string | Có | Không rỗng |
| `description` | string | Không | |
| `lesson_code` | string \| null | Không | Nếu có giá trị, phải khớp `lessons.code` trong DB |
| `tags[]` | string[] | Không | Mặc định `[]`, tự loại trùng |
| `questions[]` | array | Có | Ít nhất 1 câu hỏi |
| `questions[].prompt` | string | Có | Không rỗng |
| `questions[].hint` | string \| null | Không | Cảnh báo vàng nếu thiếu |
| `questions[].target_kanji` | string \| null | Không | Đúng 1 ký tự chữ Hán (nếu có); không nên đặt đồng thời cả `target_kanji` và `target_compound` |
| `questions[].target_compound` | string \| null | Không | Chuỗi từ ghép (nếu có) |
| `questions[].options[]` | array | Có | **Đúng 4 phần tử**, trong đó **đúng 1** phần tử `isCorrect = true` |
| `questions[].options[].label` | string | Có | Không rỗng |
| `questions[].options[].isCorrect` | boolean | Có | |
| `questions[].options[].rationale` | string | Có | Không rỗng |
