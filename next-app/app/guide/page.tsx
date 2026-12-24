import type { Metadata } from 'next'

import { Separator } from '@/components/ui/separator'
import { GuideOverview } from '@/features/guide/guide-overview'
import { GuideSupplements } from '@/features/guide/guide-supplements'

export const metadata: Metadata = {
  title: 'Hướng dẫn sử dụng',
  description:
    'Hướng dẫn bắt đầu nhanh 4 bước, bảng tóm tắt các chế độ học, phím tắt, quy trình Import AI và cách chạy cục bộ.',
}

export default function GuidePage() {
  return (
    <div className="flex flex-col gap-6">
      <GuideOverview />

      <Separator />

      <section className="flex flex-col gap-4" aria-label="Chi tiết theo chủ đề">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">Chi tiết theo chủ đề</h2>
          <p className="text-sm text-muted-foreground">
            Tra cứu nhanh quy trình Import AI, mẹo sử dụng và lệnh chạy cục bộ.
          </p>
        </div>

        <GuideSupplements />
      </section>
    </div>
  )
}
