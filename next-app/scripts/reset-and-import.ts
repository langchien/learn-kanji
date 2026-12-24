import 'dotenv/config'
import { readdir, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { LessonImportData } from '../lib/import/lesson-schema'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const nextAppDir = path.resolve(__dirname, '..')

// Allow running under `jiti` without manual JITI_ALIAS configuration
const require = createRequire(import.meta.url)
const nodeModule = require('node:module') as {
  _resolveFilename: (request: string, parent: unknown, isMain: boolean, options: unknown) => string
}
const originalResolveFilename = nodeModule._resolveFilename
nodeModule._resolveFilename = function resolveWithAtAlias(
  request: string,
  parent: unknown,
  isMain: boolean,
  options: unknown
) {
  if (request.startsWith('@/')) {
    const mapped = path.join(nextAppDir, request.slice(2))
    return originalResolveFilename.call(this, mapped, parent, isMain, options)
  }
  return originalResolveFilename.call(this, request, parent, isMain, options)
}

function parseArgs(argv: string[]) {
  let dir = ''
  let reset = false
  let dryRun = false
  let help = false

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      help = true
    } else if (arg === '--reset') {
      reset = true
    } else if (arg === '--dry-run') {
      dryRun = true
    } else if (arg === '--dir' || arg === '-d') {
      dir = argv[i + 1] ?? ''
      i++
    } else if (!arg.startsWith('-') && !dir) {
      dir = arg
    }
  }

  return { dir, reset, dryRun, help }
}

function printUsage() {
  console.log(`
Su dung:
  npx jiti scripts/reset-and-import.ts --dir <duong-dan-thu-muc-json> [--reset] [--dry-run]

Tuy chon:
  --dir, -d   Duong dan toi thu muc chua cac file .json bai hoc
  --reset     Xoa sach toan bo du lieu bai hoc/kanji/flashcard/quiz cu truoc khi import
  --dry-run   Chi kiem tra & validate tat ca file JSON, khong xoa hay ghi vao DB
  --help, -h  Hien thi huong dan nay
`)
}

async function main() {
  const { dir, reset, dryRun, help } = parseArgs(process.argv.slice(2))

  if (help || !dir) {
    printUsage()
    process.exit(help ? 0 : 1)
  }

  const targetDir = path.resolve(process.cwd(), dir)
  const entries = await readdir(targetDir, { withFileTypes: true })
  const jsonFiles = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.json'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))

  if (jsonFiles.length === 0) {
    console.error(`Khong tim thay file .json nao trong: ${targetDir}`)
    process.exit(1)
  }

  console.log(`Tim thay ${jsonFiles.length} file JSON trong: ${targetDir}`)

  const { validateLessonImport } = await import('../lib/import/lesson-schema')
  const { executeLessonImport } = await import('../features/import/pipeline/execute-lesson-import')
  const { prisma } = await import('../lib/prisma')

  try {
    // 1. Validate toan bo file truoc khi xoa DB de tranh mat du lieu neu co file loi
    const validatedPayloads: Array<{ fileName: string; data: LessonImportData }> = []
    let hasValidationError = false

    for (const fileName of jsonFiles) {
      const filePath = path.join(targetDir, fileName)
      const rawJson = await readFile(filePath, 'utf8')
      const validation = validateLessonImport(rawJson)

      if (!validation.ok || !validation.data) {
        hasValidationError = true
        console.error(`\n[LOI VALIDATE] ${fileName}:`)
        for (const err of validation.errors) {
          console.error(`  - ${err.path || '<root>'}: ${err.message}`)
        }
        continue
      }

      if (validation.warnings.length > 0) {
        console.warn(`[CANH BAO] ${fileName}:`)
        for (const warn of validation.warnings) {
          console.warn(`  - ${warn.path || '<root>'}: ${warn.message}`)
        }
      }

      validatedPayloads.push({ fileName, data: validation.data })
    }

    if (hasValidationError) {
      console.error('\nCo file JSON khong hop le. Da huy thao tac (DB chua bi thay doi).')
      process.exit(1)
    }

    console.log(`Validate thanh cong tat ca ${validatedPayloads.length} file JSON.`)

    if (dryRun) {
      console.log('Che do --dry-run: ket thuc ma khong thay doi DB.')
      return
    }

    // 2. Xoa sach du lieu cu neu co --reset (khong anh huong toi _prisma_migrations)
    if (reset) {
      console.log('Dang xoa sach du lieu bai hoc, kanji, tu ghep, bo thu, quiz, flashcard...')
      await prisma.$executeRawUnsafe(`
        TRUNCATE TABLE
          lessons,
          kanjis,
          compounds,
          radicals,
          topics,
          quiz_sets,
          quiz_questions,
          mistake_bank,
          flashcard_srs
        RESTART IDENTITY CASCADE;
      `)
      console.log('Da xoa sach du lieu cu (bang _prisma_migrations van duoc giu nguyen).')
    }

    // 3. Import lan luot tung bai
    let totalKanjisCreated = 0
    let totalKanjisUpdated = 0
    let totalCompoundsCreated = 0
    let totalCompoundsUpdated = 0

    for (let i = 0; i < validatedPayloads.length; i++) {
      const { fileName, data } = validatedPayloads[i]
      const result = await executeLessonImport(data)
      totalKanjisCreated += result.kanjisCreated
      totalKanjisUpdated += result.kanjisUpdated
      totalCompoundsCreated += result.compoundsCreated
      totalCompoundsUpdated += result.compoundsUpdated

      console.log(
        `[${i + 1}/${validatedPayloads.length}] ${fileName} -> ${result.lessonCode} (${result.lessonStatus}) | Kanji: +${result.kanjisCreated}/~${result.kanjisUpdated} | Tu ghep: +${result.compoundsCreated}/~${result.compoundsUpdated}`
      )
    }

    console.log('\n=== HOAN TAT IMPORT ===')
    console.log(`Tong so bai: ${validatedPayloads.length}`)
    console.log(`Kanji: +${totalKanjisCreated} moi, ${totalKanjisUpdated} cap nhat`)
    console.log(`Tu ghep: +${totalCompoundsCreated} moi, ${totalCompoundsUpdated} cap nhat`)
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  console.error('Loi khi chay script:', err)
  process.exit(1)
})
