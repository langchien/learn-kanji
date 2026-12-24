import { execFile } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const RELEASE_API_URL = 'https://api.github.com/repos/KanjiVG/kanjivg/releases/latest'
const STANDARD_KANJI_SVG_RE = /^[0-9a-f]{5,6}\.svg$/i
const SENTINEL_SVG = '096fb.svg'
const COPY_CONCURRENCY = 64

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const NEXT_APP_DIR = path.resolve(__dirname, '..')
const TARGET_DIR = path.join(NEXT_APP_DIR, 'public', 'kanjivg')

async function fileExists(filePath) {
  try {
    await stat(filePath)
    return true
  } catch {
    return false
  }
}

async function countExistingSvgs(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  return entries.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.svg'))
    .length
}

async function findKanjiDir(rootDir) {
  const direct = path.join(rootDir, 'kanji')
  if (await fileExists(direct)) {
    return direct
  }

  const queue = [rootDir]
  while (queue.length > 0) {
    const current = queue.shift()
    const entries = await readdir(current, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const fullPath = path.join(current, entry.name)
      if (entry.name.toLowerCase() === 'kanji') {
        return fullPath
      }
      queue.push(fullPath)
    }
  }

  return null
}

function selectReleaseAsset(release) {
  const assets = Array.isArray(release.assets) ? release.assets : []

  const tarGz =
    assets.find((asset) => /-main\.tar\.gz$/i.test(asset.name)) ??
    assets.find((asset) => /\.tar\.gz$/i.test(asset.name) || /\.tgz$/i.test(asset.name))
  if (tarGz) return tarGz

  const mainZip = assets.find((asset) => /-main\.zip$/i.test(asset.name))
  if (mainZip) return mainZip

  const anyZip = assets.find((asset) => /\.zip$/i.test(asset.name))
  if (anyZip) return anyZip

  if (release.tarball_url) {
    return {
      name: `${release.tag_name || 'kanjivg'}.tar.gz`,
      browser_download_url: release.tarball_url,
    }
  }

  throw new Error('No downloadable archive asset found in latest KanjiVG release')
}

async function copyInBatches(tasks, concurrency) {
  for (let i = 0; i < tasks.length; i += concurrency) {
    const batch = tasks.slice(i, i + concurrency)
    await Promise.all(batch.map(([src, dest]) => copyFile(src, dest)))
  }
}

async function main() {
  const force = process.argv.includes('--force')
  const sentinelPath = path.join(TARGET_DIR, SENTINEL_SVG)

  if (!force && (await fileExists(sentinelPath))) {
    const existingCount = await countExistingSvgs(TARGET_DIR)
    console.log(
      `[kanjivg:sync] Already synced (${existingCount} SVG files in public/kanjivg). Pass --force to re-download.`
    )
    return
  }

  console.log(`[kanjivg:sync] Fetching latest release metadata from ${RELEASE_API_URL}...`)
  const githubToken = process.env.GITHUB_TOKEN?.trim()
  const releaseRes = await fetch(RELEASE_API_URL, {
    headers: {
      'User-Agent': 'learn-kanji-sync',
      Accept: 'application/vnd.github+json',
      ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}),
    },
  })

  if (!releaseRes.ok) {
    throw new Error(`GitHub API request failed: ${releaseRes.status} ${releaseRes.statusText}`)
  }

  const release = await releaseRes.json()
  const asset = selectReleaseAsset(release)
  console.log(`[kanjivg:sync] Downloading ${asset.name} (${release.tag_name ?? 'latest'})...`)

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'kanjivg-sync-'))
  try {
    const archivePath = path.join(tempDir, asset.name)
    const extractDir = path.join(tempDir, 'extracted')
    await mkdir(extractDir, { recursive: true })

    const downloadRes = await fetch(asset.browser_download_url, {
      headers: {
        'User-Agent': 'learn-kanji-sync',
      },
    })

    if (!downloadRes.ok) {
      throw new Error(
        `Failed to download ${asset.name}: ${downloadRes.status} ${downloadRes.statusText}`
      )
    }

    const buffer = Buffer.from(await downloadRes.arrayBuffer())
    await writeFile(archivePath, buffer)

    console.log(`[kanjivg:sync] Extracting ${asset.name}...`)
    try {
      await execFileAsync('tar', ['-xf', archivePath, '-C', extractDir], {
        maxBuffer: 10 * 1024 * 1024,
      })
    } catch (tarError) {
      if (!/\.zip$/i.test(asset.name)) {
        throw tarError
      }
      console.warn(`[kanjivg:sync] tar failed for ${asset.name}, falling back to unzip...`)
      await execFileAsync('unzip', ['-q', archivePath, '-d', extractDir], {
        maxBuffer: 10 * 1024 * 1024,
      })
    }

    const kanjiDir = await findKanjiDir(extractDir)
    if (!kanjiDir) {
      throw new Error('Could not locate kanji/ directory inside extracted KanjiVG archive')
    }

    const entries = await readdir(kanjiDir, { withFileTypes: true })
    const standardFiles = entries.filter(
      (entry) => entry.isFile() && STANDARD_KANJI_SVG_RE.test(entry.name)
    )

    if (standardFiles.length === 0) {
      throw new Error(`No standard KanjiVG SVG files found in ${kanjiDir}`)
    }

    await mkdir(TARGET_DIR, { recursive: true })

    if (force) {
      const existingEntries = await readdir(TARGET_DIR, { withFileTypes: true })
      const staleSvgs = existingEntries.filter(
        (entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.svg')
      )
      await Promise.all(staleSvgs.map((entry) => rm(path.join(TARGET_DIR, entry.name))))
    }

    const copyTasks = standardFiles.map((entry) => [
      path.join(kanjiDir, entry.name),
      path.join(TARGET_DIR, entry.name.toLowerCase()),
    ])

    await copyInBatches(copyTasks, COPY_CONCURRENCY)

    console.log(
      `[kanjivg:sync] Synced ${standardFiles.length} standard SVG files to ${path.relative(NEXT_APP_DIR, TARGET_DIR)}`
    )
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error('[kanjivg:sync] Error:', error instanceof Error ? error.message : error)
  process.exitCode = 1
})
