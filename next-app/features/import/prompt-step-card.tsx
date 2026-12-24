'use client'

import * as React from 'react'
import { CopyIcon, EyeIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

type PromptStepCardProps = {
  title: string
  description: string
  copyLabel: string
  copySuccessMessage: string
  promptText: string
}

export function PromptStepCard({
  title,
  description,
  copyLabel,
  copySuccessMessage,
  promptText,
}: PromptStepCardProps) {
  const [showPrompt, setShowPrompt] = React.useState(false)

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(promptText)
      toast.success(copySuccessMessage)
    } catch {
      toast.error('Không thể truy cập clipboard. Hãy mở xem và sao chép thủ công.')
      setShowPrompt(true)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPrompt((prev) => !prev)}
            >
              <EyeIcon data-icon="inline-start" />
              {showPrompt ? 'Ẩn nội dung' : 'Xem nội dung'}
            </Button>
            <Button type="button" size="sm" onClick={handleCopyPrompt}>
              <CopyIcon data-icon="inline-start" />
              {copyLabel}
            </Button>
          </div>
        </CardAction>
      </CardHeader>
      {showPrompt && (
        <CardContent>
          <Textarea readOnly value={promptText} className="min-h-64 font-mono text-xs" />
        </CardContent>
      )}
    </Card>
  )
}
