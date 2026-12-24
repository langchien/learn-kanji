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

  test('GET /api/backup/export returns valid backup JSON v2 with download headers', async ({
    request,
  }) => {
    const response = await request.get('/api/backup/export')
    expect(response.status()).toBe(200)

    const headers = response.headers()
    expect(headers['content-type'] ?? '').toContain('application/json')
    expect(headers['content-disposition'] ?? '').toContain('learn-kanji-backup-')

    const body = (await response.json()) as Record<string, unknown>
    expect(body.format).toBe('learn-kanji-backup')
    expect(body.schemaVersion).toBe(2)
    expect(Array.isArray(body.lessonFolders)).toBe(true)
  })
})

test.describe('Lesson folders & ScopePicker smoke tests', () => {
  test('/learn opens folder manager dialog cleanly and closes without errors', async ({ page }) => {
    const { pageErrors, consoleErrors } = trackRuntimeErrors(page)

    const response = await page.goto('/learn', { waitUntil: 'networkidle' })
    expect(response, 'Expected HTTP response for /learn').not.toBeNull()
    expect(response?.status() ?? 999, 'Expected status < 400 for /learn').toBeLessThan(400)
    await assertNoRouteErrorView(page)

    const manageButton = page.getByRole('button', { name: 'Quản lý thư mục' })
    if ((await manageButton.count()) > 0) {
      await expect(manageButton).toBeVisible()
      await manageButton.click()

      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('textbox', { name: 'Tên thư mục mới' })).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Tạo thư mục' })).toBeVisible()

      const closeButton = dialog.getByRole('button', { name: 'Đóng' })
      await expect(closeButton).toBeVisible()
      await closeButton.click()
      await expect(dialog).toBeHidden()
    }

    expect(pageErrors, 'Unexpected pageerror on /learn folder manager').toEqual([])
    expect(consoleErrors, 'Unexpected console.error on /learn folder manager').toEqual([])
  })

  test('/quiz and /flashcards render ScopePicker source tabs without errors', async ({ page }) => {
    const { pageErrors, consoleErrors } = trackRuntimeErrors(page)

    const quizResponse = await page.goto('/quiz', { waitUntil: 'networkidle' })
    expect(quizResponse?.status() ?? 999).toBeLessThan(400)
    await assertNoRouteErrorView(page)

    const quizEmpty = (await page.getByText('Chưa có dữ liệu trong kho').count()) > 0
    if (!quizEmpty) {
      await expect(page.getByText('Nguồn câu hỏi', { exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Tất cả kho' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Theo bài học' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Theo bộ thủ' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Theo chủ đề' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Bộ đề Gemini' })).toBeVisible()

      await page.getByRole('button', { name: 'Theo bài học' }).click()
      await expect(page.getByRole('combobox').first()).toBeVisible()
    }

    const flashcardsResponse = await page.goto('/flashcards', { waitUntil: 'networkidle' })
    expect(flashcardsResponse?.status() ?? 999).toBeLessThan(400)
    await assertNoRouteErrorView(page)

    const flashcardsEmpty =
      (await page.getByText('Chưa có chữ Hán nào được đánh dấu Đã học').count()) > 0
    if (!flashcardsEmpty) {
      await expect(page.getByRole('button', { name: 'Toàn bộ đã học' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Một hoặc nhiều bài học' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Theo bộ thủ' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Theo chủ đề' })).toBeVisible()
    }

    expect(pageErrors, 'Unexpected pageerror on /quiz or /flashcards ScopePicker').toEqual([])
    expect(consoleErrors, 'Unexpected console.error on /quiz or /flashcards ScopePicker').toEqual(
      []
    )
  })

  test('/import renders target folder selector (aria-label="Thư mục đích")', async ({ page }) => {
    const { pageErrors, consoleErrors } = trackRuntimeErrors(page)

    const response = await page.goto('/import', { waitUntil: 'networkidle' })
    expect(response?.status() ?? 999).toBeLessThan(400)
    await assertNoRouteErrorView(page)

    await expect(page.getByRole('combobox', { name: 'Thư mục đích' })).toBeVisible()

    expect(pageErrors, 'Unexpected pageerror on /import target folder select').toEqual([])
    expect(consoleErrors, 'Unexpected console.error on /import target folder select').toEqual([])
  })
})
