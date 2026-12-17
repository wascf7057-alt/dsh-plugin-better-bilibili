import assert from 'node:assert/strict'
import test from 'node:test'

import { DEFAULT_PARSE_SCOPE, isAutoDownloadEnabled, validateBasic } from '../lib/downkyi.js'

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
  for (const key of ['IsListenClipboard', 'IsAutoParseVideo']) {
    const data = { Basic: { ...enabled.Basic, [key]: 1 } }
    assert.ok(validateBasic(data).length > 0, `${key}=1 must be rejected`)
  }
})

test("auto-download remains the user's choice", () => {
  for (const value of [0, 1, 2, undefined]) {
    const data = { Basic: { ...enabled.Basic, IsAutoDownloadAll: value } }
    assert.deepEqual(validateBasic(data), [], `IsAutoDownloadAll=${value} must not be overwritten`)
  }
  assert.equal(isAutoDownloadEnabled(enabled), true)
  assert.equal(isAutoDownloadEnabled({ Basic: { IsAutoDownloadAll: 1 } }), false)
  assert.equal(isAutoDownloadEnabled({}), false)
})

test('all required settings are reported when absent', () => {
  const issues = validateBasic({
    Basic: { IsListenClipboard: 2, IsAutoParseVideo: 2, ParseScope: 1, IsAutoDownloadAll: 1 },
  })
  assert.deepEqual(issues, ['仅解析当前选中视频'])
})

test('malformed settings never throw', () => {
  assert.ok(validateBasic(null).length > 0)
  assert.ok(validateBasic({}).length > 0)
  assert.ok(validateBasic([]).length > 0)
})
