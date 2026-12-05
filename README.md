
## History Filter Extension

## Install

* [Chrome extension store](https://chromewebstore.google.com/detail/cjkffncgiimpelnkgcbbnmnagogihbpp)
* [Microsoft Add-on](https://microsoftedge.microsoft.com/addons/detail/cbbfklcjallgnmilfimplijccannfddn)

This is a [Plasmo extension](https://docs.plasmo.com/) project bootstrapped with [`plasmo init`](https://www.npmjs.com/package/plasmo).

## Firefox

支持 Firefox 109+（MV3）。Firefox 的 `chrome.*` 是回调风格、直接 `await` 会拿到 `undefined`，因此所有扩展 API 统一从 `src/utils/api.ts` 的 `api` 导出调用（Firefox 走 `browser.*`，Chrome/Edge 仍走 `chrome.*`）。

### Build from source (for AMO review)

This repository contains everything needed to reproduce the submitted add-on package.

**Environment**

- OS: tested on Windows 11 (10.0.26100 x64). The build script is plain Node.js and also runs on macOS and Linux.
- Node.js: 22.23.2 (`>= 20.11` is required, the scripts use `import.meta.dirname`).
- pnpm: 12.18.0 — install with `npm i -g pnpm@12.18.0` (or `corepack prepare pnpm@12.18.0 --activate`).
- No other global tooling is needed. Every third-party library is declared in `package.json` and pinned in `pnpm-lock.yaml`; no vendored dependency code is shipped in the source archive.

**Steps**

```bash
pnpm install --frozen-lockfile
pnpm build:firefox
```

`pnpm build:firefox` runs `scripts/build-firefox.mjs`, which performs all required steps:

1. removes the previous `build/firefox-mv3-prod` directory;
2. runs `plasmo build --target=firefox-mv3` (Plasmo 0.90.5, pinned in `package.json`);
3. injects `browser_specific_settings.gecko` into the generated `manifest.json` via `scripts/prepare-firefox.mjs`;
4. writes `build/history-filter-firefox-mv3.zip` with fixed ZIP timestamps, so repeated builds are byte-stable.

The resulting zip is the add-on package to compare against the submitted file; `build/firefox-mv3-prod/` is the same build unpacked.

**Notes**

- Files under `src/` are original TypeScript and Vue SFC sources; they are not pre-transpiled. Transpiling/bundling/minifying happens only inside the build step.
- No environment variables are required. `PLASMO_PUBLIC_SCREENSHOT_MODE` is used only by the screenshot tooling and must not be set for release builds.
- `scripts/build-firefox.mjs` uses only Node.js built-in modules (`node:child_process`, `node:fs`, `node:path`, `node:zlib`).
- Reproducibility: Vue SFC scoped-style IDs (`data-v-xxxxxx`) are derived from the absolute build path. Building in a different directory changes only these IDs — after normalizing them, the generated bundles are byte-identical to the submitted package (checked with SHA-256 on all 28 output files).

### 本地调试与发布

```bash
pnpm build:firefox    # 构建 + 打包，输出 build/firefox-mv3-prod 与 build/history-filter-firefox-mv3.zip
pnpm start:firefox    # 用临时配置启动 Firefox 并自动安装（先执行 build:firefox）
pnpm lint:firefox     # web-ext lint 校验 manifest 与代码
```

手动加载（开发调试）：

1. 打开 `about:debugging#/runtime/this-firefox`
2. 点击「临时载入附加组件」，选择 `build/firefox-mv3-prod/manifest.json`

正式发布到 [addons.mozilla.org](https://addons.mozilla.org/developers/) 时上传 `build/history-filter-firefox-mv3.zip` 并提交本仓库源码（不含 `node_modules`）作为源代码包。

> Firefox 的 storage API 要求 manifest 带固定扩展 ID，`scripts/prepare-firefox.mjs` 会在 Firefox 构建后自动写入 `browser_specific_settings.gecko`（`history-filter@gzlock88.com`）。缺少该字段时临时加载会报 “The storage API will not work with a temporary addon ID”，扩展无法保存配置。

