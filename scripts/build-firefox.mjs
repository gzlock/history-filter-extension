#!/usr/bin/env node
/**
 * Firefox 打包脚本（AMO 源码审核用）。
 *
 * 步骤：
 *   1. 清理 build/firefox-mv3-prod
 *   2. plasmo build --target=firefox-mv3
 *   3. 写入 browser_specific_settings（scripts/prepare-firefox.mjs）
 *   4. 打包为 build/history-filter-firefox-mv3.zip（无时间戳差异，可重复构建）
 *
 * 用法：node scripts/build-firefox.mjs
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve(import.meta.dirname, "..");
const distDir = path.join(root, "build", "firefox-mv3-prod");
const zipPath = path.join(root, "build", "history-filter-firefox-mv3.zip");

function run(commandLine) {
    const result = spawnSync(commandLine, {
        cwd: root,
        stdio: "inherit",
        shell: true,
    });
    if (result.status !== 0) {
        console.error(`命令执行失败：${commandLine}`);
        process.exit(result.status ?? 1);
    }
}

// ---------- 1. 清理并构建 ----------
fs.rmSync(distDir, { recursive: true, force: true });
run("pnpm exec plasmo build --target=firefox-mv3");

// ---------- 2. 注入 gecko 元信息 ----------
run(`"${process.execPath}" "${path.join(root, "scripts", "prepare-firefox.mjs")}" build/firefox-mv3-prod`);

// ---------- 3. 打包（确定性 zip） ----------
const crcTable = (() => {
    const table = new Int32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[i] = c;
    }
    return table;
})();

function crc32(buffer) {
    let crc = -1;
    for (let i = 0; i < buffer.length; i++) {
        crc = crcTable[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ -1) >>> 0;
}

function listFiles(dir, base = "") {
    const result = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const relative = base ? `${base}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
            result.push(...listFiles(path.join(dir, entry.name), relative));
        } else if (entry.isFile()) {
            result.push(relative);
        }
    }
    return result;
}

function createZip(sourceDir, targetZip) {
    const chunks = [];
    const central = [];
    let offset = 0;

    // 固定时间戳（1980-01-01 00:00），保证不同机器构建出的 zip 一致
    const DOS_TIME = 0;
    const DOS_DATE = 0x0021;

    for (const relative of listFiles(sourceDir)) {
        const data = fs.readFileSync(path.join(sourceDir, relative));
        const name = Buffer.from(relative, "utf8");
        const compressed = zlib.deflateRawSync(data, { level: 9 });
        const crc = crc32(data);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4); // version needed
        local.writeUInt16LE(0x0800, 6); // UTF-8 文件名
        local.writeUInt16LE(8, 8); // deflate
        local.writeUInt16LE(DOS_TIME, 10);
        local.writeUInt16LE(DOS_DATE, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(compressed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(name.length, 26);
        local.writeUInt16LE(0, 28);

        chunks.push(local, name, compressed);

        const dir = Buffer.alloc(46);
        dir.writeUInt32LE(0x02014b50, 0);
        dir.writeUInt16LE(20, 4); // version made by
        dir.writeUInt16LE(20, 6); // version needed
        dir.writeUInt16LE(0x0800, 8);
        dir.writeUInt16LE(8, 10);
        dir.writeUInt16LE(DOS_TIME, 12);
        dir.writeUInt16LE(DOS_DATE, 14);
        dir.writeUInt32LE(crc, 16);
        dir.writeUInt32LE(compressed.length, 20);
        dir.writeUInt32LE(data.length, 24);
        dir.writeUInt16LE(name.length, 28);
        dir.writeUInt16LE(0, 30); // extra
        dir.writeUInt16LE(0, 32); // comment
        dir.writeUInt16LE(0, 34); // disk
        dir.writeUInt16LE(0, 36); // internal attrs
        dir.writeUInt32LE(0, 38); // external attrs
        dir.writeUInt32LE(offset, 42);

        central.push(dir, name);
        offset += local.length + name.length + compressed.length;
    }

    const centralBuffer = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(central.length / 2, 8);
    end.writeUInt16LE(central.length / 2, 10);
    end.writeUInt32LE(centralBuffer.length, 12);
    end.writeUInt32LE(offset, 16);
    end.writeUInt16LE(0, 20);

    fs.mkdirSync(path.dirname(targetZip), { recursive: true });
    fs.writeFileSync(targetZip, Buffer.concat([...chunks, centralBuffer, end]));
}

createZip(distDir, zipPath);
console.log(`已生成：${path.relative(root, zipPath)}`);
