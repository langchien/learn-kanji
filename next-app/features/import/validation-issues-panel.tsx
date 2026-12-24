'use client'

import { AlertTriangleIcon, OctagonXIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import type { ValidationIssue } from '@/lib/import/lesson-schema'

type ValidationIssuesPanelProps = {
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}

export function ValidationIssuesPanel({ errors, warnings }: ValidationIssuesPanelProps) {
  if (errors.length === 0 && warnings.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-3">
      {errors.length > 0 && (
        <Alert variant="destructive">
          <OctagonXIcon />
          <AlertTitle>Phát hiện {errors.length} lỗi đỏ (chặn import)</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 flex flex-col gap-1.5">
              {errors.map((issue, idx) => (
                <li key={`${issue.path}-${idx}`} className="flex flex-wrap items-baseline gap-2">
                  <Badge variant="outline" className="font-mono">
                    {issue.path}
                  </Badge>
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {warnings.length > 0 && (
        <Alert className="border-warning/40 bg-warning-subtle text-warning-foreground">
          <AlertTriangleIcon />
          <AlertTitle>{warnings.length} cảnh báo vàng (vẫn cho phép import)</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 flex flex-col gap-1.5">
              {warnings.map((issue, idx) => (
                <li key={`${issue.path}-${idx}`} className="flex flex-wrap items-baseline gap-2">
                  <Badge variant="outline" className="font-mono">
                    {issue.path}
                  </Badge>
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
