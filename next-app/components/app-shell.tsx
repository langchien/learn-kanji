'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'

import { AppFooter } from '@/components/app-footer'
import { AppSidebar, getNavItemByPathname } from '@/components/app-sidebar'
import { ThemeToggle } from '@/components/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

const KanjiTranslatorFab = dynamic(
  () => import('@/features/translator/kanji-translator-fab').then((mod) => mod.KanjiTranslatorFab),
  { ssr: false }
)

const HIDE_TRANSLATOR_PREFIXES = ['/quiz', '/review', '/flashcards'] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  if (pathname?.startsWith('/learn/print')) {
    return <>{children}</>
  }

  const activeNav = getNavItemByPathname(pathname)
  const shouldShowTranslator = !HIDE_TRANSLATOR_PREFIXES.some((prefix) =>
    pathname?.startsWith(prefix)
  )

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-h-svh bg-dot-grid">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 bg-background/95 px-4 backdrop-blur-sm">
          <SidebarTrigger />
          <Separator orientation="vertical" className="my-auto h-4" />
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate text-sm font-semibold">{activeNav.title}</span>
            <span className="hidden truncate text-xs text-muted-foreground lg:inline">
              {activeNav.description}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="hidden sm:inline-flex">
              Hán Việt · Local
            </Badge>
            <ThemeToggle />
          </div>
        </header>
        <Separator />
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">{children}</div>
        <AppFooter />
      </SidebarInset>
      {shouldShowTranslator && <KanjiTranslatorFab />}
    </SidebarProvider>
  )
}
