import assert from 'node:assert/strict'
import test from 'node:test'

import { hasDeliveryEvidence } from '../lib/downkyi.js'

const url = 'https://www.bilibili.com/video/BV1EHmUzuEGx'

test('recognizes the exact URL logged by DownKyi after accepting input', () => {
  const line = `2026/12/17  16:36:56   [11]   DEBUG   PageVideoDetail  InputText: ${url}\r\n`
  assert.equal(hasDeliveryEvidence(line, url), true)
})

test('does not mistake an old log, a prefix, or unrelated text for delivery', () => {
  assert.equal(hasDeliveryEvidence(`PageVideoDetail  InputText: ${url}extra`, url), false)
  assert.equal(hasDeliveryEvidence(`PageVideoDetail  InputText: ${url}/?p=2`, url), false)
  assert.equal(hasDeliveryEvidence(`AriaServer redirect: ${url}`, url), false)
})

test('only checks the newly appended page input line', () => {
  const older = `PageVideoDetail  InputText: ${url}\r\n`
  assert.equal(hasDeliveryEvidence(older, url), true)
  assert.equal(hasDeliveryEvidence('', url), false)
  assert.equal(hasDeliveryEvidence(older, `${url}/?p=2`), false)
})

test('rejects missing values', () => {
  assert.equal(hasDeliveryEvidence(null, url), false)
  assert.equal(hasDeliveryEvidence(`InputText: ${url}`, ''), false)
})
