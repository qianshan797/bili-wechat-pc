// ==UserScript==
// @name         B站 · 微信皮肤 (微信PC版)
// @namespace    bili.wechat.pc
// @version      0.6.22
// @description  微信 PC 三栏布局：功能侧栏、视频会话列表与聊天式视频预览。
// @author       bili-wechat-pc
// @match        https://www.bilibili.com/*
// @match        https://search.bilibili.com/*
// @match        https://space.bilibili.com/*
// @run-at       document-start
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/qianshan797/bili-wechat-pc/main/bili-wechat.user.js
// @downloadURL  https://raw.githubusercontent.com/qianshan797/bili-wechat-pc/main/bili-wechat.user.js
// ==/UserScript==

(function () {
  'use strict'

  /* ==========================================================================
   * 1. 设计 Token（唯一色值来源）
   * ========================================================================== */

  const TOKENS_CSS = `
:root[data-wx='light'] {
  --wx-bg:             #EDEDED;
  --wx-bg-nav:         #EDEDED;
  --wx-bg-cell:        #FFFFFF;
  --wx-bg-tabbar:      #F7F7F7;
  --wx-bg-pressed:     #ECECEC;
  --wx-green:          #07C160;
  --wx-text-primary:   #191919;
  --wx-text-secondary: #888888;
  --wx-text-time:      #B2B2B2;
  --wx-divider:        #E5E5E5;
  --wx-red:            #FA5151;
  --wx-chevron:        #C8C8CD;

  --wx-nav-h:    44px;
  --wx-tabbar-h: 49px;
  --wx-cell-h:   64px;
  --wx-avatar:   48px;
  --wx-pad-x:    16px;

  --wx-font: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB",
             "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif;
}

:root[data-wx='dark'] {
  --wx-bg:             #111111;
  --wx-bg-nav:         #1E1E1E;
  --wx-bg-cell:        #191919;
  --wx-bg-tabbar:      #1E1E1E;
  --wx-bg-pressed:     #2A2A2A;
  --wx-green:          #07C160;
  --wx-text-primary:   #D9D9D9;
  --wx-text-secondary: #7F7F7F;
  --wx-text-time:      #5C5C5C;
  --wx-divider:        #2E2E2E;
  --wx-red:            #FA5151;
  --wx-chevron:        #5C5C5C;

  --wx-nav-h:    44px;
  --wx-tabbar-h: 49px;
  --wx-cell-h:   64px;
  --wx-avatar:   48px;
  --wx-pad-x:    16px;

  --wx-font: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB",
             "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif;
}
`

  /* ==========================================================================
   * 2. 皮肤样式（覆盖 B站 原生视觉，不改 DOM 结构）
   *    原则：只改颜色 / 背景 / 字号 / 间距，不动布局层级
   * ========================================================================== */

  const SKIN_CSS = `
/* ── 首页/热门/关注页：完全隐藏 B站原生顶栏 ── */
html[data-wx].wx-shell-active .bili-header,
html[data-wx].wx-shell-active .bili-header *,
html[data-wx].wx-shell-active .bili-header-m,
html[data-wx].wx-shell-active .bili-header-m *,
html[data-wx].wx-shell-active .bili-header__bar,
html[data-wx].wx-shell-active .bili-header__bar * {
  display: none !important;
  visibility: hidden !important;
  height: 0 !important;
  min-height: 0 !important;
  max-height: 0 !important;
  overflow: hidden !important;
  padding: 0 !important;
  margin: 0 !important;
}
/* 隐藏顶栏后补偿 B站可能留下的占位 */
html[data-wx].wx-shell-active #app,
html[data-wx].wx-shell-active .page-container,
html[data-wx].wx-shell-active .bili-page-root,
html[data-wx].wx-shell-active .bili-header,
html[data-wx].wx-shell-active .bili-header-m {
  padding-top: 0 !important;
  margin-top: 0 !important;
  top: 0 !important;
  position: relative !important;
}
/* 顶栏 banner/channel 相关容器的残留占位 */
html[data-wx].wx-shell-active .bili-header__banner,
html[data-wx].wx-shell-active .bili-header__channel,
html[data-wx].wx-shell-active .bili-header__channel * {
  display: none !important;
}

/* ---------- 全局底色与字体 ---------- */
html[data-wx],
html[data-wx] body {
  background: var(--wx-bg) !important;
}
html[data-wx] body {
  font-family: var(--wx-font) !important;
  color: var(--wx-text-primary) !important;
}

/* 隐藏滚动条，贴近移动端观感 */
html[data-wx] ::-webkit-scrollbar { width: 0 !important; height: 0 !important; }

/* ---------- 顶部导航 ----------
 * 实测结构（2026-11-19）：
 *   .bili-header                高 255，position: relative
 *   ├── .bili-header__banner    大图，display: flex
 *   ├── .bili-header__bar       高 64，position: absolute，浮在 banner 上
 *   │   ├── .left-entry / .center-search-container / .right-entry
 *   └── .bili-header__channel   高 100，滚动后出现的频道栏
 * 处理方式：隐藏 banner 与 channel，把 bar 改为相对定位，整体压到 56px
 */
html[data-wx] .bili-header {
  height: 56px !important;
  min-height: 56px !important;
  background: var(--wx-bg-nav) !important;
  /* 刻意不加 overflow: hidden —— 搜索联想面板在 .bili-header 内部，
     裁切后会导致搜索建议不可见 */
}

/* 隐藏大图 banner（微信无轮播横幅） */
html[data-wx] .bili-header .bili-header__banner,
html[data-wx] .bili-header .animated-banner,
html[data-wx] .bili-header .header-banner {
  display: none !important;
}

/* 频道栏（实测 .bili-header__channel 高 100px，滚动后出现的第二行）隐藏，
   微信顶栏只有一行；用显式隐藏代替 overflow: hidden */
html[data-wx] .bili-header .bili-header__channel {
  display: none !important;
}

/* 顶栏本体：从 absolute 改为 relative，否则 banner 隐藏后会悬空 */
html[data-wx] .bili-header .bili-header__bar {
  position: relative !important;
  top: auto !important;
  left: auto !important;
  width: 100% !important;
  height: 56px !important;
  background: var(--wx-bg-nav) !important;
  box-shadow: none !important;
  border-bottom: none !important;
  display: flex !important;
  align-items: center !important;
}

/* 导航文字：实测导航项为 .left-entry__item-trigger > .trigger-text
 * 原色为白色（因浮在 banner 上），必须强制改为深色 */
html[data-wx] .bili-header .left-entry__item-trigger,
html[data-wx] .bili-header .trigger-text,
html[data-wx] .bili-header .left-entry a,
html[data-wx] .bili-header .right-entry a {
  color: var(--wx-text-primary) !important;
  font-size: 14px !important;
  font-weight: 400 !important;
}

/* 当前选中项用微信绿（实测无 active 类，靠 hover/当前位置判断，M5 再精修） */
html[data-wx] .bili-header .left-entry__item-trigger:hover,
html[data-wx] .bili-header .left-entry__item-trigger:focus {
  color: var(--wx-green) !important;
}

/* 搜索框：实测 .center-search__bar 高 40、背景透明 */
html[data-wx] .bili-header .center-search__bar,
html[data-wx] .bili-header .nav-search-content {
  background: var(--wx-bg-cell) !important;
  border-radius: 4px !important;
  border: none !important;
  box-shadow: none !important;
  height: 34px !important;
}
html[data-wx] .bili-header .nav-search-input {
  color: var(--wx-text-primary) !important;
  font-size: 14px !important;
}
html[data-wx] .bili-header .nav-search-input::placeholder {
  color: var(--wx-text-time) !important;
}

/* ---------- 内容区 ---------- */
html[data-wx] .bili-feed4,
html[data-wx] .bili-feed4-layout,
html[data-wx] .feed2,
html[data-wx] .recommended-container_floor-aside,
html[data-wx] .recommended-container_floor-aside .container,
html[data-wx] .bili-feed4 .floor-single-card,
html[data-wx] .feed2 .floor-single-card,
html[data-wx] .bili-video-card,
html[data-wx] .bili-video-card__wrap,
html[data-wx] .bili-video-card__info,
html[data-wx] .floor-single-card,
html[data-wx] .floor-single-card .floor-single-card__body,
html[data-wx] .bili-header__channel,
html[data-wx] .bili-header,
html[data-wx] .channel-items {
  background: var(--wx-bg) !important;
}

/* 隐藏卡片阴影/边框 */
html[data-wx] .bili-video-card {
  box-shadow: none !important;
  border: none !important;
  border-radius: 0 !important;
}

/* 顶部轮播区隐藏，微信没有这个结构 */
html[data-wx] .recommended-swipe {
  display: none !important;
}

/* 频道栏/分区按钮区 */
html[data-wx] .channel-items__left,
html[data-wx] .channel-items__right {
  background: var(--wx-bg) !important;
}

/* 清除顶部大 banner 区域残留的白色 padding */
html[data-wx] .recommended-swipe-bg,
html[data-wx] .floor-single-card .recommended-swipe {
  background: transparent !important;
}

/* ================================================================
 * M2：推荐流 → 微信单列会话列表（v0.2.1 修复版）
 * 策略：纯 CSS 重排，不删除原生节点，用 block + flex 强制改布局
 * ================================================================ */

/* ---- feed 容器：从双列 grid/flex 改成 block 单列 ---- */
html[data-wx] .bili-feed4-layout,
html[data-wx] .recommended-container_floor-aside .container,
html[data-wx] .bili-feed4 .floor-single-card,
html[data-wx] .feed2 .floor-single-card,
html[data-wx] .floor-single-card .floor-single-card__body {
  display: block !important;
  column-count: 1 !important;
  grid-template-columns: 1fr !important;
  column-gap: 0 !important;
  row-gap: 0 !important;
}

/* 隐藏骨架屏卡片 */
html[data-wx].wxpc-active .bili-video-card:has(.bili-video-card__skeleton) {
  display: none !important;
}

/* ---- 卡片本体：64px 高微信 Cell ---- */
html[data-wx] .bili-video-card {
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  height: 64px !important;
  min-height: 64px !important;
  padding: 0 16px !important;
  margin: 0 !important;
  width: 100% !important;
  max-width: 100% !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  cursor: pointer;
  position: relative;
  background: var(--wx-bg) !important;
  transition: background-color .15s linear;
}
html[data-wx] .bili-video-card:hover {
  background: var(--wx-bg-pressed) !important;
}

/* ---- 封面区：48×48 方形头像 ---- */
html[data-wx] .bili-video-card__image,
html[data-wx] .bili-video-card__cover {
  width: 48px !important;
  height: 48px !important;
  flex-shrink: 0;
  margin: 0 12px 0 0 !important;
  padding: 0 !important;
  border-radius: 4px !important;
  overflow: hidden !important;
  background: #000 !important;
  position: relative !important;
  object-fit: cover !important;
}
html[data-wx] .bili-video-card__image img,
html[data-wx] .bili-video-card__cover img,
html[data-wx] .bili-video-card__image--img,
html[data-wx] .bili-video-card__image .bili-video-card__image--img {
  width: 48px !important;
  height: 48px !important;
  object-fit: cover !important;
  border-radius: 4px !important;
  display: block !important;
}
/* 原生可能用 background-image 而非 img 标签 —— 也处理一下 */
html[data-wx] .bili-video-card__image--img {
  background-size: cover !important;
  background-position: center !important;
}

/* ---- 中间层 .bili-video-card__wrap：强制撑满 ---- */
html[data-wx] .bili-video-card__wrap {
  flex: 1 1 0 !important;
  min-width: 0 !important;
  width: auto !important;
  height: 100% !important;
  padding: 0 !important;
  margin: 0 !important;
  display: block !important;
  overflow: hidden !important;
  background: transparent !important;
}

/* ---- 信息区 .bili-video-card__info：右侧弹性占满 ---- */
html[data-wx] .bili-video-card__info {
  flex: none !important;      /* 不再 flex，让 wrap 撑满后 info 自然展开 */
  width: 100% !important;
  min-width: 0 !important;
  height: 100% !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: center !important;
  padding: 0 !important;
  margin: 0 !important;
  overflow: hidden !important;
  background: transparent !important;
}

/* ---- 标题：16px / 单行省略 ---- */
html[data-wx] .bili-video-card__info--tit {
  font-size: 16px !important;
  font-weight: 400 !important;
  color: var(--wx-text-primary) !important;
  line-height: 22px !important;
  margin: 0 !important;
  padding: 0 !important;
  max-width: calc(100% - 80px) !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  background: transparent !important;
  -webkit-line-clamp: unset !important;
  display: block !important;
}

/* ---- 副标题行：UP主 · 播放量 ---- */
html[data-wx] .bili-video-card__info--author {
  font-size: 13px !important;
  font-weight: 400 !important;
  color: var(--wx-text-secondary) !important;
  line-height: 18px !important;
  margin: 2px 0 0 0 !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  background: transparent !important;
}
html[data-wx] .bili-video-card__stats {
  display: inline !important;
  margin-left: 4px !important;
  font-size: 13px !important;
  color: var(--wx-text-secondary) !important;
  background: transparent !important;
}
html[data-wx] .bili-video-card__stats--item {
  display: inline !important;
  margin: 0 !important;
  padding: 0 4px 0 0 !important;
}

/* ---- 时长：右上角绝对定位 ---- */
html[data-wx] .bili-video-card__stats__duration {
  position: absolute !important;
  right: 16px !important;
  top: 50% !important;
  transform: translateY(-50%) !important;
  font-size: 12px !important;
  color: var(--wx-text-time) !important;
  background: transparent !important;
  padding: 0 !important;
  margin: 0 !important;
  line-height: 16px !important;
  z-index: 2;
}
/* 隐藏原生封面内的时长角标 */
html[data-wx] .bili-video-card__image .bili-video-card__stats--duration,
html[data-wx] .bili-video-card__cover .bili-video-card__stats--duration {
  display: none !important;
}

/* ---- 分割线：左内缩 76px ---- */
html[data-wx] .bili-video-card::after {
  content: '' !important;
  position: absolute !important;
  bottom: 0 !important;
  left: 76px !important;
  right: 0 !important;
  height: 1px !important;
  background: var(--wx-divider) !important;
  z-index: 1;
  pointer-events: none;
}
html[data-wx] .bili-video-card:last-child::after {
  display: none !important;
}

/* ---- 隐藏干扰元素 ---- */
html[data-wx] .bili-video-card .bili-video-card__info--badge,
html[data-wx] .bili-video-card .bili-video-card__info--icon,
html[data-wx] .bili-video-card .bili-video-card__info--official,
html[data-wx] .bili-video-card .bili-video-card__info--badges {
  display: none !important;
}
/* 隐藏"已关注"小红点等状态标签 */
html[data-wx] .bili-video-card__info--autoguanzhu,
html[data-wx] .bili-video-card__info--focus {
  display: none !important;
}

/* ---- 直播/广告 floor-single-card 兼容 ---- */
html[data-wx] .floor-single-card {
  margin: 0 !important;
  padding: 0 !important;
  background: var(--wx-bg) !important;
  box-shadow: none !important;
  border: none !important;
}
/* 直播卡片里的子 .bili-video-card 也强制 64px */
html[data-wx] .floor-single-card .bili-video-card {
  height: 64px !important;
}
/* 非视频类的 floor-single-card（纯直播/广告）隐藏 */
html[data-wx] .floor-single-card:not(:has(.bili-video-card)) {
  display: none !important;
}

/* ================================================================
 * M3：顶栏与频道 → 微信式双层导航
 * 保留 B 站原有链接，只精简顶栏入口并重排频道，不修改原生 DOM。
 * ================================================================ */

/* ---- 顶栏：56px，首页 / 搜索 / 右侧入口三段式 ---- */
html[data-wx] .bili-header {
  height: 100px !important;
  min-height: 100px !important;
}
html[data-wx] .bili-header .bili-header__bar {
  height: 56px !important;
  min-height: 56px !important;
  padding: 0 16px !important;
  justify-content: space-between !important;
  gap: 16px !important;
  border-bottom: 1px solid var(--wx-divider) !important;
}
html[data-wx] .bili-header .left-entry {
  flex: 0 0 auto !important;
  width: auto !important;
  min-width: 88px !important;
  height: 56px !important;
  align-items: center !important;
}
html[data-wx] .bili-header .left-entry-main {
  display: flex !important;
  align-items: center !important;
  height: 100% !important;
}
html[data-wx] .bili-header .left-entry__item {
  display: none !important;
}
html[data-wx] .bili-header .left-entry__item.home-page-entry {
  display: flex !important;
  align-items: center !important;
}
html[data-wx] .bili-header .home-page-entry .left-entry__item-trigger,
html[data-wx] .bili-header .home-page-entry .trigger-text {
  color: var(--wx-text-primary) !important;
  font-size: 18px !important;
  font-weight: 600 !important;
}
html[data-wx] .bili-header .center-search-container {
  flex: 1 1 auto !important;
  width: auto !important;
  max-width: 560px !important;
  height: 34px !important;
  margin: 0 auto !important;
}
html[data-wx] .bili-header .center-search__bar,
html[data-wx] .bili-header .nav-search-content {
  width: 100% !important;
  height: 34px !important;
  border-radius: 6px !important;
}
html[data-wx] .bili-header .right-entry {
  flex: 0 0 88px !important;
  width: 88px !important;
  min-width: 88px !important;
  height: 56px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: flex-end !important;
}
html[data-wx] .bili-header .right-entry__loading {
  display: none !important;
}

/* ---- 频道栏：44px 横向标签行，超宽内容可滚动 ---- */
html[data-wx] .bili-header .bili-header__channel {
  display: flex !important;
  align-items: center !important;
  width: 100% !important;
  max-width: none !important;
  height: 44px !important;
  min-height: 44px !important;
  margin: 0 !important;
  padding: 0 16px !important;
  background: var(--wx-bg-tabbar) !important;
  border-bottom: 1px solid var(--wx-divider) !important;
  box-shadow: none !important;
  overflow: hidden !important;
}
html[data-wx] .bili-header__channel .channel-icons {
  display: flex !important;
  flex: 0 0 auto !important;
  align-items: center !important;
  gap: 4px !important;
  height: 44px !important;
  margin: 0 12px 0 0 !important;
  padding: 0 !important;
  background: transparent !important;
}
html[data-wx] .bili-header__channel .channel-icons__item,
html[data-wx] .bili-header__channel .channel-link {
  display: inline-flex !important;
  flex: 0 0 auto !important;
  align-items: center !important;
  justify-content: center !important;
  height: 30px !important;
  margin: 0 !important;
  padding: 0 10px !important;
  border: none !important;
  border-radius: 4px !important;
  background: transparent !important;
  color: var(--wx-text-secondary) !important;
  font-size: 13px !important;
  font-weight: 400 !important;
  line-height: 30px !important;
  white-space: nowrap !important;
  box-shadow: none !important;
}
html[data-wx] .bili-header__channel .channel-icons__item:hover,
html[data-wx] .bili-header__channel .channel-link:hover {
  background: var(--wx-bg-pressed) !important;
  color: var(--wx-green) !important;
}
html[data-wx] .bili-header__channel .right-channel-container {
  display: block !important;
  flex: 1 1 auto !important;
  min-width: 0 !important;
  width: auto !important;
  height: 44px !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow-x: auto !important;
  overflow-y: hidden !important;
  scrollbar-width: none !important;
  background: transparent !important;
}
html[data-wx] .bili-header__channel .channel-items__left {
  display: flex !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  gap: 2px !important;
  width: max-content !important;
  height: 44px !important;
  margin: 0 !important;
  padding: 0 !important;
  background: transparent !important;
}
html[data-wx] .bili-header__channel .channel-items__right {
  display: none !important;
}

/* ---------- 调试用主题切换按钮（M5 会替换为正式入口） ---------- */
#wx-theme-toggle {
  position: fixed;
  right: 16px;
  bottom: 80px;
  z-index: 2147483647;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: none;
  background: var(--wx-bg-cell);
  color: var(--wx-text-secondary);
  font-size: 18px;
  line-height: 44px;
  text-align: center;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .15);
  padding: 0;
}
#wx-theme-toggle:hover { background: var(--wx-bg-pressed); }
`

  /* ==========================================================================
   * 微信 PC 三栏界面
   * ========================================================================== */

  const PC_CSS = `
html[data-wx='light'] {
  --wxpc-rail: #F0F0F0;
  --wxpc-list: #F5F5F5;
  --wxpc-border: #E2E2E2;
  --wxpc-bubble: #F3F3F3;
}
html[data-wx='dark'] {
  --wxpc-rail: #181818;
  --wxpc-list: #1E1E1E;
  --wxpc-border: #303030;
  --wxpc-bubble: #242424;
}
html.wxpc-active[data-wx] body {
  overflow: hidden !important;
}
html.wxpc-active #wx-theme-toggle {
  display: none !important;
}
#wxpc-shell {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: grid;
  grid-template-columns: 64px clamp(220px, 24vw, 280px) minmax(0, 1fr);
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: var(--wx-bg-cell);
  color: var(--wx-text-primary);
  font-family: var(--wx-font);
  font-size: 14px;
  -webkit-font-smoothing: antialiased;
}
#wxpc-shell *,
#wxpc-shell *::before,
#wxpc-shell *::after {
  box-sizing: border-box;
}
#wxpc-shell button,
#wxpc-shell input,
#wxpc-shell textarea {
  font: inherit;
}
#wxpc-shell button,
#wxpc-shell a {
  -webkit-tap-highlight-color: transparent;
}
#wxpc-shell button {
  color: inherit;
}
#wxpc-shell svg {
  display: block;
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
#wxpc-shell ::-webkit-scrollbar {
  width: 6px !important;
  height: 6px !important;
}
#wxpc-shell ::-webkit-scrollbar-thumb {
  background: rgba(128, 128, 128, .35);
  border-radius: 6px;
}

/* 左侧功能轨 */
#wxpc-shell .wxpc-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 0;
  padding: 18px 0 12px;
  background: var(--wxpc-rail);
  border-right: 1px solid var(--wxpc-border);
}
#wxpc-shell .wxpc-profile {
  position: relative;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-bottom: 24px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--wx-bg-pressed);
  color: var(--wx-text-secondary);
  font-size: 18px;
}
#wxpc-shell .wxpc-profile img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
#wxpc-shell .wxpc-rail-nav {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
}
#wxpc-shell .wxpc-rail-button {
  position: relative;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--wx-text-secondary);
  text-decoration: none;
  cursor: pointer;
}
#wxpc-shell .wxpc-rail-button:hover {
  background: var(--wx-bg-pressed);
  color: var(--wx-text-primary);
}
#wxpc-shell .wxpc-rail-button.active {
  color: var(--wx-green);
}
#wxpc-shell .wxpc-rail-button svg {
  width: 25px;
  height: 25px;
}
#wxpc-shell .wxpc-unread {
  position: absolute;
  top: 5px;
  right: 4px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--wx-red);
}
#wxpc-shell .wxpc-rail-bottom {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
}

/* 中间会话列表 */
#wxpc-shell .wxpc-list-panel {
  display: grid;
  grid-template-rows: 56px minmax(0, 1fr);
  min-width: 0;
  min-height: 0;
  background: var(--wxpc-list);
  border-right: 1px solid var(--wxpc-border);
}
#wxpc-shell .wxpc-list-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
}
#wxpc-shell .wxpc-list-search {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 7px;
  min-width: 0;
  height: 30px;
  padding: 0 9px;
  border-radius: 4px;
  background: var(--wx-bg-cell);
  color: var(--wx-text-time);
}
#wxpc-shell .wxpc-list-search svg {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
}
#wxpc-shell .wxpc-list-search input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--wx-text-primary);
  font-size: 12px;
}
#wxpc-shell .wxpc-list-search input::placeholder,
#wxpc-shell .wxpc-composer textarea::placeholder {
  color: var(--wx-text-time);
}
#wxpc-shell .wxpc-refresh {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: var(--wx-bg-cell);
  color: var(--wx-text-secondary);
  cursor: pointer;
}
#wxpc-shell .wxpc-refresh:hover {
  background: var(--wx-bg-pressed);
  color: var(--wx-green);
}
#wxpc-shell .wxpc-refresh svg {
  width: 17px;
  height: 17px;
}
#wxpc-shell .wxpc-conversation-list {
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}
#wxpc-shell .wxpc-conversation {
  position: relative;
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  width: 100%;
  height: 72px;
  padding: 10px 12px;
  border: 0;
  border-radius: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
#wxpc-shell .wxpc-conversation:hover {
  background: var(--wx-bg-pressed);
}
#wxpc-shell .wxpc-conversation.active {
  background: var(--wx-green);
  color: #FFFFFF;
}
#wxpc-shell .wxpc-conversation-avatar {
  width: 48px;
  height: 48px;
  border-radius: 4px;
  object-fit: cover;
  background: var(--wx-bg-pressed);
}
#wxpc-shell .wxpc-conversation-main {
  min-width: 0;
  align-self: stretch;
  padding-top: 2px;
}
#wxpc-shell .wxpc-conversation-name {
  max-width: calc(100% - 90px);
  overflow: hidden;
  color: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#wxpc-shell .wxpc-conversation-time {
  position: absolute;
  top: 11px;
  right: 10px;
  color: var(--wx-text-time);
  font-size: 10px;
  line-height: 20px;
}
#wxpc-shell .wxpc-conversation-preview {
  margin-top: 2px;
  overflow: hidden;
  color: var(--wx-text-secondary);
  font-size: 12px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#wxpc-shell .wxpc-conversation.active .wxpc-conversation-time,
#wxpc-shell .wxpc-conversation.active .wxpc-conversation-preview {
  color: rgba(255, 255, 255, .78);
}
#wxpc-shell .wxpc-list-empty {
  padding: 40px 16px;
  color: var(--wx-text-secondary);
  font-size: 13px;
  text-align: center;
}

/* 右侧聊天式预览 */
#wxpc-shell .wxpc-main {
  display: grid;
  grid-template-rows: 56px minmax(0, 1fr) 148px;
  min-width: 0;
  min-height: 0;
  background: var(--wx-bg-cell);
}
#wxpc-shell .wxpc-detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-width: 0;
  padding: 0 20px;
  border-bottom: 1px solid var(--wxpc-border);
}
#wxpc-shell .wxpc-detail-title {
  overflow: hidden;
  font-size: 16px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#wxpc-shell .wxpc-header-actions,
#wxpc-shell .wxpc-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
}
#wxpc-shell .wxpc-icon-action {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--wx-text-secondary);
  text-decoration: none;
  cursor: pointer;
}
#wxpc-shell .wxpc-icon-action:hover {
  background: var(--wx-bg-pressed);
  color: var(--wx-text-primary);
}
#wxpc-shell .wxpc-icon-action svg {
  width: 19px;
  height: 19px;
}
#wxpc-shell .wxpc-chat {
  min-height: 0;
  padding: 22px 24px 30px;
  overflow-x: hidden;
  overflow-y: auto;
}
#wxpc-shell .wxpc-time {
  margin: 0 0 20px;
  color: var(--wx-text-time);
  font-size: 11px;
  text-align: center;
}
#wxpc-shell .wxpc-message {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  max-width: 720px;
  margin-bottom: 18px;
}
#wxpc-shell .wxpc-message-avatar {
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  border-radius: 4px;
  object-fit: cover;
  background: var(--wx-bg-pressed);
}
#wxpc-shell .wxpc-bubble {
  min-width: 0;
  max-width: 620px;
  padding: 13px 14px;
  border-radius: 4px;
  background: var(--wxpc-bubble);
}
#wxpc-shell .wxpc-bubble-text {
  margin: 0;
  color: var(--wx-text-primary);
  font-size: 15px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
#wxpc-shell .wxpc-video-title {
  color: var(--wx-text-primary);
  font-size: 16px;
  font-weight: 500;
  line-height: 1.55;
}
#wxpc-shell .wxpc-video-author {
  margin-top: 5px;
  color: var(--wx-text-secondary);
  font-size: 12px;
  line-height: 18px;
}
#wxpc-shell .wxpc-video-cover {
  position: relative;
  display: block;
  width: min(320px, 100%);
  aspect-ratio: 16 / 9;
  margin-top: 12px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 4px;
  background: #111111;
  cursor: pointer;
}
#wxpc-shell .wxpc-video-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
#wxpc-shell .wxpc-play-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(0, 0, 0, .58);
  color: #FFFFFF;
  transform: translate(-50%, -50%);
}
#wxpc-shell .wxpc-play-icon svg {
  width: 20px;
  height: 20px;
  margin-left: 2px;
  fill: currentColor;
  stroke: none;
}
#wxpc-shell .wxpc-duration {
  position: absolute;
  right: 6px;
  bottom: 6px;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(0, 0, 0, .65);
  color: #FFFFFF;
  font-size: 11px;
}
#wxpc-shell .wxpc-player {
  display: block;
  width: min(560px, 100%);
  aspect-ratio: 16 / 9;
  margin-top: 12px;
  border: 0;
  border-radius: 4px;
  background: #000000;
}
#wxpc-shell .wxpc-empty-chat {
  padding-top: 18vh;
  color: var(--wx-text-secondary);
  font-size: 13px;
  text-align: center;
}

/* 关注列表-个人资料卡 */
#wxpc-shell .wxpc-profile-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 24px;
  gap: 10px;
  text-align: center;
}
#wxpc-shell .wxpc-profile-avatar {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--wx-bg-pressed);
  box-shadow: 0 2px 12px rgba(0,0,0,0.08);
}
#wxpc-shell .wxpc-profile-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--wx-text-primary);
}
#wxpc-shell .wxpc-profile-official {
  font-size: 12px;
  color: var(--wx-text-secondary);
  background: var(--wx-bg-pressed);
  padding: 2px 8px;
  border-radius: 4px;
}
#wxpc-shell .wxpc-profile-mid {
  font-size: 12px;
  color: var(--wx-text-secondary);
}
#wxpc-shell .wxpc-profile-sign {
  font-size: 13px;
  color: var(--wx-text-primary);
  line-height: 1.6;
  margin-top: 8px;
  max-width: 320px;
  word-break: break-word;
}
#wxpc-shell .wxpc-profile-open {
  margin-top: 12px;
  padding: 8px 20px;
  background: var(--wx-green);
  color: #fff;
  border-radius: 4px;
  text-decoration: none;
  font-size: 13px;
  transition: opacity 0.15s;
}
#wxpc-shell .wxpc-profile-open:hover {
  opacity: 0.85;
}

/* ── 搜索联想下拉 ── */
#wxpc-shell .wxpc-suggest {
  position: fixed;
  z-index: 120;
  max-height: 420px;
  overflow-y: auto;
  padding: 6px 0;
  border-radius: 8px;
  background: #FFFFFF;
  box-shadow: 0 8px 26px rgba(0, 0, 0, .16);
}
#wxpc-shell .wxpc-suggest-item {
  padding: 9px 14px;
  overflow: hidden;
  color: var(--wx-text-primary);
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
#wxpc-shell .wxpc-suggest-item:hover {
  background: rgba(0, 0, 0, .05);
}
#wxpc-shell .wxpc-suggest-item em {
  font-style: normal;
  color: #E64B4B;
}

/* ── 收藏（rail 第三个图标） ── */
#wxpc-shell.wxpc-fav-mode .wxpc-composer,
#wxpc-shell.wxpc-fav-mode .wxpc-header-actions {
  display: none;
}
#wxpc-shell .wxpc-fav-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin: 0 0 10px;
  padding: 9px 0;
  border: 0;
  border-radius: 8px;
  background: rgba(0, 0, 0, .04);
  color: var(--wx-text-primary);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}
#wxpc-shell .wxpc-fav-note svg {
  width: 16px;
  height: 16px;
}
#wxpc-shell .wxpc-fav-all {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 8px;
  background: #07C160;
  color: #FFFFFF;
  font-size: 14px;
}
#wxpc-shell .wxpc-fav-all svg {
  width: 16px;
  height: 16px;
}
#wxpc-shell .wxpc-fav-count {
  margin-left: auto;
  font-size: 12px;
  opacity: .85;
}
#wxpc-shell .wxpc-fav-group {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 13px 12px;
  border-bottom: 1px solid var(--wx-divider);
  color: var(--wx-text-primary);
  font-size: 14px;
  cursor: pointer;
}
#wxpc-shell .wxpc-fav-group:hover {
  background: rgba(0, 0, 0, .03);
}
#wxpc-shell .wxpc-fav-group-title {
  flex: 1 1 auto;
}
#wxpc-shell .wxpc-fav-arrow {
  width: 14px;
  height: 14px;
  color: var(--wx-text-secondary);
  transition: transform .15s ease;
}
#wxpc-shell .wxpc-fav-group.expanded .wxpc-fav-arrow {
  transform: rotate(180deg);
}
#wxpc-shell .wxpc-fav-child {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 10px 26px;
  border-radius: 6px;
  color: var(--wx-text-primary);
  font-size: 13px;
  cursor: pointer;
}
#wxpc-shell .wxpc-fav-child:hover {
  background: rgba(0, 0, 0, .03);
}
#wxpc-shell .wxpc-fav-child.is-active {
  background: rgba(7, 193, 96, .12);
  color: #07C160;
}
#wxpc-shell .wxpc-fav-child.is-empty {
  color: var(--wx-text-secondary);
  cursor: default;
}
#wxpc-shell .wxpc-fav-single {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 13px 12px;
  border-bottom: 1px solid var(--wx-divider);
  color: var(--wx-text-primary);
  font-size: 14px;
  cursor: pointer;
}
#wxpc-shell .wxpc-fav-single:hover {
  background: rgba(0, 0, 0, .03);
}
#wxpc-shell .wxpc-fav-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 20px 90px;
}
#wxpc-shell .wxpc-fav-card {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
  border: 0;
  border-radius: 10px;
  background: rgba(0, 0, 0, .035);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
#wxpc-shell .wxpc-fav-card:hover {
  background: rgba(0, 0, 0, .06);
}
#wxpc-shell .wxpc-fav-cover {
  flex: 0 0 auto;
  width: 132px;
  height: 74px;
  border-radius: 6px;
  object-fit: cover;
  background: var(--wx-bg-pressed);
}
#wxpc-shell .wxpc-fav-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
#wxpc-shell .wxpc-fav-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  color: var(--wx-text-primary);
  font-size: 14px;
  line-height: 20px;
}
#wxpc-shell .wxpc-fav-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  color: var(--wx-text-secondary);
  font-size: 12px;
}
#wxpc-shell .wxpc-fav-date {
  flex: 0 0 auto;
  align-self: flex-end;
  color: var(--wx-text-secondary);
  font-size: 12px;
}
#wxpc-shell .wxpc-fav-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 80px 20px;
  color: var(--wx-text-secondary);
  font-size: 13px;
}

/* ── 微信资料卡（点击聊天头像弹出） ── */
#wxpc-shell .wxpc-card-mask {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
}
#wxpc-shell .wxpc-card {
  position: fixed;
  width: 320px;
  max-height: min(80vh, 740px);
  padding-top: 20px;
  overflow-y: auto;
  border-radius: 6px;
  background: var(--wx-bg-cell);
  box-shadow: 0 10px 34px rgba(0, 0, 0, .22);
  color: var(--wx-text-primary);
  font-size: 13px;
  line-height: 20px;
}
#wxpc-shell .wxpc-card-head {
  display: flex;
  gap: 14px;
  padding: 0 20px 18px;
}
#wxpc-shell .wxpc-card-face {
  flex: 0 0 auto;
  width: 72px;
  height: 72px;
  border-radius: 4px;
  object-fit: cover;
  background: var(--wx-bg-pressed);
}
#wxpc-shell .wxpc-card-id {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-top: 3px;
}
#wxpc-shell .wxpc-card-name {
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  overflow-wrap: anywhere;
}
#wxpc-shell .wxpc-card-line {
  color: var(--wx-text-secondary);
  overflow-wrap: anywhere;
}
#wxpc-shell .wxpc-card-section {
  padding: 14px 20px;
  border-top: 1px solid var(--wx-divider);
}
#wxpc-shell .wxpc-card-title {
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--wx-text-primary);
}
#wxpc-shell .wxpc-card-row {
  display: flex;
  gap: 12px;
}
#wxpc-shell .wxpc-card-label {
  flex: 0 0 60px;
  color: var(--wx-text-secondary);
}
#wxpc-shell .wxpc-card-value {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}
#wxpc-shell .wxpc-card-album {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}
#wxpc-shell .wxpc-card-album button {
  padding: 0;
  overflow: hidden;
  aspect-ratio: 1 / 1;
  border: 0;
  border-radius: 2px;
  background: var(--wx-bg-pressed);
  cursor: pointer;
}
#wxpc-shell .wxpc-card-album img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
#wxpc-shell .wxpc-card-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 12px 10px 14px;
  border-top: 1px solid var(--wx-divider);
}
#wxpc-shell .wxpc-card-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font-size: 12px;
  cursor: pointer;
}
#wxpc-shell .wxpc-card-action:hover {
  background: var(--wx-bg-pressed);
}
#wxpc-shell .wxpc-card-action svg {
  width: 24px;
  height: 24px;
}
#wxpc-shell .wxpc-avatar-button {
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}
#wxpc-shell .wxpc-avatar-button:hover .wxpc-message-avatar {
  filter: brightness(.94);
}
#wxpc-shell #wxpc-toast {
  position: fixed;
  left: 50%;
  bottom: 90px;
  z-index: 2147483647;
  padding: 9px 18px;
  border-radius: 6px;
  background: rgba(0, 0, 0, .74);
  color: #FFFFFF;
  font-size: 13px;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 10px);
  transition: opacity .18s ease, transform .18s ease;
}
#wxpc-shell #wxpc-toast.show {
  opacity: 1;
  transform: translate(-50%, 0);
}

/* 底部搜索输入区，沿用微信输入框视觉 */
#wxpc-shell .wxpc-composer {
  display: grid;
  grid-template-rows: 36px minmax(0, 1fr) 32px;
  min-height: 0;
  padding: 4px 18px 10px;
  border-top: 1px solid var(--wxpc-border);
  background: var(--wx-bg-cell);
}
#wxpc-shell .wxpc-composer textarea {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 6px 0;
  resize: none;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--wx-text-primary);
  font-size: 14px;
  line-height: 22px;
}
#wxpc-shell .wxpc-composer-bottom {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}
#wxpc-shell .wxpc-enter-tip {
  color: var(--wx-text-time);
  font-size: 11px;
}
#wxpc-shell .wxpc-send {
  min-width: 68px;
  height: 28px;
  padding: 0 14px;
  border: 0;
  border-radius: 4px;
  background: var(--wx-bg-pressed);
  color: var(--wx-text-secondary);
  cursor: pointer;
}
#wxpc-shell .wxpc-send:hover {
  background: var(--wx-green);
  color: #FFFFFF;
}
@media (max-width: 760px) {
  #wxpc-shell {
    grid-template-columns: 56px 200px minmax(0, 1fr);
  }
  #wxpc-shell .wxpc-chat {
    padding-right: 14px;
    padding-left: 14px;
  }
  #wxpc-shell .wxpc-message-avatar {
    display: none;
  }
}
`

  /* ==========================================================================
   * 3. 工具函数
   * ========================================================================== */

  function injectStyle(id, css) {
    if (document.getElementById(id)) return
    const style = document.createElement('style')
    style.id = id
    style.textContent = css
    // document-start 阶段 head 可能尚未创建，退化为挂到 documentElement
    ;(document.head || document.documentElement).appendChild(style)
  }

  /* ==========================================================================
   * 4. 启动
   * ========================================================================== */

  // 4.1 最先设定主题标记，避免首屏粉色闪烁
  let theme = 'light'
  try {
    theme = localStorage.getItem('wx-theme') || 'light'
  } catch (e) {
    /* localStorage 被禁用时忽略 */
  }
  document.documentElement.dataset.wx = theme

  // 4.2 注入样式（此时 B站 样式尚未加载，先占位）
  injectStyle('wx-tokens', TOKENS_CSS)
  injectStyle('wx-skin', SKIN_CSS)
  injectStyle('wx-pc', PC_CSS)

  // 4.3 强制隐藏 B 站原生顶栏（CSS 可能被页面内联样式覆盖，JS 兜底）
  const HEADER_HIDER_SELECTORS = [
    '.bili-header', '.bili-header-m', '.bili-header__bar',
    '.bili-header__banner', '.bili-header__channel',
    '[class*="bili-header"]',
    '#app > .bili-header', 'body > .bili-header'
  ]
  function forceHideBiliHeader() {
    if (!document.documentElement.classList.contains('wx-shell-active')) return
    HEADER_HIDER_SELECTORS.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        el.style.setProperty('display', 'none', 'important')
        el.style.setProperty('visibility', 'hidden', 'important')
        el.style.setProperty('height', '0', 'important')
        el.style.setProperty('overflow', 'hidden', 'important')
      })
    })
  }
  const headerHiderMo = new MutationObserver(() => forceHideBiliHeader())
  headerHiderMo.observe(document.documentElement, { childList: true, subtree: true })
  // 也监听 class 变化
  const headerClassMo = new MutationObserver(() => {
    if (document.documentElement.classList.contains('wx-shell-active')) {
      forceHideBiliHeader()
    }
  })
  headerClassMo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  // 4.4 SPA 跳转后确保标记仍在（B站 部分场景会重建 html 属性）
  function ensureTheme() {
    if (document.documentElement.dataset.wx !== theme) {
      document.documentElement.dataset.wx = theme
    }
  }

  // 4.4 挂载主题切换按钮（B站 SPA 会重建 body，可能把按钮干掉，需守护）
  function mountToggle() {
    if (document.getElementById('wx-theme-toggle')) return
    const btn = document.createElement('button')
    btn.id = 'wx-theme-toggle'
    btn.type = 'button'
    btn.title = '切换深浅色'
    btn.textContent = '◐'
    btn.addEventListener('click', () => {
      theme = document.documentElement.dataset.wx === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.wx = theme
      try {
        localStorage.setItem('wx-theme', theme)
      } catch (e) {
        /* ignore */
      }
    })
    // 用 documentElement 挂，比 body 更稳（SPA 不重建 html）
    document.documentElement.appendChild(btn)
  }

  /* ==========================================================================
   * 微信 PC：从原生推荐卡片提取数据，生成独立三栏界面
   * ========================================================================== */

  const PC_ICONS = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg>',
    refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.9-4M4 3v5h5M4 13a8 8 0 0 0 14.9 4M20 21v-5h-5"></path></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"></path></svg>',
    contacts: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"></circle><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2"></path></svg>',
    cube: '<svg viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"></path><path d="m4 7.5 8 4.5 8-4.5M12 12v9"></path></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M4 20h4L18 10a2.5 2.5 0 0 0-3.5-3.5L4 16.5V20z"></path><path d="m14.5 7 2.5 2.5"></path></svg>',
    grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect></svg>',
    compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="m15 9-2 4-4 2 2-4z"></path></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5z"></path></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>',
    external: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9"></path><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"></path></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"></path></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="m8 5 11 7-11 7z"></path></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5z"></path></svg>',
    video: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="12" height="12" rx="2"></rect><path d="m15 11 5-3v8l-5-3z"></path></svg>'
  }

  let pcVideos = []
  let pcSelectedId = ''
  let pcListSignature = ''
  let pcSyncPending = false

  // —— 关注列表模式（动态按钮） ——
  // pcMode: 'videos'（默认）| 'followings'（联系人界面）
  let pcMode = 'videos'
  let pcFollowings = []
  let pcFollowingsLoaded = false
  let pcFollowingsLoading = false
  const pcFollowingVideoCache = new Map()

  // 从 cookie 里读 uid（DedeUserID）
  function pcGetUid() {
    const m = document.cookie.match(/(?:^|;\s*)DedeUserID=(\d+)/)
    return m ? m[1] : ''
  }

  // 统一接口：当前模式下的"列表项"
  // 视频模式返回 pcVideos；关注模式返回 pcFollowings
  function pcCurrentItems() {
    return pcMode === 'followings' ? pcFollowings : pcVideos
  }

  // 拉关注列表（最多 5 页 × 50 = 250）
  async function pcFetchFollowings(force = false) {
    if (pcFollowingsLoading) return
    if (pcFollowingsLoaded && !force) return
    const uid = pcGetUid()
    if (!uid) {
      pcFollowings = []
      pcFollowingsLoaded = true
      return
    }
    pcFollowingsLoading = true
    try {
      const collected = []
      for (let pn = 1; pn <= 5; pn++) {
        const url = `https://api.bilibili.com/x/relation/followings?vmid=${uid}&ps=50&pn=${pn}&order=desc&order_type=attention`
        const resp = await fetch(url, { credentials: 'include' })
        if (!resp.ok) break
        const json = await resp.json()
        const list = json?.data?.list || []
        list.forEach(u => {
          collected.push({
            id: 'f_' + u.mid,
            mid: u.mid,
            author: u.uname,
            title: u.sign || '这个人很懒，什么都没写',
            cover: u.face,
            time: '关注',
            href: `https://space.bilibili.com/${u.mid}`,
            sign: u.sign || '',
            official: u.official_verify?.desc || ''
          })
        })
        if (list.length < 50) break
      }
      pcFollowings = collected
      pcFollowingsLoaded = true
      // 默认选中第一个
      if (!pcFollowings.some(f => f.id === pcSelectedId)) {
        pcSelectedId = pcFollowings[0]?.id || ''
      }
    } catch (e) {
      pcFollowings = []
    } finally {
      pcFollowingsLoading = false
    }
  }

  function pcFetchFollowingVideos(mid) {
    if (!pcFollowingVideoCache.has(mid)) {
      pcFollowingVideoCache.set(mid, fetchUpVideos(mid))
    }
    return pcFollowingVideoCache.get(mid)
  }

  function pcEl(tag, className, text) {
    const el = document.createElement(tag)
    if (className) el.className = className
    if (text !== undefined) el.textContent = text
    return el
  }

  function pcClean(text) {
    return (text || '').replace(/\s+/g, ' ').trim()
  }

  function pcImageUrl(img) {
    if (!img) return ''
    const sources = [img.currentSrc, img.src, img.getAttribute('data-src'), img.dataset.src]
    const src = sources.find(value => value && !value.startsWith('data:')) || ''
    if (src.startsWith('//')) return `https:${src}`
    return src
  }

  const pcPublishTimes = new Map()
  const pcPublishTimeRequests = new Map()

  function pcFormatPublishTime(seconds) {
    const date = new Date(seconds * 1000)
    if (Number.isNaN(date.getTime())) return '时间未知'
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    const daysAgo = Math.round((today - day) / 86400000)
    const pad = value => String(value).padStart(2, '0')
    const hm = `${pad(date.getHours())}:${pad(date.getMinutes())}`
    if (daysAgo === 0) return `今天 ${hm}`
    if (daysAgo === 1) return `昨天 ${hm}`
    if (date.getFullYear() === now.getFullYear()) return `${date.getMonth() + 1}-${date.getDate()} ${hm}`
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  }

  function pcFetchPublishTime(bvid) {
    if (pcPublishTimes.has(bvid)) return Promise.resolve(pcPublishTimes.get(bvid))
    if (pcPublishTimeRequests.has(bvid)) return pcPublishTimeRequests.get(bvid)
    const request = fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`, {
      credentials: 'include'
    }).then(resp => resp.json()).then(json => {
      const pubdate = json.code === 0 ? Number(json.data?.pubdate) || 0 : 0
      pcPublishTimes.set(bvid, pubdate)
      return pubdate
    }).catch(() => {
      pcPublishTimes.set(bvid, 0)
      return 0
    })
    pcPublishTimeRequests.set(bvid, request)
    return request
  }

  function pcHydratePublishTimes(videos) {
    const pending = videos.filter(video => video.bvid && !video.pubdate)
    if (!pending.length) return
    let cursor = 0
    async function worker() {
      while (cursor < pending.length) {
        const video = pending[cursor++]
        const pubdate = await pcFetchPublishTime(video.bvid)
        if (!pubdate) continue
        const current = pcVideos.find(item => item.id === video.id && item.bvid === video.bvid)
        if (current && !current.pubdate) {
          current.pubdate = pubdate
          current.time = pcFormatPublishTime(pubdate)
        }
      }
    }
    Promise.all(Array.from({ length: Math.min(4, pending.length) }, () => worker())).then(() => {
      if (pcMode === 'videos') pcSyncVideos()
    })
  }

  function pcReadVideos() {
    const seen = new Set()
    const videos = []

    // bili-video-card（首页、频道、搜索）
    document.querySelectorAll('.bili-video-card').forEach((card, index) => {
      if (card.querySelector('.bili-video-card__skeleton') &&
        !card.querySelector('.bili-video-card__image--img, .bili-video-card__cover img')) return
      const link = card.querySelector('a[href*="/video/"], a[href^="https://cm.bilibili.com"]')
      const href = link?.href || ''
      const title = pcClean(card.querySelector('.bili-video-card__info--tit')?.textContent) ||
        pcClean(link?.getAttribute('title')) || pcClean(link?.textContent)
      if (!title) return
      const authorText = pcClean(card.querySelector('.bili-video-card__info--author')?.textContent)
      const authorParts = authorText.split('·').map(part => part.trim())
      const author = authorParts[0] || 'B站推荐'
      const bvid = href.match(/BV[0-9A-Za-z]+/)?.[0] || ''
      const pubdate = pcPublishTimes.get(bvid) || 0
      const dateText = pcClean(card.querySelector('.bili-video-card__info--date')?.textContent).replace(/^·\s*/, '')
      const time = pubdate ? pcFormatPublishTime(pubdate) : (dateText || authorParts.slice(1).join(' · ') || '时间未知')
      const id = bvid || href || `${title}-${index}`
      if (seen.has(id)) return
      seen.add(id)
      videos.push({
        id, bvid, href, title, author, time, pubdate,
        cover: pcImageUrl(card.querySelector('.bili-video-card__image img, .bili-video-card__cover img, img')),
        duration: pcClean(card.querySelector('.bili-video-card__stats__duration, .bili-video-card__stats--duration')?.textContent)
      })
    })

    // .video-card（热门、历史）
    document.querySelectorAll('.video-card').forEach((card, index) => {
      const link = card.querySelector('a[href*="/video/"]')
      const href = link?.href || ''
      const title = pcClean(card.querySelector('.title, .video-name, .video-card__title')?.textContent) ||
        pcClean(link?.textContent)
      if (!title || seen.has(href)) return
      const author = pcClean(card.querySelector('.up-name, .up-name__text, .up, .name')?.textContent) || 'B站推荐'
      const bvid = href.match(/BV[0-9A-Za-z]+/)?.[0] || ''
      const pubdate = pcPublishTimes.get(bvid) || 0
      const dateText = pcClean(card.querySelector('.pubdate, .video-card__pubdate, .time')?.textContent).replace(/^·\s*/, '')
      const time = pubdate ? pcFormatPublishTime(pubdate) : (dateText || '时间未知')
      const id = bvid || href || `video-${index}`
      if (seen.has(id)) return
      seen.add(id)
      videos.push({
        id, bvid, href, title, author, time, pubdate,
        cover: pcImageUrl(card.querySelector('img')),
        duration: pcClean(card.querySelector('.duration, .video-card__stats')?.textContent)
      })
    })

    return videos
  }

  function pcMakeImage(src, className) {
    const img = pcEl(src ? 'img' : 'div', className)
    if (src) {
      img.src = src
      img.alt = ''
      img.referrerPolicy = 'no-referrer'
    }
    return img
  }

  function pcFilteredVideos() {
    const items = pcCurrentItems()
    if (pcSearchActive) return items  // 搜索结果已按关键词返回，不再二次过滤
    const query = pcClean(document.getElementById('wxpc-filter')?.value).toLowerCase()
    if (!query) return items
    return items.filter(it => `${it.author} ${it.title}`.toLowerCase().includes(query))
  }

  let pcSearchActive = false
  let pcSearchTimer = null

  async function pcSearchVideos(keyword) {
    const { imgKey, subKey } = await getWbiKeys()
    const query = wbiSign({ search_type: 'video', keyword, page: 1, page_size: 20 }, imgKey, subKey)
    const resp = await fetch(`https://api.bilibili.com/x/web-interface/wbi/search/type?${query}`, {
      credentials: 'include'
    })
    const json = await resp.json()
    const list = json?.data?.result || []
    return list.map(item => {
      const bvid = item.bvid || ''
      const pubdate = Number(item.pubdate) || 0
      return {
        id: bvid || String(item.aid),
        bvid,
        href: bvid ? `https://www.bilibili.com/video/${bvid}` : '',
        title: pcClean(item.title),
        author: item.author || '',
        avatar: normalizeImageUrl(item.upic) || '',
        cover: normalizeImageUrl(item.pic),
        duration: item.duration || '',
        play: item.play ? formatNum(Number(item.play)) : '',
        pubdate,
        time: pubdate ? pcFormatPublishTime(pubdate) : '时间未知',
      }
    }).filter(item => item.bvid)
  }

  // —— 搜索联想（下拉推荐） ——
  let pcSuggestTimer = null
  let pcSuggestWords = []

  async function pcFetchSuggest(term) {
    const url = `https://s.search.bilibili.com/main/suggest?term=${encodeURIComponent(term)}&main_ver=v1&highlight=`
    try {
      const json = await fetch(url).then(resp => resp.json())
      const tags = json?.result?.tag || []
      return tags
        .map(tag => pcClean(tag.value || tag.term || ''))
        .filter(Boolean)
        .slice(0, 10)
    } catch (error) {
      return []
    }
  }

  function pcHideSuggest() {
    document.getElementById('wxpc-suggest')?.remove()
  }

  function pcRenderSuggest(words, term) {
    const input = document.getElementById('wxpc-filter')
    const shell = document.getElementById('wxpc-shell')
    if (!input || !shell) return
    pcHideSuggest()
    if (!words.length) return
    const rect = input.getBoundingClientRect()
    const panel = pcEl('div', 'wxpc-suggest')
    panel.id = 'wxpc-suggest'
    panel.style.left = `${rect.left}px`
    panel.style.top = `${rect.bottom + 4}px`
    panel.style.width = `${Math.max(rect.width, 220)}px`
    const lower = String(term).toLowerCase()
    words.forEach(word => {
      const row = pcEl('div', 'wxpc-suggest-item')
      const index = word.toLowerCase().indexOf(lower)
      if (term && index >= 0) {
        row.appendChild(document.createTextNode(word.slice(0, index)))
        const em = document.createElement('em')
        em.textContent = word.slice(index, index + term.length)
        row.appendChild(em)
        row.appendChild(document.createTextNode(word.slice(index + term.length)))
      } else {
        row.textContent = word
      }
      row.addEventListener('mousedown', event => {
        event.preventDefault()
        const target = document.getElementById('wxpc-filter')
        if (target) target.value = word
        pcHideSuggest()
        pcStartSearch(word)
      })
      panel.appendChild(row)
    })
    shell.appendChild(panel)
  }

  function pcStartSearch(query) {
    if (!query) return
    pcSearchActive = true
    pcVideos = []
    pcRenderList()
    pcSearchVideos(query).then(items => {
      const input = document.getElementById('wxpc-filter')
      if (pcClean(input?.value || '') !== query) return
      pcVideos = items
      pcSelectedId = items[0]?.id || ''
      pcListSignature = ''
      pcRenderList()
      pcRenderDetail()
    }).catch(() => pcRenderList())
  }

  function pcRenderList() {
    const list = document.getElementById('wxpc-list')
    if (!list) return
    if (pcMode === 'favorites') {
      pcRenderFavoritesPanel()
      return
    }
    const scrollTop = list.scrollTop
    list.replaceChildren()
    const videos = pcFilteredVideos()
    if (!videos.length) {
      const items = pcCurrentItems()
      const emptyText = pcMode === 'followings'
        ? (pcFollowingsLoading ? '正在加载关注列表…' : (pcGetUid() ? '还没有关注任何 UP 主' : '未登录，无法获取关注列表'))
        : (items.length ? (pcSearchActive ? '正在搜索 B 站…' : '没有匹配的会话') : '正在接收视频消息…')
      list.appendChild(pcEl('div', 'wxpc-list-empty', emptyText))
      return
    }
    videos.forEach(video => {
      const button = pcEl('button', `wxpc-conversation${video.id === pcSelectedId ? ' active' : ''}`)
      button.type = 'button'
      button.dataset.id = video.id
      button.title = video.title
      button.appendChild(pcMakeImage(video.cover, 'wxpc-conversation-avatar'))
      const main = pcEl('div', 'wxpc-conversation-main')
      main.appendChild(pcEl('div', 'wxpc-conversation-name', video.author))
      main.appendChild(pcEl('div', 'wxpc-conversation-preview', video.title))
      button.appendChild(main)
      button.appendChild(pcEl('span', 'wxpc-conversation-time', video.time))
      list.appendChild(button)
    })
    list.scrollTop = scrollTop
  }


  function pcAttachAvatarCard(face, actor) {
    const faceButton = pcEl('button', 'wxpc-avatar-button')
    faceButton.type = 'button'
    faceButton.title = '查看资料卡'
    faceButton.appendChild(face)
    faceButton.addEventListener('click', () => {
      const resolved = typeof actor === 'function' ? actor() : Promise.resolve(actor)
      Promise.resolve(resolved).then(info => {
        if (info) pcOpenProfileCard(info, faceButton)
      })
    })
    return faceButton
  }

  // 视频模式下只有作者名，需要按 bvid 反查 UP 主资料
  const pcVideoActorCache = new Map()

  async function pcResolveVideoActor(video) {
    const key = video?.bvid || video?.id || ''
    if (key && pcVideoActorCache.has(key)) return pcVideoActorCache.get(key)
    const fallback = {
      mid: 0,
      name: video?.author || 'B站 UP 主',
      avatar: video?.cover || '',
      sign: '',
      official: '',
      videos: video?.bvid ? [{ bvid: video.bvid, cover: video.cover, title: video.title }] : [],
    }
    let actor = fallback
    try {
      const resp = await fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(key)}`, {
        credentials: 'include'
      })
      const json = await resp.json()
      const owner = json?.code === 0 ? json.data?.owner : null
      if (owner?.mid) {
        actor = {
          mid: owner.mid,
          name: owner.name || fallback.name,
          avatar: normalizeImageUrl(owner.face) || fallback.avatar,
          sign: '',
          official: '',
          videos: fallback.videos,
        }
        try {
          const list = await pcFetchFollowingVideos(owner.mid)
          if (list?.length) {
            actor.videos = list.slice(0, 4).map(item => ({ bvid: item.bvid, cover: item.cover, title: item.title }))
          }
        } catch (error) {
          // 朋友圈缩略图拉取失败时保留单张封面
        }
      }
    } catch (error) {
      actor = fallback
    }
    if (key) pcVideoActorCache.set(key, actor)
    return actor
  }

  function pcAppendMessage(chat, video, text, actor = null) {
    const message = pcEl('div', 'wxpc-message')
    const face = pcMakeImage(video.cover, 'wxpc-message-avatar')
    message.appendChild(actor ? pcAttachAvatarCard(face, actor) : face)
    const bubble = pcEl('div', 'wxpc-bubble')
    bubble.appendChild(pcEl('p', 'wxpc-bubble-text', text))
    message.appendChild(bubble)
    chat.appendChild(message)
  }

  function pcAppendVideoMessage(chat, video, avatar = '', actor = null) {
    const message = pcEl('div', 'wxpc-message')
    const face = pcMakeImage(avatar || video.cover, 'wxpc-message-avatar')
    if (actor) {
      message.appendChild(pcAttachAvatarCard(face, actor))
    } else {
      message.appendChild(face)
    }
    const bubble = pcEl('div', 'wxpc-bubble')
    bubble.appendChild(pcEl('div', 'wxpc-video-title', video.title))
    bubble.appendChild(pcEl('div', 'wxpc-video-author', `${video.author} · ${video.time}`))
    if (video.cover) {
      const cover = pcEl('button', 'wxpc-video-cover')
      cover.type = 'button'
      cover.title = video.bvid ? '在右侧播放' : '打开原页面'
      cover.appendChild(pcMakeImage(video.cover, ''))
      cover.insertAdjacentHTML('beforeend', `<span class="wxpc-play-icon">${PC_ICONS.play}</span>`)
      if (video.duration) cover.appendChild(pcEl('span', 'wxpc-duration', video.duration))
      cover.addEventListener('click', () => {
        if (!video.bvid) {
          window.open(video.href, '_blank', 'noopener')
          return
        }
        const player = document.createElement('iframe')
        player.className = 'wxpc-player'
        player.src = `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(video.bvid)}&autoplay=1`
        player.title = video.title
        player.allow = 'autoplay; fullscreen; picture-in-picture'
        player.allowFullscreen = true
        cover.replaceWith(player)
      })
      bubble.appendChild(cover)
    }
    message.appendChild(bubble)
    chat.appendChild(message)
  }

  // —— 微信资料卡：点击聊天区头像后浮出 ——
  let pcCardMask = null
  let pcCardAnchor = null
  let pcToastTimer = 0

  function pcToast(text) {
    const shell = document.getElementById('wxpc-shell')
    if (!shell) return
    let toast = document.getElementById('wxpc-toast')
    if (!toast) {
      toast = pcEl('div')
      toast.id = 'wxpc-toast'
      shell.appendChild(toast)
    }
    toast.textContent = text
    toast.classList.add('show')
    clearTimeout(pcToastTimer)
    pcToastTimer = setTimeout(() => toast.classList.remove('show'), 1600)
  }

  function pcCardEscape(event) {
    if (event.key === 'Escape') pcCloseProfileCard()
  }

  function pcCloseProfileCard() {
    if (pcCardMask) pcCardMask.remove()
    pcCardMask = null
    pcCardAnchor = null
    document.removeEventListener('keydown', pcCardEscape, true)
    window.removeEventListener('scroll', pcCloseProfileCard, true)
    window.removeEventListener('resize', pcCloseProfileCard)
  }

  function pcCardRow(label, value) {
    const row = pcEl('div', 'wxpc-card-row')
    row.appendChild(pcEl('span', 'wxpc-card-label', label))
    row.appendChild(pcEl('span', 'wxpc-card-value', value))
    return row
  }

  function pcPlaceCard(card, anchor) {
    const gap = 12
    const rect = anchor.getBoundingClientRect()
    const box = card.getBoundingClientRect()
    let left = rect.right + gap
    if (left + box.width > window.innerWidth - 8) left = rect.left - box.width - gap
    left = Math.max(8, Math.min(left, window.innerWidth - box.width - 8))
    let top = rect.top
    if (top + box.height > window.innerHeight - 8) top = window.innerHeight - box.height - 8
    card.style.left = `${Math.round(left)}px`
    card.style.top = `${Math.round(Math.max(8, top))}px`
  }

  function pcOpenProfileCard(actor, anchor) {
    if (!actor) return
    if (pcCardMask && pcCardAnchor === anchor) {
      pcCloseProfileCard()
      return
    }
    pcCloseProfileCard()
    const shell = document.getElementById('wxpc-shell')
    if (!shell) return

    const mask = pcEl('div', 'wxpc-card-mask')
    const card = pcEl('div', 'wxpc-card')

    const head = pcEl('div', 'wxpc-card-head')
    head.appendChild(pcMakeImage(actor.avatar, 'wxpc-card-face'))
    const identity = pcEl('div', 'wxpc-card-id')
    identity.appendChild(pcEl('div', 'wxpc-card-name', actor.name || 'B站 UP 主'))
    identity.appendChild(pcEl('div', 'wxpc-card-line', `微信号：bili_${actor.mid || 'unknown'}`))
    identity.appendChild(pcEl('div', 'wxpc-card-line', '地区：B站'))
    head.appendChild(identity)
    card.appendChild(head)

    const profile = pcEl('div', 'wxpc-card-section')
    profile.appendChild(pcEl('div', 'wxpc-card-title', '朋友资料'))
    profile.appendChild(pcCardRow('备注', actor.name || '—'))
    profile.appendChild(pcCardRow('个性签名', actor.sign || '这个人很懒，什么都没写'))
    if (actor.official) profile.appendChild(pcCardRow('认证', actor.official))
    card.appendChild(profile)

    const album = pcEl('div', 'wxpc-card-section')
    album.appendChild(pcEl('div', 'wxpc-card-title', '朋友圈'))
    const shots = (actor.videos || []).filter(video => video.cover).slice(0, 4)
    if (shots.length) {
      const grid = pcEl('div', 'wxpc-card-album')
      shots.forEach(video => {
        const button = pcEl('button')
        button.type = 'button'
        button.title = video.title || ''
        button.appendChild(pcMakeImage(video.cover, ''))
        button.addEventListener('click', () => {
          if (!actor.mid) {
            pcToast('没有找到这位 UP 主的主页')
            return
          }
          mountUpMoments(actor)
        })
        grid.appendChild(button)
      })
      album.appendChild(grid)
    } else {
      album.appendChild(pcEl('div', 'wxpc-card-line', '暂无朋友圈内容'))
    }
    card.appendChild(album)

    const more = pcEl('div', 'wxpc-card-section')
    more.appendChild(pcEl('div', 'wxpc-card-title', '更多信息'))
    more.appendChild(pcCardRow('来源', '通过 B 站关注列表添加'))
    more.appendChild(pcCardRow('B站UID', String(actor.mid || '未知')))
    card.appendChild(more)

    const actions = pcEl('div', 'wxpc-card-actions')
    const makeAction = (icon, label, onClick) => {
      const button = pcEl('button', 'wxpc-card-action')
      button.type = 'button'
      button.insertAdjacentHTML('afterbegin', PC_ICONS[icon])
      button.appendChild(pcEl('span', '', label))
      button.addEventListener('click', onClick)
      return button
    }
    actions.appendChild(makeAction('chat', '发消息', () => {
      if (!actor.mid) return
      window.open(`https://message.bilibili.com/#/whisper/mid${actor.mid}`, '_blank', 'noopener')
    }))
    actions.appendChild(makeAction('phone', '语音聊天', () => pcToast('B 站暂不支持语音聊天')))
    actions.appendChild(makeAction('video', '视频聊天', () => pcToast('B 站暂不支持视频聊天')))
    card.appendChild(actions)

    mask.appendChild(card)
    mask.addEventListener('click', pcCloseProfileCard)
    card.addEventListener('click', event => event.stopPropagation())
    shell.appendChild(mask)
    pcPlaceCard(card, anchor)
    pcCardMask = mask
    pcCardAnchor = anchor
    document.addEventListener('keydown', pcCardEscape, true)
    window.addEventListener('scroll', pcCloseProfileCard, true)
    window.addEventListener('resize', pcCloseProfileCard)
  }

  function pcRenderDetail() {
    const chat = document.getElementById('wxpc-chat')
    const heading = document.getElementById('wxpc-detail-title')
    if (!chat || !heading) return
    pcCloseProfileCard()
    if (pcMode === 'favorites') {
      pcRenderFavoritesChat()
      return
    }

    // —— 关注列表模式：渲染 UP 主的视频聊天记录 ——
    if (pcMode === 'followings') {
      const f = pcFollowings.find(it => it.id === pcSelectedId)
      chat.replaceChildren()
      document.querySelectorAll('#wxpc-shell .wxpc-open').forEach(link => {
        if (f?.href) {
          link.href = f.href
          link.style.visibility = 'visible'
        } else {
          link.removeAttribute('href')
          link.style.visibility = 'hidden'
        }
      })
      heading.textContent = f ? f.author : '我的关注'
      if (!f) {
        chat.appendChild(pcEl('div', 'wxpc-empty-chat', pcFollowingsLoading ? '正在加载关注列表…' : '从左侧选择一位关注的 UP 主'))
        return
      }

      chat.appendChild(pcEl('div', 'wxpc-empty-chat', '正在加载发布内容…'))
      pcFetchFollowingVideos(f.mid).then(videos => {
        if (pcMode !== 'followings' || pcSelectedId !== f.id) return
        chat.replaceChildren()
        if (!videos.length) {
          chat.appendChild(pcEl('div', 'wxpc-empty-chat', '这位 UP 主暂时没有发布视频'))
          return
        }
        const actor = {
          mid: f.mid,
          name: f.author,
          avatar: f.cover,
          sign: f.sign,
          official: f.official,
          videos: videos.map(video => ({ bvid: video.bvid, cover: video.cover, title: video.title }))
        }
        videos.forEach(video => {
          const pubdate = Math.floor(video.date.getTime() / 1000)
          const item = {
            id: video.bvid,
            bvid: video.bvid,
            href: `https://www.bilibili.com/video/${video.bvid}`,
            title: video.title,
            author: f.author,
            cover: video.cover,
            duration: video.duration,
            pubdate,
            time: pcFormatPublishTime(pubdate),
          }
          chat.appendChild(pcEl('div', 'wxpc-time', item.time))
          pcAppendVideoMessage(chat, item, f.cover, actor)
        })
        chat.scrollTop = 0
      }).catch(() => {
        if (pcMode !== 'followings' || pcSelectedId !== f.id) return
        pcFollowingVideoCache.delete(f.mid)
        chat.replaceChildren()
        chat.appendChild(pcEl('div', 'wxpc-empty-chat', '暂时无法加载发布内容，请稍后重新选择该 UP 主'))
      })
      return
    }

    // —— 视频模式：原有逻辑 ——
    const video = pcVideos.find(item => item.id === pcSelectedId)
    chat.replaceChildren()
    document.querySelectorAll('#wxpc-shell .wxpc-open').forEach(link => {
      if (video?.href) {
        link.href = video.href
        link.style.visibility = 'visible'
      } else {
        link.removeAttribute('href')
        link.style.visibility = 'hidden'
      }
    })
    if (!video) {
      heading.textContent = pcRouteLabel || '微信'
      chat.appendChild(pcEl('div', 'wxpc-empty-chat', pcRouteLabel ? `当前在 ${pcRouteLabel}` : '从左侧选择一个视频会话'))
      return
    }
    const routeTag = pcRouteLabel && pcRouteLabel !== '推荐' ? `【${pcRouteLabel}】` : ''
    heading.textContent = `${routeTag}${video.author}`
    chat.appendChild(pcEl('div', 'wxpc-time', video.pubdate ? pcFormatPublishTime(video.pubdate) : video.time))
    const actor = () => pcResolveVideoActor(video)
    pcAppendMessage(chat, video, '为你推荐了一个视频，点击封面可在右侧播放。', actor)

    pcAppendVideoMessage(chat, video, '', actor)
    chat.scrollTop = 0
  }

  function pcSelect(id) {
    if (!pcCurrentItems().some(it => it.id === id)) return
    pcSelectedId = id
    pcRenderList()
    pcRenderDetail()
  }

  // —— 模式切换 ——
  function pcEnterFollowings() {
    pcExitFavorites()
    pcMode = 'followings'
    pcSelectedId = pcFollowings[0]?.id || ''
    pcRenderList()
    pcRenderDetail()
    pcSyncRailActive()
    pcFetchFollowings().then(() => {
      if (pcMode === 'followings') {
        if (!pcSelectedId) pcSelectedId = pcFollowings[0]?.id || ''
        pcRenderList()
        pcRenderDetail()
      }
    })
  }

  function pcExitFollowings() {
    if (pcMode === 'videos') return
    pcMode = 'videos'
    pcSelectedId = pcVideos[0]?.id || ''
  }

  // —— 收藏模式（rail 第三个图标） ——
  let pcFavorites = []
  let pcFavoriteGroups = { created: [], collected: [], toview: [] }
  let pcFavView = { type: 'all', id: '', title: '全部收藏' }
  let pcFavExpanded = new Set(['created'])
  let pcFavoritesRequest = null
  let pcFavoritesError = ''

  function pcFormatFavDate(ts) {
    if (!ts) return ''
    const date = new Date(ts * 1000)
    const now = new Date()
    const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`
    return date.getFullYear() === now.getFullYear() ? monthDay : `${date.getFullYear()}年${monthDay}`
  }

  function pcFetchFolderItems(mediaId, folderTitle) {
    return fetch(
      `https://api.bilibili.com/x/v3/fav/resource/list?media_id=${mediaId}&pn=1&ps=20&order=mtime&platform=web`,
      { credentials: 'include' }
    )
      .then(resp => resp.json())
      .then(json => {
        if (json?.code !== 0) return []
        return (json.data?.medias || []).map(media => {
          const pubtime = Number(media.pubtime) || 0
          return {
            id: media.bvid || String(media.id),
            bvid: media.bvid || '',
            href: media.bvid ? `https://www.bilibili.com/video/${media.bvid}` : '',
            title: media.title || '',
            author: media.upper?.name || '',
            cover: normalizeImageUrl(media.cover),
            duration: media.duration ? formatPopularDuration(media.duration) : '',
            folder: folderTitle,
            pubtime,
            time: pcFormatFavDate(pubtime),
          }
        })
      })
      .catch(() => [])
  }

  async function fetchFavoriteGroups() {
    const nav = await fetch('https://api.bilibili.com/x/web-interface/nav', { credentials: 'include' })
      .then(resp => resp.json())
    const mid = nav?.data?.mid
    if (!mid) throw new Error('not login')

    const createdResp = await fetch(`https://api.bilibili.com/x/v3/fav/folder/created/list-all?up_mid=${mid}`, {
      credentials: 'include'
    }).then(resp => resp.json())
    const createdRaw = (createdResp?.data?.list || []).slice(0, 6)

    const collectedResp = await fetch(
      `https://api.bilibili.com/x/v3/fav/folder/collected/list?up_mid=${mid}&pn=1&ps=20`,
      { credentials: 'include' }
    ).then(resp => resp.json()).catch(() => null)
    const collectedRaw = (collectedResp?.data?.list || []).slice(0, 8)

    const toviewResp = await fetch('https://api.bilibili.com/x/v2/history/toview', { credentials: 'include' })
      .then(resp => resp.json())
      .catch(() => null)
    const toview = (toviewResp?.data?.list || []).map(video => {
      const pubtime = Number(video.add_at || video.pubdate) || 0
      return {
        id: video.bvid || String(video.aid),
        bvid: video.bvid || '',
        href: video.bvid ? `https://www.bilibili.com/video/${video.bvid}` : '',
        title: video.title || '',
        author: video.owner?.name || '',
        cover: normalizeImageUrl(video.pic),
        duration: video.duration ? formatPopularDuration(video.duration) : '',
        folder: '稍后再看',
        pubtime,
        time: pcFormatFavDate(pubtime),
      }
    })

    const pageItems = await Promise.all(createdRaw.map(folder => pcFetchFolderItems(folder.id, folder.title)))
    const created = createdRaw.map((folder, index) => ({
      id: String(folder.id),
      title: folder.title || '未命名收藏夹',
      count: Number(folder.media_count) || pageItems[index].length,
      items: pageItems[index],
    }))
    const collected = collectedRaw.map(folder => ({
      id: String(folder.id),
      title: folder.title || '未命名收藏夹',
      count: Number(folder.media_count) || 0,
      items: null,
    }))

    const seen = new Set()
    const merged = []
    ;[...pageItems.flat(), ...toview].forEach(item => {
      if (!item.bvid || seen.has(item.bvid)) return
      seen.add(item.bvid)
      merged.push(item)
    })
    merged.sort((a, b) => b.pubtime - a.pubtime)
    return { created, collected, toview, all: merged }
  }

  function pcLoadFavorites() {
    if (pcFavoritesRequest) return
    pcFavoritesError = ''
    pcFavoritesRequest = fetchFavoriteGroups()
      .then(data => {
        pcFavoriteGroups = { created: data.created, collected: data.collected, toview: data.toview }
        pcFavorites = data.all
        pcFavoritesRequest = null
        if (pcMode === 'favorites') {
          pcRenderFavoritesPanel()
          pcRenderFavoritesChat()
        }
      })
      .catch(() => {
        pcFavoritesRequest = null
        pcFavoritesError = '收藏加载失败，请确认已登录 B 站后重试'
        if (pcMode === 'favorites') pcRenderFavoritesChat()
      })
    if (pcMode === 'favorites') pcRenderFavoritesChat()
  }

  function pcFavoriteItems() {
    if (pcFavView.type === 'created') {
      return pcFavoriteGroups.created.find(item => item.id === pcFavView.id)?.items || []
    }
    if (pcFavView.type === 'collected') {
      return pcFavoriteGroups.collected.find(item => item.id === pcFavView.id)?.items || []
    }
    if (pcFavView.type === 'toview') return pcFavoriteGroups.toview || []
    return pcFavorites
  }

  function pcSelectFavGroup(type, id, title) {
    pcFavView = { type, id, title }
    if (type === 'collected') {
      const folder = pcFavoriteGroups.collected.find(item => item.id === id)
      if (folder && !folder.items) {
        folder.items = []
        pcFetchFolderItems(id, folder.title).then(items => {
          folder.items = items
          folder.count = items.length || folder.count
          if (pcMode === 'favorites') {
            pcRenderFavoritesPanel()
            pcRenderFavoritesChat()
          }
        })
      }
    }
    pcRenderFavoritesPanel()
    pcRenderFavoritesChat()
  }

  function pcRenderFavoritesPanel() {
    const list = document.getElementById('wxpc-list')
    if (!list) return
    list.replaceChildren()

    const note = pcEl('button', 'wxpc-fav-note')
    note.type = 'button'
    note.innerHTML = `${PC_ICONS.note}<span>写笔记</span>`
    note.addEventListener('click', () => pcToast('B 站暂不支持写笔记'))
    list.appendChild(note)

    const all = pcEl('div', 'wxpc-fav-all')
    all.innerHTML = `${PC_ICONS.grid}<span>全部收藏</span><span class="wxpc-fav-count">${pcFavorites.length}</span>`
    all.addEventListener('click', () => {
      pcFavView = { type: 'all', id: '', title: '全部收藏' }
      pcRenderFavoritesPanel()
      pcRenderFavoritesChat()
    })
    list.appendChild(all)

    const addGroup = (key, title, rows) => {
      const expanded = pcFavExpanded.has(key)
      const row = pcEl('div', 'wxpc-fav-group' + (expanded ? ' expanded' : ''))
      row.innerHTML = `<span class="wxpc-fav-group-title">${escHtml(title)}</span>`
        + '<svg class="wxpc-fav-arrow" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"></path></svg>'
      row.addEventListener('click', () => {
        if (pcFavExpanded.has(key)) pcFavExpanded.delete(key)
        else pcFavExpanded.add(key)
        pcRenderFavoritesPanel()
      })
      list.appendChild(row)
      if (!expanded) return
      if (!rows.length) {
        list.appendChild(pcEl('div', 'wxpc-fav-child is-empty', '暂无内容'))
        return
      }
      rows.forEach(child => {
        const active = pcFavView.type === key && pcFavView.id === child.id
        const sub = pcEl('div', 'wxpc-fav-child' + (active ? ' is-active' : ''))
        sub.innerHTML = `<span>${escHtml(child.title)}</span><span class="wxpc-fav-count">${child.count || ''}</span>`
        sub.addEventListener('click', () => pcSelectFavGroup(key, child.id, child.title))
        list.appendChild(sub)
      })
    }

    addGroup('created', '我创建的收藏夹', pcFavoriteGroups.created)
    addGroup('collected', '我追的合集/收藏夹', pcFavoriteGroups.collected)
    addGroup('other', '其他收藏', [])

    const toview = pcEl('div', 'wxpc-fav-single', '稍后再看')
    toview.addEventListener('click', () => pcSelectFavGroup('toview', '', '稍后再看'))
    list.appendChild(toview)

    const notes = pcEl('div', 'wxpc-fav-single', '我的笔记本')
    notes.addEventListener('click', () => pcToast('B 站暂不支持笔记本'))
    list.appendChild(notes)
  }

  function pcRenderFavoritesChat() {
    const chat = document.getElementById('wxpc-chat')
    const heading = document.getElementById('wxpc-detail-title')
    if (!chat || !heading) return
    heading.textContent = pcFavView.title || '全部收藏'
    document.querySelectorAll('#wxpc-shell .wxpc-open').forEach(link => {
      link.removeAttribute('href')
      link.style.visibility = 'hidden'
    })
    if (pcFavoritesRequest) {
      chat.innerHTML = '<div class="wxpc-fav-status"><span class="spinner"></span>正在加载收藏…</div>'
      return
    }
    if (pcFavoritesError) {
      chat.innerHTML = `<div class="wxpc-fav-status">${escHtml(pcFavoritesError)}</div>`
      return
    }
    const query = pcClean(document.getElementById('wxpc-filter')?.value || '')
    const source = pcFavoriteItems()
    const items = query
      ? source.filter(item => `${item.title}${item.author}`.includes(query))
      : source
    if (!items.length) {
      chat.innerHTML = `<div class="wxpc-fav-status">${query ? '没有匹配的收藏' : '这里还没有收藏的视频'}</div>`
      return
    }
    const wrap = pcEl('div', 'wxpc-fav-cards')
    items.forEach(item => {
      const card = pcEl('button', 'wxpc-fav-card')
      card.type = 'button'
      if (item.cover) card.appendChild(pcMakeImage(item.cover, 'wxpc-fav-cover'))
      const body = pcEl('div', 'wxpc-fav-body')
      body.appendChild(pcEl('div', 'wxpc-fav-title', item.title))
      const meta = pcEl('div', 'wxpc-fav-meta')
      meta.appendChild(pcEl('span', '', item.author || 'B站'))
      if (item.duration) meta.appendChild(pcEl('span', '', item.duration))
      if (item.folder) meta.appendChild(pcEl('span', '', item.folder))
      body.appendChild(meta)
      card.appendChild(body)
      card.appendChild(pcEl('div', 'wxpc-fav-date', item.time))
      card.addEventListener('click', () => {
        if (item.href) window.open(item.href, '_blank', 'noopener')
      })
      wrap.appendChild(card)
    })
    chat.replaceChildren(wrap)
  }

  function pcEnterFavorites() {
    const shell = document.getElementById('wxpc-shell')
    if (!shell) return
    if (pcMode === 'favorites') return
    if (pcMode === 'followings') pcExitFollowings()
    pcMode = 'favorites'
    shell.classList.add('wxpc-fav-mode')
    const filter = document.getElementById('wxpc-filter')
    if (filter) {
      filter.value = ''
      filter.placeholder = '搜索收藏'
    }
    pcSyncRailActive()
    pcRenderFavoritesPanel()
    pcLoadFavorites()
    pcRenderFavoritesChat()
  }

  function pcExitFavorites() {
    if (pcMode !== 'favorites') return
    pcMode = 'videos'
    document.getElementById('wxpc-shell')?.classList.remove('wxpc-fav-mode')
    const filter = document.getElementById('wxpc-filter')
    if (filter) {
      filter.value = ''
      filter.placeholder = '搜索 B 站 / 筛选会话'
    }
    pcListSignature = ''
  }

  function pcSyncVideos(force = false) {
    if (!document.getElementById('wxpc-shell')) return
    if (pcMode === 'followings') return  // 关注模式下不重新读视频
    if (pcMode === 'favorites') return   // 收藏模式下不重新读视频
    if (pcSearchActive) return           // 搜索结果模式下不要被页面视频覆盖
    const videos = pcReadVideos()
    const signature = JSON.stringify(videos.map(video => [video.id, video.title, video.author, video.time, video.cover]))
    if (!force && signature === pcListSignature) return
    pcListSignature = signature
    pcVideos = videos
    if (!pcVideos.some(video => video.id === pcSelectedId)) {
      pcSelectedId = pcVideos[0]?.id || ''
    }
    pcRenderList()
    pcRenderDetail()
    pcHydratePublishTimes(videos)
  }

  function pcScheduleSync() {
    if (pcSyncPending || !document.getElementById('wxpc-shell')) return
    pcSyncPending = true
    requestAnimationFrame(() => {
      pcSyncPending = false
      pcSyncVideos()
    })
  }

  function pcMount() {
    if (document.getElementById('wxpc-shell')) return
    const shell = pcEl('div')
    shell.id = 'wxpc-shell'
    shell.dataset.version = '0.4.8'
    shell.innerHTML = `
      <aside class="wxpc-rail">
        <div class="wxpc-profile" id="wxpc-profile">B</div>
        <nav class="wxpc-rail-nav" aria-label="功能导航">
          <a class="wxpc-rail-button" data-route="home" href="#" title="推荐">${PC_ICONS.chat}<span class="wxpc-unread"></span></a>
          <a class="wxpc-rail-button" data-route="dynamic" href="#" title="动态（关注列表）">${PC_ICONS.contacts}</a>
          <a class="wxpc-rail-button" data-route="favorites" href="#" title="收藏">${PC_ICONS.cube}</a>
          <a class="wxpc-rail-button" data-route="popular" href="#" title="热门">${PC_ICONS.compass}</a>
        </nav>
        <div class="wxpc-rail-bottom">
          <button class="wxpc-rail-button" id="wxpc-theme" type="button" title="切换深浅色">${PC_ICONS.moon}</button>
          <a class="wxpc-rail-button" href="https://www.bilibili.com/history" target="_blank" rel="noopener" title="历史记录">${PC_ICONS.menu}</a>
        </div>
      </aside>
      <section class="wxpc-list-panel" aria-label="视频会话">
        <header class="wxpc-list-header">
          <label class="wxpc-list-search" title="输入筛选会话，按 Enter 搜索整个 B 站">${PC_ICONS.search}<input id="wxpc-filter" type="search" placeholder="搜索 B 站 / 筛选会话" autocomplete="off"></label>
          <button class="wxpc-refresh" id="wxpc-refresh" type="button" title="刷新推荐">${PC_ICONS.refresh}</button>
        </header>
        <div class="wxpc-conversation-list" id="wxpc-list"></div>
      </section>
      <main class="wxpc-main">
        <header class="wxpc-detail-header">
          <div class="wxpc-detail-title" id="wxpc-detail-title">微信</div>
          <div class="wxpc-header-actions">
            <button class="wxpc-icon-action" id="wxpc-copy" type="button" title="复制视频链接">${PC_ICONS.copy}</button>
            <a class="wxpc-icon-action wxpc-open" target="_blank" rel="noopener" title="在 B 站打开">${PC_ICONS.external}</a>
          </div>
        </header>
        <div class="wxpc-chat" id="wxpc-chat"></div>
        <footer class="wxpc-composer">
          <div class="wxpc-toolbar">
            <button class="wxpc-icon-action" id="wxpc-copy-bottom" type="button" title="复制视频链接">${PC_ICONS.copy}</button>
            <a class="wxpc-icon-action wxpc-open" target="_blank" rel="noopener" title="打开原视频">${PC_ICONS.external}</a>
          </div>
          <textarea id="wxpc-query" placeholder="搜索 B 站视频" aria-label="搜索 B 站视频"></textarea>
          <div class="wxpc-composer-bottom">
            <span class="wxpc-enter-tip" id="wxpc-tip">Enter 搜索</span>
            <button class="wxpc-send" id="wxpc-send" type="button">搜索</button>
          </div>
        </footer>
      </main>
    `
    document.body.appendChild(shell)
    document.documentElement.classList.add('wx-shell-active')
    pcListSignature = ''

    const profileSrc = pcImageUrl(document.querySelector('.right-entry__avatar img, .bili-avatar img, .right-entry img'))
    if (profileSrc) {
      const profile = document.getElementById('wxpc-profile')
      profile.replaceChildren(pcMakeImage(profileSrc, ''))
    }
    loadPopularUser()

    document.getElementById('wxpc-list').addEventListener('click', event => {
      const item = event.target.closest('.wxpc-conversation')
      if (item) pcSelect(item.dataset.id)
    })
    const filterInput = document.getElementById('wxpc-filter')
    filterInput.addEventListener('input', () => {
      if (pcMode === 'favorites') {
        pcRenderList()
        return
      }
      const query = pcClean(filterInput.value)
      clearTimeout(pcSearchTimer)
      clearTimeout(pcSuggestTimer)
      if (!query) {
        pcHideSuggest()
        if (pcSearchActive) {
          pcSearchActive = false
          pcVideos = pcReadVideos()
          pcListSignature = ''
          pcRenderList()
          pcRenderDetail()
        } else {
          pcRenderList()
        }
        return
      }
      if (pcFilteredVideos().length) {
        if (pcSearchActive) {
          pcSearchActive = false
          pcVideos = pcReadVideos()
          pcListSignature = ''
        }
        pcRenderList()
        return
      }
      // 输入即拉取搜索联想词
      pcSuggestWords = []
      pcSuggestTimer = setTimeout(() => {
        pcFetchSuggest(query).then(words => {
          if (pcClean(document.getElementById('wxpc-filter')?.value || '') !== query) return
          pcSuggestWords = words
          pcRenderSuggest(words, query)
        })
      }, 220)

      // 没有联想词时才直接搜 B 站
      pcSearchTimer = setTimeout(() => {
        if (pcSuggestWords.length) return
        pcStartSearch(query)
      }, 1000)
    })
    filterInput.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return
      const query = pcClean(event.currentTarget.value)
      if (!query) return
      event.preventDefault()
      window.open(`https://search.bilibili.com/all?keyword=${encodeURIComponent(query)}`, '_blank', 'noopener')
    })
    document.getElementById('wxpc-refresh').addEventListener('click', () => location.reload())
    document.getElementById('wxpc-theme').addEventListener('click', () => {
      document.getElementById('wx-theme-toggle')?.click()
    })

    // 拦截 rail 按钮的导航点击，保持当前窗口并同步 active 态
    shell.querySelectorAll('.wxpc-rail-nav .wxpc-rail-button[data-route]').forEach(btn => {
      btn.addEventListener('click', event => {
        const route = btn.dataset.route

        // —— 收藏模式：在当前壳里切换模式，不导航 ——
        if (route === 'favorites') {
          event.preventDefault()
          pcEnterFavorites()
          return
        }

        // —— 关注列表模式（dynamic）：在当前壳里切换模式，不导航 ——
        if (route === 'dynamic') {
          event.preventDefault()
          pcEnterFollowings()
          return
        }

        // —— 视频模式（home/popular）：退出关注模式 + 导航 ——
        const url = {
          home: 'https://www.bilibili.com/',
          popular: 'https://www.bilibili.com/v/popular/all/'
        }[route]
        if (!url) return
        if (route === 'home' || route === 'popular') {
          event.preventDefault()
          pcExitFavorites()
          pcExitFollowings()
          location.href = url
        }
      })
    })

    async function copyLink() {
      const video = pcVideos.find(item => item.id === pcSelectedId)
      const tip = document.getElementById('wxpc-tip')
      if (!video?.href) return
      try {
        await navigator.clipboard.writeText(video.href)
        tip.textContent = '链接已复制'
      } catch (e) {
        tip.textContent = '复制失败'
      }
      setTimeout(() => { tip.textContent = 'Enter 搜索' }, 1600)
    }
    document.getElementById('wxpc-copy').addEventListener('click', copyLink)
    document.getElementById('wxpc-copy-bottom').addEventListener('click', copyLink)

    function submitSearch() {
      const input = document.getElementById('wxpc-query')
      const query = pcClean(input.value)
      if (!query) return
      window.open(`https://search.bilibili.com/all?keyword=${encodeURIComponent(query)}`, '_blank', 'noopener')
    }
    document.getElementById('wxpc-send').addEventListener('click', submitSearch)
    document.getElementById('wxpc-query').addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        submitSearch()
      }
    })

    pcSyncVideos(true)
    setTimeout(() => pcSyncVideos(), 800)
  }

  let pcRouteKey = ''
  let pcRouteLabel = ''

  function pcResolveRoute() {
    const host = location.hostname
    const path = location.pathname
    if (host === 'www.bilibili.com') {
      if (path === '/' || path === '/index.html') return { key: 'home', label: '推荐' }
      if (path.startsWith('/v/popular/')) return { key: 'popular', label: '热门' }
      if (path.startsWith('/v/channel/')) return { key: 'channel', label: '频道' }
      if (path.startsWith('/c/')) return { key: 'channel', label: '分区' }
      if (path.startsWith('/v/')) return { key: 'channel', label: '频道' }
    } else if (host === 'search.bilibili.com') {
      return { key: 'search', label: '搜索结果' }
    }
    return { key: '', label: '' }
  }

  function pcSyncRailActive() {
    let shell = document.getElementById('wxpc-shell')
    if (!shell) return
    shell.querySelectorAll('.wxpc-rail-button').forEach(btn => btn.classList.remove('active'))

    // 关注列表模式：直接高亮 dynamic 按钮
    if (pcMode === 'followings') {
      shell.querySelector('.wxpc-rail-button[data-route="dynamic"]')?.classList.add('active')
      return
    }
    // 收藏模式：高亮 favorites 按钮
    if (pcMode === 'favorites') {
      shell.querySelector('.wxpc-rail-button[data-route="favorites"]')?.classList.add('active')
      return
    }

    let key = pcRouteKey
    if (!key) {
      // fallback：如果闭包变量还没赋值，用当前路由重算
      const r = pcResolveRoute()
      key = r.key
      pcRouteKey = key
      pcRouteLabel = r.label
    }
    if (!key) return
    const targetKey = key === 'channel' ? 'home' : key
    const btn = shell.querySelector(`.wxpc-rail-button[data-route="${targetKey}"]`)
    btn?.classList.add('active')
  }

  function pcSyncRoute() {
    const r = pcResolveRoute()
    pcRouteKey = r.key
    pcRouteLabel = r.label

    if (r.key === 'popular') {
      document.documentElement.classList.remove('wxpc-active', 'wx-shell-active')
      document.getElementById('wxpc-shell')?.remove()
      pcListSignature = ''
      mountPopularMoments()
      return
    }

    unmountPopularMoments()
    const active = !!r.key
    document.documentElement.classList.toggle('wxpc-active', active)
    if (active) {
      pcMount()
      pcSyncRailActive()
      pcRenderDetail()
    } else {
      document.documentElement.classList.remove('wx-shell-active')
      document.getElementById('wxpc-shell')?.remove()
      pcListSignature = ''
    }
  }

  // 4.5 DOM 就绪后挂按钮，并启动轻量守护
  function boot() {
    // space.bilibili.com 走独立的朋友圈皮肤
    if (location.hostname === 'space.bilibili.com') {
      bootSpaceMoments()
      return
    }
    mountToggle()
    ensureTheme()

    // 守护 html 属性（确保 data-wx 不丢）
    const htmlMo = new MutationObserver(ensureTheme)
    htmlMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-wx', 'class'] })

    // 守护按钮——如果被 SPA 干掉就重新挂
    const toggleMo = new MutationObserver(() => {
      if (!document.getElementById('wx-theme-toggle')) {
        mountToggle()
      }
    })
    toggleMo.observe(document.documentElement, { childList: true, subtree: true })

    // ---- M2：卡片守护 ----
    // 骨架屏消失后，重新显示真实卡片（CSS 用 :has() 隐藏骨架屏卡片，但需要确认真实卡片没有残留 display:none）
    function cardGuard() {
      document.querySelectorAll('.bili-video-card').forEach(card => {
        // 骨架屏：跳过，CSS 已经隐藏
        if (card.querySelector('.bili-video-card__skeleton')) return
        // 真实卡片：确保没有被意外隐藏
        if (card.style.display === 'none') card.style.display = ''
        card.classList.add('wx-m2-cell')
      })
      pcScheduleSync()
      if (pcRouteKey === 'popular') updatePopularMoments()
    }

    // 路由钩子——B站 pushState/replaceState 切换后，卡片列表会重建
    // 我们的 CSS 会自动生效（因为有 html[data-wx] 前缀），
    // 但骨架屏隐藏逻辑需要重新跑一遍
    let selfMutating = false
    let pendingGuard = false
    function scheduleGuard() {
      if (pendingGuard || selfMutating) return
      pendingGuard = true
      requestAnimationFrame(() => {
        pendingGuard = false
        selfMutating = true
        try { cardGuard() } finally {
          requestAnimationFrame(() => { selfMutating = false })
        }
      })
    }

    // 监听 feed 容器新增卡片（无限滚动）
    const feedMo = new MutationObserver(scheduleGuard)
    // 找一下 feed 容器
    const feedRoots = document.querySelectorAll(
      '.bili-feed4-layout, .recommended-container_floor-aside, .feed2'
    )
    feedRoots.forEach(root => {
      feedMo.observe(root, { childList: true, subtree: true })
    })

    // SPA 路由钩子
    function hookRoute(onChange) {
      try {
        for (const method of ['pushState', 'replaceState']) {
          const original = history[method]
          history[method] = function (...args) {
            const result = original.apply(this, args)
            queueMicrotask(() => onChange(location.href))
            return result
          }
        }
        window.addEventListener('popstate', () => onChange(location.href))
      } catch (e) { /* 某些浏览器可能阻止 patch */ }
    }
    hookRoute(() => {
      pcSyncRoute()
      // 路由切换后，等待 React 渲染一轮再跑
      setTimeout(scheduleGuard, 150)
    })

    // 首次执行
    cardGuard()
    pcSyncRoute()
    if (sessionStorage.getItem('wxpcEnterFollowings') === '1' && pcRouteKey === 'home') {
      sessionStorage.removeItem('wxpcEnterFollowings')
      pcEnterFollowings()
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true })
  } else {
    boot()
  }

  // 手动重载入口（用于开发调试 / 热更新）
  window.__wxpcReload = () => {
    document.getElementById('wxpc-shell')?.remove()
    document.documentElement.classList.remove('wxpc-active', 'wx-shell-active')
    pcMount()
    pcSyncRoute()
  }

  /* ==========================================================================
   * 5. UP 主个人空间 · 微信朋友圈皮肤
   * ========================================================================== */

  const MOMENTS_CSS = `
html.wx-moments-active body { overflow: hidden !important; }
html.wx-moments-active body > *:not(#wx-moments) { display: none !important; }

#wx-moments {
  position: fixed; inset: 0; z-index: 99999;
  background: #fff; overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
  color: #191919;
}
#wx-moments * { box-sizing: border-box; }

/* ── 封面区 ── */
.wxm-cover {
  position: relative; width: 100%; height: 340px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  overflow: visible;
}
.wxm-cover img.cover-bg {
  width: 100%; height: 100%; object-fit: cover; display: block;
}
.wxm-cover .wxm-up-info {
  position: absolute; right: 24px; bottom: -24px;
  display: flex; align-items: flex-end; gap: 12px;
}
.wxm-up-info .wxm-up-name {
  font-size: 20px; font-weight: 600; color: #fff;
  text-shadow: 0 1px 4px rgba(0,0,0,.4);
  padding-bottom: 32px; white-space: nowrap;
}
.wxm-up-info .wxm-up-avatar {
  width: 72px; height: 72px; border-radius: 8px;
  border: 3px solid #fff; background: #fff;
  box-shadow: 0 2px 8px rgba(0,0,0,.15);
  object-fit: cover;
}

/* ── 时间线 ── */
.wxm-timeline {
  max-width: 640px; margin: 0 auto; padding: 48px 20px 60px;
}
.wxm-item {
  display: flex; gap: 16px; margin-bottom: 28px;
  animation: wxmFadeIn .3s ease;
}
@keyframes wxmFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

/* 日期标签 */
.wxm-date {
  flex-shrink: 0; width: 56px; text-align: right; padding-top: 2px;
  font-size: 14px; color: #576B95; font-weight: 500; line-height: 1.4;
}
.wxm-date .day { font-size: 22px; font-weight: 700; color: #191919; }
.wxm-date .month { font-size: 12px; color: #888; }

/* 内容区 */
.wxm-body { flex: 1; min-width: 0; }
.wxm-text {
  font-size: 15px; line-height: 1.6; color: #191919;
  margin-bottom: 8px; word-break: break-word;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
}
.wxm-text a { color: #576B95; text-decoration: none; }
.wxm-text a:hover { text-decoration: underline; }

/* 单图 */
.wxm-single-img {
  width: 240px; border-radius: 6px; overflow: hidden;
  cursor: pointer; transition: transform .2s;
}
.wxm-single-img:hover { transform: scale(1.02); }
.wxm-single-img img { width: 100%; display: block; border-radius: 6px; }
.wxm-single-img .duration {
  display: inline-block; margin-top: 4px; font-size: 12px; color: #888;
}

/* 多图网格 */
.wxm-grid { display: grid; gap: 4px; border-radius: 6px; overflow: hidden; }
.wxm-grid.g1 { grid-template-columns: 1fr; max-width: 240px; }
.wxm-grid.g2 { grid-template-columns: 1fr 1fr; max-width: 360px; }
.wxm-grid.g3 { grid-template-columns: 1fr 1fr 1fr; max-width: 360px; }
.wxm-grid img {
  width: 100%; aspect-ratio: 1; object-fit: cover;
  cursor: pointer; transition: opacity .2s;
}
.wxm-grid img:hover { opacity: .85; }

/* 互动行 */
.wxm-actions {
  display: flex; align-items: center; gap: 16px;
  margin-top: 8px; font-size: 13px; color: #888;
}
.wxm-actions span { display: flex; align-items: center; gap: 4px; }
.wxm-actions .icon { font-size: 15px; }

/* 置顶标签 */
.wxm-pinned {
  display: inline-block; font-size: 12px; color: #576B95;
  background: #F0F4FF; padding: 2px 8px; border-radius: 4px;
  margin-bottom: 6px;
}

/* 加载/空态 */
.wxm-loading, .wxm-empty {
  text-align: center; padding: 60px 20px; color: #999; font-size: 15px;
}
.wxm-loading .spinner {
  display: inline-block; width: 20px; height: 20px;
  border: 2px solid #E5E5E5; border-top-color: #07C160;
  border-radius: 50%; animation: wxmSpin .6s linear infinite;
  margin-right: 8px; vertical-align: middle;
}
@keyframes wxmSpin { to { transform: rotate(360deg); } }

/* 返回按钮 */
.wxm-back {
  position: fixed; top: 16px; left: 16px; z-index: 100;
  width: 40px; height: 40px; border-radius: 50%;
  background: rgba(0,0,0,.35); color: #fff;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; font-size: 20px; transition: background .2s;
  border: none; outline: none;
}
.wxm-back:hover { background: rgba(0,0,0,.55); }

/* 视频弹窗 */
.wxm-player-overlay {
  position: fixed; inset: 0; z-index: 100010;
  background: rgba(0,0,0,.85);
  display: flex; align-items: center; justify-content: center;
}
.wxm-player-box {
  width: 90%; max-width: 960px; aspect-ratio: 16/9;
  background: #000; border-radius: 8px; overflow: hidden;
  position: relative;
}
.wxm-player-box iframe { width: 100%; height: 100%; border: none; }
.wxm-player-close {
  position: absolute; top: -40px; right: 0;
  color: #fff; font-size: 28px; cursor: pointer;
  background: none; border: none; padding: 4px 8px;
}

/* ── 热门页：微信发现 + 朋友圈 ── */
#wx-moments.wxm-popular {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  overflow: hidden;
  background: #fff;
}
.wxm-rail {
  height: 100vh; padding: 18px 0;
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  background: #F2F2F2; border-right: 1px solid #E5E5E5;
}
.wxm-rail-avatar {
  width: 38px; height: 38px; margin-bottom: 14px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 7px; background: #191919; color: #fff; font-weight: 600;
}
.wxm-rail-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
.wxm-rail-button {
  width: 42px; height: 42px; padding: 10px;
  display: flex; align-items: center; justify-content: center;
  border: 0; border-radius: 8px; background: transparent; color: #555;
  cursor: pointer; text-decoration: none;
}
.wxm-rail-button:hover { background: #E4E4E4; }
.wxm-rail-button.active { color: #07C160; background: #E4E4E4; }
.wxm-rail-button svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.wxm-discover-menu {
  height: 100vh; overflow-y: auto;
  background: #F7F7F7; border-right: 1px solid #E5E5E5;
}
.wxm-discover-menu h1 {
  margin: 0; padding: 24px 20px 16px;
  font-size: 20px; font-weight: 500; color: #191919;
}
.wxm-menu-item {
  display: flex; align-items: center; gap: 12px;
  min-height: 52px; padding: 0 20px;
  color: #191919; text-decoration: none; font-size: 15px;
}
.wxm-menu-item:hover { background: #EDEDED; }
.wxm-menu-item.active { background: #07C160; color: #fff; }
.wxm-menu-item svg {
  width: 21px; height: 21px; flex: 0 0 auto;
  fill: none; stroke: currentColor; stroke-width: 1.7;
}
.wxm-discover-content {
  min-width: 0; height: 100vh; overflow-y: auto;
  background: #fff;
}
.wxm-popular .wxm-cover { height: 340px; }
.wxm-popular .wxm-up-info[hidden] { display: none; }
.wxm-up .wxm-back {
  position: absolute; left: 20px; top: 18px;
  display: flex; align-items: center; gap: 6px;
  width: auto; height: auto; white-space: nowrap;
  padding: 7px 15px; border: 0; border-radius: 16px;
  background: rgba(0, 0, 0, .38); color: #fff;
  font-size: 13px; cursor: pointer;
}
.wxm-up .wxm-back:hover { background: rgba(0, 0, 0, .54); }
.wxm-popular .wxm-timeline { max-width: 720px; padding: 64px 32px 70px; }
.wxm-popular-item { gap: 14px; margin-bottom: 34px; }
.wxm-popular-avatar {
  width: 48px; height: 48px; flex: 0 0 48px;
  border-radius: 6px; object-fit: cover; background: #EDEDED;
  cursor: pointer; transition: filter .15s;
}
.wxm-popular-avatar:hover { filter: brightness(.92); }
.wxm-popular-author {
  margin-bottom: 6px; color: #576B95;
  font-size: 16px; font-weight: 500; line-height: 1.4;
}
.wxm-popular .wxm-single-img { width: 320px; max-width: 100%; }
.wxm-popular .wxm-single-img img {
  width: 100%; aspect-ratio: 16 / 9; object-fit: cover;
}
.wxm-popular .wxm-actions { justify-content: space-between; max-width: 320px; }
@media (max-width: 900px) {
  #wx-moments.wxm-popular { grid-template-columns: 56px minmax(0, 1fr); }
  .wxm-popular .wxm-timeline { padding-left: 20px; padding-right: 20px; }
}
/* UP 个人朋友圈：无左侧导航，内容占满 */
#wx-moments.wxm-up { grid-template-columns: minmax(0, 1fr); }
`

  const POPULAR_MOMENTS_COVER = 'data:image/jpeg;base64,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'
  let popularMomentsRequest = null
  let popularUserRequest = null

  function mountPopularMoments() {
    const existing = document.getElementById('wx-moments')
    if (existing?.classList.contains('wxm-popular') && !existing.classList.contains('wxm-up')) {
      updatePopularMoments()
      return
    }
    if (existing) existing.remove()

    if (!document.getElementById('wx-moments-css')) {
      const style = document.createElement('style')
      style.id = 'wx-moments-css'
      style.textContent = MOMENTS_CSS
      document.head.appendChild(style)
    }

    document.documentElement.classList.add('wx-moments-active', 'wx-shell-active')
    const container = document.createElement('div')
    container.id = 'wx-moments'
    container.className = 'wxm-popular'
    container.innerHTML = `
      <aside class="wxm-rail">
        <div class="wxm-rail-avatar">B</div>
        <a class="wxm-rail-button" href="https://www.bilibili.com/" data-wxm-nav="home" title="推荐">${PC_ICONS.chat}</a>
        <button class="wxm-rail-button" type="button" data-wxm-nav="followings" title="关注 UP 主">${PC_ICONS.contacts}</button>
        <a class="wxm-rail-button" href="https://space.bilibili.com/" title="个人中心">${PC_ICONS.cube}</a>
        <a class="wxm-rail-button active" href="https://www.bilibili.com/v/popular/all/" title="热门朋友圈">${PC_ICONS.compass}</a>
      </aside>
      <main class="wxm-discover-content">
        <div class="wxm-cover">
          <img class="cover-bg" id="wxm-popular-cover" src="${POPULAR_MOMENTS_COVER}" alt="微信朋友圈背景">
          <div class="wxm-up-info" id="wxm-popular-user" hidden>
            <span class="wxm-up-name" id="wxm-popular-name"></span>
            <img class="wxm-up-avatar" id="wxm-popular-avatar" alt="B站头像">
          </div>
        </div>
        <div class="wxm-timeline" id="wxm-timeline">
          <div class="wxm-loading"><span class="spinner"></span>加载热门动态中…</div>
        </div>
      </main>
    `
    document.body.appendChild(container)
    container.querySelectorAll('[data-wxm-nav]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault()
        if (button.dataset.wxmNav === 'followings') {
          sessionStorage.setItem('wxpcEnterFollowings', '1')
        }
        location.href = 'https://www.bilibili.com/'
      })
    })
    updatePopularMoments()
  }

  function unmountPopularMoments() {
    document.querySelector('#wx-moments.wxm-popular:not(.wxm-up)')?.remove()
    document.documentElement.classList.remove('wx-moments-active', 'wx-shell-active')
    popularMomentsRequest = null
    popularUserRequest = null
  }

  function updatePopularMoments() {
    const container = document.querySelector('#wx-moments.wxm-popular')
    if (!container || popularMomentsRequest) return
    loadPopularUser()

    popularMomentsRequest = fetchFollowingMoments().then(videos => {
      if (!document.querySelector('#wx-moments.wxm-popular')) return
      pcVideos = videos
      renderPopularTimeline(videos, 'wxm-timeline', '还没有关注任何 UP 主')
    }).catch(() => {
      const timeline = document.getElementById('wxm-timeline')
      if (timeline) timeline.innerHTML = '<div class="wxm-empty">关注动态加载失败，请刷新页面重试</div>'
    })
  }

  function loadPopularUser() {
    if (!popularUserRequest) {
      popularUserRequest = fetch('https://api.bilibili.com/x/web-interface/nav', { credentials: 'include' })
        .then(response => {
          if (!response.ok) throw new Error('API failed')
          return response.json()
        })
        .then(json => {
          if (json.code !== 0 || !json.data?.isLogin) throw new Error('Not logged in')
          return {
            name: json.data.uname,
            avatar: normalizeImageUrl(json.data.face),
          }
        })
        .catch(() => null)
    }

    popularUserRequest.then(user => {
      if (user) {
        const profile = document.getElementById('wxpc-profile')
        if (profile) {
          const image = document.createElement('img')
          image.src = user.avatar
          image.alt = `${user.name} 的 B站头像`
          profile.title = user.name
          profile.replaceChildren(image)
        }
        document.querySelectorAll('.wxm-rail-avatar').forEach(target => {
          const image = document.createElement('img')
          image.src = user.avatar
          image.alt = `${user.name} 的 B站头像`
          target.title = user.name
          target.replaceChildren(image)
        })
      }

      const info = document.getElementById('wxm-popular-user')
      const name = document.getElementById('wxm-popular-name')
      const avatar = document.getElementById('wxm-popular-avatar')
      if (!info || !name || !avatar) return
      if (!user) {
        info.hidden = true
        return
      }
      name.textContent = user.name
      avatar.src = user.avatar
      avatar.alt = `${user.name} 的 B站头像`
      info.hidden = false
    })
  }

  async function fetchFollowingMoments() {
    await pcFetchFollowings()
    const feeds = (pcFollowings || []).slice(0, 10)
    if (!feeds.length) return []
    const pages = await Promise.all(feeds.map(feed => pcFetchFollowingVideos(feed.mid)
      .then(videos => ({ feed, videos: videos.slice(0, 3) }))
      .catch(() => ({ feed, videos: [] }))))
    const items = []
    pages.forEach(({ feed, videos }) => {
      videos.forEach(video => {
        const pubdate = Math.floor(video.date.getTime() / 1000)
        items.push({
          id: video.bvid,
          bvid: video.bvid,
          title: video.title,
          author: feed.author,
          mid: feed.mid,
          avatar: feed.cover,
          cover: video.cover,
          duration: video.duration,
          play: video.play ? formatNum(Number(video.play)) : '',
          pubdate,
          time: pcFormatPublishTime(pubdate),
        })
      })
    })
    items.sort((a, b) => b.pubdate - a.pubdate)
    return items.slice(0, 30)
  }

  async function fetchPopularVideos() {
    const resp = await fetch('https://api.bilibili.com/x/web-interface/popular?ps=30&pn=1', {
      credentials: 'include'
    })
    if (!resp.ok) throw new Error('API failed')
    const json = await resp.json()
    if (json.code !== 0) throw new Error(json.message || 'API error')
    return (json.data?.list || []).map(video => {
      const pubdate = Number(video.pubdate) || 0
      return {
        id: video.bvid,
        bvid: video.bvid,
        href: `https://www.bilibili.com/video/${video.bvid}`,
        title: video.title || '',
        author: video.owner?.name || 'B站热门',
        avatar: normalizeImageUrl(video.owner?.face),
        cover: normalizeImageUrl(video.pic),
        duration: formatPopularDuration(video.duration),
        play: formatNum(Number(video.stat?.view) || 0),
        pubdate,
        time: pubdate ? pcFormatPublishTime(pubdate) : '',
      }
    })
  }

  function formatPopularDuration(seconds) {
    const total = Math.max(0, Number(seconds) || 0)
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const secs = Math.floor(total % 60)
    const pad = value => String(value).padStart(2, '0')
    return hours ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`
  }

  function renderPopularTimeline(videos, targetId = 'wxm-timeline', emptyText = '加载热门动态中…') {
    const timeline = document.getElementById(targetId)
    if (!timeline) return
    if (!videos.length) {
      timeline.innerHTML = `<div class="wxm-empty">${escHtml(emptyText)}</div>`
      return
    }

    if (!timeline.dataset.avatarBound) {
      timeline.dataset.avatarBound = '1'
      timeline.addEventListener('click', event => {
        const face = event.target.closest('.wxm-popular-avatar')
        if (!face) return
        const mid = Number(face.dataset.mid) || 0
        if (!mid) return
        event.preventDefault()
        mountUpMoments({
          mid,
          name: face.dataset.name || '',
          avatar: face.dataset.avatar || face.src,
          sign: '',
          official: '',
          videos: [],
        })
      })
    }

    timeline.innerHTML = videos.map(video => {
      const time = video.pubdate ? pcFormatPublishTime(video.pubdate)
        : (video.time && video.time !== '时间未知' ? video.time : '')
      const play = video.play ? `${escHtml(video.play)} 播放` : ''
      return `
        <article class="wxm-item wxm-popular-item">
          ${video.avatar || video.cover ? `<img class="wxm-popular-avatar" data-mid="${video.mid || ''}" data-name="${escHtml(video.author || '')}" data-avatar="${video.avatar || ''}" src="${video.avatar || video.cover}" alt="" title="查看 TA 的朋友圈">` : ''}
          <div class="wxm-body">
            <div class="wxm-popular-author">${escHtml(video.author)}</div>
            <div class="wxm-text">
              <a href="https://www.bilibili.com/video/${video.bvid}" target="_blank" rel="noopener">${escHtml(video.title)}</a>
            </div>
            ${video.cover ? `
              <div class="wxm-single-img" onclick="window.__wxmPlay('${video.bvid}')">
                <img src="${video.cover}" alt="" loading="lazy">
                ${video.duration ? `<span class="duration">${escHtml(video.duration)}</span>` : ''}
              </div>
            ` : ''}
            ${time || play ? `<div class="wxm-actions"><span>${escHtml(time)}</span><span>${play}</span></div>` : ''}
          </div>
        </article>
      `
    }).join('')
  }

  // —— 单个 UP 主的朋友圈（由资料卡「朋友圈」进入） ——
  let upMomentsRequest = null

  function unmountUpMoments() {
    document.getElementById('wx-moments')?.remove()
    document.documentElement.classList.remove('wx-moments-active')
    upMomentsRequest = null
  }

  function mountUpMoments(actor) {
    if (!actor?.mid) return
    pcCloseProfileCard()
    document.getElementById('wx-moments')?.remove()

    if (!document.getElementById('wx-moments-css')) {
      const style = document.createElement('style')
      style.id = 'wx-moments-css'
      style.textContent = MOMENTS_CSS
      document.head.appendChild(style)
    }

    document.documentElement.classList.add('wx-moments-active', 'wx-shell-active')
    const container = document.createElement('div')
    container.id = 'wx-moments'
    container.className = 'wxm-popular wxm-up'
    container.innerHTML = `
      <main class="wxm-discover-content">
        <div class="wxm-cover">
          <img class="cover-bg" src="${POPULAR_MOMENTS_COVER}" alt="微信朋友圈背景">
          <button class="wxm-back" type="button" data-wxm-back="1" data-back-url="${location.pathname.startsWith('/v/popular/') ? 'https://www.bilibili.com/v/popular/all/' : ''}">${location.pathname.startsWith('/v/popular/') ? '← 返回朋友圈' : '← 返回聊天'}</button>
          <div class="wxm-up-info">
            <span class="wxm-up-name">${escHtml(actor.name || '')}</span>
            <img class="wxm-up-avatar" src="${actor.avatar || ''}" alt="B站头像">
          </div>
        </div>
        <div class="wxm-timeline" id="wxm-timeline">
          <div class="wxm-loading"><span class="spinner"></span>加载 TA 的朋友圈…</div>
        </div>
      </main>
    `
    document.body.appendChild(container)
    container.querySelectorAll('[data-wxm-back]').forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.backUrl) {
          location.href = button.dataset.backUrl
          return
        }
        unmountUpMoments()
      })
    })
    loadPopularUser()

    upMomentsRequest = pcFetchFollowingVideos(actor.mid).then(videos => {
      if (!document.getElementById('wx-moments')?.classList.contains('wxm-up')) return
      const items = videos.map(video => {
        const pubdate = Math.floor(video.date.getTime() / 1000)
        return {
          id: video.bvid,
          bvid: video.bvid,
          href: `https://www.bilibili.com/video/${video.bvid}`,
          title: video.title,
          author: actor.name || '',
          avatar: actor.avatar || '',
          cover: video.cover,
          duration: video.duration || '',
          play: video.play ? formatNum(Number(video.play)) : '',
          pubdate,
          time: pcFormatPublishTime(pubdate),
        }
      })
      renderPopularTimeline(items, 'wxm-timeline', '这位 UP 主暂时没有发布视频')
    }).catch(() => {
      const timeline = document.getElementById('wxm-timeline')
      if (timeline) timeline.innerHTML = '<div class="wxm-empty">朋友圈加载失败，请稍后重试</div>'
    }).finally(() => {
      upMomentsRequest = null
    })
  }

  function bootSpaceMoments() {
    // 提取 uid
    const uidMatch = location.pathname.match(/^\/(\d+)/)
    const uid = uidMatch ? uidMatch[1] : ''
    if (!uid) return

    // 注入 CSS
    const style = document.createElement('style')
    style.id = 'wx-moments-css'
    style.textContent = MOMENTS_CSS
    document.head.appendChild(style)

    // 先用 API 获取 UP 主信息，再挂载
    fetchUpInfo(uid).then(upInfo => {
      mountMoments(upInfo)
    }).catch(() => {
      // API 失败则从 DOM 提取
      const upInfo = extractUpInfo(uid)
      mountMoments(upInfo)
    })
  }

  let cachedWbiKeys = null

  async function getWbiKeys() {
    if (cachedWbiKeys) return cachedWbiKeys
    const resp = await fetch('https://api.bilibili.com/x/web-interface/nav', { credentials: 'include' })
    if (!resp.ok) throw new Error('API failed')
    const json = await resp.json()
    const wbiImg = json?.data?.wbi_img || {}
    const imgKey = wbiImg.img_url?.split('/').pop()?.split('.')[0] || ''
    const subKey = wbiImg.sub_url?.split('/').pop()?.split('.')[0] || ''
    if (!imgKey || !subKey) throw new Error('No wbi keys')
    cachedWbiKeys = { imgKey, subKey }
    return cachedWbiKeys
  }

  // 用 wbi 签名 API 获取 UP 主信息
  async function fetchUpInfo(uid) {
    const { imgKey, subKey } = await getWbiKeys()
    const query = wbiSign({
      mid: uid,
      platform: 'web',
      web_location: '1550101',
      wts: String(Math.floor(Date.now() / 1000)),
    }, imgKey, subKey)
    const resp = await fetch(`https://api.bilibili.com/x/space/wbi/acc/info?${query}`, {
      credentials: 'include'
    })
    if (!resp.ok) throw new Error('API failed')
    const json = await resp.json()
    if (json.code !== 0) throw new Error(json.message || 'API error')
    const d = json.data || {}
    return {
      uid,
      name: d.name || '',
      avatar: normalizeImageUrl(d.face),
      sign: d.sign || '',
      cover: normalizeImageUrl(d.top_photo),
      verify: d.official?.title || '',
    }
  }

  // 从 DOM 提取 UP 主信息
  function extractUpInfo(uid) {
    const info = { uid, name: '', avatar: '', sign: '', cover: '', verify: '' }

    // 昵称
    info.name = document.querySelector('#h-name')?.textContent?.trim()
      || document.querySelector('.h-name')?.textContent?.trim()
      || document.title?.split('的个人空间')[0]?.trim()
      || ''

    // 头像
    info.avatar = document.querySelector('#h-avatar')?.src
      || document.querySelector('.h-avatar img')?.src
      || document.querySelector('.b-avatar-img')?.src
      || ''

    // 签名
    info.sign = document.querySelector('#h-sign')?.textContent?.trim()
      || document.querySelector('.h-sign')?.textContent?.trim()
      || ''

    // 认证
    info.verify = document.querySelector('.h-verify')?.textContent?.trim() || ''

    // 封面图（top_photo）
    const topPhoto = document.querySelector('#h-top-photo img, .h-top-photo img, .top-photo img')
    if (topPhoto) info.cover = topPhoto.src

    return info
  }

  function mountMoments(upInfo) {
    document.documentElement.classList.add('wx-moments-active', 'wx-shell-active')

    const container = document.createElement('div')
    container.id = 'wx-moments'
    container.innerHTML = `
      <button class="wxm-back" title="返回首页" onclick="location.href='https://www.bilibili.com/'">←</button>
      <div class="wxm-cover">
        ${upInfo.cover ? `<img class="cover-bg" src="${upInfo.cover}" alt="">` : ''}
        <div class="wxm-up-info">
          <span class="wxm-up-name">${escHtml(upInfo.name)}</span>
          ${upInfo.avatar ? `<img class="wxm-up-avatar" src="${upInfo.avatar}" alt="">` : ''}
        </div>
      </div>
      <div class="wxm-timeline" id="wxm-timeline">
        <div class="wxm-loading"><span class="spinner"></span>加载动态中…</div>
      </div>
    `
    document.body.appendChild(container)

    // 拉取视频列表
    fetchUpVideos(upInfo.uid).then(videos => {
      renderTimeline(videos)
    }).catch(() => {
      // 如果 API 失败，尝试从 DOM 提取
      const domVideos = extractVideosFromDom()
      renderTimeline(domVideos)
    })
  }

  // 拉取 UP 主视频列表（wbi 签名 API）
  async function fetchUpVideos(uid) {
    const { imgKey, subKey } = await getWbiKeys()

    // 构造签名参数
    const params = {
      mid: uid,
      ps: '30',
      pn: '1',
      order: 'pubdate',
      platform: 'web',
      web_location: '1550101',
      wts: String(Math.floor(Date.now() / 1000)),
    }
    const signed = wbiSign(params, imgKey, subKey)

    const resp = await fetch(`https://api.bilibili.com/x/space/wbi/arc/search?${signed}`, {
      credentials: 'include'
    })
    if (!resp.ok) throw new Error('API failed')
    const json = await resp.json()
    if (json.code !== 0) throw new Error(json.message || 'API error')

    const list = json?.data?.list?.vlist || []
    return list.map(v => ({
      bvid: v.bvid,
      title: v.title || '',
      cover: normalizeImageUrl(v.pic),
      date: v.created ? new Date(v.created * 1000) : new Date(),
      duration: v.length || '',
      play: v.play || 0,
      comment: v.comment || 0,
      description: v.description || '',
    }))
  }

  // wbi 签名算法
  function wbiSign(params, imgKey, subKey) {
    const mixinKey = getMixinKey(imgKey + subKey)
    // 按 key 排序
    const sortedKeys = Object.keys(params).sort()
    const query = sortedKeys.map(k => `${k}=${encodeURIComponent(params[k])}`).join('&')
    const sign = md5(query + mixinKey)
    return `${query}&w_rid=${sign}`
  }

  function getMixinKey(orig) {
    const mixinKeyEncTab = [
      46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
      33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
      61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
      36, 20, 34, 44, 52
    ]
    return mixinKeyEncTab.map(i => orig[i]).join('').slice(0, 32)
  }

  // MD5 实现（纯 JS，不依赖外部库）
  function md5(string) {
    function safeAdd(x, y) {
      const lsw = (x & 0xFFFF) + (y & 0xFFFF)
      const msw = (x >> 16) + (y >> 16) + (lsw >> 16)
      return (msw << 16) | (lsw & 0xFFFF)
    }
    function bitRotateLeft(num, cnt) { return (num << cnt) | (num >>> (32 - cnt)) }
    function md5cmn(q, a, b, x, s, t) { return safeAdd(bitRotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b) }
    function md5ff(a, b, c, d, x, s, t) { return md5cmn((b & c) | ((~b) & d), a, b, x, s, t) }
    function md5gg(a, b, c, d, x, s, t) { return md5cmn((b & d) | (c & (~d)), a, b, x, s, t) }
    function md5hh(a, b, c, d, x, s, t) { return md5cmn(b ^ c ^ d, a, b, x, s, t) }
    function md5ii(a, b, c, d, x, s, t) { return md5cmn(c ^ (b | (~d)), a, b, x, s, t) }

    function convertToWordArray(str) {
      const utf8 = unescape(encodeURIComponent(str))
      const wordArray = []
      for (let i = 0; i < utf8.length; i++) {
        wordArray[i >> 2] = (wordArray[i >> 2] || 0) | (utf8.charCodeAt(i) << ((i % 4) * 8))
      }
      const wordCount = utf8.length
      wordArray[wordCount >> 2] = (wordArray[wordCount >> 2] || 0) | (0x80 << ((wordCount % 4) * 8))
      const bitLength = wordCount * 8
      const lengthIndex = (((bitLength + 64) >>> 9) << 4) + 14
      wordArray[lengthIndex] = bitLength & 0xFFFFFFFF
      wordArray[lengthIndex + 1] = Math.floor(bitLength / 0x100000000)
      const paddedLength = lengthIndex + 2
      for (let i = 0; i < paddedLength; i++) {
        if (wordArray[i] === undefined) wordArray[i] = 0
      }
      return wordArray
    }

    const x = convertToWordArray(string)
    let a = 0x67452301, b = 0xEFCDAB89, c = 0x98BADCFE, d = 0x10325476

    const S11 = 7, S12 = 12, S13 = 17, S14 = 22
    const S21 = 5, S22 = 9, S23 = 14, S24 = 20
    const S31 = 4, S32 = 11, S33 = 16, S34 = 23
    const S41 = 6, S42 = 10, S43 = 15, S44 = 21

    for (let k = 0; k < x.length; k += 16) {
      const AA = a, BB = b, CC = c, DD = d
      a = md5ff(a, b, c, d, x[k+0]||0, S11, 0xD76AA478)
      d = md5ff(d, a, b, c, x[k+1]||0, S12, 0xE8C7B756)
      c = md5ff(c, d, a, b, x[k+2]||0, S13, 0x242070DB)
      b = md5ff(b, c, d, a, x[k+3]||0, S14, 0xC1BDCEEE)
      a = md5ff(a, b, c, d, x[k+4]||0, S11, 0xF57C0FAF)
      d = md5ff(d, a, b, c, x[k+5]||0, S12, 0x4787C62A)
      c = md5ff(c, d, a, b, x[k+6]||0, S13, 0xA8304613)
      b = md5ff(b, c, d, a, x[k+7]||0, S14, 0xFD469501)
      a = md5ff(a, b, c, d, x[k+8]||0, S11, 0x698098D8)
      d = md5ff(d, a, b, c, x[k+9]||0, S12, 0x8B44F7AF)
      c = md5ff(c, d, a, b, x[k+10]||0, S13, 0xFFFF5BB1)
      b = md5ff(b, c, d, a, x[k+11]||0, S14, 0x895CD7BE)
      a = md5ff(a, b, c, d, x[k+12]||0, S11, 0x6B901122)
      d = md5ff(d, a, b, c, x[k+13]||0, S12, 0xFD987193)
      c = md5ff(c, d, a, b, x[k+14]||0, S13, 0xA679438E)
      b = md5ff(b, c, d, a, x[k+15]||0, S14, 0x49B40821)
      a = md5gg(a, b, c, d, x[k+1]||0, S21, 0xF61E2562)
      d = md5gg(d, a, b, c, x[k+6]||0, S22, 0xC040B340)
      c = md5gg(c, d, a, b, x[k+11]||0, S23, 0x265E5A51)
      b = md5gg(b, c, d, a, x[k+0]||0, S24, 0xE9B6C7AA)
      a = md5gg(a, b, c, d, x[k+5]||0, S21, 0xD62F105D)
      d = md5gg(d, a, b, c, x[k+10]||0, S22, 0x02441453)
      c = md5gg(c, d, a, b, x[k+15]||0, S23, 0xD8A1E681)
      b = md5gg(b, c, d, a, x[k+4]||0, S24, 0xE7D3FBC8)
      a = md5gg(a, b, c, d, x[k+9]||0, S21, 0x21E1CDE6)
      d = md5gg(d, a, b, c, x[k+14]||0, S22, 0xC33707D6)
      c = md5gg(c, d, a, b, x[k+3]||0, S23, 0xF4D50D87)
      b = md5gg(b, c, d, a, x[k+8]||0, S24, 0x455A14ED)
      a = md5gg(a, b, c, d, x[k+13]||0, S21, 0xA9E3E905)
      d = md5gg(d, a, b, c, x[k+2]||0, S22, 0xFCEFA3F8)
      c = md5gg(c, d, a, b, x[k+7]||0, S23, 0x676F02D9)
      b = md5gg(b, c, d, a, x[k+12]||0, S24, 0x8D2A4C8A)
      a = md5hh(a, b, c, d, x[k+5]||0, S31, 0xFFFA3942)
      d = md5hh(d, a, b, c, x[k+8]||0, S32, 0x8771F681)
      c = md5hh(c, d, a, b, x[k+11]||0, S33, 0x6D9D6122)
      b = md5hh(b, c, d, a, x[k+14]||0, S34, 0xFDE5380C)
      a = md5hh(a, b, c, d, x[k+1]||0, S31, 0xA4BEEA44)
      d = md5hh(d, a, b, c, x[k+4]||0, S32, 0x4BDECFA9)
      c = md5hh(c, d, a, b, x[k+7]||0, S33, 0xF6BB4B60)
      b = md5hh(b, c, d, a, x[k+10]||0, S34, 0xBEBFBC70)
      a = md5hh(a, b, c, d, x[k+13]||0, S31, 0x289B7EC6)
      d = md5hh(d, a, b, c, x[k+0]||0, S32, 0xEAA127FA)
      c = md5hh(c, d, a, b, x[k+3]||0, S33, 0xD4EF3085)
      b = md5hh(b, c, d, a, x[k+6]||0, S34, 0x04881D05)
      a = md5hh(a, b, c, d, x[k+9]||0, S31, 0xD9D4D039)
      d = md5hh(d, a, b, c, x[k+12]||0, S32, 0xE6DB99E5)
      c = md5hh(c, d, a, b, x[k+15]||0, S33, 0x1FA27CF8)
      b = md5hh(b, c, d, a, x[k+2]||0, S34, 0xC4AC5665)
      a = md5ii(a, b, c, d, x[k+0]||0, S41, 0xF4292244)
      d = md5ii(d, a, b, c, x[k+7]||0, S42, 0x432AFF97)
      c = md5ii(c, d, a, b, x[k+14]||0, S43, 0xAB9423A7)
      b = md5ii(b, c, d, a, x[k+5]||0, S44, 0xFC93A039)
      a = md5ii(a, b, c, d, x[k+12]||0, S41, 0x655B59C3)
      d = md5ii(d, a, b, c, x[k+3]||0, S42, 0x8F0CCC92)
      c = md5ii(c, d, a, b, x[k+10]||0, S43, 0xFFEFF47D)
      b = md5ii(b, c, d, a, x[k+1]||0, S44, 0x85845DD1)
      a = md5ii(a, b, c, d, x[k+8]||0, S41, 0x6FA87E4F)
      d = md5ii(d, a, b, c, x[k+15]||0, S42, 0xFE2CE6E0)
      c = md5ii(c, d, a, b, x[k+6]||0, S43, 0xA3014314)
      b = md5ii(b, c, d, a, x[k+13]||0, S44, 0x4E0811A1)
      a = md5ii(a, b, c, d, x[k+4]||0, S41, 0xF7537E82)
      d = md5ii(d, a, b, c, x[k+11]||0, S42, 0xBD3AF235)
      c = md5ii(c, d, a, b, x[k+2]||0, S43, 0x2AD7D2BB)
      b = md5ii(b, c, d, a, x[k+9]||0, S44, 0xEB86D391)
      a = safeAdd(a, AA); b = safeAdd(b, BB); c = safeAdd(c, CC); d = safeAdd(d, DD)
    }

    return [a, b, c, d].map(n => {
      let hex = ''
      for (let i = 0; i < 4; i++) {
        hex += ((n >> (i * 8)) & 0xFF).toString(16).padStart(2, '0')
      }
      return hex
    }).join('')
  }

  // 从 DOM 提取视频（备用方案）
  function extractVideosFromDom() {
    const cards = document.querySelectorAll('.bili-cover-card, .small-item, .cover-card')
    const videos = []
    cards.forEach(card => {
      const titleEl = card.querySelector('.bili-cover-card__title, .title, .cover-card__title')
      const imgEl = card.querySelector('img')
      const linkEl = card.querySelector('a[href*="/video/"]') || card.closest('a[href*="/video/"]')
      const durationEl = card.querySelector('.bili-cover-card__duration, .duration')
      const dateEl = card.querySelector('.bili-cover-card__pubdate, .time, .pubdate')

      if (!titleEl || !imgEl) return

      const href = linkEl?.href || ''
      const bvidMatch = href.match(/\/video\/(BV\w+)/)

      videos.push({
        bvid: bvidMatch ? bvidMatch[1] : '',
        title: titleEl.textContent.trim(),
        cover: imgEl.src || imgEl.dataset?.src || '',
        date: dateEl ? parseBiliDate(dateEl.textContent.trim()) : new Date(),
        duration: durationEl?.textContent?.trim() || '',
        play: 0,
        comment: 0,
        description: '',
      })
    })
    return videos
  }

  function parseBiliDate(str) {
    // B 站日期格式："11月12日" 或 "2023-11-12" 或 "昨天"
    if (!str) return new Date()
    if (str.includes('昨天')) { const d = new Date(); d.setDate(d.getDate() - 1); return d }
    if (str.includes('今天')) return new Date()

    const mdMatch = str.match(/(\d+)月(\d+)日/)
    if (mdMatch) {
      const d = new Date()
      d.setMonth(parseInt(mdMatch[1]) - 1, parseInt(mdMatch[2]))
      return d
    }

    const fullMatch = str.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
    if (fullMatch) return new Date(fullMatch[0])

    return new Date()
  }

  function renderTimeline(videos) {
    const timeline = document.getElementById('wxm-timeline')
    if (!timeline) return

    if (!videos.length) {
      timeline.innerHTML = '<div class="wxm-empty">暂无动态</div>'
      return
    }

    // 按日期分组
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    timeline.innerHTML = videos.map((v, i) => {
      const d = v.date
      const isToday = d >= today
      const dayStr = isToday ? '今天' : `${d.getDate()}`
      const monthStr = isToday ? '' : `${d.getMonth() + 1}月`
      const isPinned = i === 0 // 第一条置顶

      const duration = v.duration ? `<span class="duration">${escHtml(v.duration)}</span>` : ''
      const playText = v.play ? `${formatNum(v.play)} 播放` : ''

      return `
        <div class="wxm-item">
          <div class="wxm-date">
            <div class="day">${dayStr}</div>
            ${monthStr ? `<div class="month">${monthStr}</div>` : ''}
          </div>
          <div class="wxm-body">
            ${isPinned ? '<div class="wxm-pinned">置顶</div>' : ''}
            <div class="wxm-text">
              <a href="https://www.bilibili.com/video/${v.bvid}" target="_blank">${escHtml(v.title)}</a>
            </div>
            ${v.cover ? `
              <div class="wxm-single-img" onclick="window.__wxmPlay('${v.bvid}')">
                <img src="${v.cover}" alt="" loading="lazy">
                ${duration}
              </div>
            ` : ''}
            <div class="wxm-actions">
              ${playText ? `<span>▶ ${playText}</span>` : ''}
              ${v.comment ? `<span>💬 ${v.comment}</span>` : ''}
            </div>
          </div>
        </div>
      `
    }).join('')
  }

  // 视频播放弹窗
  window.__wxmPlay = (bvid) => {
    if (!bvid) return
    const overlay = document.createElement('div')
    overlay.className = 'wxm-player-overlay'
    overlay.innerHTML = `
      <div class="wxm-player-box">
        <button class="wxm-player-close" onclick="this.closest('.wxm-player-overlay').remove()">✕</button>
        <iframe src="https://player.bilibili.com/player.html?bvid=${bvid}&autoplay=1&high_quality=1" allowfullscreen></iframe>
      </div>
    `
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove()
    })
    document.getElementById('wx-moments')?.appendChild(overlay)
  }

  function normalizeImageUrl(url) {
    const value = String(url || '').trim()
    if (!value) return ''
    if (value.startsWith('//')) return `https:${value}`
    if (/^https?:\/\//.test(value)) return value.replace(/^http:/, 'https:')
    return `https://i0.hdslb.com/${value.replace(/^\/+/, '')}`
  }

  function formatNum(n) {
    if (n >= 10000) return (n / 10000).toFixed(1) + '万'
    return String(n)
  }

  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  }
})()
