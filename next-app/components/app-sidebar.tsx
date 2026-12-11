"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BookOpenIcon,
  BookmarkXIcon,
  CircleHelpIcon,
  ClipboardCheckIcon,
  FileJsonIcon,
  LayersIcon,
  LayoutDashboardIcon,
  RotateCcwIcon,
} from "lucide-react"

import { Kbd } from "@/components/ui/kbd"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"

export type NavItem = {
  href: string
  title: string
  description: string
  icon: React.ComponentType
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    title: "Tổng quan",
    description: "Bảng điều khiển học Kanji Hán Việt",
    icon: LayoutDashboardIcon,
  },
  {
    href: "/learn",
    title: "Học chữ mới",
    description: "Nét viết KanjiVG, bộ thủ và câu chuyện chiết tự",
    icon: BookOpenIcon,
  },
  {
    href: "/review",
    title: "Ôn bài",
    description: "Ôn tập chữ đã học bằng trắc nghiệm hoặc lật thẻ",
    icon: RotateCcwIcon,
  },
  {
    href: "/flashcards",
    title: "Flashcard",
    description: "Lật thẻ lặp lại ngắt quãng (SRS) với phím tắt đầy đủ",
    icon: LayersIcon,
  },
  {
    href: "/quiz",
    title: "Trắc nghiệm",
    description: "Luyện tập theo kho chữ hoặc Bộ đề Gemini",
    icon: ClipboardCheckIcon,
  },
  {
    href: "/mistakes",
    title: "Sổ từ sai",
    description: "Theo dõi các chữ và từ ghép thường nhầm",
    icon: BookmarkXIcon,
  },
]

export const DATA_NAV_ITEMS: NavItem[] = [
  {
    href: "/import",
    title: "Import dữ liệu AI",
    description: "Nhập bài học Kanji và Bộ đề Quiz JSON",
    icon: FileJsonIcon,
  },
]

export const HELP_NAV_ITEMS: NavItem[] = [
  {
    href: "/guide",
    title: "Hướng dẫn sử dụng",
    description: "Bắt đầu nhanh 4 bước, bảng chế độ học, mẹo dùng và chạy cục bộ",
    icon: CircleHelpIcon,
  },
]

export const ALL_NAV_ITEMS: NavItem[] = [
  ...PRIMARY_NAV_ITEMS,
  ...DATA_NAV_ITEMS,
  ...HELP_NAV_ITEMS,
]

export function getNavItemByPathname(pathname: string): NavItem {
  const exact = ALL_NAV_ITEMS.find((item) => item.href === pathname)
  if (exact) {
    return exact
  }

  const nested = ALL_NAV_ITEMS.find(
    (item) => item.href !== "/" && pathname.startsWith(`${item.href}/`)
  )
  return nested ?? PRIMARY_NAV_ITEMS[0]
}

function isRouteActive(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/"
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Kanji Hán Việt"
              render={<Link href="/" />}
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                漢
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">Kanji Hán Việt</span>
                <span className="truncate text-xs text-muted-foreground">
                  Chiết tự &amp; Từ ghép
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Học tập &amp; Luyện tập</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isRouteActive(pathname, item.href)}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <Icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        <SidebarGroup>
          <SidebarGroupLabel>Dữ liệu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {DATA_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isRouteActive(pathname, item.href)}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <Icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        <SidebarGroup>
          <SidebarGroupLabel>Trợ giúp</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {HELP_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isRouteActive(pathname, item.href)}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <Icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <div className="flex items-center justify-between rounded-xl bg-sidebar-accent/60 px-3 py-2 text-xs text-muted-foreground">
          <span>Đóng/mở thanh bên</span>
          <Kbd>Ctrl + B</Kbd>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
