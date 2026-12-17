import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BilibiliUrlError,
  extractUrlCandidates,
  normalizeBilibiliUrl,
  resolveBilibiliTarget,
} from '../lib/bilibili-url.js'

const VIDEO = 'https://www.bilibili.com/video/BV1xx411c7mD'

test('canonicalizes supported Bilibili pages', async () => {
  const cases = [
    ['https://www.bilibili.com/video/BV1xx411c7mD/?spm_id_from=333.1007', VIDEO],
    ['m.bilibili.com/video/av170001?share_source=copy_web', 'https://www.bilibili.com/video/av170001'],
    ['https://www.bilibili.com/bangumi/play/SS12345', 'https://www.bilibili.com/bangumi/play/ss12345'],
    ['https://www.bilibili.com/bangumi/play/ep67890/', 'https://www.bilibili.com/bangumi/play/ep67890'],
    ['https://www.bilibili.com/bangumi/media/MD28234567', 'https://www.bilibili.com/bangumi/media/md28234567'],
    ['https://www.bilibili.com/cheese/play/EP54321', 'https://www.bilibili.com/cheese/play/ep54321'],
  ]
  for (const [input, expected] of cases) {
    const result = await resolveBilibiliTarget(input)
    assert.equal(result.url, expected)
  }
})

test('accepts bare ids and share text', async () => {
  assert.equal((await resolveBilibiliTarget('BV1xx411c7mD')).url, VIDEO)
  assert.equal((await resolveBilibiliTarget('av170001')).url, 'https://www.bilibili.com/video/av170001')
  assert.equal((await resolveBilibiliTarget('ss12345')).url, 'https://www.bilibili.com/bangumi/play/ss12345')
  assert.equal(
    (await resolveBilibiliTarget('【标题】 https://www.bilibili.com/video/BV1xx411c7mD/?share_source=copy_web，快来看看')).url,
    VIDEO,
  )
})

test('rejects unsupported or malformed input', async () => {
  for (const input of ['', 'nonsense', 'https://example.com/video/BV1xx411c7mD', 'https://www.bilibili.com/read/cv123']) {
    await assert.rejects(
      () => resolveBilibiliTarget(input),
      (error) => error instanceof BilibiliUrlError && error.code === 'INVALID_URL',
    )
  }
})

test('extractUrlCandidates only returns related hosts', () => {
  assert.deepEqual(extractUrlCandidates('see https://example.com/x and https://b23.tv/AbC123.'), [
    'https://b23.tv/AbC123',
  ])
})

test('resolves short links through manual redirects', async () => {
  const requested = []
  const fetchImpl = async (url) => {
    requested.push(url)
    if (requested.length === 1) {
      return new Response(null, { status: 302, headers: { location: 'https://m.bilibili.com/video/av170001' } })
    }
    throw new Error('unexpected second request')
  }
  const result = await resolveBilibiliTarget('【分享】https://b23.tv/AbC123', { fetchImpl })
  assert.deepEqual(result, { kind: 'video', url: 'https://www.bilibili.com/video/av170001', host: 'www.bilibili.com' })
  assert.deepEqual(requested, ['https://b23.tv/AbC123'])
})

test('resolves an HTML short-link landing page', async () => {
  const fetchImpl = async () =>
    new Response('<a href="https://www.bilibili.com/video/BV1xx411c7mD/?share=1">watch</a>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  const result = await resolveBilibiliTarget('https://bili2233.cn/AbC123', { fetchImpl })
  assert.equal(result.url, VIDEO)
})

test('rejects short-link redirects outside Bilibili', async () => {
  const fetchImpl = async () =>
    new Response(null, { status: 302, headers: { location: 'https://example.com/elsewhere' } })
  await assert.rejects(
    () => resolveBilibiliTarget('https://b23.tv/AbC123', { fetchImpl }),
    (error) => error instanceof BilibiliUrlError && error.code === 'SHORT_LINK_UNSUPPORTED',
  )
})

test('stops short-link loops', async () => {
  const fetchImpl = async () => new Response(null, { status: 301, headers: { location: 'https://b23.tv/AbC124' } })
  await assert.rejects(
    () => resolveBilibiliTarget('https://b23.tv/AbC123', { fetchImpl }),
    (error) => error instanceof BilibiliUrlError && error.code === 'SHORT_LINK_LOOP',
  )
})

test('maps short-link timeouts', async () => {
  const fetchImpl = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    })
  await assert.rejects(
    () => resolveBilibiliTarget('https://b23.tv/AbC123', { fetchImpl, timeoutMs: 20 }),
    (error) => error instanceof BilibiliUrlError && error.code === 'SHORT_LINK_TIMEOUT',
  )
})

test('normalizes a parsed short URL and ignores unrelated pages', () => {
  assert.deepEqual(normalizeBilibiliUrl(new URL('https://www.b23.tv/AbC123?x=1')), {
    kind: 'short',
    url: 'https://b23.tv/AbC123?x=1',
    host: 'b23.tv',
  })
  assert.equal(normalizeBilibiliUrl(new URL('https://example.com/')), null)
})
