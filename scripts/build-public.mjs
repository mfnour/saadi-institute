#!/usr/bin/env node
import { access, cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const PUBLIC_DIR_NAME = "public";
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

const rootDir = process.cwd();
const publicDir = path.join(rootDir, PUBLIC_DIR_NAME);

const deployableFiles = [
  "index.html",
  "language.html",
  "404.html",
  "robots.txt",
  "sitemap.xml",
  "feed.xml",
  "_headers",
  "_redirects",
  ".nojekyll",
];

const deployableFolders = [
  "fa",
  "en",
  "de",
  "downloads",
  "assets",
  "css",
  "js",
  "data",
];

const blockedPathParts = new Set([
  ".git",
  ".github",
  ".wrangler",
  "node_modules",
  "docs",
  "scripts",
  "tests",
  "test-results",
  "playwright-report",
  "screenshots",
  "coverage",
  "__MACOSX",
  ".cache",
  "cache",
  "tmp",
  "temp",
]);

const blockedFileNames = new Set([
  ".DS_Store",
  "README.md",
  "package-lock.json",
  "package.json",
  "wrangler.jsonc",
  ".dev.vars",
]);

const blockedRelativePaths = new Set([
  "assets/icons/razorbill-footer.png",
]);

function toDisplayPath(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function isDeployablePath(sourcePath) {
  const relative = path.relative(rootDir, sourcePath);

  if (!relative) {
    return true;
  }

  const normalizedRelative = relative.split(path.sep).join("/");
  const parts = relative.split(path.sep);
  const basename = parts.at(-1);

  if (blockedRelativePaths.has(normalizedRelative)) {
    return false;
  }

  if (parts.some((part) => blockedPathParts.has(part))) {
    return false;
  }

  if (blockedFileNames.has(basename)) {
    return false;
  }

  if (basename?.startsWith("._")) {
    return false;
  }

  if (basename?.startsWith(".env")) {
    return false;
  }

  if (basename?.toLowerCase().endsWith(".zip")) {
    return false;
  }

  return true;
}

async function copyIfPresent(entryName, copiedEntries) {
  const source = path.join(rootDir, entryName);

  if (!(await exists(source))) {
    return;
  }

  await cp(source, path.join(publicDir, entryName), {
    recursive: true,
    force: true,
    errorOnExist: false,
    filter: isDeployablePath,
  });

  copiedEntries.push(entryName);
}

async function* walkFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const entryPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      yield* walkFiles(entryPath);
    } else if (entry.isFile()) {
      yield entryPath;
    }
  }
}

async function collectPublicStats() {
  let fileCount = 0;
  let largestFile = null;
  const oversizedFiles = [];

  for await (const filePath of walkFiles(publicDir)) {
    const fileStat = await stat(filePath);
    fileCount += 1;

    if (!largestFile || fileStat.size > largestFile.size) {
      largestFile = {
        path: filePath,
        size: fileStat.size,
      };
    }

    if (fileStat.size > MAX_ASSET_BYTES) {
      oversizedFiles.push({
        path: filePath,
        size: fileStat.size,
      });
    }
  }

  return {
    fileCount,
    largestFile,
    oversizedFiles,
  };
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const mib = bytes / (1024 * 1024);
  if (mib >= 1) {
    return `${mib.toFixed(2)} MiB`;
  }

  return `${(bytes / 1024).toFixed(2)} KiB`;
}

async function assertCleanPublic(stats) {
  const indexPath = path.join(publicDir, "index.html");

  if (!(await exists(indexPath))) {
    throw new Error("public/index.html is missing after build.");
  }

  if (await exists(path.join(publicDir, "node_modules"))) {
    throw new Error("public/node_modules must not exist.");
  }

  if (await exists(path.join(publicDir, ".git"))) {
    throw new Error("public/.git must not exist.");
  }

  if (stats.oversizedFiles.length > 0) {
    const formattedFiles = stats.oversizedFiles
      .map((file) => `${toDisplayPath(file.path)} (${formatBytes(file.size)})`)
      .join(", ");

    throw new Error(`Files larger than 25 MiB found in public: ${formattedFiles}`);
  }
}

async function main() {
  const copiedEntries = [];

  await rm(publicDir, { recursive: true, force: true });
  await mkdir(publicDir, { recursive: true });

  for (const fileName of deployableFiles) {
    await copyIfPresent(fileName, copiedEntries);
  }

  for (const folderName of deployableFolders) {
    await copyIfPresent(folderName, copiedEntries);
  }

  const stats = await collectPublicStats();
  await assertCleanPublic(stats);

  const largestFile = stats.largestFile
    ? `${toDisplayPath(stats.largestFile.path)} (${formatBytes(stats.largestFile.size)})`
    : "none";

  console.log(`Copied: ${copiedEntries.length > 0 ? copiedEntries.join(", ") : "none"}`);
  console.log(`Total public files: ${stats.fileCount}`);
  console.log(`Largest public file: ${largestFile}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
