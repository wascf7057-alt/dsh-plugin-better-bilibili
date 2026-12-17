window.__ModuleLoader__.load({
  id: '@local/bilibili-downkyi',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const NS = 'bilibili-downkyi'
    const STATUS_PATH = '/bilibili-downkyi/api/status'
    const DOWNLOAD_PATH = '/bilibili-downkyi/api/download'
    const PATCH_PATH = '/bilibili-downkyi/api/patch'

    const messages = {
      zh: {
        trigger: '更好的B站',
        eyebrow: 'BETTER BILIBILI',
        title: '更好的B站',
        subtitle: 'B 站自动补丁 · 把当前视频交给下载姬。',
        patchSubtitle: '一键安装或更新 B站客户端补丁。',
        patchIntro: 'B站客户端补丁',
        patchKeepOpen: '安装时会自动处理正在运行的 B站客户端：先关闭，更新后再重新打开。',
        patchRunning: '正在安装或更新补丁，请稍候…',
        patchChecking: '正在检查客户端补丁…',
        patchReady: '补丁已就绪',
        patchFailed: '补丁安装未完成',
        patchInstalled: '补丁安装完成。',
        patchRelaunchedDetail: 'B站客户端已重新打开。打开视频播放页，右键即可下载。',
        patchNextOpenDetail: '下次打开 B站客户端，在视频播放页右键即可下载。',
        patchUpToDate: 'B站客户端补丁已是最新。',
        patchUpToDateDetail: '打开 B站客户端，在视频播放页右键即可下载。',
        patchRecheck: '再次检查并安装',
        patchRetry: '重试安装',
        patchManual: '手动提交视频链接',
        patchFootnote: '只会更新客户端补丁，不会修改你的视频数据。',
        patchTimeout: '等待补丁安装结果超时，可以再次点击检查。',
        patchNetworkError: '无法连接到「更好的B站」插件，请确认插件已启用后重试。',
        close: '关闭下载菜单',
        inputLabel: 'B 站链接',
        paste: '粘贴',
        pasting: '读取中…',
        placeholder: '粘贴视频、番剧或课程链接\n也可以输入 BV 号或 av 号',
        submit: '下载当前视频',
        submitParseOnly: '交给下载姬解析',
        submitting: '正在交给下载姬…',
        statusChecking: '正在确认下载姬状态…',
        statusUnavailable: '暂时无法读取下载姬状态',
        statusMissing: '未找到下载姬，请确认安装位置',
        statusProcessError: '无法检查下载姬的运行状态',
        statusRunning: '下载姬正在运行，可以接收链接',
        statusRunningNeedsSetup: '下载姬正在运行，但自动发送设置未完成',
        statusStopped: '下载姬未运行，提交时会自动启动',
        refreshStatus: '刷新状态',
        successLaunched: '已启动下载姬，并交给它解析当前视频。',
        successSent: '已把当前视频交给下载姬。',
        successParseOnly: '已把当前视频交给下载姬解析。',
        successHint: '已按下载姬当前设置自动下载当前视频；合集或分P里的其他视频，由你在下载姬中决定。',
        successParseOnlyHint: '你已关闭「解析后自动下载已解析视频」，请在下载姬中手动开始下载；合集里的其他视频仍由你决定。',
        footnote: '提交时会临时使用系统剪贴板通知下载姬。',
        clipboardEmpty: '剪贴板里没有可用的文字。',
        pasteFailed: '无法读取剪贴板，请点击输入框后按 Ctrl+V 粘贴。',
        emptyInput: '请先粘贴一条 B 站链接。',
        networkError: '无法连接到「更好的B站」插件，请确认插件已启用后重试。',
        timeout: '等待下载姬响应超时，请查看下载姬状态后再试。',
        submitFailed: '提交失败，请稍后重试。',
        errInvalidUrl: '没有识别到支持的 B 站视频、番剧或课程链接。',
        errBusy: '正在提交上一条链接，请稍候再试。',
        errNotFound: '没有找到下载姬，请确认它仍安装在原来的位置。',
        errManual: '下载姬正在运行，但自动发送设置未完成。请先退出下载姬，再点一次此菜单自动补全。',
        errSettings: '下载姬的设置文件无法读取或写入，请打开下载姬检查后重试。',
        errTimeout: '下载姬没有及时准备好，请稍等片刻后重试。',
        errLaunch: '无法启动下载姬，请确认它可以正常运行。',
        errClipboard: '无法把链接写入系统剪贴板，请重试。',
        errShortLink: '短链接解析失败，请检查网络或粘贴完整链接。',
        errStatusCheck: '暂时无法检查下载姬的运行状态。',
        errGeneric: '提交失败，请稍后重试。',
      },
      en: {
        trigger: 'Better Bilibili',
        eyebrow: 'BETTER BILIBILI',
        title: 'Better Bilibili',
        subtitle: 'An autopatch for the Bilibili desktop app · send this video to DownKyi.',
        patchSubtitle: 'Install or update the Bilibili desktop patch in one click.',
        patchIntro: 'Bilibili desktop patch',
        patchKeepOpen: 'If Bilibili is running, it is closed for the update and reopened when the patch is ready.',
        patchRunning: 'Installing or updating the patch…',
        patchChecking: 'Checking the desktop patch…',
        patchReady: 'Patch ready',
        patchFailed: 'Patch installation incomplete',
        patchInstalled: 'The patch is installed.',
        patchRelaunchedDetail: 'Bilibili was reopened. Right-click a video on its player page to download it.',
        patchNextOpenDetail: 'Open Bilibili and right-click a video on its player page to download it.',
        patchUpToDate: 'The Bilibili desktop patch is already up to date.',
        patchUpToDateDetail: 'Open Bilibili and right-click a video on its player page to download it.',
        patchRecheck: 'Check and install again',
        patchRetry: 'Retry installation',
        patchManual: 'Send a video link manually',
        patchFootnote: 'Only the desktop patch is updated. Your video data is not changed.',
        patchTimeout: 'Timed out waiting for the patch result. Check again in a moment.',
        patchNetworkError: 'Unable to reach the Better Bilibili plugin. Make sure it is enabled and try again.',
        close: 'Close download menu',
        inputLabel: 'Bilibili link',
        paste: 'Paste',
        pasting: 'Reading…',
        placeholder: 'Paste a video, series, or course link\nYou can also enter a BV or av id',
        submit: 'Download this video',
        submitParseOnly: 'Send to DownKyi for parsing',
        submitting: 'Sending to DownKyi…',
        statusChecking: 'Checking DownKyi…',
        statusUnavailable: 'Unable to read DownKyi status',
        statusMissing: 'DownKyi was not found at its install location',
        statusProcessError: 'Unable to check whether DownKyi is running',
        statusRunning: 'DownKyi is running and ready for a link',
        statusRunningNeedsSetup: 'DownKyi is running, but its automatic handoff settings are incomplete',
        statusStopped: 'DownKyi is not running — it will start when you submit',
        refreshStatus: 'Refresh status',
        successLaunched: 'DownKyi was started and is parsing this video.',
        successSent: 'This video was handed to DownKyi.',
        successParseOnly: 'This video was handed to DownKyi for parsing.',
        successHint: 'DownKyi is set to download this video automatically. Choose any other videos in the collection yourself in DownKyi.',
        successParseOnlyHint: 'Auto-download is turned off in DownKyi. Start the download there yourself; any other videos in the collection remain your choice.',
        footnote: 'Submission briefly uses the system clipboard to notify DownKyi.',
        clipboardEmpty: 'There is no usable text on the clipboard.',
        pasteFailed: "Couldn't read the clipboard. Click the field and press Ctrl+V.",
        emptyInput: 'Paste a Bilibili link first.',
        networkError: 'Unable to reach the Better Bilibili plugin. Make sure it is enabled and try again.',
        timeout: 'DownKyi took too long to respond. Check its status and try again.',
        submitFailed: 'Submission failed. Please try again.',
        errInvalidUrl: "That doesn't look like a supported Bilibili video, series, or course link.",
        errBusy: 'Another link is being submitted. Please wait a moment.',
        errNotFound: "DownKyi wasn't found. Check that it is still installed in the same place.",
        errManual: 'DownKyi is running with incomplete automatic handoff settings. Quit DownKyi, then click this menu item again.',
        errSettings: "DownKyi's settings file could not be read or written. Open DownKyi, check it, and try again.",
        errTimeout: 'DownKyi did not become ready in time. Wait a moment and try again.',
        errLaunch: "DownKyi couldn't be started. Check that it runs normally.",
        errClipboard: "The link couldn't be written to the system clipboard. Please try again.",
        errShortLink: "The short link couldn't be resolved. Check your network or paste the full link.",
        errStatusCheck: 'Unable to check whether DownKyi is running right now.',
        errGeneric: 'Submission failed. Please try again.',
      },
    }

    const ERROR_KEYS = {
      INVALID_URL: 'errInvalidUrl',
      BUSY: 'errBusy',
      DOWNKYI_NOT_FOUND: 'errNotFound',
      SETTINGS_NEED_MANUAL: 'errManual',
      SETTINGS_INVALID: 'errSettings',
      SETTINGS_MISSING: 'errSettings',
      SETTINGS_READ_FAILED: 'errSettings',
      SETTINGS_WRITE_FAILED: 'errSettings',
      SETTINGS_BACKUP_FAILED: 'errSettings',
      WINDOW_TIMEOUT: 'errTimeout',
      LAUNCH_FAILED: 'errLaunch',
      CLIPBOARD_FAILED: 'errClipboard',
      CLIPBOARD_TIMEOUT: 'errClipboard',
      SHORT_LINK_TIMEOUT: 'errShortLink',
      SHORT_LINK_UNREACHABLE: 'errShortLink',
      SHORT_LINK_INVALID: 'errShortLink',
      SHORT_LINK_UNSUPPORTED: 'errShortLink',
      SHORT_LINK_UNRESOLVED: 'errShortLink',
      SHORT_LINK_LOOP: 'errShortLink',
      PROCESS_CHECK_FAILED: 'errStatusCheck',
      PROCESS_CHECK_TIMEOUT: 'errStatusCheck',
      INTERNAL_ERROR: 'errGeneric',
      UNSUPPORTED_PLATFORM: 'errGeneric',
    }

    const CSS = `
.bdk-root {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  padding: 0 var(--dsh-sidebar-inline-padding, 8px);
  margin-bottom: 2px;
  box-sizing: border-box;
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
}
.bdk-root--rail {
  width: auto;
  flex: none;
  padding: 0;
  justify-content: center;
}
.bdk-trigger {
  appearance: none;
  -webkit-appearance: none;
  display: flex;
  align-items: center;
  gap: var(--dsh-sidebar-label-gap, 6px);
  width: 100%;
  height: 42px;
  padding: 0 calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 3px));
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2329);
  font: 500 14px/22px var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
  text-align: left;
  cursor: pointer;
  transition: background-color .16s ease, transform .16s ease;
}
.bdk-trigger:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, .1));
}
.bdk-trigger:active {
  transform: scale(.985);
}
.bdk-trigger:focus-visible {
  outline: 2px solid #00AEEC;
  outline-offset: 2px;
}
.bdk-trigger--rail {
  width: 36px;
  height: 36px;
  padding: 0;
  justify-content: center;
  gap: 0;
}
.bdk-trigger__glyph {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex: none;
}
.bdk-trigger__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bdk-trigger__spark {
  width: 6px;
  height: 6px;
  flex: none;
  margin-right: 2px;
  border-radius: 50%;
  background: linear-gradient(135deg, #FB7299, #00AEEC);
  opacity: .8;
}
.bdk-backdrop {
  position: fixed;
  inset: 0;
  z-index: 7000;
  background: var(--dsw-alias-bg-mask-1, rgba(9, 18, 32, .34));
  animation: bdk-fade-in .16s ease-out;
}
.bdk-panel {
  position: fixed;
  z-index: 7001;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  max-height: calc(100vh - 24px);
  color: var(--dsw-alias-label-primary, #1f2329);
  background-color: var(--dsw-alias-bg-layer-2, #f7f9fc);
  border: 1px solid var(--dsw-alias-border-l3, rgba(15, 23, 42, .14));
  border-radius: var(--dsw-radius-xl, 20px);
  box-shadow: 0 24px 64px rgba(5, 20, 42, .26), 0 4px 16px rgba(5, 20, 42, .12);
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
  text-align: left;
  transform-origin: bottom left;
  animation: bdk-panel-in .22s cubic-bezier(.2, .8, .2, 1);
}
.bdk-accent {
  flex: none;
  height: 4px;
  background: linear-gradient(90deg, #FB7299 0%, #FF9AB9 30%, #25B9E8 70%, #00AEEC 100%);
}
.bdk-hero {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex: none;
  padding: 19px 20px 13px 22px;
  background:
    radial-gradient(110% 140% at 100% 0%, rgba(0, 174, 236, .13), transparent 55%),
    radial-gradient(100% 130% at 0% 0%, rgba(251, 114, 153, .14), transparent 55%);
}
.bdk-brandmark {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: 15px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, .16));
  background: linear-gradient(145deg, rgba(251, 114, 153, .17), rgba(0, 174, 236, .17));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .22);
}
.bdk-hero__copy {
  flex: 1 1 auto;
  min-width: 0;
  padding-top: 1px;
}
.bdk-eyebrow {
  margin: 0 0 1px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  font-size: 10px;
  line-height: 14px;
  font-weight: 700;
  letter-spacing: .14em;
  white-space: nowrap;
}
.bdk-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #1f2329);
  font-size: 22px;
  line-height: 29px;
  font-weight: 700;
  letter-spacing: .01em;
}
.bdk-subtitle {
  margin: 3px 0 0;
  color: var(--dsw-alias-label-secondary, #525b66);
  font-size: 13px;
  line-height: 19px;
}
.bdk-close {
  appearance: none;
  -webkit-appearance: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  margin: 1px -3px 0 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #525b66);
  cursor: pointer;
  transition: background-color .16s ease, color .16s ease;
}
.bdk-close:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, .1));
  color: var(--dsw-alias-label-primary, #1f2329);
}
.bdk-close:focus-visible {
  outline: 2px solid #00AEEC;
  outline-offset: 1px;
}
.bdk-body {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: 2px 22px 19px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.bdk-status {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  box-sizing: border-box;
  padding: 9px 10px 9px 12px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127, 127, 127, .12));
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, rgba(127, 127, 127, .06));
  color: var(--dsw-alias-label-secondary, #525b66);
  font-size: 13px;
  line-height: 20px;
}
.bdk-status__text {
  flex: 1 1 auto;
  min-width: 0;
}
.bdk-dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
  background: var(--dsw-alias-label-tertiary, #87909b);
}
.bdk-dot--running {
  background: var(--dsw-alias-state-success-primary, #27a769);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-success-primary, #27a769) 17%, transparent);
}
.bdk-dot--warn {
  background: var(--dsw-alias-state-warn-primary, #ee9d12);
}
.bdk-dot--error {
  background: var(--dsw-alias-state-error-primary, #e5484d);
}
.bdk-dot--idle {
  background: #00A6DF;
  box-shadow: 0 0 0 3px rgba(0, 174, 236, .14);
}
.bdk-status__spinner {
  width: 14px;
  height: 14px;
  flex: none;
  box-sizing: border-box;
  border: 2px solid color-mix(in srgb, var(--dsw-alias-label-tertiary, #87909b) 35%, transparent);
  border-top-color: var(--dsw-alias-label-secondary, #525b66);
  border-radius: 50%;
  animation: bdk-spin .8s linear infinite;
}
.bdk-refresh {
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  padding: 3px 7px;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  font: 500 12px/18px var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color .16s ease, color .16s ease;
}
.bdk-refresh:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, .1));
  color: var(--dsw-alias-label-primary, #1f2329);
}
.bdk-refresh:focus-visible {
  outline: 2px solid #00AEEC;
  outline-offset: 1px;
}
.bdk-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bdk-labelrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 24px;
}
.bdk-label {
  color: var(--dsw-alias-label-primary, #1f2329);
  font-size: 13px;
  line-height: 20px;
  font-weight: 600;
}
.bdk-linkbtn {
  appearance: none;
  -webkit-appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  margin-right: -4px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #0073B0;
  font: 600 12px/18px var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
  cursor: pointer;
  transition: background-color .16s ease;
}
.bdk-linkbtn:hover:not(:disabled) {
  background: rgba(0, 174, 236, .11);
}
.bdk-linkbtn:disabled {
  opacity: .55;
  cursor: default;
}
.bdk-linkbtn:focus-visible {
  outline: 2px solid #00AEEC;
  outline-offset: 1px;
}
body[data-ds-dark-theme] .bdk-linkbtn {
  color: #58CFF4;
}
.bdk-textarea {
  display: block;
  width: 100%;
  min-height: 92px;
  box-sizing: border-box;
  resize: vertical;
  padding: 11px 12px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(15, 23, 42, .15));
  border-radius: var(--dsw-radius-md, 12px);
  background-color: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #1f2329);
  font: 400 14px/22px var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
  outline: none;
  transition: border-color .16s ease, box-shadow .16s ease;
}
.bdk-textarea::placeholder {
  color: var(--dsw-alias-label-tertiary, #87909b);
  opacity: .9;
}
.bdk-textarea:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l4, rgba(15, 23, 42, .22));
}
.bdk-textarea:focus {
  border-color: #00A9E5;
  box-shadow: 0 0 0 3px rgba(0, 174, 236, .15);
}
.bdk-textarea:disabled {
  opacity: .72;
  cursor: default;
}
.bdk-submit {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 46px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--dsw-radius-md, 12px);
  background: linear-gradient(135deg, #0A6EAF 0%, #075A96 100%);
  color: #ffffff;
  font: 600 15px/22px var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
  cursor: pointer;
  box-shadow: 0 5px 14px rgba(7, 90, 150, .24), inset 0 1px 0 rgba(255, 255, 255, .17);
  transition: transform .16s ease, filter .16s ease, box-shadow .16s ease;
}
.bdk-submit:hover:not(:disabled) {
  filter: brightness(1.07);
  transform: translateY(-1px);
  box-shadow: 0 7px 18px rgba(7, 90, 150, .29), inset 0 1px 0 rgba(255, 255, 255, .17);
}
.bdk-submit:active:not(:disabled) {
  filter: brightness(.98);
  transform: translateY(0);
}
.bdk-submit:disabled {
  opacity: .69;
  cursor: default;
  box-shadow: none;
}
.bdk-submit:focus-visible {
  outline: 2px solid #FB7299;
  outline-offset: 2px;
}
.bdk-submit__spinner {
  width: 16px;
  height: 16px;
  box-sizing: border-box;
  flex: none;
  border: 2px solid rgba(255, 255, 255, .36);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: bdk-spin .72s linear infinite;
}
.bdk-result {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-md, 12px);
  border: 1px solid transparent;
  color: var(--dsw-alias-label-primary, #1f2329);
  font-size: 13px;
  line-height: 20px;
  animation: bdk-rise-in .18s ease-out;
}
.bdk-result--success {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #27a769) 10%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #27a769) 28%, transparent);
}
.bdk-result--error {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 9%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 29%, transparent);
}
.bdk-result__icon {
  flex: none;
  margin-top: 2px;
}
.bdk-result__copy {
  flex: 1 1 auto;
  min-width: 0;
}
.bdk-result__title {
  font-weight: 600;
}
.bdk-result__detail {
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary, #525b66);
  font-size: 12px;
  line-height: 18px;
}
.bdk-foot {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: -1px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  font-size: 12px;
  line-height: 18px;
}
.bdk-foot svg {
  flex: none;
  margin-top: 2px;
  opacity: .86;
}
.bdk-patch-card {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 12px 14px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127, 127, 127, .12));
  border-radius: var(--dsw-radius-md, 12px);
  background:
    radial-gradient(120% 160% at 100% 0%, rgba(251, 114, 153, .10), transparent 62%),
    radial-gradient(120% 160% at 0% 100%, rgba(0, 174, 236, .10), transparent 62%),
    var(--dsw-alias-bg-layer-1, rgba(127, 127, 127, .06));
}
.bdk-patch-card__title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #1f2329);
  font-size: 14px;
  line-height: 21px;
  font-weight: 600;
}
.bdk-patch-card__text {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #525b66);
  font-size: 13px;
  line-height: 20px;
}
.bdk-patch-actions {
  display: flex;
  justify-content: flex-start;
  margin-top: -4px;
}
.bdk-patch-actions .bdk-linkbtn {
  margin-right: 0;
}
.bdk-patch-panel:focus {
  outline: none;
}
@keyframes bdk-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes bdk-panel-in {
  from { opacity: 0; transform: translate3d(-8px, 6px, 0) scale(.975); }
  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes bdk-rise-in {
  from { opacity: 0; transform: translateY(3px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes bdk-spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .bdk-trigger, .bdk-close, .bdk-refresh, .bdk-linkbtn, .bdk-textarea, .bdk-submit {
    transition: none;
  }
  .bdk-backdrop, .bdk-panel, .bdk-result {
    animation: none;
  }
  .bdk-trigger:active, .bdk-submit:hover:not(:disabled) {
    transform: none;
  }
  .bdk-spinner, .bdk-status__spinner, .bdk-submit__spinner {
    animation-duration: 1.6s;
  }
}
`

    function LogoMark({ size = 22 }) {
      const rawId = React.useId()
      const gradientId = `bdk-logo-gradient-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 36 36',
          fill: 'none',
          'aria-hidden': true,
          focusable: 'false',
          style: { display: 'block', flex: 'none', overflow: 'visible' },
        },
        h(
          'defs',
          null,
          h(
            'linearGradient',
            {
              id: gradientId,
              x1: '7',
              y1: '4',
              x2: '29',
              y2: '32',
              gradientUnits: 'userSpaceOnUse',
            },
            h('stop', { stopColor: '#FB7299' }),
            h('stop', { offset: '0.52', stopColor: '#B46AE4' }),
            h('stop', { offset: '1', stopColor: '#00AEEC' }),
          ),
        ),
        h('path', {
          d: 'M18 5.5v15.2m0 0-5.7-5.7m5.7 5.7 5.7-5.7',
          stroke: `url(#${gradientId})`,
          strokeWidth: '3.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M7.5 23.2v2.3A4.5 4.5 0 0 0 12 30h12a4.5 4.5 0 0 0 4.5-4.5v-2.3',
          stroke: `url(#${gradientId})`,
          strokeWidth: '3.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: '29.5', cy: '6.5', r: '2.1', fill: '#FB7299' }),
        h('circle', { cx: '6', cy: '13.5', r: '1.2', fill: '#00AEEC', opacity: '0.9' }),
      )
    }

    function CloseIcon() {
      return h(
        'svg',
        {
          width: 18,
          height: 18,
          viewBox: '0 0 20 20',
          fill: 'none',
          'aria-hidden': true,
          focusable: 'false',
        },
        h('path', {
          d: 'm5 5 10 10M15 5 5 15',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
        }),
      )
    }

    function ClipboardIcon() {
      return h(
        'svg',
        {
          width: 14,
          height: 14,
          viewBox: '0 0 20 20',
          fill: 'none',
          'aria-hidden': true,
          focusable: 'false',
        },
        h('rect', {
          x: 4.2,
          y: 4.5,
          width: 11.6,
          height: 12,
          rx: 2.1,
          stroke: 'currentColor',
          strokeWidth: 1.5,
        }),
        h('path', {
          d: 'M7.2 4.5v-.8a1.3 1.3 0 0 1 1.3-1.3h3a1.3 1.3 0 0 1 1.3 1.3v.8M7.5 9h5M7.5 12h3.4',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
        }),
      )
    }

    function InfoIcon() {
      return h(
        'svg',
        {
          width: 13,
          height: 13,
          viewBox: '0 0 20 20',
          fill: 'none',
          'aria-hidden': true,
          focusable: 'false',
        },
        h('circle', { cx: 10, cy: 10, r: 7.3, stroke: 'currentColor', strokeWidth: 1.4 }),
        h('path', {
          d: 'M10 9v4.5',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
        h('circle', { cx: 10, cy: 6.4, r: 0.95, fill: 'currentColor' }),
      )
    }

    function CheckIcon() {
      return h(
        'svg',
        {
          width: 17,
          height: 17,
          viewBox: '0 0 20 20',
          fill: 'none',
          'aria-hidden': true,
          focusable: 'false',
        },
        h('circle', {
          cx: 10,
          cy: 10,
          r: 8,
          fill: 'var(--dsw-alias-state-success-primary, #27a769)',
          fillOpacity: 0.14,
        }),
        h('path', {
          d: 'm6 10.2 2.7 2.7L14.2 7.5',
          stroke: 'var(--dsw-alias-state-success-primary, #27a769)',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      )
    }

    function AlertIcon() {
      return h(
        'svg',
        {
          width: 17,
          height: 17,
          viewBox: '0 0 20 20',
          fill: 'none',
          'aria-hidden': true,
          focusable: 'false',
        },
        h('circle', {
          cx: 10,
          cy: 10,
          r: 8,
          fill: 'var(--dsw-alias-state-error-primary, #e5484d)',
          fillOpacity: 0.13,
        }),
        h('path', {
          d: 'M10 5.7v5',
          stroke: 'var(--dsw-alias-state-error-primary, #e5484d)',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
        }),
        h('circle', {
          cx: 10,
          cy: 13.8,
          r: 1,
          fill: 'var(--dsw-alias-state-error-primary, #e5484d)',
        }),
      )
    }

    function localizedServerError(t, payload) {
      const code = payload && payload.error && payload.error.code
      const key = code && ERROR_KEYS[code]
      if (key) return t(key)
      if (payload && payload.error && typeof payload.error.message === 'string') {
        return payload.error.message
      }
      return t('submitFailed')
    }

    function DownKyiDrawer({ anchor, t, triggerRef, onClose }) {
      const [viewport, setViewport] = useState(() => ({
        width: window.innerWidth,
        height: window.innerHeight,
      }))
      const [value, setValue] = useState('')
      const [submitting, setSubmitting] = useState(false)
      const [pasting, setPasting] = useState(false)
      const [feedback, setFeedback] = useState(null)
      const [status, setStatus] = useState({ state: 'loading' })
      const [refreshKey, setRefreshKey] = useState(0)
      const panelRef = useRef(null)
      const inputRef = useRef(null)
      const titleId = 'bdk-dialog-title'

      useEffect(() => {
        let alive = true
        const controller = new AbortController()
        setStatus({ state: 'loading' })
        fetch(STATUS_PATH, {
          method: 'GET',
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
          signal: controller.signal,
        })
          .then(async (response) => {
            let data = null
            try {
              data = await response.json()
            } catch {
              // Handled below as an unavailable response.
            }
            if (!alive) return
            if (response.ok && data && data.ok) setStatus({ state: 'ready', data })
            else setStatus({ state: 'error' })
          })
          .catch((error) => {
            if (!alive || error?.name === 'AbortError') return
            setStatus({ state: 'error' })
          })
        return () => {
          alive = false
          controller.abort()
        }
      }, [refreshKey])

      useEffect(() => {
        const onResize = () => {
          setViewport({ width: window.innerWidth, height: window.innerHeight })
        }
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [])

      useEffect(() => {
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        const focusFrame = window.requestAnimationFrame(() => {
          inputRef.current?.focus()
        })

        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onClose()
            return
          }
          if (event.key !== 'Tab') return
          const root = panelRef.current
          if (!root) return
          const focusable = Array.from(
            root.querySelectorAll(
              'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((node) => node.getClientRects().length > 0)
          if (focusable.length === 0) {
            event.preventDefault()
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          const active = document.activeElement
          if (event.shiftKey && (active === first || !root.contains(active))) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && (active === last || !root.contains(active))) {
            event.preventDefault()
            first.focus()
          }
        }

        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.cancelAnimationFrame(focusFrame)
          document.removeEventListener('keydown', onKeyDown, true)
          document.body.style.overflow = previousOverflow
          if (triggerRef && triggerRef.current) triggerRef.current.focus()
        }
      }, [onClose, triggerRef])

      const panelWidth = Math.min(420, Math.max(280, viewport.width - 32))
      const anchorRight = anchor ? anchor.right : 64
      const anchorBottom = anchor ? anchor.bottom : viewport.height - 20
      const left = Math.max(12, Math.min(anchorRight + 12, viewport.width - panelWidth - 16))
      const bottom = Math.max(12, Math.min(viewport.height - anchorBottom, viewport.height - 220))

      async function handlePaste() {
        if (pasting || submitting) return
        setPasting(true)
        try {
          const text = await navigator.clipboard.readText()
          if (!text || !text.trim()) {
            setFeedback({ kind: 'error', message: t('clipboardEmpty') })
            return
          }
          setValue(text.trim())
          setFeedback(null)
          inputRef.current?.focus()
        } catch {
          setFeedback({ kind: 'error', message: t('pasteFailed') })
        } finally {
          setPasting(false)
        }
      }

      async function handleSubmit(event) {
        event.preventDefault()
        if (submitting) return
        const raw = value.trim()
        if (!raw) {
          setFeedback({ kind: 'error', message: t('emptyInput') })
          inputRef.current?.focus()
          return
        }
        setSubmitting(true)
        setFeedback(null)
        const controller = new AbortController()
        const timer = window.setTimeout(() => controller.abort(), 75_000)
        try {
          const response = await fetch(DOWNLOAD_PATH, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              accept: 'application/json',
              'content-type': 'application/json',
              'x-dsh-bilibili-downkyi': '1',
            },
            body: JSON.stringify({ url: raw }),
            signal: controller.signal,
          })
          let data = null
          try {
            data = await response.json()
          } catch {
            data = null
          }
          if (response.ok && data && data.ok) {
            setValue('')
            const autoDownload = data.autoDownload === true
            setFeedback({
              kind: 'success',
              message: data.launched
                ? t('successLaunched')
                : t(autoDownload ? 'successSent' : 'successParseOnly'),
              detail: t(autoDownload ? 'successHint' : 'successParseOnlyHint'),
            })
            setRefreshKey((key) => key + 1)
          } else {
            setFeedback({ kind: 'error', message: localizedServerError(t, data) })
          }
        } catch (error) {
          setFeedback({
            kind: 'error',
            message: error?.name === 'AbortError' ? t('timeout') : t('networkError'),
          })
        } finally {
          window.clearTimeout(timer)
          setSubmitting(false)
        }
      }

      let statusText = t('statusChecking')
      let statusTone = 'loading'
      let statusTitle
      if (status.state === 'ready') {
        const info = status.data
        statusTitle = info.installDir
        if (!info.installed) {
          statusText = t('statusMissing')
          statusTone = 'error'
        } else if (info.processError) {
          statusText = t('statusProcessError')
          statusTone = 'warn'
          statusTitle = info.processError
        } else if (info.running && info.configReady) {
          statusText = t('statusRunning')
          statusTone = 'running'
        } else if (info.running) {
          statusText = t('statusRunningNeedsSetup')
          statusTone = 'warn'
        } else {
          statusText = t('statusStopped')
          statusTone = 'idle'
        }
      } else if (status.state === 'error') {
        statusText = t('statusUnavailable')
        statusTone = 'warn'
      }

      const dotClass =
        statusTone === 'running'
          ? 'bdk-dot bdk-dot--running'
          : statusTone === 'warn'
            ? 'bdk-dot bdk-dot--warn'
            : statusTone === 'error'
              ? 'bdk-dot bdk-dot--error'
              : statusTone === 'idle'
                ? 'bdk-dot bdk-dot--idle'
                : 'bdk-dot'

      const statusIcon =
        statusTone === 'loading'
          ? h('span', { className: 'bdk-status__spinner', 'aria-hidden': true })
          : h('span', { className: dotClass, 'aria-hidden': true })

      return ReactDOM.createPortal(
        h(
          React.Fragment,
          null,
          h('div', {
            className: 'bdk-backdrop',
            'aria-hidden': true,
            onMouseDown: (event) => {
              if (event.target === event.currentTarget) onClose()
            },
          }),
          h(
            'div',
            {
              ref: panelRef,
              className: 'bdk-panel',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': titleId,
              'aria-busy': submitting,
              style: {
                left: `${left}px`,
                bottom: `${bottom}px`,
                width: `${panelWidth}px`,
                maxHeight: `${Math.max(260, viewport.height - 24)}px`,
              },
              onMouseDown: (event) => event.stopPropagation(),
            },
            h('div', { className: 'bdk-accent', 'aria-hidden': true }),
            h(
              'div',
              { className: 'bdk-hero' },
              h('div', { className: 'bdk-brandmark' }, h(LogoMark, { size: 32 })),
              h(
                'div',
                { className: 'bdk-hero__copy' },
                h('p', { className: 'bdk-eyebrow' }, t('eyebrow')),
                h('h2', { id: titleId, className: 'bdk-title' }, t('title')),
                h('p', { className: 'bdk-subtitle' }, t('subtitle')),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'bdk-close',
                  'aria-label': t('close'),
                  title: t('close'),
                  onClick: onClose,
                },
                h(CloseIcon),
              ),
            ),
            h(
              'div',
              { className: 'bdk-body' },
              h(
                'div',
                { className: 'bdk-status', role: 'status', 'aria-live': 'polite', title: statusTitle },
                statusIcon,
                h('span', { className: 'bdk-status__text' }, statusText),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'bdk-refresh',
                    onClick: () => setRefreshKey((key) => key + 1),
                    disabled: status.state === 'loading',
                    title: t('refreshStatus'),
                  },
                  t('refreshStatus'),
                ),
              ),
              h(
                'form',
                { className: 'bdk-field', onSubmit: handleSubmit, noValidate: true },
                h(
                  'div',
                  { className: 'bdk-labelrow' },
                  h('label', { className: 'bdk-label', htmlFor: 'bdk-link-input' }, t('inputLabel')),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'bdk-linkbtn',
                      onClick: handlePaste,
                      disabled: pasting || submitting,
                    },
                    h(ClipboardIcon),
                    pasting ? t('pasting') : t('paste'),
                  ),
                ),
                h('textarea', {
                  id: 'bdk-link-input',
                  ref: inputRef,
                  className: 'bdk-textarea',
                  value,
                  placeholder: t('placeholder'),
                  rows: 3,
                  spellCheck: false,
                  autoCapitalize: 'off',
                  autoCorrect: 'off',
                  disabled: submitting,
                  'aria-invalid': feedback && feedback.kind === 'error' ? 'true' : undefined,
                  onChange: (event) => {
                    setValue(event.target.value)
                    if (feedback) setFeedback(null)
                  },
                  onKeyDown: (event) => {
                    if (
                      event.key === 'Enter' &&
                      !event.shiftKey &&
                      !event.nativeEvent?.isComposing &&
                      !submitting
                    ) {
                      event.preventDefault()
                      event.currentTarget.form?.requestSubmit()
                    }
                  },
                }),
                h(
                  'button',
                  {
                    type: 'submit',
                    className: 'bdk-submit',
                    disabled: submitting,
                    'aria-disabled': submitting ? 'true' : undefined,
                  },
                  submitting ? h('span', { className: 'bdk-submit__spinner', 'aria-hidden': true }) : null,
                  submitting
                    ? t('submitting')
                    : t(status.state === 'ready' && status.data?.autoDownload === false ? 'submitParseOnly' : 'submit'),
                ),
              ),
              feedback
                ? h(
                    'div',
                    {
                      className:
                        feedback.kind === 'success' ? 'bdk-result bdk-result--success' : 'bdk-result bdk-result--error',
                      role: feedback.kind === 'error' ? 'alert' : 'status',
                      'aria-live': feedback.kind === 'error' ? 'assertive' : 'polite',
                    },
                    h(
                      'span',
                      { className: 'bdk-result__icon', 'aria-hidden': true },
                      feedback.kind === 'success' ? h(CheckIcon) : h(AlertIcon),
                    ),
                    h(
                      'div',
                      { className: 'bdk-result__copy' },
                      h('div', { className: 'bdk-result__title' }, feedback.message),
                      feedback.detail
                        ? h('div', { className: 'bdk-result__detail' }, feedback.detail)
                        : null,
                    ),
                  )
                : null,
              h('div', { className: 'bdk-foot' }, h(InfoIcon), h('span', null, t('footnote'))),
            ),
          ),
        ),
        document.body,
      )
    }

    function PatchDialog({ anchor, t, triggerRef, onClose, onOpenManual }) {
      const [viewport, setViewport] = useState(() => ({
        width: window.innerWidth,
        height: window.innerHeight,
      }))
      const [phase, setPhase] = useState('loading')
      const [feedback, setFeedback] = useState(null)
      const [runKey, setRunKey] = useState(0)
      const panelRef = useRef(null)
      const titleId = 'bdk-patch-dialog-title'

      useEffect(() => {
        let alive = true
        const controller = new AbortController()
        const timeout = window.setTimeout(() => controller.abort(), 6 * 60 * 1000)
        setPhase('loading')
        setFeedback(null)
        fetch(PATCH_PATH, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            accept: 'application/json',
            'content-type': 'application/json',
            'x-dsh-bilibili-downkyi': '1',
          },
          body: '{}',
          signal: controller.signal,
        })
          .then(async (response) => {
            let data = null
            try {
              data = await response.json()
            } catch {
              data = null
            }
            if (!alive) return
            if (response.ok && data && data.ok) {
              setPhase('ready')
              if (data.status === 'up-to-date') {
                setFeedback({
                  kind: 'success',
                  message: t('patchUpToDate'),
                  detail: t('patchUpToDateDetail'),
                })
              } else {
                setFeedback({
                  kind: 'success',
                  message: t('patchInstalled'),
                  detail: data.relaunched ? t('patchRelaunchedDetail') : t('patchNextOpenDetail'),
                })
              }
            } else {
              setPhase('error')
              setFeedback({ kind: 'error', message: localizedServerError(t, data) })
            }
          })
          .catch((error) => {
            if (!alive) return
            setPhase('error')
            setFeedback({
              kind: 'error',
              message: error?.name === 'AbortError' ? t('patchTimeout') : t('patchNetworkError'),
            })
          })
          .finally(() => window.clearTimeout(timeout))
        return () => {
          alive = false
          window.clearTimeout(timeout)
          controller.abort()
        }
      }, [runKey])

      useEffect(() => {
        const onResize = () => {
          setViewport({ width: window.innerWidth, height: window.innerHeight })
        }
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [])

      useEffect(() => {
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        const focusFrame = window.requestAnimationFrame(() => {
          panelRef.current?.focus()
        })

        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onClose()
            return
          }
          if (event.key !== 'Tab') return
          const root = panelRef.current
          if (!root) return
          const focusable = Array.from(
            root.querySelectorAll(
              'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((node) => node.getClientRects().length > 0)
          if (focusable.length === 0) {
            event.preventDefault()
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          const active = document.activeElement
          if (event.shiftKey && (active === first || !root.contains(active))) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && (active === last || !root.contains(active))) {
            event.preventDefault()
            first.focus()
          }
        }

        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.cancelAnimationFrame(focusFrame)
          document.removeEventListener('keydown', onKeyDown, true)
          document.body.style.overflow = previousOverflow
          if (triggerRef && triggerRef.current) triggerRef.current.focus()
        }
      }, [onClose, triggerRef])

      const panelWidth = Math.min(420, Math.max(280, viewport.width - 32))
      const anchorRight = anchor ? anchor.right : 64
      const anchorBottom = anchor ? anchor.bottom : viewport.height - 20
      const left = Math.max(12, Math.min(anchorRight + 12, viewport.width - panelWidth - 16))
      const bottom = Math.max(12, Math.min(viewport.height - anchorBottom, viewport.height - 260))
      const loading = phase === 'loading'
      const statusText = loading ? t('patchRunning') : phase === 'ready' ? t('patchReady') : t('patchFailed')
      const statusIcon = loading
        ? h('span', { className: 'bdk-status__spinner', 'aria-hidden': true })
        : h('span', {
            className: phase === 'ready' ? 'bdk-dot bdk-dot--running' : 'bdk-dot bdk-dot--error',
            'aria-hidden': true,
          })

      return ReactDOM.createPortal(
        h(
          React.Fragment,
          null,
          h('div', {
            className: 'bdk-backdrop',
            'aria-hidden': true,
            onMouseDown: (event) => {
              if (event.target === event.currentTarget) onClose()
            },
          }),
          h(
            'div',
            {
              ref: panelRef,
              tabIndex: -1,
              className: 'bdk-panel bdk-patch-panel',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': titleId,
              'aria-busy': loading,
              style: {
                left: `${left}px`,
                bottom: `${bottom}px`,
                width: `${panelWidth}px`,
                maxHeight: `${Math.max(300, viewport.height - 24)}px`,
              },
              onMouseDown: (event) => event.stopPropagation(),
            },
            h('div', { className: 'bdk-accent', 'aria-hidden': true }),
            h(
              'div',
              { className: 'bdk-hero' },
              h('div', { className: 'bdk-brandmark' }, h(LogoMark, { size: 32 })),
              h(
                'div',
                { className: 'bdk-hero__copy' },
                h('p', { className: 'bdk-eyebrow' }, t('eyebrow')),
                h('h2', { id: titleId, className: 'bdk-title' }, t('title')),
                h('p', { className: 'bdk-subtitle' }, t('patchSubtitle')),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'bdk-close',
                  'aria-label': t('close'),
                  title: t('close'),
                  onClick: onClose,
                },
                h(CloseIcon),
              ),
            ),
            h(
              'div',
              { className: 'bdk-body' },
              h(
                'div',
                { className: 'bdk-status', role: 'status', 'aria-live': 'polite' },
                statusIcon,
                h('span', { className: 'bdk-status__text' }, statusText),
              ),
              h(
                'div',
                { className: 'bdk-patch-card' },
                h('h3', { className: 'bdk-patch-card__title' }, t('patchIntro')),
                h('p', { className: 'bdk-patch-card__text' }, t('patchKeepOpen')),
              ),
              feedback
                ? h(
                    'div',
                    {
                      className:
                        feedback.kind === 'success' ? 'bdk-result bdk-result--success' : 'bdk-result bdk-result--error',
                      role: feedback.kind === 'error' ? 'alert' : 'status',
                      'aria-live': feedback.kind === 'error' ? 'assertive' : 'polite',
                    },
                    h(
                      'span',
                      { className: 'bdk-result__icon', 'aria-hidden': true },
                      feedback.kind === 'success' ? h(CheckIcon) : h(AlertIcon),
                    ),
                    h(
                      'div',
                      { className: 'bdk-result__copy' },
                      h('div', { className: 'bdk-result__title' }, feedback.message),
                      feedback.detail
                        ? h('div', { className: 'bdk-result__detail' }, feedback.detail)
                        : null,
                    ),
                  )
                : null,
              h(
                'button',
                {
                  type: 'button',
                  className: 'bdk-submit',
                  disabled: loading,
                  onClick: () => setRunKey((key) => key + 1),
                },
                loading ? h('span', { className: 'bdk-submit__spinner', 'aria-hidden': true }) : null,
                loading ? t('patchRunning') : phase === 'error' ? t('patchRetry') : t('patchRecheck'),
              ),
              h(
                'div',
                { className: 'bdk-patch-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'bdk-linkbtn',
                    onClick: onOpenManual,
                  },
                  t('patchManual'),
                ),
              ),
              h('div', { className: 'bdk-foot' }, h(InfoIcon), h('span', null, t('patchFootnote'))),
            ),
          ),
        ),
        document.body,
      )
    }

    function DownKyiAction({ wide, t }) {
      const [patchOpen, setPatchOpen] = useState(false)
      const [manualOpen, setManualOpen] = useState(false)
      const [anchor, setAnchor] = useState(null)
      const triggerRef = useRef(null)

      function openPatcher(event) {
        setAnchor(event.currentTarget.getBoundingClientRect())
        setPatchOpen(true)
      }

      return h(
        React.Fragment,
        null,
        h('style', null, CSS),
        h(
          'div',
          { className: wide ? 'bdk-root' : 'bdk-root bdk-root--rail' },
          h(
            'button',
            {
              ref: triggerRef,
              type: 'button',
              className: wide ? 'bdk-trigger' : 'bdk-trigger bdk-trigger--rail',
              'aria-label': t('trigger'),
              title: wide ? undefined : t('trigger'),
              'aria-haspopup': 'dialog',
              'aria-expanded': patchOpen || manualOpen,
              onClick: openPatcher,
            },
            h('span', { className: 'bdk-trigger__glyph' }, h(LogoMark, { size: wide ? 22 : 21 })),
            wide ? h('span', { className: 'bdk-trigger__label' }, t('trigger')) : null,
            wide ? h('span', { className: 'bdk-trigger__spark', 'aria-hidden': true }) : null,
          ),
        ),
        patchOpen
          ? h(PatchDialog, {
              anchor,
              t,
              triggerRef,
              onClose: () => setPatchOpen(false),
              onOpenManual: () => {
                setPatchOpen(false)
                setManualOpen(true)
              },
            })
          : null,
        manualOpen
          ? h(DownKyiDrawer, {
              anchor,
              t,
              triggerRef,
              onClose: () => setManualOpen(false),
            })
          : null,
      )
    }

    const name = 'bilibili-downkyi'
    const inject = ['slots', 'locale']

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, messages), 'bilibili-downkyi: dictionaries')
      const t = ctx.locale.bind(NS)
      ctx.slots.inject('sidebar.footer.action', () =>
        ctx.slots.register(
          {
            name: 'sidebar.footer.action',
            id: 'bilibili-downkyi',
            order: 40,
            label: () => t('trigger'),
            locale: NS,
            inject: () => ({ t }),
          },
          DownKyiAction,
        ),
      )
    }

    return { apply, inject, name }
  },
})
