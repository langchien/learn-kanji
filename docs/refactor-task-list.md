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
