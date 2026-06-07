import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./build-public.mjs", import.meta.url));

async function makeFixture() {
  return mkdtemp(path.join(tmpdir(), "saadi-public-build-"));
}

async function writeFixtureFile(root, relativePath, content = "") {
  const filePath = path.join(root, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content);
}

function runBuild(cwd) {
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

test("copies only deployable website assets into public", async () => {
  const root = await makeFixture();

  try {
    await writeFixtureFile(root, "index.html", "<h1>Saadi</h1>");
    await writeFixtureFile(root, "language.html", "<h1>Language</h1>");
    await writeFixtureFile(root, "fa/index.html", "<h1>FA</h1>");
    await writeFixtureFile(root, "assets/logo.svg", "<svg></svg>");
    await writeFixtureFile(root, "assets/icons/razorbill-footer.png", "raw icon export");
    await writeFixtureFile(root, "assets/icons/razorbill-footer-64.webp", "optimized icon");
    await writeFixtureFile(root, "js/main.js", "console.log('site');");
    await writeFixtureFile(root, "docs/notes.md", "private notes");
    await writeFixtureFile(root, "scripts/tool.js", "console.log('local');");
    await writeFixtureFile(root, "node_modules/workerd/bin/workerd", "large local binary");
    await writeFixtureFile(root, ".git/config", "git metadata");
    await writeFixtureFile(root, ".github/workflows/deploy.yml", "workflow");
    await writeFixtureFile(root, "README.md", "source docs");
    await writeFixtureFile(root, "package.json", "{}");
    await writeFixtureFile(root, "package-lock.json", "{}");
    await writeFixtureFile(root, ".DS_Store", "mac metadata");
    await writeFixtureFile(root, "local.zip", "archive");

    const result = await runBuild(root);

    assert.equal(result.code, 0, result.stderr || result.stdout);
    assert.equal(await readFile(path.join(root, "public/index.html"), "utf8"), "<h1>Saadi</h1>");
    assert.equal(await readFile(path.join(root, "public/fa/index.html"), "utf8"), "<h1>FA</h1>");
    assert.equal(await readFile(path.join(root, "public/assets/logo.svg"), "utf8"), "<svg></svg>");
    assert.equal(await readFile(path.join(root, "public/assets/icons/razorbill-footer-64.webp"), "utf8"), "optimized icon");
    await assert.rejects(stat(path.join(root, "public/assets/icons/razorbill-footer.png")));
    await assert.rejects(stat(path.join(root, "public/node_modules")));
    await assert.rejects(stat(path.join(root, "public/.git")));
    await assert.rejects(stat(path.join(root, "public/.github")));
    await assert.rejects(stat(path.join(root, "public/docs")));
    await assert.rejects(stat(path.join(root, "public/scripts")));
    await assert.rejects(stat(path.join(root, "public/README.md")));
    await assert.rejects(stat(path.join(root, "public/package.json")));
    await assert.rejects(stat(path.join(root, "public/package-lock.json")));
    await assert.rejects(stat(path.join(root, "public/.DS_Store")));
    await assert.rejects(stat(path.join(root, "public/local.zip")));
    assert.match(result.stdout, /Copied:/);
    assert.match(result.stdout, /Total public files: 6/);
    assert.match(result.stdout, /Largest public file:/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("fails when public index.html is missing", async () => {
  const root = await makeFixture();

  try {
    await writeFixtureFile(root, "fa/index.html", "<h1>FA</h1>");

    const result = await runBuild(root);

    assert.notEqual(result.code, 0);
    assert.match(result.stderr || result.stdout, /public\/index\.html/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("fails when a public file exceeds 25 MiB", async () => {
  const root = await makeFixture();

  try {
    await writeFixtureFile(root, "index.html", "<h1>Saadi</h1>");
    await writeFixtureFile(root, "assets/too-large.bin", Buffer.alloc(25 * 1024 * 1024 + 1));

    const result = await runBuild(root);

    assert.notEqual(result.code, 0);
    assert.match(result.stderr || result.stdout, /25 MiB/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
