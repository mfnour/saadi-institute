# Future Backend Plan

This repository currently ships as a dependency-free static website hosted and deployed through Cloudflare. The items below are future backend implementation notes only. They are not active in the current static site, and no backend service, upload handling, outgoing email provider, Cloudflare Functions form handling, or API key is configured yet.

## Intended Architecture

- Cloudflare Functions or Worker for form handling and server-side validation.
- Cloudflare R2 for storing payment receipts or payment proof files.
- Cloudflare Turnstile for spam protection on public forms.
- Resend or Cloudflare Email Service for outgoing administrative emails.
- Optional newsletter provider later, only after the newsletter workflow and consent handling are approved.

## Future Server Routes

No concrete public route names are active or reserved in the static site. If backend work is approved later, route names should be chosen as part of that implementation plan. Possible future flows include:

- Support/contact/payment inquiry handling with server-side validation.
- Optional receipt/payment proof storage after privacy and retention rules are approved.
- Newsletter registration only after consent language and provider choice are approved.

## Future Environment Variables

- `SUPPORT_ENDPOINT`
- `NEWSLETTER_ENDPOINT`
- `RESEND_API_KEY`
- `TURNSTILE_SECRET_KEY`
- `ADMIN_EMAIL`
- `FROM_EMAIL`
- `ALLOWED_ORIGIN`
- `RECEIPTS_BUCKET`

## Static Site Placeholders

The current website uses mailto fallbacks in `js/form.js` and `js/main.js`. Contact and support forms prepare an email in the visitor's email app, and newsletter signup remains a placeholder with a direct email fallback.

Do not add real backend behavior to the static site until Cloudflare Functions or Worker code, storage, spam protection, email service, privacy copy, and required secrets are implemented and reviewed together.
