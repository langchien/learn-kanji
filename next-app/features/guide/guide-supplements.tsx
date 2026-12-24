'use client'

import { FileJsonIcon, PencilLineIcon, TerminalIcon } from 'lucide-react'

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { GuideImportTab } from './guide-import-tab'
import { GuideLocalTab, GuideTipsTab } from './guide-tips-local-tabs'

export function GuideSupplements() {
  return (
    <Tabs defaultValue="import" className="gap-4">
      <TabsList className="flex-wrap">
        <TabsTrigger value="import">
          <FileJsonIcon />
          Import AI &amp; Lỗi JSON
        </TabsTrigger>
        <TabsTrigger value="tips">
          <PencilLineIcon />
          Mẹo học &amp; Sổ từ sai
        </TabsTrigger>
        <TabsTrigger value="local">
          <TerminalIcon />
          Chạy cục bộ &amp; KanjiVG
        </TabsTrigger>
      </TabsList>

      <GuideImportTab />
      <GuideTipsTab />
      <GuideLocalTab />
    </Tabs>
  )
}
