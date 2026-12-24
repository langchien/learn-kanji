'use client'

import * as React from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

interface RouteErrorViewProps {
  error: Error & { digest?: string }
  reset: () => void
  title?: string
}

export function RouteErrorView({
  error,
  reset,
  title = 'Đã xảy ra lỗi khi tải trang',
}: RouteErrorViewProps) {
  React.useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 p-6">
      <Alert variant="destructive">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          Không thể tải dữ liệu. Hãy kiểm tra kết nối cơ sở dữ liệu rồi thử lại.
        </AlertDescription>
      </Alert>
      <div>
        <Button onClick={() => reset()}>Thử lại</Button>
      </div>
    </div>
  )
}
