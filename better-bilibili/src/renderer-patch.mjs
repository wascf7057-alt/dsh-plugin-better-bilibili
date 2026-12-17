// The renderer bundled in app.asar and the live copy in Bilibili's resource
// cache are not always the same build. Support both shapes we have observed.
const COPY_LINK_MENU_VARIANTS = [
  {
    label: '复制链接菜单项（旧版）',
    needle:
      `this.configStore.localUrl||(i+='<li data-action="copyLink">复制视频地址（精准空降）</li>'),r.X.trident.alike||`,
    patch:
      `this.configStore.localUrl||(i+='<li data-action="copyLink">复制视频地址（精准空降）</li>',i+='<li data-action="betterBilibili">下载（更好的B站）</li>'),r.X.trident.alike||`,
  },
  {
    label: '复制链接菜单项（带 i18n 的新版）',
    needle:
      'this.configStore.localUrl||(s+=`<li data-action="copyLink" data-i18n="copyVideoUrlAtCurrentTime">${this.i18n.t("copyVideoUrlAtCurrentTime","复制视频地址（精准空降）")}</li>`),r.X.trident.alike||',
    patch:
      'this.configStore.localUrl||(s+=`<li data-action="copyLink" data-i18n="copyVideoUrlAtCurrentTime">${this.i18n.t("copyVideoUrlAtCurrentTime","复制视频地址（精准空降）")}</li>`,s+=`<li data-action="betterBilibili">下载（更好的B站）</li>`),r.X.trident.alike||',
  },
]

const COPY_LINK_SWITCH_NEEDLE =
  `case"copyLink":this.copyLink(),this.track.e("copyLink_contextmenu");break;case"color":`

const COPY_LINK_SWITCH_PATCH =
  `case"copyLink":this.copyLink(),this.track.e("copyLink_contextmenu");break;case"betterBilibili":this.betterBilibiliDownload();break;case"color":`

const COPY_LINK_METHOD_NEEDLE = `copyLink(){`

const DOWNLOAD_METHOD = `betterBilibiliDownload(){
const api=window.biliBetterBilibili;
const toast=(title,duration)=>this.tooltipStore.create({name:"betterBilibili",title,duration});
if(!api||typeof api.download!=="function"){toast("更好的B站补丁未加载，请重启客户端",3e3);return}
let time=this.portStore.getCurrentTime().toFixed(1);
let aid=this.configStore.aid;
let bvid=this.configStore.bvid;
let part=this.configStore.p;
this.patchAdvStore.hasValidAdv&&(aid=this.patchAdvStore.state.mainInfo.aid,bvid="",time=this.configStore.aid===aid?this.mediaStore.video.currentTime.toFixed(1):"0");
const base="https://www.bilibili.com/video/"+(bvid||("av"+aid));
const params=new URLSearchParams();
params.set("t",time);
if(Number(part)>1)params.set("p",String(part));
const link=base+"?"+params.toString();
toast("正在复制链接并交给下载姬…",12e3);
api.download(link).then(result=>{
const title=result&&result.message?result.message:(result&&result.ok?"已交给下载姬":"提交失败，请重试");
toast(title,result&&result.ok?3e3:5e3)
}).catch(()=>toast("提交失败，请查看下载姬",4e3))
}`

function replaceOnce(source, needle, replacement, label) {
  const first = source.indexOf(needle)
  if (first === -1) throw new Error(`找不到补丁位置：${label}`)
  if (source.indexOf(needle, first + needle.length) !== -1) {
    throw new Error(`补丁位置不唯一：${label}`)
  }
  return source.slice(0, first) + replacement + source.slice(first + needle.length)
}

export const RENDERER_MARKER = 'betterBilibiliDownload(){'

export function hasRendererPatch(source) {
  return source.includes(RENDERER_MARKER)
}

/**
 * Patch the current Bilibili desktop renderer bundle.
 *
 * @param {string} source Original minified render/assets/lib/core.js text.
 * @param {{allowAlreadyPatched?: boolean}} options
 */
export function applyRendererPatch(source, { allowAlreadyPatched = false } = {}) {
  if (typeof source !== 'string' || source.length < 1_000_000) {
    throw new Error('B站渲染器脚本长度异常，已取消修改。')
  }
  if (hasRendererPatch(source)) {
    if (allowAlreadyPatched) return source
    throw new Error('B站渲染器已经包含「更好的B站」补丁。')
  }

  const menuVariant = COPY_LINK_MENU_VARIANTS.find((variant) => {
    const first = source.indexOf(variant.needle)
    return first !== -1 && source.indexOf(variant.needle, first + variant.needle.length) === -1
  })
  if (!menuVariant) throw new Error('找不到补丁位置：复制链接菜单项')
  let patched = replaceOnce(
    source,
    menuVariant.needle,
    menuVariant.patch,
    menuVariant.label,
  )
  patched = replaceOnce(
    patched,
    COPY_LINK_SWITCH_NEEDLE,
    COPY_LINK_SWITCH_PATCH,
    '右键菜单事件',
  )
  patched = replaceOnce(
    patched,
    COPY_LINK_METHOD_NEEDLE,
    `${DOWNLOAD_METHOD}\n${COPY_LINK_METHOD_NEEDLE}`,
    '播放器右键方法',
  )
  return patched
}

export function describeRendererPatch(source) {
  return {
    marker: hasRendererPatch(source),
    menuLabel: source.includes('<li data-action="betterBilibili">下载（更好的B站）</li>'),
    clickHandler: source.includes('case"betterBilibili":this.betterBilibiliDownload();break;'),
    downloadMethod: source.includes(RENDERER_MARKER),
  }
}
