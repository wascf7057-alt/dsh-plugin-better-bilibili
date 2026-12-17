#!/usr/bin/env node
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createPackage, extractAll, extractFile, uncache } from '@electron/asar'
import {
  RENDERER_MARKER,
  applyRendererPatch,
  describeRendererPatch,
} from './src/renderer-patch.mjs'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const BRIDGE_SOURCE = path.join(ROOT, 'src', 'preload-bridge.js')
const MAIN_HOOK_SOURCE = path.join(ROOT, 'src', 'main-hook.cjs')
const APP_DIR =
  process.env.BETTER_BILIBILI_APP_DIR || 'D:\\Program Files\\bilibili'
const RESOURCES_DIR = path.join(APP_DIR, 'resources')
const ASAR_PATH = path.join(RESOURCES_DIR, 'app.asar')
const USER_DATA_DIR =
  process.env.BETTER_BILIBILI_USER_DATA_DIR ||
  path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'bilibili')
const RUNTIME_RESOURCE_DIR = path.join(USER_DATA_DIR, 'resource')
const DATA_DIR =
  process.env.BETTER_BILIBILI_DATA_DIR ||
  path.join(process.env.LOCALAPPDATA || os.homedir(), 'BetterBilibili')
const BACKUP_PATH = path.join(DATA_DIR, 'app.asar.original')
const PRELOAD_REL = path.join('main', 'assets', 'bili-preload.js')
const CORE_REL = path.join('render', 'assets', 'lib', 'core.js')
const HOOK_MAIN_NAME = 'better-bilibili-main.cjs'
const HOOK_PRELOAD_NAME = 'better-bilibili-preload.js'
const HOOK_MARKER = 'BetterBilibili main hook'
const API_MARKER = 'biliBetterBilibili'
const BRIDGE_VERSION = '1.0.1'
const MENU_LABEL = '下载（更好的B站）'

function exists(filePath) {
  return fs.existsSync(filePath)
}

function sha256(filePath) {
  const hash = crypto.createHash('sha256')
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    while (true) {
      const bytes = fs.readSync(fd, buffer, 0, buffer.length, null)
      if (bytes === 0) break
      hash.update(buffer.subarray(0, bytes))
    }
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest('hex').toUpperCase()
}

function runPowerShell(script, timeout = 15_000) {
  return execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      script,
    ],
    { encoding: 'utf8', timeout, windowsHide: true },
  )
}

function getBilibiliProcessIds() {
  const fullPath = path.join(APP_DIR, '哔哩哔哩.exe')
  const escapedPath = fullPath.replaceAll("'", "''")
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$target = '${escapedPath}'`,
    'Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.Equals($target, [StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { $_.ProcessId }',
  ].join('\n')
  let output
  try {
    output = runPowerShell(script)
  } catch {
    throw new Error('无法确认哔哩哔哩客户端是否正在运行；为避免覆盖正在使用的文件，已取消操作。')
  }
  return output
    .split(/\r?\n/)
    .map((value) => Number.parseInt(value.trim(), 10))
    .filter((value) => Number.isFinite(value))
}

function assertBilibiliNotRunning() {
  const pids = getBilibiliProcessIds()
  if (pids.length > 0) {
    throw new Error(
      `哔哩哔哩客户端正在运行（PID ${pids.join('、')}）。请先在客户端菜单里完全退出，再重新运行本脚本。`,
    )
  }
}

function stopBilibiliForPatch() {
  const fullPath = path.join(APP_DIR, '哔哩哔哩.exe')
  const escapedPath = fullPath.replaceAll("'", "''")
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$target = '${escapedPath}'`,
    "$getPids = { @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.Equals($target, [StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { [int]$_.ProcessId }) }",
    '$pids = @(& $getPids)',
    'if ($pids.Count -eq 0) { exit 0 }',
    'foreach ($processId in $pids) { $process = Get-Process -Id $processId -ErrorAction SilentlyContinue; if ($process -and $process.MainWindowHandle -ne 0) { [void]$process.CloseMainWindow() } }',
    '$deadline = (Get-Date).AddSeconds(7)',
    'do { Start-Sleep -Milliseconds 250; $pids = @(& $getPids) } while ($pids.Count -gt 0 -and (Get-Date) -lt $deadline)',
    'if ($pids.Count -gt 0) { foreach ($processId in $pids) { Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 800 }',
    '$left = @(& $getPids)',
    "if ($left.Count -gt 0) { throw '无法退出客户端进程。' }",
  ].join('\n')
  try {
    runPowerShell(script, 25_000)
  } catch {
    throw new Error('无法关闭哔哩哔哩客户端，已取消安装补丁。请完全退出客户端后重试。')
  }
}

function launchBilibili() {
  const exePath = path.join(APP_DIR, '哔哩哔哩.exe')
  if (!exists(exePath)) throw new Error('找不到哔哩哔哩客户端，无法重新启动。')
  const env = { ...process.env }
  // DSH's tool environment sets this while running as Node. The GUI client
  // must not inherit it, or Electron starts in CLI mode and exits immediately.
  delete env.ELECTRON_RUN_AS_NODE
  return new Promise((resolve, reject) => {
    const child = spawn(exePath, [], {
      cwd: APP_DIR,
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
      env,
    })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve(true)
    })
  })
}

async function ensurePatch() {
  const targets = getTargets().filter((target) => exists(target.asarPath))
  if (targets.length === 0) throw new Error(`找不到哔哩哔哩客户端脚本：${ASAR_PATH}`)
  const states = targets.map((target) => ({ target, ...describeTarget(target) }))
  const runningPids = getBilibiliProcessIds()
  if (states.every((state) => state.installed)) {
    return {
      status: 'up-to-date',
      installed: true,
      wasRunning: runningPids.length > 0,
      relaunched: false,
      message: 'B站客户端补丁已是最新，无需重装。',
    }
  }

  const wasRunning = runningPids.length > 0
  if (wasRunning) {
    console.log('正在关闭哔哩哔哩客户端…')
    stopBilibiliForPatch()
  }
  console.log('正在安装或更新 B站客户端补丁…')
  try {
    await installPatch()
  } catch (error) {
    if (wasRunning) {
      try {
        await launchBilibili()
      } catch {
        // Keep the original install error; the client can still be opened manually.
      }
    }
    throw error
  }

  let relaunched = false
  if (wasRunning) {
    console.log('正在重新打开哔哩哔哩客户端…')
    await launchBilibili()
    relaunched = true
  }
  return {
    status: 'installed',
    installed: true,
    wasRunning,
    relaunched,
    message: wasRunning
      ? '已安装最新补丁，并重新启动了 B站客户端。'
      : '已安装最新补丁。下次打开 B站客户端后，右键下载即可使用。',
  }
}

function checkNodeSyntax(filePath, label) {
  try {
    execFileSync(process.execPath, ['--check', filePath], {
      stdio: 'pipe',
      windowsHide: true,
      timeout: 30_000,
    })
  } catch (error) {
    const detail = error?.stderr?.toString?.().trim() || error?.message || String(error)
    throw new Error(`${label}语法检查未通过，已取消安装：\n${detail}`)
  }
}

function asarText(asarPath, relativePath) {
  try {
    return extractFile(asarPath, relativePath).toString('utf8')
  } catch {
    return null
  }
}

function asarLooksPatched(asarPath) {
  const core = asarText(asarPath, CORE_REL)
  return Boolean(core && core.includes(RENDERER_MARKER))
}

/**
 * The installed app.asar is the source archive, but Bilibili also reads a
 * versioned runtime archive from %APPDATA%\bilibili\resource\*.asar. Patch
 * every live resource archive as well as the installed archive so the icon
 * menu comes from the same code on the next launch. The runtime archive's
 * built-in preload is hash-checked by Bilibili (any edit causes start error
 * 012), so only app.asar gets a tiny main-process hook that adds our extra
 * preload through session.setPreloads.
 */
function getTargets() {
  const targets = [
    {
      key: 'app',
      kind: 'app',
      label: '安装目录脚本 app.asar',
      asarPath: ASAR_PATH,
      backupPath: BACKUP_PATH,
    },
  ]
  if (fs.existsSync(RUNTIME_RESOURCE_DIR)) {
    for (const name of fs.readdirSync(RUNTIME_RESOURCE_DIR)) {
      if (!name.toLowerCase().endsWith('.asar')) continue
      const candidate = path.join(RUNTIME_RESOURCE_DIR, name)
      try {
        if (!fs.statSync(candidate).isFile()) continue
      } catch {
        continue
      }
      targets.push({
        key: `runtime:${name}`,
        kind: 'runtime',
        label: `运行时资源 ${name}`,
        asarPath: candidate,
        backupPath: path.join(DATA_DIR, `runtime-${name}.original`),
      })
    }
  }
  return targets
}

function replaceWithRollback(targetPath, pendingPath) {
  const previousPath = `${targetPath}.better-bilibili.previous`
  if (exists(previousPath)) fs.rmSync(previousPath, { force: true })
  fs.renameSync(targetPath, previousPath)
  try {
    fs.renameSync(pendingPath, targetPath)
  } catch (error) {
    fs.renameSync(previousPath, targetPath)
    throw error
  }
  fs.rmSync(previousPath, { force: true })
  // @electron/asar caches archive headers by pathname. Drop the old header
  // before the post-install self-check reads the replacement archive.
  uncache(targetPath)
}

function prepareBackup(target) {
  if (!exists(target.asarPath)) {
    throw new Error(`找不到哔哩哔哩客户端脚本：${target.asarPath}`)
  }
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const currentIsPatched = asarLooksPatched(target.asarPath)
  if (currentIsPatched) {
    if (!exists(target.backupPath)) {
      throw new Error(
        `当前脚本已经有「更好的B站」补丁，但找不到原始备份：${target.backupPath}。请重新安装或修复哔哩哔哩客户端后再试。`,
      )
    }
    if (asarLooksPatched(target.backupPath)) {
      throw new Error(`原始备份异常（备份本身已经打过补丁）：${target.backupPath}`)
    }
    return
  }

  // This is an unpatched original or a newer official release after an app
  // update, so refresh the restore backup from it.
  const currentHash = sha256(target.asarPath)
  if (exists(target.backupPath) && sha256(target.backupPath) === currentHash) return

  const temporaryBackup = `${target.backupPath}.pending`
  fs.copyFileSync(target.asarPath, temporaryBackup)
  if (sha256(temporaryBackup) !== currentHash) {
    fs.rmSync(temporaryBackup, { force: true })
    throw new Error(`保存原始备份时校验失败：${target.asarPath}`)
  }
  fs.renameSync(temporaryBackup, target.backupPath)
  console.log(`已保存原始备份：${target.backupPath}`)
}

function describeTarget(target) {
  const core = asarText(target.asarPath, CORE_REL)
  const description = core ? describeRendererPatch(core) : null
  const menuPatched = Boolean(core && description?.marker && description?.menuLabel && description?.clickHandler && description?.downloadMethod)
  let launcherPatched = true
  if (target.kind === 'app') {
    const hook = asarText(target.asarPath, HOOK_MAIN_NAME)
    const extraPreload = asarText(target.asarPath, HOOK_PRELOAD_NAME)
    let mainEntry = null
    try {
      const packageText = (asarText(target.asarPath, 'package.json') || '').replace(/^\uFEFF/, '')
      mainEntry = JSON.parse(packageText).main
    } catch {}
    launcherPatched = Boolean(
      hook?.includes(HOOK_MARKER) &&
        extraPreload?.includes(API_MARKER) &&
        extraPreload?.includes(`const BRIDGE_VERSION = '${BRIDGE_VERSION}'`) &&
        mainEntry === HOOK_MAIN_NAME,
    )
  }
  return { core, description, menuPatched, launcherPatched, installed: menuPatched && launcherPatched }
}

function printStatus() {
  const running = getBilibiliProcessIds()
  const targets = getTargets().filter((target) => exists(target.asarPath))
  console.log('更好的B站 · 状态')
  console.log(`客户端进程：${running.length ? `运行中（PID ${running.join('、')}）` : '未运行'}`)
  if (targets.length === 0) {
    console.log('客户端脚本：找不到已安装的哔哩哔哩脚本')
    return
  }
  const states = targets.map((target) => ({ target, ...describeTarget(target) }))
  const allInstalled = states.every((state) => state.installed)
  console.log(`补丁状态：${allInstalled ? '已安装（更好的B站）' : '未完全安装'}`)
  for (const state of states) {
    const { target, description, launcherPatched, installed } = state
    console.log(`- ${target.label}：${installed ? '已安装（更好的B站）' : '未安装'}`)
    console.log(`  路径：${target.asarPath}`)
    console.log(
      `  菜单项：${description?.menuLabel ? '已写入' : '未写入'}；右键动作：${description?.clickHandler ? '已写入' : '未写入'}；复制并下载方法：${description?.downloadMethod ? '已写入' : '未写入'}；启动器桥接注入：${target.kind === 'app' ? (launcherPatched ? '已写入' : '未写入') : '由 app.asar 提供'}`,
    )
    console.log(`  原始备份：${exists(target.backupPath) ? target.backupPath : '不存在'}`)
  }
}

async function installTarget(target) {
  prepareBackup(target)
  const staging = fs.mkdtempSync(path.join(DATA_DIR, '.staging-'))
  const pendingPath = `${target.asarPath}.better-bilibili.pending`
  fs.rmSync(pendingPath, { force: true })
  console.log(`正在处理 ${target.label} …`)
  try {
    console.log('  解包原始脚本…')
    extractAll(target.backupPath, staging)
    const preloadPath = path.join(staging, PRELOAD_REL)
    const corePath = path.join(staging, CORE_REL)
    if (!exists(preloadPath) || !exists(corePath)) {
      throw new Error('客户端版本与补丁不匹配：找不到播放器脚本。')
    }

    const originalCore = fs.readFileSync(corePath, 'utf8')
    const patchedCore = applyRendererPatch(originalCore)
    fs.writeFileSync(corePath, patchedCore, 'utf8')
    const description = describeRendererPatch(patchedCore)
    if (!Object.values(description).every(Boolean)) {
      throw new Error('右键菜单补丁自检未通过，已取消安装。')
    }

    checkNodeSyntax(corePath, '播放器菜单脚本')
    if (target.kind === 'app') {
      // Load the extra preload from the main process instead of modifying the
      // versioned runtime archive's built-in preload, which Bilibili verifies.
      const hookPath = path.join(staging, HOOK_MAIN_NAME)
      const extraPreloadPath = path.join(staging, HOOK_PRELOAD_NAME)
      fs.writeFileSync(hookPath, `${fs.readFileSync(MAIN_HOOK_SOURCE, 'utf8').trimEnd()}\n`, 'utf8')
      fs.writeFileSync(extraPreloadPath, `${fs.readFileSync(BRIDGE_SOURCE, 'utf8').trimEnd()}\n`, 'utf8')
      checkNodeSyntax(hookPath, '启动器 hook ')
      checkNodeSyntax(extraPreloadPath, '桥接 preload ')

      const packagePath = path.join(staging, 'package.json')
      const packageText = fs.readFileSync(packagePath, 'utf8').replace(/^\uFEFF/, '')
      const packageJson = JSON.parse(packageText)
      packageJson.main = HOOK_MAIN_NAME
      fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8')
    }

    console.log('  重新封装脚本…')
    await createPackage(staging, pendingPath)
    const pendingState = describeTarget({ ...target, asarPath: pendingPath })
    if (!pendingState.installed) {
      throw new Error('新客户端脚本的待安装自检未通过。')
    }
    replaceWithRollback(target.asarPath, pendingPath)
    const state = describeTarget(target)
    if (!state.installed) {
      throw new Error('新客户端脚本安装后自检未通过，请运行 restore 恢复后重试。')
    }
    console.log(`  ✅ 已写入：${target.asarPath}`)
  } finally {
    fs.rmSync(pendingPath, { force: true })
    fs.rmSync(staging, { recursive: true, force: true })
  }
}

async function installPatch() {
  assertBilibiliNotRunning()
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const targets = getTargets().filter((target) => exists(target.asarPath))
  if (targets.length === 0) throw new Error(`找不到哔哩哔哩客户端脚本：${ASAR_PATH}`)
  for (const target of targets) await installTarget(target)
  console.log('✅ 安装完成：右键菜单中已加入「下载（更好的B站）」。')
  console.log('重新打开哔哩哔哩客户端后生效；需要恢复时运行：node install.mjs restore')
}

function restorePatch() {
  assertBilibiliNotRunning()
  const targets = getTargets().filter((target) => exists(target.asarPath))
  let restored = 0
  for (const target of targets) {
    if (!exists(target.backupPath)) {
      if (asarLooksPatched(target.asarPath)) {
        throw new Error(`找不到这个脚本的原始备份，无法恢复：${target.backupPath}`)
      }
      continue
    }
    if (!asarLooksPatched(target.asarPath)) continue
    fs.mkdirSync(path.dirname(target.asarPath), { recursive: true })
    const pendingPath = `${target.asarPath}.better-bilibili.restore`
    fs.copyFileSync(target.backupPath, pendingPath)
    if (sha256(pendingPath) !== sha256(target.backupPath)) {
      fs.rmSync(pendingPath, { force: true })
      throw new Error('恢复文件校验失败，客户端未被改动。')
    }
    try {
      replaceWithRollback(target.asarPath, pendingPath)
    } finally {
      fs.rmSync(pendingPath, { force: true })
    }
    restored += 1
    console.log(`已恢复：${target.asarPath}`)
  }
  console.log(restored > 0 ? '✅ 已恢复原始哔哩哔哩客户端脚本。' : '没有发现已打补丁的脚本，无需恢复。')
}

function usage() {
  console.log('更好的B站 · 哔哩哔哩桌面客户端补丁')
  console.log('用法：')
  console.log('  node install.mjs install   安装/更新补丁（默认）')
  console.log('  node install.mjs ensure    一键安装/更新；需要时自动关闭并重启客户端（供 DSH 按钮调用）')
  console.log('  node install.mjs status    查看补丁和备份状态')
  console.log('  node install.mjs restore   恢复原始客户端')
  console.log('安装或恢复前，请先在哔哩哔哩客户端菜单里完全退出。')
}

const command = process.argv[2] || 'install'
if (command === 'ensure') {
  const originalLog = console.log.bind(console)
  // The DSH bridge parses the last stdout line as JSON; keep installer
  // progress on stderr so it never corrupts the machine-readable result.
  console.log = (...args) => console.error(...args)
  try {
    const result = await ensurePatch()
    originalLog(JSON.stringify({ ok: true, ...result }))
  } catch (error) {
    originalLog(JSON.stringify({ ok: false, error: { message: error?.message || String(error) } }))
    process.exitCode = 1
  }
} else {
  try {
    if (command === 'install') await installPatch()
    else if (command === 'status') printStatus()
    else if (command === 'restore') restorePatch()
    else {
      usage()
      process.exitCode = command === '--help' || command === '-h' ? 0 : 2
    }
  } catch (error) {
    console.error(`❌ ${error?.message || error}`)
    process.exitCode = 1
  }
}
