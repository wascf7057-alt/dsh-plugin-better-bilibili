import { execFile } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BridgeError } from './downkyi.js'

const INSTALLER_PATH = fileURLToPath(new URL('../better-bilibili/install.mjs', import.meta.url))
const INSTALL_TIMEOUT_MS = 5 * 60 * 1000
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024

function parseResult(stdout) {
  const lines = String(stdout ?? '').trim().split(/\r?\n/).filter(Boolean)
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    try {
      const parsed = JSON.parse(lines[index])
      if (parsed && typeof parsed === 'object' && typeof parsed.ok === 'boolean') return parsed
    } catch {
      // Ignore non-JSON progress lines; the final JSON line is the result.
    }
  }
  return null
}

function lastLine(text) {
  return String(text ?? '').trim().split(/\r?\n/).map((line) => line.trim()).filter(Boolean).at(-1) ?? ''
}

export async function applyBetterBilibiliPatch(options = {}) {
  const installerPath = options.installerPath ?? process.env.BETTER_BILIBILI_INSTALLER ?? INSTALLER_PATH
  const nodePath = options.nodePath ?? process.env.BETTER_BILIBILI_NODE ?? 'node'
  const completed = await new Promise((resolve) => {
    execFile(
      nodePath,
      [installerPath, 'ensure', '--json'],
      {
        cwd: path.dirname(installerPath),
        timeout: INSTALL_TIMEOUT_MS,
        maxBuffer: MAX_OUTPUT_BYTES,
        windowsHide: true,
        env: process.env,
      },
      (error, stdout, stderr) => resolve({ error, stdout, stderr }),
    )
  })

  const result = parseResult(completed.stdout)
  if (result?.ok) return result

  if (typeof result?.error?.message === 'string' && result.error.message.trim()) {
    throw new BridgeError(result.error.message.trim(), 'PATCH_INSTALL_FAILED', 500)
  }
  if (completed.error?.code === 'ENOENT') {
    throw new BridgeError('找不到 Node.js，暂时无法安装客户端补丁。请稍后重试。', 'PATCH_INSTALL_FAILED', 500)
  }
  if (completed.error?.killed || completed.error?.signal === 'SIGTERM') {
    throw new BridgeError('安装补丁超时了，请确认客户端状态后再试一次。', 'PATCH_INSTALL_TIMEOUT', 504)
  }
  const detail = lastLine(completed.stderr) || lastLine(completed.error?.message) || '未知错误'
  throw new BridgeError(`安装补丁失败：${detail}`, 'PATCH_INSTALL_FAILED', 500)
}
