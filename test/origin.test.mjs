import test from 'node:test'
import assert from 'node:assert/strict'
import { isTrustedSameOriginRequest } from '../index.js'

const base = { host: '127.0.0.1:60833', 'x-dsh-bilibili-downkyi': '1' }

test('accepts the desktop client request when Origin/Sec-Fetch-Site are omitted', () => {
  assert.equal(isTrustedSameOriginRequest(base), true)
})

test('accepts a loopback same-origin browser request', () => {
  assert.equal(isTrustedSameOriginRequest({
    ...base,
    origin: 'http://127.0.0.1:60833',
    'sec-fetch-site': 'same-origin',
  }), true)
})

test('rejects a non-loopback Host header (DNS rebinding)', () => {
  assert.equal(isTrustedSameOriginRequest({ ...base, host: 'attacker.example:60833' }), false)
})

test('rejects a cross-origin Origin header', () => {
  assert.equal(isTrustedSameOriginRequest({ ...base, origin: 'https://attacker.example' }), false)
  assert.equal(isTrustedSameOriginRequest({ ...base, origin: 'http://localhost:60833' }), false)
})

test('rejects Sec-Fetch-Site values other than same-origin', () => {
  assert.equal(isTrustedSameOriginRequest({ ...base, 'sec-fetch-site': 'cross-site' }), false)
  assert.equal(isTrustedSameOriginRequest({ ...base, 'sec-fetch-site': 'same-site' }), false)
})

test('rejects requests without the plugin marker header', () => {
  assert.equal(isTrustedSameOriginRequest({ host: '127.0.0.1:60833' }), false)
  assert.equal(isTrustedSameOriginRequest({ ...base, 'x-dsh-bilibili-downkyi': 'yes' }), false)
})
