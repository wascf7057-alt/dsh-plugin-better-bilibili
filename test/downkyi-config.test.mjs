import assert from 'node:assert/strict'
import test from 'node:test'

import { DEFAULT_PARSE_SCOPE, validateBasic } from '../lib/downkyi.js'

// DownKyi.Core.Settings.AllowStatus: None = 0, No = 1, Yes = 2.
const enabled = {
  Basic: {
    IsListenClipboard: 2,
    IsAutoParseVideo: 2,
    ParseScope: 2,
    IsAutoDownloadAll: 2,
  },
}

test('canonical bridge settings pass validation', () => {
  assert.deepEqual(validateBasic(enabled), [])
  assert.equal(DEFAULT_PARSE_SCOPE, 2, 'new setups must only parse the selected item')
})

test('only the selected-item parse scope is allowed', () => {
  for (const scope of [0, 1, 3, 4, 5, null, undefined]) {
    const data = { Basic: { ...enabled.Basic, ParseScope: scope } }
    assert.ok(validateBasic(data).length > 0, `ParseScope=${scope} must not trigger a broader parse`)
  }
})

test('"No" (1) is not mistaken for "Yes" (2)', () => {
  for (const key of ['IsListenClipboard', 'IsAutoParseVideo', 'IsAutoDownloadAll']) {
    const data = { Basic: { ...enabled.Basic, [key]: 1 } }
    assert.ok(validateBasic(data).length > 0, `${key}=1 must be rejected`)
  }
})

test('all required settings are reported when absent', () => {
  const issues = validateBasic({
    Basic: { IsListenClipboard: 2, IsAutoParseVideo: 2, ParseScope: 1, IsAutoDownloadAll: 1 },
  })
  assert.equal(issues.length, 2, issues.join('、'))
})

test('malformed settings never throw', () => {
  assert.ok(validateBasic(null).length > 0)
  assert.ok(validateBasic({}).length > 0)
  assert.ok(validateBasic([]).length > 0)
})
