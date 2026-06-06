# Local Visual QA

This repository uses project-local Playwright tests for responsive visual QA. The workflow is local-only and does not use GitHub Pages, analytics, tracking, secrets, or committed browser binaries.

## Install Once

```bash
npm install
npx playwright install chromium
```

## Run The Site

Start the static server from the repository root:

```bash
npm run qa:serve
```

## Run Visual QA

In another terminal, run:

```bash
npm run qa:visual
```

To refresh Playwright snapshots, run:

```bash
npm run qa:visual:update
```

For interactive debugging, run headed mode:

```bash
npm run qa:visual:headed
```

By default, tests use `http://127.0.0.1:8027`. To point the tests at another local static server, set `SAADI_BASE_URL`:

```bash
SAADI_BASE_URL="http://127.0.0.1:9000" npm run qa:visual
```

If you use an installed Chrome binary instead of Playwright Chromium, treat it as a fallback only. Playwright Chromium is preferred because it keeps the QA workflow reproducible without depending on raw headless Chrome behavior.

When running shell commands with URLs that contain query strings, quote the URL so zsh does not glob the `?` character:

```bash
curl "http://127.0.0.1:8027/en/?debug=true"
```

Screenshots, traces, videos, reports, and local browser cache output are ignored by Git.
