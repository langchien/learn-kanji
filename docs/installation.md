# Hướng dẫn cài đặt & cấu hình shadcn/ui Theme của dự án

Tài liệu này hướng dẫn cách cài đặt giao diện giống hệt dự án **Kanji Hán Việt** bằng preset chính thức của **shadcn/ui** (`b2DcktYeg`), kèm các phần nhỏ cần bổ sung thủ công (nền **Dot Grid**, subset tiếng Việt cho **Noto Sans**, và **ThemeProvider**).

> `components.json` và toàn bộ theme tokens OKLCH trong `app/globals.css` đều được `shadcn` CLI tự sinh khi chạy preset — không cần copy tay.

---

## 1. Thông số Preset (`b2DcktYeg`)

Link builder: `https://ui.shadcn.com/create?preset=b2DcktYeg`

| Thuộc tính | Giá trị | Ghi chú |
| --- | --- | --- |
| **Base / Style** | `base` (`@base-ui/react`) · `rhea` | Hình khối gọn, bo góc mềm |
| **Base Color / Theme** | `stone` · `emerald` | Nền xám đá ấm dịu mắt + màu nhấn xanh ngọc |
| **Chart Color** | `emerald` | Đồng bộ `--chart-1..5` với màu nhấn |
| **Menu** | `default-translucent` · `bold` | Popup menu kính mờ + highlight màu nhấn |
| **Font** | `noto-sans` + `geist-mono` | Khớp tiếng Việt và chữ Hán |
| **Icon Library** | `lucide` | `lucide-react` |

---

## 2. Cài đặt theo Preset

### Trường hợp A: Dự án Next.js mới hoặc chưa cài `shadcn/ui`

1. Khởi tạo với preset `b2DcktYeg`:

   ```bash
   # Tạo app Next.js mới kèm preset
   pnpm dlx shadcn@latest init --template next --base base --preset b2DcktYeg --name my-kanji-app

   # Hoặc chạy trong project Next.js + Tailwind CSS v4 đã có sẵn
   pnpm dlx shadcn@latest init --base base --preset b2DcktYeg
   ```

2. Cài thêm các gói phụ trợ giao diện đang dùng trong dự án:

   ```bash
   pnpm add next-themes lucide-react tw-animate-css class-variance-authority cn
   ```

3. Cài đủ 39 UI components trong `components/ui/`:

   ```bash
   pnpm dlx shadcn@latest add accordion alert alert-dialog badge breadcrumb button card checkbox collapsible command dialog dropdown-menu empty field hover-card input input-group kbd label pagination popover progress radio-group scroll-area select separator sheet sidebar skeleton slider sonner spinner switch table tabs textarea toggle toggle-group tooltip
   ```

### Trường hợp B: Dự án đã có sẵn `shadcn/ui`

```bash
# 1. Cập nhật màu (theme) và font chữ, giữ nguyên các component đã tùy biến
# (Trên PowerShell cần bọc "theme,font" trong dấu ngoặc kép)
pnpm dlx shadcn@latest apply b2DcktYeg --only "theme,font" --yes

# 2. Đồng bộ hiệu ứng nền kính mờ (default-translucent) cho popup menu
pnpm dlx shadcn@latest add dropdown-menu select --overwrite --yes
```

*(Nếu muốn ghi đè lại toàn bộ `components/ui/` theo preset từ đầu, dùng `pnpm dlx shadcn@latest apply b2DcktYeg` thay cho 2 lệnh trên.)*

---

## 3. Các phần cần thêm thủ công sau khi chạy Preset

### 3.1. Thêm nền Dot Grid (`next-app/app/globals.css` & `next-app/components/app-shell.tsx`)

1. Trong `app/globals.css`, thêm biến `--dot-grid-color` vào cuối block `:root` và `.dark` (khớp tông `stone`):

   ```css
   :root {
     /* ...các biến màu do shadcn preset tự sinh... */
     --dot-grid-color: oklch(0.147 0.004 49.25 / 11%);
   }

   .dark {
     /* ...các biến màu do shadcn preset tự sinh... */
     --dot-grid-color: oklch(0.985 0.001 106.423 / 10%);
   }
   ```

2. Thêm utility Tailwind v4 `@utility bg-dot-grid` trước `@layer base` trong `app/globals.css`:

   ```css
   @utility bg-dot-grid {
     background-image: radial-gradient(
       circle,
       var(--dot-grid-color) 1px,
       transparent 1.25px
     );
     background-size: 20px 20px;
     background-position: 10px 10px;
   }
   ```

3. Gắn `bg-dot-grid` vào `SidebarInset` trong `components/app-shell.tsx` (kết hợp header dính `bg-background/95 backdrop-blur-sm`):

   ```tsx
   <SidebarInset className="min-h-svh bg-dot-grid">
     <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 bg-background/95 px-4 backdrop-blur-sm">
       ...
     </header>
     ...
   </SidebarInset>
   ```

### 3.2. Bổ sung subset tiếng Việt cho font `Noto_Sans` (`next-app/app/layout.tsx`)

`shadcn` CLI mặc định chỉ sinh `subsets: ['latin']`. Hãy mở `app/layout.tsx`, thêm `"vietnamese"` (và xóa import font cũ thừa như `Inter` nếu nâng cấp từ project cũ) để dấu tiếng Việt hiển thị đồng nhất:

```tsx
const notoSans = Noto_Sans({
  subsets: ["latin", "vietnamese"],
  variable: "--font-sans",
})
```

### 3.3. Bật Dark Mode bằng `ThemeProvider` (`next-app/components/theme-provider.tsx`)

Đảm bảo root app được bọc bởi `next-themes` với `attribute="class"` để kích hoạt biến `.dark` trong `app/globals.css`:

```tsx
<NextThemesProvider
  attribute="class"
  defaultTheme="system"
  enableSystem
  disableTransitionOnChange
>
  {children}
</NextThemesProvider>
```

---

## 4. Kiểm tra sau khi cài đặt

Chạy trong `next-app/`:

```bash
pnpm dlx shadcn@latest preset resolve --json
pnpm typecheck
pnpm lint
pnpm build
```
