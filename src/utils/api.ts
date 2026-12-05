/**
 * 跨浏览器扩展 API 入口。
 *
 * - Firefox：`browser` 命名空间提供 Promise 风格 API，而 `chrome` 命名空间仍是回调风格，
 *   直接 await 会拿到 undefined，因此优先取 `browser`。
 * - Chrome / Edge（MV3）：没有全局 `browser`（或由页面自定义），沿用 `chrome`，
 *   其 MV3 API 本身返回 Promise。
 *
 * 所有扩展 API 调用统一走这里，避免各浏览器命名空间差异。
 */
const globalScope = globalThis as unknown as { browser?: typeof chrome };

export const api: typeof chrome = globalScope.browser ?? chrome;

/** 当前是否运行在 Firefox 内核下（Gecko） */
export const isFirefox = typeof globalScope.browser !== "undefined";
