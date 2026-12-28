import { execFileSync, execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const rootDir = process.cwd()
const pkgPath = path.join(rootDir, 'package.json')
const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm'

function run(cmd) {
  console.log(`\n> ${cmd}`)
  execSync(cmd, { stdio: 'inherit', cwd: rootDir })
}

function runFile(file, args) {
  console.log(`\n> ${file} ${args.join(' ')}`)
  execFileSync(file, args, { stdio: 'inherit', cwd: rootDir })
}

// Optional version bump: `npm run release -- patch` | `minor` | `major`
const bumpArg = process.argv[2]
if (bumpArg && ['patch', 'minor', 'major'].includes(bumpArg)) {
  run(`${npmBin} version ${bumpArg} --no-git-tag-version`)
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const version = pkg.version
const tag = `v${version}`

console.log(`\n=== Preparando Release ${tag} de HextechDraft ===`)

// 0. Ensure working tree has no unrelated dirty changes (only package.json / package-lock.json allowed)
const preStatusOut = execSync('git status --porcelain', { cwd: rootDir, encoding: 'utf8' }).trim()
if (preStatusOut) {
  const allowedFiles = new Set(['package.json', 'package-lock.json'])
  const dirtyLines = preStatusOut
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const unrelated = dirtyLines.filter((line) => {
    const filePart = line.replace(/^[A-Z?]{1,2}\s+/, '').trim()
    return !allowedFiles.has(filePart)
  })
  if (unrelated.length > 0) {
    throw new Error(
      `Hay cambios sin confirmar ajenos a la release:\n${unrelated.join('\n')}`
    )
  }
}

// 1. Verify GitHub CLI auth
runFile('gh', ['auth', 'status'])

// 2. Build production web bundle + Windows NSIS installer + latest.yml + blockmap
run(`${npmBin} run dist:win`)

const releaseDir = path.join(rootDir, 'release')
const exeFile = path.join(releaseDir, `HextechDraft-Setup-${version}.exe`)
const blockmapFile = `${exeFile}.blockmap`
const latestYmlFile = path.join(releaseDir, 'latest.yml')

for (const file of [exeFile, latestYmlFile]) {
  if (!fs.existsSync(file)) {
    throw new Error(`No se encontró el archivo requerido para auto-update: ${file}`)
  }
}

const uploadAssets = [exeFile, latestYmlFile]
if (fs.existsSync(blockmapFile)) {
  uploadAssets.push(blockmapFile)
}

// 3. Commit & push version bump if package.json / package-lock.json changed
const statusOut = execSync('git status --porcelain', { cwd: rootDir, encoding: 'utf8' }).trim()
if (statusOut) {
  run('git add package.json package-lock.json')
  runFile('git', ['commit', '-m', `chore(release): ${tag}`])
  run('git push origin main')
}

// 4. Create GitHub Release (or update existing release assets with --clobber)
let releaseExists = false
try {
  execFileSync('gh', ['release', 'view', tag], { stdio: 'ignore', cwd: rootDir })
  releaseExists = true
} catch {
  releaseExists = false
}

if (releaseExists) {
  console.log(`\nLa Release ${tag} ya existe. Actualizando archivos (.exe, .blockmap y latest.yml)...`)
  runFile('gh', ['release', 'upload', tag, ...uploadAssets, '--clobber'])
} else {
  const notes = [
    `## HextechDraft ${tag}`,
    '',
    '### Descarga e instalación',
    `- Descarga **\`HextechDraft-Setup-${version}.exe\`** para una instalación limpia.`,
    '- Si ya tienes HextechDraft instalado, la aplicación descargará e instalará esta actualización automáticamente.',
  ].join('\n')

  runFile('gh', [
    'release',
    'create',
    tag,
    ...uploadAssets,
    '--title',
    `HextechDraft ${tag}`,
    '--notes',
    notes,
    '--latest',
  ])
}

console.log(`\n✅ Release ${tag} publicada con instalador .exe y latest.yml para actualizaciones automáticas.`)
