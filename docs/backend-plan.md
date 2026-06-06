# Future Backend Plan

This repository currently ships as a dependency-free static website hosted and deployed through Cloudflare. The items below are future backend implementation notes only. They are not active in the current static site, and no backend service, upload handling, outgoing email provider, Cloudflare Functions form handling, or API key is configured yet.

## Intended Architecture

- Cloudflare Functions or Worker for form handling and server-side validation.
- Cloudflare R2 for storing payment receipts or payment proof files.
- Cloudflare Turnstile for spam protection on public forms.
- Resend or Cloudflare Email Service for outgoing administrative emails.
- Optional newsletter provider later, only after the newsletter workflow and consent handling are approved.

## Future Endpoints

- `POST /api/support`
  - Accept support/contact/payment form data.
  - Validate allowed origins and required fields.
  - Validate optional receipt/payment proof files before storing them in R2.
  - Send an administrative notification email.
- `POST /api/newsletter`
  - Accept newsletter registration requests after consent language and provider choice are finalized.
  - Validate email addresses and origin.
  - Forward the registration to the selected newsletter system or store it in the approved backend.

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

The current website uses placeholder flags in `js/main.js`, including `newsletterEnabled`, `newsletterEndpoint`, `receiptUploadEnabled`, and `supportEndpoint`. With the default configuration, newsletter registration and receipt upload stay disabled and users are instructed to contact the institute by email.

Do not add real backend behavior to the static site until Cloudflare Functions or Worker code, storage, spam protection, email service, privacy copy, and required secrets are implemented and reviewed together.
