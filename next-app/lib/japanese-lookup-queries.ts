import { queryOptions } from '@tanstack/react-query'

import type { JapaneseLookupResult } from '@/lib/japanese-lookup-helpers'

export function normalizeJapaneseLookupQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export function japaneseLookupQueryOptions(rawQuery: string) {
  const cleaned = normalizeJapaneseLookupQuery(rawQuery)

  return queryOptions({
    queryKey: ['japanese-lookup', cleaned] as const,
    queryFn: async ({ signal }): Promise<JapaneseLookupResult> => {
      const res = await fetch(`/api/japanese-lookup?q=${encodeURIComponent(cleaned)}`, { signal })
      const payload = (await res.json()) as { data?: JapaneseLookupResult; error?: string }
      if (!res.ok || !payload.data) {
        throw new Error(payload.error ?? 'Không thể tra cứu từ lúc này.')
      }
      return payload.data
    },
    enabled: cleaned.length > 0,
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 30,
    retry: false,
  })
}
