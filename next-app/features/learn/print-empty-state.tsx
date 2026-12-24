import Link from 'next/link'
import { ArrowLeftIcon, BookOpenIcon, FileJsonIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'

export function PrintEmptyState() {
  return (
    <main className="print-sheet-scope flex min-h-screen items-center justify-center bg-muted p-6 text-foreground">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
          <BookOpenIcon className="size-5" />
        </div>
        <h1 className="text-lg font-semibold text-foreground">Chưa có dữ liệu để in PDF</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Kho chữ Hán hiện chưa có nhóm bài học, bộ thủ hoặc chủ đề nào có chữ để xuất bản in.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Button variant="outline" render={<Link href="/learn" />} nativeButton={false}>
            <ArrowLeftIcon data-icon="inline-start" />
            Quay lại Học chữ mới
          </Button>
          <Button render={<Link href="/import" />} nativeButton={false}>
            <FileJsonIcon data-icon="inline-start" />
            Import dữ liệu AI
          </Button>
        </div>
      </div>
    </main>
  )
}
