import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { applyBetterBilibiliPatch } from '../lib/better-bilibili-patch.js'
import { BridgeError } from '../lib/downkyi.js'

async function fixture(t, source) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'better-bilibili-patch-broker-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const installerPath = path.join(directory, 'fake-installer.mjs')
  await writeFile(installerPath, source, 'utf8')
  return installerPath
}

test('patch broker returns the installer JSON result', async (t) => {
  const installerPath = await fixture(
    t,
    [
      "console.error('progress stays off stdout')",
      "process.stdout.write('not json\\n')",
      "process.stdout.write(JSON.stringify({ ok: true, status: 'installed', installed: true, wasRunning: true, relaunched: true }) + '\\n')",
    ].join('\n'),
  )
  const result = await applyBetterBilibiliPatch({ installerPath, nodePath: process.execPath })
  assert.equal(result.ok, true)
  assert.equal(result.status, 'installed')
  assert.equal(result.relaunched, true)
})

test('patch broker forwards the friendly installer error', async (t) => {
  const installerPath = await fixture(
    t,
    [
      "process.stdout.write(JSON.stringify({ ok: false, error: { message: '无法关闭哔哩哔哩客户端。' } }) + '\\n')",
      'process.exitCode = 1',
    ].join('\n'),
  )
  await assert.rejects(
    applyBetterBilibiliPatch({ installerPath, nodePath: process.execPath }),
    (error) =>
      error instanceof BridgeError &&
      error.code === 'PATCH_INSTALL_FAILED' &&
      error.status === 500 &&
      error.message === '无法关闭哔哩哔哩客户端。',
  )
})

test('patch broker converts a missing Node runtime into a useful error', async (t) => {
  const installerPath = await fixture(t, '')
  await assert.rejects(
    applyBetterBilibiliPatch({
      installerPath,
      nodePath: path.join(path.dirname(installerPath), 'does-not-exist-node.exe'),
    }),
    (error) =>
      error instanceof BridgeError &&
      error.code === 'PATCH_INSTALL_FAILED' &&
      error.message.includes('找不到 Node.js'),
  )
})
