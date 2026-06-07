# Saadi Institute Static Website

Dependency-free static website (HTML/CSS/JS only), hosted and deployed through Cloudflare.

GitHub is private source control for this project. Cloudflare hosts and deploys the production site, and STRATO remains the mailbox provider for `info@saadi-institute.com`.

## Project structure
- `index.html` root redirect
- `fa/`, `de/`, `en/` language pages
- `fa/news/`, `de/news/`, `en/news/` static news and article pages
- `fa/events/`, `de/events/`, `en/events/` static events pages
- `fa/programs.html`, `de/programs.html`, `en/programs.html`
- `fa/resources.html`, `de/resources.html`, `en/resources.html`
- `fa/get-involved.html`, `de/get-involved.html`, `en/get-involved.html`
- `fa/accessibility.html`, `de/accessibility.html`, `en/accessibility.html`
- `downloads/` printable static resources
- `data/*-search.json` per-language search index

## Add a new article/update
1. Copy one of the existing files in `/<lang>/news/` (e.g. `2026-01-welcome.html`).
2. Rename it to your date slug format: `YYYY-MM-topic.html`.
3. Edit title/date/body in that file.
4. Add a card entry to `/<lang>/updates/index.html` linking to the new post.
5. Optionally add it to `data/<lang>-search.json`.

## Add a new Event
1. Copy `/<lang>/events/event-template.html`.
2. Rename to a dated slug (e.g. `2026-09-dialogue.html`).
3. Fill title, date/time, location, speaker section, registration deadline and details.
4. Add a card item to `/<lang>/updates/index.html`.
5. Add `data-filter-type="event"`, `data-event-date`, `data-event-type`, and `data-event-type-label` on the event card so tabs, calendar highlights, and filtering work.
6. Fill the `data-event-calendar` block on the event page for Google/ICS export buttons.
7. Optionally add the event page to `data/<lang>-search.json`.

## Update downloadable resources
- Current resources are real printable HTML files in `downloads/`.
- Keep button labels honest: use “Open resource” / “Print resource” unless a real PDF file exists.
- If PDF generation is added later, create actual PDF files first and then update links in `/<lang>/downloads.html`.

## Update search index JSON
- Edit `data/fa-search.json`, `data/de-search.json`, `data/en-search.json` manually.
- Each entry uses:
  - `title`
  - `url`
  - `excerpt`
  - `keywords`
- Keep URLs site-root-style (e.g. `/fa/events/index.html`); `js/main.js` resolves them against the current deployment path.

## Privacy-friendly defaults
- No Google Maps embeds.
- No analytics/tracking by default.
- Newsletter registration is placeholder-only; there is currently no server-side newsletter processing.
- Receipt/payment proof upload is placeholder-only; users are instructed to send proof manually by email.
- Backend form handling is not active until Cloudflare Functions and required secrets are configured.

## Form setup
- The static site currently uses mailto fallbacks for contact and support workflows.
- Newsletter signup is a clean static placeholder with localized mailto links; there is no newsletter form backend.
- Do not configure a real backend, newsletter provider, upload service, API key, or email service in this static repo yet.
- Future backend notes are documented in `docs/backend-plan.md`.
- Optional future runtime config can be set before JS loads:
  - `window.SAADI_CONFIG.contactFallbackEmail`
  - `window.SAADI_CONFIG.supportFallbackEmail`

## Visual QA
- Local responsive visual checks use project-local Playwright tooling.
- Install dependencies and the Chromium browser once, then run the static server and `npm run qa:visual`.
- See `docs/visual-qa.md` for the full local workflow and artifact hygiene notes.

## Image Performance
- Generated artwork should have WebP versions, with PNG originals kept only when they are needed as fallbacks.
- Tiny icons must use small source assets, not raw design exports scaled down in CSS.
- Run `npm run qa:images` before deployment.
- Do not deploy raw design exports when optimized variants exist.

## Hosting And Deployment
Production canonical domain: `https://saadi-institute.com`.

Canonical links, hreflang links, Open Graph URLs, Twitter image URLs, `sitemap.xml`, and the `robots.txt` sitemap reference use the production domain as absolute URLs. Visible site navigation remains relative for static hosting portability.

Public contact email: `info@saadi-institute.com`.

STRATO provides the mailbox for `info@saadi-institute.com`; it does not host or deploy the website. GitHub is source control only. Cloudflare hosts and deploys the static website from the private GitHub source repository.

Do not deploy the repository root. Wrangler is configured to deploy `./public` only, and `public/` is rebuilt from an allowlist of static website assets.

Cloudflare must run the npm deploy script:

```bash
npm run deploy
```

Do not set the Cloudflare deploy command to `npx wrangler deploy`; that skips the public build step and fails when `public/` has not been generated. `npm run deploy` first runs `npm run build:public` and then runs `wrangler deploy`.

Recommended Cloudflare settings:

```bash
Install command: npm ci
Deploy command: npm run deploy
```

If Cloudflare exposes a separate build command field, it can be `npm run build:public`, but the deploy command should preferably remain `npm run deploy`.

1. Deploy the static site through Cloudflare.
2. Ensure `public/index.html` exists after `npm run build:public`.
3. Test `/fa/`, `/de/`, `/en/`, and nested pages like `/fa/news/...`.

## Deploy archive hygiene
- Deploy ZIPs should contain only the static website files needed by the host.
- Exclude `.git`, `__MACOSX`, `.DS_Store`, AppleDouble files such as `._*`, `*.zip`, `node_modules`, `vendor`, `.venv`, `dist`, `build`, cache folders, temp folders, and other local-only artifacts.
- If creating a ZIP from the parent directory, use a clean archive command such as:

```bash
zip -r saadi-institute-clean.zip saadi-institute \
  -x "*/.git/*" "*/__MACOSX/*" "*/.DS_Store" "*/._*" "*.zip" \
     "*/node_modules/*" "*/vendor/*" "*/.venv/*" "*/dist/*" "*/build/*" \
     "*/cache/*" "*/tmp/*" "*/temp/*"
```

- Do not upload the local Git repository or macOS metadata folders in deployment archives.
