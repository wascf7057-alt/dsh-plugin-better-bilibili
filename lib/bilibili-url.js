const SITE_HOSTS = new Set(['bilibili.com', 'www.bilibili.com', 'm.bilibili.com'])
const SHORT_HOSTS = new Set(['b23.tv', 'www.b23.tv', 'bili2233.cn', 'www.bili2233.cn'])
const MAX_INPUT_LENGTH = 4096
const DEFAULT_TIMEOUT_MS = 9000

export class BilibiliUrlError extends Error {
  constructor(message, status = 400, code = 'INVALID_URL') {
    super(message)
    this.name = 'BilibiliUrlError'
    this.status = status
    this.code = code
  }
}

function invalidInput(message = '没有识别到支持的 B 站视频、番剧或课程链接。') {
  return new BilibiliUrlError(message, 400, 'INVALID_URL')
}

function cleanCandidate(value) {
  let result = value.trim()
  while (/[.,;:!?\]})]$/.test(result)) result = result.slice(0, -1)
  return result
}

function withScheme(value) {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`
}

function stripUrlLikeTokens(text) {
  return text.replace(/(?:https?:\/\/|www\.)[^\s<>"'`\u3000-\u9fff\uff00-\uffef]+/gi, ' ')
}

/**
 * Extract URL-looking strings from free-form share text. This deliberately
 * recognizes only Bilibili-related domains; it is not a generic link fetcher.
 */
export function extractUrlCandidates(text) {
  const pattern = /(?<![\w.-])(?:https?:\/\/)?(?:[\w-]+\.)*(?:bilibili\.com|b23\.tv|bili2233\.cn)\/[^\s<>"'`\u3000-\u9fff\uff00-\uffef]*/gi
  return [...text.matchAll(pattern)]
    .map((match) => cleanCandidate(match[0]))
    .filter(Boolean)
}

/**
 * Turn a parsed Bilibili URL into the canonical URL that DownKyi understands.
 * Returns null for unrelated hosts or unsupported Bilibili pages.
 */
export function normalizeBilibiliUrl(parsed) {
  if (!parsed) return null
  const protocol = parsed.protocol.toLowerCase()
  if (protocol !== 'http:' && protocol !== 'https:') return null

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '')
  if (SHORT_HOSTS.has(host)) {
    const code = parsed.pathname.replace(/^\/+|\/+$/g, '')
    if (!/^[A-Za-z0-9_-]+$/.test(code)) return null
    const shortHost = host === 'www.b23.tv' ? 'b23.tv' : host === 'www.bili2233.cn' ? 'bili2233.cn' : host
    return { kind: 'short', url: `https://${shortHost}/${code}${parsed.search}`, host: shortHost }
  }

  if (!SITE_HOSTS.has(host)) return null
  const path = parsed.pathname.replace(/\/+/g, '/').replace(/\/$/, '')

  const video = path.match(/^\/video\/([Bb][Vv][0-9A-Za-z]{10}|[Aa][Vv]\d+)$/)
  if (video) {
    let id = video[1]
    if (/^[Bb][Vv]/.test(id)) id = `BV${id.slice(2)}`
    if (/^[Aa][Vv]/.test(id)) id = `av${id.slice(2)}`
    return { kind: 'video', url: `https://www.bilibili.com/video/${id}`, host: 'www.bilibili.com' }
  }

  const bangumiPlay = path.match(/^\/bangumi\/play\/((?:ss|ep)\d+)$/i)
  if (bangumiPlay) {
    const suffix = bangumiPlay[1].replace(/^(ss|ep)/i, (prefix) => prefix.toLowerCase())
    return {
      kind: 'bangumi',
      url: `https://www.bilibili.com/bangumi/play/${suffix}`,
      host: 'www.bilibili.com',
    }
  }

  const bangumiMedia = path.match(/^\/bangumi\/media\/(md\d+)$/i)
  if (bangumiMedia) {
    const suffix = bangumiMedia[1].replace(/^md/i, 'md')
    return {
      kind: 'bangumi',
      url: `https://www.bilibili.com/bangumi/media/${suffix}`,
      host: 'www.bilibili.com',
    }
  }

  const cheese = path.match(/^\/cheese\/play\/((?:ss|ep)\d+)$/i)
  if (cheese) {
    const suffix = cheese[1].replace(/^(ss|ep)/i, (prefix) => prefix.toLowerCase())
    return {
      kind: 'cheese',
      url: `https://www.bilibili.com/cheese/play/${suffix}`,
      host: 'www.bilibili.com',
    }
  }

  return null
}

function parseUrlCandidate(raw) {
  try {
    return new URL(withScheme(cleanCandidate(raw)))
  } catch {
    return null
  }
}

function canonicalizeCandidate(raw) {
  const parsed = parseUrlCandidate(raw)
  return parsed ? normalizeBilibiliUrl(parsed) : null
}

/**
 * Extract a bare BV/av id, or a bare ss/ep/md id, when the input is not a URL.
 * Returns a canonical URL record or null.
 */
function bareIdCandidate(text) {
  const trimmed = text.trim()
  let match = trimmed.match(/^([Bb][Vv][0-9A-Za-z]{10})$/)
  if (match) {
    return { kind: 'video', url: `https://www.bilibili.com/video/BV${match[1].slice(2)}`, source: 'bare-bv' }
  }
  match = trimmed.match(/^([Aa][Vv]\d+)$/)
  if (match) {
    return { kind: 'video', url: `https://www.bilibili.com/video/av${match[1].slice(2)}`, source: 'bare-av' }
  }
  match = trimmed.match(/^(ss|ep|md)(\d+)$/i)
  if (match) {
    const prefix = match[1].toLowerCase()
    const id = `${prefix}${match[2]}`
    if (prefix === 'md') return { kind: 'bangumi', url: `https://www.bilibili.com/bangumi/media/${id}` }
    return { kind: 'bangumi', url: `https://www.bilibili.com/bangumi/play/${id}` }
  }

  // Share text may contain just an id next to the title.
  match = trimmed.match(/(?<![0-9A-Za-z])([Bb][Vv][0-9A-Za-z]{10})(?![0-9A-Za-z])/)
  if (match) {
    return { kind: 'video', url: `https://www.bilibili.com/video/BV${match[1].slice(2)}` }
  }
  match = trimmed.match(/(?<![0-9A-Za-z])([Aa][Vv]\d{1,15})(?![0-9A-Za-z])/)
  if (match) {
    return { kind: 'video', url: `https://www.bilibili.com/video/av${match[1].slice(2)}` }
  }
  return null
}

async function discardBody(response) {
  try {
    await response.body?.cancel()
  } catch {
    // The redirect target is already known; discarding the body is best effort.
  }
}

async function resolveShortLink(url, { fetchImpl, timeoutMs }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let current = new URL(url)
    for (let hop = 0; hop < 5; hop += 1) {
      let response
      try {
        response = await fetchImpl(current.href, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            accept: 'text/html,application/xhtml+xml',
            'user-agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          },
        })
      } catch (error) {
        if (error?.name === 'AbortError') {
          throw new BilibiliUrlError('解析 B 站短链接超时，请检查网络或粘贴完整链接。', 504, 'SHORT_LINK_TIMEOUT')
        }
        throw new BilibiliUrlError('无法访问 B 站短链接，请检查网络或粘贴完整链接。', 502, 'SHORT_LINK_UNREACHABLE')
      }

      const normalized = normalizeBilibiliUrl(current)
      if (normalized && normalized.kind !== 'short') {
        await discardBody(response)
        return normalized
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        await discardBody(response)
        if (!location) {
          throw new BilibiliUrlError('B 站短链接没有返回有效跳转，请改用完整链接。', 422, 'SHORT_LINK_INVALID')
        }
        let next
        try {
          next = new URL(location, current)
        } catch {
          throw new BilibiliUrlError('B 站短链接跳转地址无效，请改用完整链接。', 422, 'SHORT_LINK_INVALID')
        }
        const nextKind = normalizeBilibiliUrl(next)
        if (!nextKind) {
          throw new BilibiliUrlError('这个短链接跳转到了不支持的页面，请改用视频、番剧或课程的完整链接。', 422, 'SHORT_LINK_UNSUPPORTED')
        }
        if (nextKind.kind !== 'short') return nextKind
        current = next
        continue
      }

      // Some short-link services answer with an HTML redirect page instead of a
      // 3xx response. Read a bounded prefix and look for the final Bilibili page.
      const contentType = response.headers.get('content-type') ?? ''
      if (response.ok && contentType.includes('text/html')) {
        let html = ''
        try {
          html = (await response.text()).slice(0, 160_000).replaceAll('\\/', '/')
        } catch {
          // Fall through to the common failure below.
        }
        for (const candidate of extractUrlCandidates(html)) {
          const target = canonicalizeCandidate(candidate)
          if (target && target.kind !== 'short') return target
        }
      } else {
        await discardBody(response)
      }
      throw new BilibiliUrlError('短链接解析失败，请改用视频、番剧或课程的完整链接。', 422, 'SHORT_LINK_UNRESOLVED')
    }
    throw new BilibiliUrlError('B 站短链接跳转次数过多，请改用完整链接。', 422, 'SHORT_LINK_LOOP')
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Resolve user input (free-form share text, URL, short URL, or bare id) into a
 * canonical DownKyi-compatible URL.
 *
 * @param {string} input
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [options]
 * @returns {Promise<{ kind: 'video'|'bangumi'|'cheese', url: string, source?: string }>}
 */
export async function resolveBilibiliTarget(input, options = {}) {
  if (typeof input !== 'string') throw invalidInput('请输入 B 站视频、番剧或课程链接。')
  const text = input.trim()
  if (!text) throw invalidInput('请输入 B 站视频、番剧或课程链接。')
  if (text.length > MAX_INPUT_LENGTH) throw invalidInput('输入内容过长，请只粘贴一条 B 站链接。')

  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== 'function') {
    throw new BilibiliUrlError('当前运行环境无法解析短链接，请粘贴完整链接。', 500, 'FETCH_UNAVAILABLE')
  }

  const direct = []
  for (const candidate of extractUrlCandidates(text)) {
    const normalized = canonicalizeCandidate(candidate)
    if (normalized) direct.push(normalized)
  }

  if (direct.length === 0) {
    // Never pick an av/BV-looking fragment out of an unrelated URL.
    const bare = bareIdCandidate(stripUrlLikeTokens(text))
    if (bare) return bare
    throw invalidInput()
  }

  let lastError = null
  for (const candidate of direct) {
    if (candidate.kind !== 'short') return candidate
    try {
      return await resolveShortLink(candidate.url, {
        fetchImpl,
        timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      })
    } catch (error) {
      lastError = error
    }
  }
  if (lastError instanceof BilibiliUrlError) throw lastError
  throw invalidInput()
}
