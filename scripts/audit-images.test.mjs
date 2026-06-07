import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./audit-images.mjs", import.meta.url));

async function makeFixture() {
  return mkdtemp(path.join(tmpdir(), "saadi-image-audit-"));
}

async function writeSizedFile(root, relativePath, size) {
  const filePath = path.join(root, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, Buffer.alloc(size));
}

function runAudit(cwd) {
  return new Promise((resolve) => {
    execFile(process.execPath, [scriptPath], { cwd, encoding: "utf8" }, (error, stdout, stderr) => {
      resolve({
        code: error?.code ?? 0,
        stdout,
        stderr,
      });
    });
  });
}

test("reports large assets and fails non-PDF images over 1 MB", async () => {
  const root = await makeFixture();

  try {
    await writeSizedFile(root, "assets/images/reported.jpg", 301 * 1024);
    await writeSizedFile(root, "assets/images/too-large.png", 1024 * 1024 + 1);
    await writeSizedFile(root, "assets/documents/large-document.pdf", 2 * 1024 * 1024);
    await writeSizedFile(root, "node_modules/ignored.png", 2 * 1024 * 1024);

    const result = await runAudit(root);

    assert.notEqual(result.code, 0);
    assert.match(result.stdout, /assets\/images\/reported\.jpg/);
    assert.match(result.stdout, /assets\/images\/too-large\.png/);
    assert.match(result.stdout, /assets\/documents\/large-document\.pdf/);
    assert.match(result.stderr || result.stdout, /Non-PDF images larger than 1 MiB/);
    assert.doesNotMatch(result.stdout, /node_modules/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("allows required PNG fallbacks but fails oversized public files", async () => {
  const root = await makeFixture();

  try {
    await writeSizedFile(root, "assets/images/about-trio-saadi-hafez-schiller.png", 2 * 1024 * 1024);
    await writeSizedFile(root, "public/assets/too-large.bin", 25 * 1024 * 1024 + 1);

    const result = await runAudit(root);

    assert.notEqual(result.code, 0);
    assert.match(result.stdout, /about-trio-saadi-hafez-schiller\.png/);
    assert.match(result.stdout, /allowlisted fallback/);
    assert.doesNotMatch(result.stderr, /about-trio-saadi-hafez-schiller\.png/);
    assert.match(result.stderr || result.stdout, /Public files larger than 25 MiB/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
