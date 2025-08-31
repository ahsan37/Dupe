/* eslint-disable no-console */
const { spawnSync } = require('node:child_process')
const { mkdirSync, rmSync, cpSync, existsSync } = require('node:fs')
const { resolve } = require('node:path')

const repoRoot = resolve(__dirname, '../../')
const spaRoot = resolve(repoRoot, 'client/src/renderer')
const outputDir = resolve(repoRoot, 'marketing/public/app')

console.log('[build-spa] Building SPA from', spaRoot)

// Ensure clean output dir
if (existsSync(outputDir)) {
  console.log('[build-spa] Cleaning', outputDir)
  rmSync(outputDir, { recursive: true, force: true })
}
mkdirSync(outputDir, { recursive: true })

// Install SPA deps (ensures correct local rollup is present)
console.log('[build-spa] Installing SPA dependencies via npm install')
const install = spawnSync('npm', ['install', '--include=dev', '--no-audit', '--no-fund', '--no-progress'], {
  cwd: spaRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
})
if (install.status !== 0) {
  console.error('[build-spa] npm install failed')
  process.exit(install.status ?? 1)
}

// Build SPA with base path /app/
const buildEnv = { ...process.env, VITE_BASE_PATH: '/app/', ROLLUP_SKIP_NODEJS_NATIVE: '1' }
const result = spawnSync('npm', ['run', 'build'], {
  cwd: spaRoot,
  stdio: 'inherit',
  env: buildEnv,
  shell: process.platform === 'win32',
})

if (result.status !== 0) {
  console.error('[build-spa] SPA build failed')
  process.exit(result.status ?? 1)
}

// Copy dist into marketing/public/app
const distDir = resolve(spaRoot, 'dist')
console.log('[build-spa] Copying', distDir, '→', outputDir)
cpSync(distDir, outputDir, { recursive: true })

console.log('[build-spa] Done')


