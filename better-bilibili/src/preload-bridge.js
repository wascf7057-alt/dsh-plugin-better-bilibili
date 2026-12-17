;(() => {
  'use strict'

  const { contextBridge } = require('electron')
  const { spawn, execFile } = require('node:child_process')
  const { randomUUID } = require('node:crypto')
  const fs = require('node:fs')
  const fsp = fs.promises
  const path = require('node:path')
  const process = require('node:process')

  const INSTALL_DIR_ENV = 'BETTER_BILIBILI_DOWNKYI_HOME'
  const DEFAULT_INSTALL_DIR = 'D:\\bilbil下载姬'
  const WINDOW_TIMEOUT_MS = 30_000
  const SETTLE_AFTER_WINDOW_MS = 1_800
  const CLIPBOARD_POLL_WAIT_MS = 1_500
  const DELIVERY_EVIDENCE_TIMEOUT_MS = 8_000
  const DELIVERY_EVIDENCE_POLL_MS = 250
  const MAX_LOG_TAIL_BYTES = 512 * 1024
  const ALLOW_STATUS_YES = 2
  const BRIDGE_VERSION = '1.0.1'
  // DownKyi's ParseScope enum: None=1, SelectedItem=2, CurrentSection=3, All=4.
  // SelectedItem makes a collection pick only the video the user clicked.
  // IsAutoDownloadAll is deliberately not here: that switch belongs to the user.
  const DEFAULT_BASIC = Object.freeze({
    IsListenClipboard: ALLOW_STATUS_YES,
    IsAutoParseVideo: ALLOW_STATUS_YES,
    ParseScope: 2,
  })

  class DeliveryError extends Error {}

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  function getInstallDir() {
    const configured = process.env[INSTALL_DIR_ENV]
    return configured && configured.trim() ? path.resolve(configured.trim()) : DEFAULT_INSTALL_DIR
  }

  async function isFile(filePath) {
    try {
      await fsp.access(filePath, fs.constants.F_OK)
      return true
    } catch {
      return false
    }
  }

  function execFileText(file, args, timeout = 10_000) {
    return new Promise((resolve, reject) => {
      execFile(
        file,
        args,
        { windowsHide: true, timeout, maxBuffer: 256 * 1024 },
        (error, stdout) => {
          if (error) {
            if (error.killed || error.code === 'ETIMEDOUT') {
              reject(new DeliveryError('检查下载姬状态超时，请稍后重试。'))
            } else {
              reject(new DeliveryError('无法检查下载姬的运行状态，请稍后重试。'))
            }
            return
          }
          resolve(String(stdout || ''))
        },
      )
    })
  }

  async function isDownKyiRunning() {
    const stdout = await execFileText('tasklist.exe', [
      '/FI',
      'IMAGENAME eq DownKyi.exe',
      '/FO',
      'CSV',
      '/NH',
    ])
    return /^"DownKyi\.exe",/im.test(stdout)
  }

  function validateBasic(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return ['下载姬设置文件的格式不正确']
    }
    const basic = data.Basic
    if (!basic || typeof basic !== 'object' || Array.isArray(basic)) {
      return ['下载姬设置文件缺少 Basic 配置段']
    }
    const issues = []
    if (basic.IsListenClipboard !== ALLOW_STATUS_YES) issues.push('监听剪贴板')
    if (basic.IsAutoParseVideo !== ALLOW_STATUS_YES) issues.push('视频自动解析')
    if (basic.ParseScope !== DEFAULT_BASIC.ParseScope) issues.push('视频解析范围')
    return issues
  }

  async function readSettings(home) {
    const settingsPath = path.join(home, 'Config', 'Settings')
    let raw
    try {
      raw = await fsp.readFile(settingsPath, 'utf8')
    } catch {
      return { settingsPath, data: null, issues: ['未找到下载姬的设置文件'] }
    }
    let data
    try {
      data = JSON.parse(raw.replace(/^\uFEFF/, ''))
    } catch {
      return { settingsPath, data: null, issues: ['下载姬的设置文件无法解析'] }
    }
    return { settingsPath, data, issues: validateBasic(data) }
  }

  async function patchSettings(loaded) {
    if (!loaded.data || typeof loaded.data !== 'object' || Array.isArray(loaded.data)) {
      throw new DeliveryError('下载姬的设置文件不完整，请先打开下载姬完成初始化。')
    }
    const backupPath = `${loaded.settingsPath}.better-bilibili.backup`
    try {
      await fsp.copyFile(loaded.settingsPath, backupPath, fs.constants.COPYFILE_EXCL)
    } catch (error) {
      if (error && error.code !== 'EEXIST') {
        throw new DeliveryError('无法备份下载姬设置，因此没有修改配置。')
      }
    }
    const basic = loaded.data.Basic
    const next = {
      ...loaded.data,
      Basic: {
        ...(basic && typeof basic === 'object' && !Array.isArray(basic) ? basic : {}),
        ...DEFAULT_BASIC,
      },
    }
    try {
      await fsp.writeFile(loaded.settingsPath, JSON.stringify(next), 'utf8')
    } catch {
      throw new DeliveryError('无法写入下载姬设置，请检查文件是否被占用。')
    }
  }

  async function launchDownKyi(home) {
    const exePath = path.join(home, 'DownKyi.exe')
    await new Promise((resolve, reject) => {
      let child
      try {
        child = spawn(exePath, [], {
          cwd: home,
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        })
      } catch {
        reject(new DeliveryError('无法启动下载姬，请检查安装目录。'))
        return
      }
      let settled = false
      child.once('error', () => {
        if (settled) return
        settled = true
        reject(new DeliveryError('无法启动下载姬，请确认它可以正常运行。'))
      })
      child.once('spawn', () => {
        if (settled) return
        settled = true
        child.unref()
        resolve()
      })
    })
  }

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
      timeoutMs + 10_000,
    )
    return stdout.trim() === 'ready'
  }

  function writeClipboard(text) {
    return new Promise((resolve, reject) => {
      let child
      try {
        child = spawn('clip.exe', [], {
          windowsHide: true,
          stdio: ['pipe', 'ignore', 'pipe'],
        })
      } catch {
        reject(new DeliveryError('无法写入系统剪贴板。'))
        return
      }
      let settled = false
      let timer
      const finish = (error) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (error) reject(error)
        else resolve()
      }
      timer = setTimeout(() => {
        try {
          child.kill()
        } catch {
          // The ordinary close/error path will finish cleanup.
        }
        finish(new DeliveryError('写入系统剪贴板超时，请重试。'))
      }, 5_000)
      child.once('error', () => finish(new DeliveryError('无法调用系统剪贴板来通知下载姬。')))
      child.once('close', (code) => {
        if (code === 0) finish(null)
        else finish(new DeliveryError('写入系统剪贴板失败，请重试。'))
      })
      child.stdin.once('error', () => {
        // The close/error handlers above report the actual failure.
      })
      child.stdin.end(text)
    })
  }

  async function snapshotLogFiles(home) {
    const logDir = path.join(home, 'Logs')
    try {
      const names = (await fsp.readdir(logDir)).filter((name) => name.toLowerCase().endsWith('.log'))
      const snapshot = new Map()
      for (const name of names) {
        try {
          snapshot.set(name, (await fsp.stat(path.join(logDir, name))).size)
        } catch (error) {
          if (error && error.code !== 'ENOENT') throw error
        }
      }
      return snapshot
    } catch (error) {
      return error && error.code === 'ENOENT' ? new Map() : null
    }
  }

  async function readAppendedLogs(home, snapshot) {
    if (!snapshot) return ''
    const logDir = path.join(home, 'Logs')
    let names
    try {
      names = (await fsp.readdir(logDir)).filter((name) => name.toLowerCase().endsWith('.log'))
    } catch {
      return ''
    }
    let appended = ''
    for (const name of names) {
      const file = path.join(logDir, name)
      try {
        const size = (await fsp.stat(file)).size
        const start = snapshot.has(name) && size >= snapshot.get(name) ? snapshot.get(name) : 0
        const offset = Math.max(start, size - MAX_LOG_TAIL_BYTES)
        const bytesToRead = size - offset
        if (bytesToRead <= 0) continue
        const handle = await fsp.open(file, 'r')
        try {
          const buffer = Buffer.alloc(bytesToRead)
          const { bytesRead } = await handle.read(buffer, 0, bytesToRead, offset)
          appended += buffer.subarray(0, bytesRead).toString('utf8')
        } finally {
          await handle.close()
        }
      } catch (error) {
        if (error && error.code !== 'ENOENT') return ''
      }
    }
    return appended
  }

  function hasDeliveryEvidence(logText, canonicalUrl) {
    if (typeof logText !== 'string' || typeof canonicalUrl !== 'string' || !canonicalUrl) return false
    return logText.split(/\r?\n/).some((line) => {
      const index = line.indexOf('InputText:')
      return index !== -1 && line.slice(index + 'InputText:'.length).trim() === canonicalUrl
    })
  }

  async function waitForDeliveryEvidence(home, canonicalUrl, snapshot) {
    if (!snapshot) return false
    const deadline = Date.now() + DELIVERY_EVIDENCE_TIMEOUT_MS
    while (true) {
      if (hasDeliveryEvidence(await readAppendedLogs(home, snapshot), canonicalUrl)) return true
      const remaining = deadline - Date.now()
      if (remaining <= 0) return false
      await sleep(Math.min(DELIVERY_EVIDENCE_POLL_MS, remaining))
    }
  }

  function normalizeVideoUrl(value) {
    if (typeof value !== 'string' || value.length > 2_048) return null
    try {
      const parsed = new URL(value.trim())
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.bilibili.com') return null
      if (!/^\/video\/(?:BV[0-9A-Za-z]+|av\d+)\/?$/i.test(parsed.pathname)) return null
      return parsed.href
    } catch {
      return null
    }
  }

  async function performDownload(rawUrl) {
    const url = normalizeVideoUrl(rawUrl)
    if (!url) return { ok: false, message: '没有识别到当前的哔哩哔哩视频地址。' }
    const home = getInstallDir()
    if (!(await isFile(path.join(home, 'DownKyi.exe')))) {
      return { ok: false, message: '没有找到下载姬，请确认安装位置。' }
    }
    try {
      let loaded = await readSettings(home)
      let running = await isDownKyiRunning()
      if (loaded.issues.length > 0) {
        if (running) {
          return {
            ok: false,
            message: '下载姬正在运行，但自动发送设置未完成。请先退出下载姬，再点一次此菜单。',
          }
        }
        await patchSettings(loaded)
      }
      const autoDownload = loaded.data?.Basic?.IsAutoDownloadAll === ALLOW_STATUS_YES

      let launched = false
      if (!running) {
        await launchDownKyi(home)
        launched = true
        if (!(await waitForMainWindow())) {
          return { ok: false, message: '下载姬已启动，但还没有准备好。请稍等片刻后再点一次。' }
        }
        await sleep(SETTLE_AFTER_WINDOW_MS)
      }

      // DownKyi only reacts to a non-empty clipboard change. The first value is
      // a harmless baseline, then the exact video URL becomes the next value.
      await writeClipboard(`better-bilibili-not-a-video-${randomUUID()}`)
      await sleep(CLIPBOARD_POLL_WAIT_MS)
      const snapshot = await snapshotLogFiles(home)
      await writeClipboard(url)
      const confirmed = await waitForDeliveryEvidence(home, url, snapshot)
      if (!confirmed) {
        return {
          ok: false,
          message: launched
            ? '下载姬已启动，但还没有确认收到链接。请完成登录或稍等片刻后再点一次。'
            : '还没有确认下载姬收到链接。请检查它是否停在登录页或仍在加载，然后重试。',
        }
      }
      return {
        ok: true,
        launched,
        url,
        autoDownload,
        message: autoDownload
          ? (launched ? '已启动下载姬，自动下载当前视频' : '已交给下载姬，自动下载当前视频')
          : (launched ? '已启动下载姬并交给它解析（自动下载已关闭）' : '已交给下载姬解析（自动下载已关闭）'),
      }
    } catch (error) {
      return { ok: false, message: error && error.message ? error.message : '提交失败，请稍后重试。' }
    }
  }

  let activeDownload = null

  function download(rawUrl) {
    if (activeDownload) {
      return Promise.resolve({ ok: false, message: '上一条链接还在发送，请稍候再试。' })
    }
    activeDownload = performDownload(rawUrl).finally(() => {
      activeDownload = null
    })
    return activeDownload
  }

  contextBridge.exposeInMainWorld(
    'biliBetterBilibili',
    Object.freeze({
      version: BRIDGE_VERSION,
      download,
    }),
  )
})()
