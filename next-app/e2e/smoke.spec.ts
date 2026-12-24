import { expect, test, type Page } from '@playwright/test'

const CORE_ROUTES = ['/', '/learn', '/review', '/quiz', '/flashcards', '/mistakes'] as const
const THEMES = ['light', 'dark'] as const

type ThemeMode = (typeof THEMES)[number]

function trackRuntimeErrors(page: Page) {
  const pageErrors: string[] = []
  const consoleErrors: string[] = []

  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text())
    }
  })

  return { pageErrors, consoleErrors }
}

async function applyThemeBeforeLoad(page: Page, theme: ThemeMode) {
  await page.addInitScript((selectedTheme) => {
    window.localStorage.setItem('theme', selectedTheme)
  }, theme)
}

async function assertNoRouteErrorView(page: Page) {
  await expect(page.getByText(/Đã xảy ra lỗi/i)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0)
}

async function assertThemeClass(page: Page, theme: ThemeMode) {
  const html = page.locator('html')
  if (theme === 'dark') {
    await expect(html).toHaveClass(/\bdark\b/)
  } else {
    await expect(html).not.toHaveClass(/\bdark\b/)
  }
}

for (const theme of THEMES) {
  test.describe(`Smoke test (${theme} mode)`, () => {
    for (const route of CORE_ROUTES) {
      test(`${route} renders without runtime errors`, async ({ page }) => {
        const { pageErrors, consoleErrors } = trackRuntimeErrors(page)
        await applyThemeBeforeLoad(page, theme)

        const response = await page.goto(route, { waitUntil: 'networkidle' })
        expect(response, `Expected HTTP response for ${route}`).not.toBeNull()
        expect(response?.status() ?? 999, `Expected status < 400 for ${route}`).toBeLessThan(400)

        await assertThemeClass(page, theme)
        await assertNoRouteErrorView(page)

        expect(pageErrors, `Unexpected pageerror on ${route} (${theme})`).toEqual([])
        expect(consoleErrors, `Unexpected console.error on ${route} (${theme})`).toEqual([])
      })
    }
  })
}

test.describe('Print A4 smoke test (/learn/print)', () => {
  test('forces light background in dark mode and hides print:hidden controls in print media', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = trackRuntimeErrors(page)
    await applyThemeBeforeLoad(page, 'dark')

    const response = await page.goto('/learn/print', { waitUntil: 'networkidle' })
    expect(response, 'Expected HTTP response for /learn/print').not.toBeNull()
    expect(response?.status() ?? 999, 'Expected status < 400 for /learn/print').toBeLessThan(400)

    await assertThemeClass(page, 'dark')
    await assertNoRouteErrorView(page)

    const isEmptyState = (await page.getByText('Chưa có dữ liệu để in PDF').count()) > 0
    const printScope = page.locator('.print-sheet-scope')
    if (!isEmptyState && (await printScope.count()) > 0) {
      const renderedBackgroundRgb = await printScope.first().evaluate((element) => {
        const rawBg = window.getComputedStyle(element).backgroundColor
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        const ctx = canvas.getContext('2d')
        if (!ctx) return rawBg
        ctx.fillStyle = rawBg
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        return `rgb(${r}, ${g}, ${b})`
      })

      expect(
        renderedBackgroundRgb,
        'Expected .print-sheet-scope background to stay white even in dark mode'
      ).toBe('rgb(255, 255, 255)')
    } else if (isEmptyState && (await printScope.count()) > 0) {
      const emptyBackgroundLightness = await printScope.first().evaluate((element) => {
        const rawBg = window.getComputedStyle(element).backgroundColor
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        const ctx = canvas.getContext('2d')
        if (!ctx) return 0
        ctx.fillStyle = rawBg
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        return (r + g + b) / 3
      })
      expect(
        emptyBackgroundLightness,
        'Expected print empty-state background to stay light even in dark mode'
      ).toBeGreaterThan(220)
    }

    await page.emulateMedia({ media: 'print' })

    const printHiddenControls = page.locator('[class*="print:hidden"]')
    const hiddenCount = await printHiddenControls.count()
    for (let i = 0; i < hiddenCount; i++) {
      await expect(printHiddenControls.nth(i)).not.toBeVisible()
    }

    expect(pageErrors, 'Unexpected pageerror on /learn/print').toEqual([])
    expect(consoleErrors, 'Unexpected console.error on /learn/print').toEqual([])
  })
})

test.describe('Backup & Restore smoke test', () => {
  test('/import backup tab renders export button and restore file input', async ({ page }) => {
    const { pageErrors, consoleErrors } = trackRuntimeErrors(page)

    const response = await page.goto('/import', { waitUntil: 'networkidle' })
    expect(response, 'Expected HTTP response for /import').not.toBeNull()
    expect(response?.status() ?? 999, 'Expected status < 400 for /import').toBeLessThan(400)

    await assertNoRouteErrorView(page)

    const backupTab = page.getByRole('tab', { name: /Sao lưu & Khôi phục/i })
    await expect(backupTab).toBeVisible()
    await backupTab.click()

    await expect(
      page.getByRole('button', { name: /Tải xuống bản sao lưu \(\.json\)/i })
    ).toBeVisible()
    await expect(page.locator('#backup-file-input')).toBeVisible()

    expect(pageErrors, 'Unexpected pageerror on /import (backup tab)').toEqual([])
    expect(consoleErrors, 'Unexpected console.error on /import (backup tab)').toEqual([])
  })

  test('GET /api/backup/export returns valid backup JSON with download headers', async ({
    request,
  }) => {
    const response = await request.get('/api/backup/export')
    expect(response.status()).toBe(200)

    const headers = response.headers()
    expect(headers['content-type'] ?? '').toContain('application/json')
    expect(headers['content-disposition'] ?? '').toContain('learn-kanji-backup-')

    const body = (await response.json()) as Record<string, unknown>
    expect(body.format).toBe('learn-kanji-backup')
    expect(body.schemaVersion).toBe(1)
  })
})
