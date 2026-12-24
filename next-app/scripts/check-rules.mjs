import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')

const SCAN_DIRS = ['app', 'components', 'features', 'lib']
const SKIP_DIR_NAMES = new Set(['generated', '.next', 'node_modules'])
const SKIP_REL_PREFIXES = ['components/ui/']
const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])

const DOMAIN_MVP_PREFIXES = [
  'app/learn/',
  'app/quiz/',
  'app/review/',
  'app/flashcards/',
  'features/learn/',
  'features/quiz/',
  'features/review/',
  'features/flashcards/',
]

const MAX_TSX_LINES = 400

// Ngoại lệ rõ ràng cho Rule 4: chỉ cho phép dark:rotate-*/dark:scale-* trong theme-toggle.tsx
const DARK_TRANSFORM_EXCEPTION_FILE = 'components/theme-toggle.tsx'

const RE_AS_CHILD = /\basChild\b/
const RE_SPACE_XY = /\bspace-[xy]-/
const RE_RAW_HTML_ELEMENT = /<(button|select|input|textarea|label|table|hr)(?=[\s/>])/
const RE_RAW_TAILWIND_COLOR =
  /(?:bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|divide)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}|white|black)(?:\/\d{1,3})?\b/
const RE_DARK_COLOR_OVERRIDE =
  /\bdark:(?:bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|divide)-/
const RE_DARK_TRANSFORM_UTILITY = /\bdark:-?(?:rotate|scale)-/g
const RE_FORWARD_REF = /\bforwardRef\b/
const RE_USE_CONTEXT = /\buseContext\s*\(/
const RE_DOMAIN_FORBIDDEN = /\b(onyomi|kunyomi|on-yomi|kun-yomi|hiragana|katakana)\b/i

function toPosixRel(filePath) {
  return path.relative(ROOT_DIR, filePath).split(path.sep).join('/')
}

function shouldSkipFile(relPath) {
  if (SKIP_REL_PREFIXES.some((prefix) => relPath.startsWith(prefix))) {
    return true
  }
  const base = path.posix.basename(relPath)
  if (base.endsWith('.test.ts') || base.endsWith('.test.tsx') || base.endsWith('.d.ts')) {
    return true
  }
  const ext = path.posix.extname(base)
  return !CODE_EXTENSIONS.has(ext)
}

async function collectFiles(dirPath, out) {
  let entries
  try {
    entries = await readdir(dirPath, { withFileTypes: true })
  } catch (err) {
    if (err && err.code === 'ENOENT') return
    throw err
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIR_NAMES.has(entry.name)) continue
      const relDir = `${toPosixRel(fullPath)}/`
      if (SKIP_REL_PREFIXES.some((prefix) => relDir === prefix || relDir.startsWith(prefix))) {
        continue
      }
      await collectFiles(fullPath, out)
    } else if (entry.isFile()) {
      const relPath = toPosixRel(fullPath)
      if (!shouldSkipFile(relPath)) {
        out.push({ fullPath, relPath })
      }
    }
  }
}

/**
 * Loại bỏ comment trên từng dòng nhưng giữ nguyên chuỗi ký tự và số dòng.
 * Dùng trạng thái quote cục bộ theo dòng để tránh lệch dấu nháy đơn trong JSX text.
 */
function stripCommentsByLine(source) {
  const lines = source.split(/\r?\n/)
  const result = new Array(lines.length)
  let inBlockComment = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    let out = ''
    let quote = null
    let j = 0

    while (j < line.length) {
      const ch = line[j]
      const next = line[j + 1]

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false
          out += '  '
          j += 2
          continue
        }
        out += ' '
        j += 1
        continue
      }

      if (quote) {
        out += ch
        if (ch === '\\' && j + 1 < line.length) {
          out += next
          j += 2
          continue
        }
        if (ch === quote) {
          quote = null
        }
        j += 1
        continue
      }

      if (ch === '/' && next === '*') {
        inBlockComment = true
        out += '  '
        j += 2
        continue
      }

      if (ch === '/' && next === '/') {
        // Tránh cắt nhầm URL dạng https://
        const prev = j > 0 ? line[j - 1] : ''
        if (prev !== ':') {
          break
        }
      }

      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        out += ch
        j += 1
        continue
      }

      out += ch
      j += 1
    }

    result[i] = { raw: line, code: out }
  }

  return result
}

function makeSnippet(rawLine) {
  const trimmed = rawLine.trim()
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed
}

function checkFile(relPath, content) {
  const errors = []
  const warnings = []
  const isTsx = relPath.endsWith('.tsx')
  const isDomainMvp = DOMAIN_MVP_PREFIXES.some((prefix) => relPath.startsWith(prefix))
  const lines = stripCommentsByLine(content)

  // Rule 7 (WARN): File component .tsx vượt quá 400 dòng
  if (isTsx && lines.length > MAX_TSX_LINES) {
    warnings.push({
      file: relPath,
      line: lines.length,
      rule: 'R7-max-component-lines',
      message: `File component .tsx có ${lines.length} dòng (vượt ngưỡng ${MAX_TSX_LINES} dòng).`,
      snippet: `total lines: ${lines.length}`,
    })
  }

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1
    const { raw, code } = lines[idx]
    if (!code.trim()) continue

    // Rule 1 (ERROR): Cấm Radix asChild
    if (RE_AS_CHILD.test(code)) {
      errors.push({
        file: relPath,
        line: lineNum,
        rule: 'R1-no-as-child',
        message: 'Cấm dùng prop Radix `asChild` (dùng `render` của Base UI).',
        snippet: makeSnippet(raw),
      })
    }

    // Rule 2 (ERROR): Cấm space-x-* và space-y-*
    if (RE_SPACE_XY.test(code)) {
      errors.push({
        file: relPath,
        line: lineNum,
        rule: 'R2-no-space-xy',
        message: 'Cấm dùng `space-x-*`/`space-y-*` (dùng `flex flex-col gap-*` hoặc `flex gap-*`).',
        snippet: makeSnippet(raw),
      })
    }

    // Rule 3 (ERROR): Cấm phần tử HTML thuần trong .tsx ngoài components/ui/ (đã bỏ comment)
    if (isTsx && RE_RAW_HTML_ELEMENT.test(code)) {
      const match = code.match(RE_RAW_HTML_ELEMENT)
      errors.push({
        file: relPath,
        line: lineNum,
        rule: 'R3-no-raw-html-element',
        message: `Cấm phần tử HTML thuần \`<${match?.[1] ?? ''}>\` ngoài \`components/ui/\`.`,
        snippet: makeSnippet(raw),
      })
    }

    // Rule 4 (ERROR): Cấm màu Tailwind raw & dark: color override
    if (RE_RAW_TAILWIND_COLOR.test(code)) {
      const match = code.match(RE_RAW_TAILWIND_COLOR)
      errors.push({
        file: relPath,
        line: lineNum,
        rule: 'R4-no-raw-color',
        message: `Cấm màu Tailwind raw \`${match?.[0] ?? ''}\` (dùng semantic token).`,
        snippet: makeSnippet(raw),
      })
    }

    const codeForDarkCheck =
      relPath === DARK_TRANSFORM_EXCEPTION_FILE
        ? code.replace(RE_DARK_TRANSFORM_UTILITY, '')
        : code

    if (RE_DARK_COLOR_OVERRIDE.test(codeForDarkCheck)) {
      const match = codeForDarkCheck.match(RE_DARK_COLOR_OVERRIDE)
      errors.push({
        file: relPath,
        line: lineNum,
        rule: 'R4-no-dark-color-override',
        message: `Cấm \`dark:\` color override \`${match?.[0] ?? ''}*\` (ngoại lệ chỉ \`dark:rotate-*\`/\`dark:scale-*\` trong ${DARK_TRANSFORM_EXCEPTION_FILE}).`,
        snippet: makeSnippet(raw),
      })
    }

    // Rule 5 (ERROR): Cấm API React cũ (forwardRef, useContext)
    if (RE_FORWARD_REF.test(code) || RE_USE_CONTEXT.test(code)) {
      errors.push({
        file: relPath,
        line: lineNum,
        rule: 'R5-no-legacy-react-api',
        message: 'Cấm API React cũ `forwardRef` / `useContext(` (dùng ref prop / `use()` của React 19).',
        snippet: makeSnippet(raw),
      })
    }

    // Rule 6 (ERROR): Khóa ranh giới Domain MVP (bỏ qua dòng comment giải thích quy tắc; chỉ quét code & chuỗi hiển thị)
    if (isDomainMvp && RE_DOMAIN_FORBIDDEN.test(code)) {
      const match = code.match(RE_DOMAIN_FORBIDDEN)
      errors.push({
        file: relPath,
        line: lineNum,
        rule: 'R6-domain-mvp-boundary',
        message: `Từ khóa ngoài phạm vi MVP \`${match?.[0] ?? ''}\` bị cấm trong màn học/ôn/quiz/flashcards.`,
        snippet: makeSnippet(raw),
      })
    }
  }

  return { errors, warnings }
}

async function main() {
  const start = performance.now()
  const files = []

  for (const dir of SCAN_DIRS) {
    await collectFiles(path.join(ROOT_DIR, dir), files)
  }
  files.sort((a, b) => a.relPath.localeCompare(b.relPath))

  const allErrors = []
  const allWarnings = []

  const results = await Promise.all(
    files.map(async ({ fullPath, relPath }) => {
      const content = await readFile(fullPath, 'utf8')
      return checkFile(relPath, content)
    })
  )

  for (const { errors, warnings } of results) {
    allErrors.push(...errors)
    allWarnings.push(...warnings)
  }

  const elapsedMs = (performance.now() - start).toFixed(0)

  if (allWarnings.length > 0) {
    console.warn(`\n[check-rules] CẢNH BÁO (${allWarnings.length}):`)
    for (const w of allWarnings) {
      console.warn(`  WARN  ${w.file}:${w.line} [${w.rule}] ${w.message}`)
    }
  }

  if (allErrors.length > 0) {
    console.error(`\n[check-rules] LỖI (${allErrors.length}):`)
    for (const e of allErrors) {
      console.error(`  ERROR ${e.file}:${e.line} [${e.rule}] ${e.message}`)
      console.error(`        > ${e.snippet}`)
    }
    console.error(
      `\n[check-rules] Thất bại: đã quét ${files.length} file trong ${elapsedMs}ms — ${allErrors.length} lỗi, ${allWarnings.length} cảnh báo.`
    )
    process.exit(1)
  }

  console.log(
    `[check-rules] OK: đã quét ${files.length} file trong ${elapsedMs}ms — 0 lỗi, ${allWarnings.length} cảnh báo.`
  )
  process.exit(0)
}

main().catch((err) => {
  console.error('[check-rules] Lỗi thực thi:', err)
  process.exit(1)
})
