#!/usr/bin/env node
import { access, readdir, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, "assets");
const PUBLIC_DIR = path.join(ROOT, "public");

const REPORT_THRESHOLD_BYTES = 300 * 1024;
const NON_PDF_LIMIT_BYTES = 1024 * 1024;
const PUBLIC_LIMIT_BYTES = 25 * 1024 * 1024;

const MEDIA_EXTENSIONS = new Set([
  ".avif",
  ".gif",
  ".heic",
  ".ico",
  ".jpeg",
  ".jpg",
  ".pdf",
  ".png",
  ".svg",
  ".webp",
]);

const IGNORED_PARTS = new Set([
  ".git",
  ".github",
  "node_modules",
  "public",
  "test-results",
  "playwright-report",
  "screenshots",
  "coverage",
  "__MACOSX",
]);

const ALLOWLISTED_LARGE_FALLBACKS = new Map([
  ["assets/images/about-trio-saadi-hafez-schiller.png", "allowlisted fallback PNG"],
  ["assets/images/education-dialogue-berlin-library.png", "allowlisted fallback PNG"],
  ["assets/images/contact-communication-berlin-banner.png", "allowlisted fallback PNG"],
  ["assets/images/hero-cultural-bridge-iran-germany.png", "allowlisted fallback PNG"],
]);

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function relativePath(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
  }

  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
  }

  return `${bytes} B`;
}

async function* walkFiles(dir, options = {}) {
  if (!(await exists(dir))) {
    return;
  }

  const entries = await readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith("._") || entry.name === ".DS_Store") {
      continue;
    }

    const entryPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (options.ignoreParts !== false && IGNORED_PARTS.has(entry.name)) {
        continue;
      }

      yield* walkFiles(entryPath, options);
      continue;
    }

    if (entry.isFile()) {
      yield entryPath;
    }
  }
}

async function collectLargeAssets() {
  const largeAssets = [];
  const oversizedImages = [];

  for await (const filePath of walkFiles(ASSETS_DIR)) {
    const extension = path.extname(filePath).toLowerCase();

    if (!MEDIA_EXTENSIONS.has(extension)) {
      continue;
    }

    const fileStat = await stat(filePath);
    const rel = relativePath(filePath);
    const allowlistReason = ALLOWLISTED_LARGE_FALLBACKS.get(rel);

    if (fileStat.size > REPORT_THRESHOLD_BYTES) {
      largeAssets.push({
        path: rel,
        size: fileStat.size,
        note: allowlistReason ?? "",
      });
    }

    if (extension !== ".pdf" && fileStat.size > NON_PDF_LIMIT_BYTES && !allowlistReason) {
      oversizedImages.push({
        path: rel,
        size: fileStat.size,
      });
    }
  }

  return { largeAssets, oversizedImages };
}

async function collectOversizedPublicFiles() {
  const oversizedFiles = [];

  for await (const filePath of walkFiles(PUBLIC_DIR, { ignoreParts: false })) {
    const fileStat = await stat(filePath);

    if (fileStat.size > PUBLIC_LIMIT_BYTES) {
      oversizedFiles.push({
        path: relativePath(filePath),
        size: fileStat.size,
      });
    }
  }

  return oversizedFiles;
}

function printLargeAssets(largeAssets) {
  if (largeAssets.length === 0) {
    console.log("Images larger than 300 KB: none");
    return;
  }

  console.log("Images larger than 300 KB:");
  for (const asset of largeAssets.sort((a, b) => b.size - a.size)) {
    const note = asset.note ? ` (${asset.note})` : "";
    console.log(`- ${asset.path}: ${formatBytes(asset.size)}${note}`);
  }
}

function formatFailureList(files) {
  return files.map((file) => `${file.path} (${formatBytes(file.size)})`).join(", ");
}

async function main() {
  const { largeAssets, oversizedImages } = await collectLargeAssets();
  const oversizedPublicFiles = await collectOversizedPublicFiles();

  printLargeAssets(largeAssets);

  const failures = [];

  if (oversizedImages.length > 0) {
    failures.push(`Non-PDF images larger than 1 MiB: ${formatFailureList(oversizedImages)}`);
  }

  if (oversizedPublicFiles.length > 0) {
    failures.push(`Public files larger than 25 MiB: ${formatFailureList(oversizedPublicFiles)}`);
  }

  if (failures.length > 0) {
    for (const failure of failures) {
      console.error(failure);
    }

    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
