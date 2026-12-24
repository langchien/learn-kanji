import type { Metadata } from 'next'
import { Geist_Mono, Noto_Sans } from 'next/font/google'

import './globals.css'
import { AppShell } from '@/components/app-shell'
import { QueryProvider } from '@/components/query-provider'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const notoSans = Noto_Sans({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-sans',
})

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
})

export const metadata: Metadata = {
  title: {
    default: 'Kanji Hán Việt — Học chữ Hán qua chiết tự & từ ghép',
    template: '%s | Kanji Hán Việt',
  },
  description:
    'Ứng dụng học nhận diện mặt chữ Hán, âm Hán Việt, bộ thủ, câu chuyện chiết tự và nghĩa tiếng Việt của từ ghép.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={cn('antialiased', fontMono.variable, 'font-sans', notoSans.variable)}
    >
      <body>
        <ThemeProvider>
          <QueryProvider>
            <TooltipProvider>
              <AppShell>{children}</AppShell>
            </TooltipProvider>
          </QueryProvider>
          <Toaster position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  )
}
