import { execFile, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { constants as fsConstants } from 'node:fs'
import { access, copyFile, open, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const EXE_NAME = 'DownKyi.exe'
const DEFAULT_INSTALL_DIR = 'D:\\bilbil下载姬'
const WINDOW_TIMEOUT_MS = 30_000
const SETTLE_AFTER_WINDOW_MS = 1_800
const CLIPBOARD_POLL_WAIT_MS = 1_500
const DELIVERY_EVIDENCE_TIMEOUT_MS = 8_000
const DELIVERY_EVIDENCE_POLL_MS = 250
const MAX_LOG_TAIL_BYTES = 512 * 1024
// DownKyi's AllowStatus enum: None = 0, No = 1, Yes = 2.
const ALLOW_STATUS_YES = 2
export const DEFAULT_PARSE_SCOPE = 2
// DownKyi's ParseScope enum: SelectedItem=2, CurrentSection=3, All=4.
// The bridge deliberately requires SelectedItem so a collection only picks
// the video the user selected. Other episodes remain opt-in in DownKyi.
const REQUIRED_BASIC = Object.freeze({
  IsListenClipboard: ALLOW_STATUS_YES,
  IsAutoParseVideo: ALLOW_STATUS_YES,
  ParseScope: DEFAULT_PARSE_SCOPE,
})

export class BridgeError extends Error {
  constructor(message, code = 'BRIDGE_ERROR', status = 500) {
    super(message)
    this.name = 'BridgeError'
    this.code = code
    this.status = status
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * The bundle is built for this user's installed DownKyi. DOWNKYI_HOME allows
 * pointing it at another installation without editing the source.
 */
export function getInstallDir() {
  const configured = process.env.DOWNKYI_HOME?.trim()
  return configured ? path.resolve(configured) : DEFAULT_INSTALL_DIR
}

function getExecutablePath() {
  return path.join(getInstallDir(), EXE_NAME)
}

function getSettingsPath() {
  return path.join(getInstallDir(), 'Config', 'Settings')
}

async function isFile(filePath) {
  try {
    await access(filePath, fsConstants.F_OK)
    return true
  } catch {
    return false
  }
}

function execFileText(file, args, { timeout = 10_000 } = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { windowsHide: true, timeout, maxBuffer: 256 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          if (error.killed || error.code === 'ETIMEDOUT') {
            reject(new BridgeError('检查下载姬状态超时，请稍后重试。', 'PROCESS_CHECK_TIMEOUT', 504))
            return
          }
          const detail = String(stderr ?? '').trim()
          reject(
            new BridgeError(
              `无法检查下载姬的运行状态${detail ? `：${detail.slice(0, 160)}` : '。'}`,
              'PROCESS_CHECK_FAILED',
              500,
            ),
          )
          return
        }
        resolve(String(stdout ?? ''))
      },
    )
  })
}

/** Detect DownKyi.exe with the Windows task list (no PowerShell startup cost). */
export async function isDownKyiRunning() {
  if (process.platform !== 'win32') return false
  let stdout
  try {
    stdout = await execFileText('tasklist.exe', [
      '/FI',
      `IMAGENAME eq ${EXE_NAME}`,
      '/FO',
      'CSV',
      '/NH',
    ])
  } catch (error) {
    if (error instanceof BridgeError) throw error
    throw new BridgeError('无法调用 Windows 任务列表检查下载姬。', 'PROCESS_CHECK_FAILED', 500)
  }
  return /^"DownKyi\.exe",/im.test(stdout)
}

export function validateBasic(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['下载姬设置文件的格式不正确。']
  }
  const basic = data.Basic
  if (!basic || typeof basic !== 'object' || Array.isArray(basic)) {
    return ['设置文件缺少 Basic 配置段。']
  }
  const issues = []
  if (basic.IsListenClipboard !== ALLOW_STATUS_YES) issues.push('监听剪贴板')
  if (basic.IsAutoParseVideo !== ALLOW_STATUS_YES) issues.push('视频自动解析')
  if (basic.ParseScope !== DEFAULT_PARSE_SCOPE) issues.push('仅解析当前选中视频')
  return issues
}

/** Whether DownKyi will download automatically after parsing. This belongs to the user. */
export function isAutoDownloadEnabled(data) {
  return data?.Basic?.IsAutoDownloadAll === ALLOW_STATUS_YES
}

/**
 * DownKyi logs the page input synchronously when its clipboard listener hands
 * the URL to the video (or bangumi/cheese) page. Matching the complete logged
 * URL avoids mistaking a previous submission, a prefix, or unrelated text for
 * evidence that this particular link was accepted.
 */
export function hasDeliveryEvidence(logText, canonicalUrl) {
  if (typeof logText !== 'string' || typeof canonicalUrl !== 'string' || canonicalUrl.length === 0) {
    return false
  }
  const marker = 'InputText:'
  return logText.split(/\r?\n/).some((line) => {
    const index = line.indexOf(marker)
    return index !== -1 && line.slice(index + marker.length).trim() === canonicalUrl
  })
}

async function snapshotLogFiles() {
  const logDir = path.join(getInstallDir(), 'Logs')
  try {
    const names = (await readdir(logDir)).filter((name) => name.toLowerCase().endsWith('.log'))
    const snapshot = new Map()
    for (const name of names) {
      try {
        snapshot.set(name, (await stat(path.join(logDir, name))).size)
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error
      }
    }
    return snapshot
  } catch (error) {
    return error?.code === 'ENOENT' ? new Map() : null
  }
}

/**
 * Read only the bytes appended after a snapshot. If a log grows quickly (for
 * example once Aria starts writing), inspecting its bounded newest tail is
 * enough to find the page's InputText line without loading the whole file.
 */
async function readAppendedLogs(snapshot) {
  if (!snapshot) return ''
  const logDir = path.join(getInstallDir(), 'Logs')
  let names
  try {
    names = (await readdir(logDir)).filter((name) => name.toLowerCase().endsWith('.log'))
  } catch (error) {
    if (error?.code === 'ENOENT') return ''
    return ''
  }
  let appended = ''
  for (const name of names) {
    const file = path.join(logDir, name)
    try {
      const size = (await stat(file)).size
      const start = snapshot.has(name) && size >= snapshot.get(name) ? snapshot.get(name) : 0
      const offset = Math.max(start, size - MAX_LOG_TAIL_BYTES)
      const bytesToRead = size - offset
      if (bytesToRead <= 0) continue
      const buffer = Buffer.alloc(bytesToRead)
      const handle = await open(file, 'r')
      try {
        const { bytesRead } = await handle.read(buffer, 0, bytesToRead, offset)
        appended += buffer.subarray(0, bytesRead).toString('utf8')
      } finally {
        await handle.close()
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') return ''
    }
  }
  return appended
}

async function waitForDeliveryEvidence(canonicalUrl, snapshot) {
  if (!snapshot) return false
  const deadline = Date.now() + DELIVERY_EVIDENCE_TIMEOUT_MS
  while (true) {
    if (hasDeliveryEvidence(await readAppendedLogs(snapshot), canonicalUrl)) return true
    const remaining = deadline - Date.now()
    if (remaining <= 0) return false
    await sleep(Math.min(DELIVERY_EVIDENCE_POLL_MS, remaining))
  }
}

/**
 * Read and parse Settings. Returns a structured result instead of throwing for
 * a missing file so status reporting can describe the problem.
 */
export async function readDownKyiSettings() {
  const settingsPath = getSettingsPath()
  let raw
  try {
    raw = await readFile(settingsPath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return { exists: false, settingsPath, data: null, issues: ['未找到下载姬配置文件。'] }
    }
    throw new BridgeError('无法读取下载姬的配置文件，请检查文件权限。', 'SETTINGS_READ_FAILED', 500)
  }

  let data
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    return { exists: true, settingsPath, data: null, issues: ['下载姬设置文件无法解析。'] }
  }
  const issues = validateBasic(data)
  return { exists: true, settingsPath, data, issues }
}

/**
 * Return the status shown when the download menu opens. This is read-only and
 * does not touch DownKyi's configuration or launch the application.
 */
export async function getDownKyiStatus() {
  const installed = await isFile(getExecutablePath())
  const config = await readDownKyiSettings()
  let running = false
  let processError = null
  if (installed) {
    try {
      running = await isDownKyiRunning()
    } catch (error) {
      processError = error instanceof BridgeError ? error.message : '无法检查下载姬的运行状态。'
    }
  }
  return {
    installed,
    running,
    configReady: installed && config.exists && config.issues.length === 0,
    configIssues: config.issues,
    autoDownload: installed && config.exists && isAutoDownloadEnabled(config.data),
    installDir: getInstallDir(),
    processError,
  }
}

async function patchSettings(loaded) {
  if (!loaded.exists) {
    throw new BridgeError(
      '未找到下载姬的配置文件。请先启动一次下载姬，再重新提交。',
      'SETTINGS_MISSING',
      422,
    )
  }
  if (!loaded.data || typeof loaded.data !== 'object' || Array.isArray(loaded.data)) {
    throw new BridgeError(
      '下载姬的设置文件无法解析，请打开下载姬检查后重试。',
      'SETTINGS_INVALID',
      422,
    )
  }

  // Never rewrite a live application's settings file: it could be overwritten
  // by the running process before the change takes effect.
  if (await isDownKyiRunning()) {
    throw new BridgeError(
      '下载姬正在运行，但自动发送设置未完成。请先退出下载姬，再点一次此菜单。',
      'SETTINGS_NEED_MANUAL',
      409,
    )
  }

  const backupPath = `${loaded.settingsPath}.bilibili-downkyi.backup`
  try {
    await copyFile(loaded.settingsPath, backupPath, fsConstants.COPYFILE_EXCL)
  } catch (error) {
    if (error?.code !== 'EEXIST') {
      throw new BridgeError('无法备份下载姬的设置文件，因此没有修改配置。', 'SETTINGS_BACKUP_FAILED', 500)
    }
  }

  const next = {
    ...loaded.data,
    Basic: {
      ...(loaded.data.Basic && typeof loaded.data.Basic === 'object' && !Array.isArray(loaded.data.Basic)
        ? loaded.data.Basic
        : {}),
      ...REQUIRED_BASIC,
    },
  }
  try {
    await writeFile(loaded.settingsPath, JSON.stringify(next), 'utf8')
  } catch {
    throw new BridgeError('无法写入下载姬的设置文件，请检查文件权限或文件是否被占用。', 'SETTINGS_WRITE_FAILED', 500)
  }
}

async function launchDownKyi() {
  const exePath = getExecutablePath()
  await new Promise((resolve, reject) => {
    let child
    try {
      child = spawn(exePath, [], {
        cwd: getInstallDir(),
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      })
    } catch {
      reject(new BridgeError('无法启动下载姬，请检查安装目录。', 'LAUNCH_FAILED', 500))
      return
    }
    let settled = false
    child.once('error', () => {
      if (settled) return
      settled = true
      reject(new BridgeError('无法启动下载姬，请确认 DownKyi.exe 可以正常运行。', 'LAUNCH_FAILED', 500))
    })
    child.once('spawn', () => {
      if (settled) return
      settled = true
      child.unref()
      resolve()
    })
  })
}

/**
 * Wait in one PowerShell process for DownKyi to create its main window. Polling
 * inside PowerShell avoids spawning a new interpreter every 300 ms.
 */
async function waitForMainWindow(timeoutMs = WINDOW_TIMEOUT_MS) {
  const script = [
    `$deadline = [DateTime]::UtcNow.AddMilliseconds(${timeoutMs})`,
    'while ([DateTime]::UtcNow -lt $deadline) {',
    "  $p = Get-Process -Name 'DownKyi' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1",
    "  if ($p) { Write-Output 'ready'; exit 0 }",
    '  Start-Sleep -Milliseconds 250',
    '}',
    "Write-Output 'timeout'",
  ].join('\n')
  const stdout = await execFileText(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { timeout: timeoutMs + 10_000 },
  )
  return stdout.trim() === 'ready'
}

function writeClipboard(text) {
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn('clip.exe', [], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] })
    } catch {
      reject(new BridgeError('无法写入系统剪贴板来通知下载姬。', 'CLIPBOARD_FAILED', 500))
      return
    }
    let stderr = ''
    let settled = false
    const finish = (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve()
    }
    const timer = setTimeout(() => {
      child.kill()
      finish(new BridgeError('写入系统剪贴板超时，请重试。', 'CLIPBOARD_TIMEOUT', 504))
    }, 5_000)
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk)
    })
    child.once('error', () => {
      finish(new BridgeError('无法调用系统剪贴板来通知下载姬。', 'CLIPBOARD_FAILED', 500))
    })
    child.once('close', (code) => {
      if (code === 0) finish(null)
      else finish(
        new BridgeError(
          `写入系统剪贴板失败${stderr.trim() ? `：${stderr.trim().slice(0, 120)}` : '。'}`,
          'CLIPBOARD_FAILED',
          500,
        ),
      )
    })
    child.stdin?.on('error', () => {
      // The close/error handlers above report the actual failure.
    })
    child.stdin?.end(text)
  })
}

/**
 * Configure (only while DownKyi is closed), launch if needed, and pass the
 * canonical URL to the running clipboard listener.
 *
 * @param {{ url: string, kind: string }} target result of resolveBilibiliTarget
 */
export async function submitToDownKyi(target) {
  if (process.platform !== 'win32') {
    throw new BridgeError('下载姬联动目前仅支持 Windows。', 'UNSUPPORTED_PLATFORM', 400)
  }
  if (!(await isFile(getExecutablePath()))) {
    throw new BridgeError(
      `没有在 ${getInstallDir()} 找到 DownKyi.exe，请确认下载姬已安装。`,
      'DOWNKYI_NOT_FOUND',
      503,
    )
  }

  let loaded = await readDownKyiSettings()
  let running = await isDownKyiRunning()
  if (loaded.issues.length > 0) {
    if (running) {
      throw new BridgeError(
        '下载姬正在运行，但自动发送设置未完成。请先退出下载姬，再点一次此菜单。',
        'SETTINGS_NEED_MANUAL',
        409,
      )
    }
    await patchSettings(loaded)
    running = await isDownKyiRunning()
    loaded = await readDownKyiSettings()
  }

  let launched = false
  if (!running) {
    await launchDownKyi()
    launched = true
    const ready = await waitForMainWindow()
    if (!ready) {
      throw new BridgeError(
        '下载姬已启动，但还没有准备好接收链接。请稍等片刻后再试。',
        'WINDOW_TIMEOUT',
        504,
      )
    }
    // Let the main window finish loading its clipboard listener before writing
    // the baseline sentinel.
    await sleep(SETTLE_AFTER_WINDOW_MS)
  }

  // ClipboardListener only reacts after a non-empty clipboard change. The first
  // unrelated sentinel establishes a baseline (or is ignored as invalid), then
  // the canonical URL becomes the next observed clipboard text.
  const sentinel = `dsh-bilibili-downkyi-not-a-video-${randomUUID()}`
  await writeClipboard(sentinel)
  await sleep(CLIPBOARD_POLL_WAIT_MS)
  const logSnapshot = await snapshotLogFiles()
  await writeClipboard(target.url)
  const confirmed = await waitForDeliveryEvidence(target.url, logSnapshot)
  if (!confirmed) {
    throw new BridgeError(
      launched
        ? '下载姬已启动，但还没有确认收到这条链接。如果它停在扫码登录页，请先完成登录，再回来重试。'
        : '还没有确认下载姬收到这条链接。请检查下载姬是否停在登录页或仍在加载，然后重试。',
      'DELIVERY_UNCONFIRMED',
      504,
    )
  }

  return {
    launched,
    running: true,
    url: target.url,
    kind: target.kind,
    confirmed: true,
    autoDownload: isAutoDownloadEnabled(loaded.data),
  }
}
