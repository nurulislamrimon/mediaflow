#!/usr/bin/env node
// Downloads yt-dlp, ffmpeg and ffprobe for one Rust target triple into src-tauri/binaries,
// named the way Tauri's `externalBin` expects: mediaflow-<tool>-<triple>[.exe].
// Every file is verified against the SHA-256 checksum its publisher releases alongside it.
//
//   node scripts/fetch-binaries.mjs [target-triple] [--force]
//
// Without a triple, the host triple from `rustc -vV` is used.

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'src-tauri', 'binaries')
const args = process.argv.slice(2)
const force = args.includes('--force')
const triple = args.find((a) => !a.startsWith('--')) ?? /host: (\S+)/.exec(execFileSync('rustc', ['-vV'], { encoding: 'utf8' }))?.[1]

const YTDLP = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download'
const FFBUILDS = 'https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest'
const RIEDL = 'https://ffmpeg.martin-riedl.de/redirect/latest/macos'

/** Per target: yt-dlp asset name, and how to obtain ffmpeg/ffprobe. */
const TARGETS = {
  'x86_64-pc-windows-msvc': { ytdlp: 'yt-dlp.exe', ffmpeg: { kind: 'ffbuilds', asset: 'ffmpeg-master-latest-win64-gpl.zip' } },
  'x86_64-unknown-linux-gnu': { ytdlp: 'yt-dlp_linux', ffmpeg: { kind: 'ffbuilds', asset: 'ffmpeg-master-latest-linux64-gpl.tar.xz' } },
  'aarch64-apple-darwin': { ytdlp: 'yt-dlp_macos', ffmpeg: { kind: 'riedl', arch: 'arm64' } },
  'x86_64-apple-darwin': { ytdlp: 'yt-dlp_macos', ffmpeg: { kind: 'riedl', arch: 'amd64' } },
}

const target = TARGETS[triple]
if (!target) {
  console.error(`Unsupported target "${triple}". Supported: ${Object.keys(TARGETS).join(', ')}`)
  process.exit(1)
}

const ext = triple.includes('windows') ? '.exe' : ''
const dest = (tool) => join(outDir, `mediaflow-${tool}-${triple}${ext}`)

async function download(url) {
  const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'mediaflow-build' } })
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`)
  return { data: Buffer.from(await res.arrayBuffer()), finalUrl: res.url }
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

/** Finds `name`'s hash in a "<hash>  <name>" checksum list. */
function expectedHash(sums, name) {
  const line = sums.split('\n').find((l) => l.trim().split(/\s+/).at(-1)?.replace(/^\*/, '') === name)
  if (!line) throw new Error(`No checksum published for ${name}`)
  return line.trim().split(/\s+/)[0].toLowerCase()
}

function verify(buf, expected, label) {
  const actual = sha256(buf)
  if (actual !== expected) throw new Error(`Checksum mismatch for ${label}: expected ${expected}, got ${actual}`)
  console.log(`  verified ${label}`)
}

function extract(archive, into) {
  if (archive.endsWith('.tar.xz')) execFileSync('tar', ['-xJf', archive, '-C', into])
  else if (process.platform === 'win32') execFileSync(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', archive, '-C', into])
  else execFileSync('unzip', ['-o', '-q', archive, '-d', into])
}

function findFile(dir, name) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry)
    if (statSync(p).isDirectory()) {
      const found = findFile(p, name)
      if (found) return found
    } else if (entry === name) return p
  }
  return null
}

function install(src, tool) {
  copyFileSync(src, dest(tool))
  if (!ext) chmodSync(dest(tool), 0o755)
  console.log(`  -> ${dest(tool)}`)
}

async function fetchYtDlp() {
  console.log(`yt-dlp (${target.ytdlp})`)
  const [{ data }, { data: sums }] = await Promise.all([download(`${YTDLP}/${target.ytdlp}`), download(`${YTDLP}/SHA2-256SUMS`)])
  verify(data, expectedHash(sums.toString(), target.ytdlp), target.ytdlp)
  writeFileSync(dest('yt-dlp'), data)
  if (!ext) chmodSync(dest('yt-dlp'), 0o755)
  console.log(`  -> ${dest('yt-dlp')}`)
}

async function fetchFfmpeg(work) {
  const spec = target.ffmpeg
  if (spec.kind === 'ffbuilds') {
    console.log(`ffmpeg + ffprobe (${spec.asset})`)
    const [{ data }, { data: sums }] = await Promise.all([download(`${FFBUILDS}/${spec.asset}`), download(`${FFBUILDS}/checksums.sha256`)])
    verify(data, expectedHash(sums.toString(), spec.asset), spec.asset)
    const archive = join(work, spec.asset)
    writeFileSync(archive, data)
    extract(archive, work)
    for (const tool of ['ffmpeg', 'ffprobe']) {
      const found = findFile(work, tool + ext)
      if (!found) throw new Error(`${tool} not found in ${spec.asset}`)
      install(found, tool)
    }
    return
  }
  for (const tool of ['ffmpeg', 'ffprobe']) {
    console.log(`${tool} (macOS ${spec.arch})`)
    const { data, finalUrl } = await download(`${RIEDL}/${spec.arch}/release/${tool}.zip`)
    const { data: sum } = await download(`${finalUrl}.sha256`)
    verify(data, sum.toString().trim().split(/\s+/)[0].toLowerCase(), `${tool}.zip`)
    const dir = join(work, tool)
    mkdirSync(dir)
    const archive = join(dir, `${tool}.zip`)
    writeFileSync(archive, data)
    extract(archive, dir)
    const found = findFile(dir, tool)
    if (!found) throw new Error(`${tool} not found in archive`)
    install(found, tool)
  }
}

mkdirSync(outDir, { recursive: true })
if (!force && ['yt-dlp', 'ffmpeg', 'ffprobe'].every((t) => existsSync(dest(t)))) {
  console.log(`Binaries for ${triple} already present (use --force to refresh).`)
  process.exit(0)
}
const work = mkdtempSync(join(tmpdir(), 'mediaflow-bin-'))
try {
  await fetchYtDlp()
  await fetchFfmpeg(work)
} finally {
  rmSync(work, { recursive: true, force: true })
}
