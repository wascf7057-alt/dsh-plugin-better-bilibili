import assert from 'node:assert/strict'
import test from 'node:test'

import {
  RENDERER_MARKER,
  applyRendererPatch,
  describeRendererPatch,
  hasRendererPatch,
} from '../src/renderer-patch.mjs'

const menuVariants = [
  `this.configStore.localUrl||(i+='<li data-action="copyLink">复制视频地址（精准空降）</li>'),r.X.trident.alike||`,
  'this.configStore.localUrl||(s+=`<li data-action="copyLink" data-i18n="copyVideoUrlAtCurrentTime">${this.i18n.t("copyVideoUrlAtCurrentTime","复制视频地址（精准空降）")}</li>`),r.X.trident.alike||',
]
const switchNeedle =
  `case"copyLink":this.copyLink(),this.track.e("copyLink_contextmenu");break;case"color":`
const methodNeedle = 'copyLink(){const url="fixture"}'
const padding = '/*fixture*/' + 'x'.repeat(1_000_100)

function makeSource(menuNeedle) {
  return [padding, menuNeedle, switchNeedle, methodNeedle].join(';')
}

test('patches both observed renderer menu variants', () => {
  for (const menuNeedle of menuVariants) {
    const original = makeSource(menuNeedle)
    assert.equal(hasRendererPatch(original), false)
    const patched = applyRendererPatch(original)
    assert.equal(hasRendererPatch(patched), true)
    assert.equal(patched.includes(RENDERER_MARKER), true)
    assert.equal(patched.includes('下载（更好的B站）'), true)
    assert.equal(patched.includes('case"betterBilibili":this.betterBilibiliDownload();break;'), true)
    assert.deepEqual(describeRendererPatch(patched), {
      marker: true,
      menuLabel: true,
      clickHandler: true,
      downloadMethod: true,
    })
  }
})

test('is idempotent only when explicitly allowed', () => {
  const patched = applyRendererPatch(makeSource(menuVariants[0]))
  assert.throws(() => applyRendererPatch(patched), /已经包含/)
  assert.equal(applyRendererPatch(patched, { allowAlreadyPatched: true }), patched)
})

test('rejects unexpected or incomplete renderer bundles', () => {
  assert.throws(() => applyRendererPatch('tiny'), /长度异常/)
  assert.throws(() => applyRendererPatch(padding), /找不到补丁位置/)
})
