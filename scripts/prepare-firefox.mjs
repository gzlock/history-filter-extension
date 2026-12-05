import fs from "node:fs";
import path from "node:path";

/**
 * Firefox 构建后处理：Plasmo 生成的 manifest 缺少 AMO 需要的 gecko 元信息。
 * 只改 build/firefox-mv3-prod，不影响 Chrome 产物。
 */
const buildDir = path.resolve(process.argv[2] ?? "build/firefox-mv3-prod");
const manifestPath = path.join(buildDir, "manifest.json");

if (!fs.existsSync(manifestPath)) {
    console.error(`未找到 ${manifestPath}，请先执行 plasmo build --target=firefox-mv3`);
    process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

manifest.browser_specific_settings = {
    ...(manifest.browser_specific_settings ?? {}),
    gecko: {
        // AMO 要求固定 ID，storage.sync 也需要它才能稳定工作
        id: "history-filter@gzlock88.com",
        // MV3 + action API 自 Firefox 109 起可用
        strict_min_version: "109.0",
        // 本扩展不收集任何数据（AMO 新提交要求声明）
        data_collection_permissions: {
            required: ["none"],
        },
        ...(manifest.browser_specific_settings?.gecko ?? {}),
    },
};

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`已写入 gecko 配置: ${manifest.browser_specific_settings.gecko.id}`);
