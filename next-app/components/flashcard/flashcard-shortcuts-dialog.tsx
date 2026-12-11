'use client'

import { KeyboardIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'

export interface FlashcardShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const STUDY_SHORTCUTS = [
  {
    keys: ['Space', 'Enter'],
    separator: 'hoặc',
    action: 'Lật thẻ xem đáp án / lật lại mặt trước',
    mouse: 'Chạm vào thẻ hoặc bấm nút Lật thẻ',
  },
  {
    keys: ['1'],
    action: 'Chấm Quên (AGAIN) — đưa lại cuối phiên & ghi Sổ từ sai',
    mouse: 'Bấm nút Quên (khi thẻ đã lật)',
  },
  {
    keys: ['2'],
    action: 'Chấm Khó (HARD) — ôn lại sớm hơn bình thường',
    mouse: 'Bấm nút Khó (khi thẻ đã lật)',
  },
  {
    keys: ['3'],
    action: 'Chấm Được (GOOD) — nhịp ôn tiêu chuẩn SM-2',
    mouse: 'Bấm nút Được (khi thẻ đã lật)',
  },
  {
    keys: ['4'],
    action: 'Chấm Dễ (EASY) — giãn khoảng cách ôn xa hơn',
    mouse: 'Bấm nút Dễ (khi thẻ đã lật)',
  },
  {
    keys: ['←', '→'],
    separator: '/',
    action: 'Xem lại thẻ đã chấm trước / sau (chế độ chỉ xem)',
    mouse: 'Bấm nút Trước / Sau trên thanh công cụ',
  },
  {
    keys: ['Esc'],
    action: 'Thoát chế độ xem lại thẻ cũ hoặc đóng hộp thoại này',
    mouse: 'Bấm Quay về thẻ hiện tại hoặc nút Đóng',
  },
  {
    keys: ['Z', 'Ctrl + Z'],
    separator: 'hoặc',
    action: 'Hoàn tác lần chấm gần nhất & khôi phục lịch SRS',
    mouse: 'Bấm nút Hoàn tác',
  },
  {
    keys: ['?'],
    action: 'Mở bảng phím tắt (Shift + /)',
    mouse: 'Bấm nút ? ở góc thẻ',
  },
] as const

const SUMMARY_SHORTCUTS = [
  {
    keys: ['R'],
    action: 'Ôn lại các thẻ vừa đánh dấu Quên trong phiên',
    mouse: 'Bấm nút Ôn lại thẻ Quên',
  },
  {
    keys: ['Enter'],
    action: 'Bắt đầu vòng ôn mới',
    mouse: 'Bấm nút Ôn vòng mới',
  },
] as const

export function FlashcardShortcutsDialog({ open, onOpenChange }: FlashcardShortcutsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyboardIcon className="size-4 text-muted-foreground" />
            Bảng phím tắt &amp; thao tác Flashcard
          </DialogTitle>
          <DialogDescription>
            Mọi thao tác đều thực hiện được bằng cả chuột/cảm ứng lẫn bàn phím. Phím chấm{' '}
            <Kbd>1</Kbd>–<Kbd>4</Kbd> chỉ có hiệu lực sau khi thẻ đã lật để tránh chấm nhầm.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Khi đang học thẻ
            </p>
            <div className="divide-y rounded-2xl border">
              {STUDY_SHORTCUTS.map((item) => (
                <div
                  key={item.action}
                  className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{item.action}</span>
                    <span className="text-xs text-muted-foreground">
                      Chuột/cảm ứng: {item.mouse}
                    </span>
                  </div>
                  <KbdGroup className="shrink-0">
                    {item.keys.map((k, idx) => (
                      <span
                        key={k}
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground"
                      >
                        {idx > 0 && 'separator' in item && <span>{item.separator}</span>}
                        <Kbd>{k}</Kbd>
                      </span>
                    ))}
                  </KbdGroup>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Tại màn tổng kết
            </p>
            <div className="divide-y rounded-2xl border">
              {SUMMARY_SHORTCUTS.map((item) => (
                <div
                  key={item.action}
                  className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{item.action}</span>
                    <span className="text-xs text-muted-foreground">
                      Chuột/cảm ứng: {item.mouse}
                    </span>
                  </div>
                  <KbdGroup className="shrink-0">
                    {item.keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </KbdGroup>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Đóng <Kbd>Esc</Kbd>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
