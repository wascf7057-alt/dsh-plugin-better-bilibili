import { BilibiliUrlError, resolveBilibiliTarget } from './lib/bilibili-url.js'
import { applyBetterBilibiliPatch } from './lib/better-bilibili-patch.js'
import { BridgeError, getDownKyiStatus, submitToDownKyi } from './lib/downkyi.js'

export const name = 'bilibili-downkyi'
export const inject = ['webServer']

const API_PREFIX = '/bilibili-downkyi/api'
const STATUS_PATH = `${API_PREFIX}/status`
const DOWNLOAD_PATH = `${API_PREFIX}/download`
const PATCH_PATH = `${API_PREFIX}/patch`
const MAX_BODY_BYTES = 16 * 1024
const CUSTOM_HEADER = 'x-dsh-bilibili-downkyi'
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])

function sendJson(res, status, payload) {
  if (res.writableEnded) return
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Length', Buffer.byteLength(body))
  res.end(body)
}

function sendError(res, error) {
  if (res.writableEnded) return
  if (error instanceof BridgeError || error instanceof BilibiliUrlError) {
    sendJson(res, error.status, { ok: false, error: { code: error.code, message: error.message } })
    return
  }
  console.error('[bilibili-downkyi] unexpected request failure:', error)
  sendJson(res, 500, {
    ok: false,
  error: { code: 'INTERNAL_ERROR', message: '「更好的B站」遇到内部错误，请稍后重试。' },
  })
}

function methodNotAllowed(res, allow) {
  res.setHeader('Allow', allow)
  sendJson(res, 405, {
    ok: false,
    error: { code: 'METHOD_NOT_ALLOWED', message: `此接口只允许 ${allow} 请求。` },
  })
}

export function isTrustedSameOriginRequest(headers) {
  const host = typeof headers.host === 'string' ? headers.host.toLowerCase() : ''
  let hostname
  try {
    hostname = new URL(`http://${host}`).hostname.toLowerCase()
  } catch {
    return false
  }
  if (!hostname || !LOOPBACK_HOSTS.has(hostname) || hostname === '') return false

  const site = headers['sec-fetch-site']
  if (typeof site === 'string' && site !== '' && site !== 'same-origin') return false

  const origin = headers.origin
  if (typeof origin === 'string' && origin !== '') {
    try {
      const parsed = new URL(origin)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
      if (parsed.host.toLowerCase() !== host) return false
    } catch {
      return false
    }
  }

  // The DSH desktop client does not always send Origin or Sec-Fetch-Site.
  // Requiring JSON + a custom header still blocks cross-site form and fetch CSRF.
  return headers[CUSTOM_HEADER] === '1'
}

function assertSameOriginPost(req) {
  if (!isTrustedSameOriginRequest(req.headers)) {
    if (req.headers[CUSTOM_HEADER] !== '1') {
      throw new BridgeError('请求缺少「更好的B站」插件标识，已拒绝。', 'MISSING_CLIENT_HEADER', 403)
    }
    throw new BridgeError('已拒绝来自其他页面的请求。', 'FORBIDDEN_ORIGIN', 403)
  }
}

function assertJsonContentType(req) {
  const type = String(req.headers['content-type'] ?? '').toLowerCase()
  if (!type.startsWith('application/json')) {
    throw new BridgeError('请求格式不正确，需要 JSON。', 'UNSUPPORTED_MEDIA_TYPE', 415)
  }
}

async function readJsonBody(req) {
  const declaredLength = Number(req.headers['content-length'])
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new BridgeError('输入内容过长，请只粘贴一条 B 站链接。', 'PAYLOAD_TOO_LARGE', 413)
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      throw new BridgeError('输入内容过长，请只粘贴一条 B 站链接。', 'PAYLOAD_TOO_LARGE', 413)
    }
    chunks.push(chunk)
  }
  let parsed
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new BridgeError('请求内容不是有效的 JSON。', 'INVALID_JSON', 400)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BridgeError('请求内容格式不正确。', 'INVALID_BODY', 400)
  }
  return parsed
}

export function apply(ctx) {
  let inFlight = false
  let patchTask = null

  const handleStatus = async (req, res) => {
    try {
      if (req.method !== 'GET') {
        methodNotAllowed(res, 'GET')
        return
      }
      const status = await getDownKyiStatus()
      sendJson(res, 200, { ok: true, ...status })
    } catch (error) {
      sendError(res, error)
    }
  }

  const handleDownload = async (req, res) => {
    try {
      if (req.method !== 'POST') {
        methodNotAllowed(res, 'POST')
        return
      }
      assertSameOriginPost(req)
      assertJsonContentType(req)
      if (inFlight) {
        throw new BridgeError('正在提交上一条链接，请稍候再试。', 'BUSY', 409)
      }
      inFlight = true
      try {
        const body = await readJsonBody(req)
        if (typeof body.url !== 'string') {
          throw new BilibiliUrlError('请输入 B 站视频、番剧或课程链接。', 400, 'INVALID_URL')
        }
        const target = await resolveBilibiliTarget(body.url)
        const result = await submitToDownKyi(target)
        sendJson(res, 200, { ok: true, ...result })
      } finally {
        inFlight = false
      }
    } catch (error) {
      sendError(res, error)
    }
  }

  const handlePatch = async (req, res) => {
    try {
      if (req.method !== 'POST') {
        methodNotAllowed(res, 'POST')
        return
      }
      assertSameOriginPost(req)
      assertJsonContentType(req)
      await readJsonBody(req)
      // 合并同时到达的请求（例如 React 严格模式的双重挂载），避免第二次
      // 一键安装误报“正在安装”或重复重启客户端。
      if (!patchTask) {
        patchTask = applyBetterBilibiliPatch().finally(() => {
          patchTask = null
        })
      }
      const result = await patchTask
      sendJson(res, 200, { ok: true, ...result })
    } catch (error) {
      sendError(res, error)
    }
  }

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: STATUS_PATH,
        handler: handleStatus,
      }),
    'bilibili-downkyi: status route',
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: DOWNLOAD_PATH,
        handler: handleDownload,
      }),
    'bilibili-downkyi: download route',
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: PATCH_PATH,
        handler: handlePatch,
      }),
    'bilibili-downkyi: patch route',
  )
}
