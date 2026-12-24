# EW Digital Labs — Official Website

Official corporate website for **EW Digital Labs**, an independent software development studio founded by Elisha Wangana.

> "Technology designed to make a difference."

## Project Structure

```text
src/
  assets/images/     # Brand visual assets & social preview card (og:image)
  components/        # Header, Footer, BrandLogo, LegalPage, SafeImage, ProductDetailDrawer, WebsiteRequestWizard, ConsultationBookingPage, ClientPortalPage, AdminDashboardPage, admin/*, ErrorBoundary
  config/
    siteConfig.ts    # Centralized company info, services, process steps, products, portfolio, contact & social links
  lib/
    firebase.ts      # Firebase initialization (explicit Enterprise DB ID) & structured error handler
    inquiries.ts     # Validated Firestore submission, admin inbox & optional email alert helpers
    platformTypes.ts # Types, workflow stages, KSh budget ranges, categories & URL/date helpers
    platformApi.ts   # Firestore data layer for requests, consultations, clients, projects, proposals, messages, files, approvals & settings
  sections/          # Hero, About, Services, Process, WebsiteRequestCta, Products, Portfolio, Contact
  App.tsx            # Single-page layout + /request-website, /book-consultation, /portal, /admin, /privacy, /terms routes
public/
  favicon.svg        # Brand favicon
  robots.txt         # Search crawler directives (update domain before launch)
  sitemap.xml        # Sitemap (update domain before launch)
  _redirects         # Cloudflare Pages SPA fallback routes
  _headers           # Cloudflare Pages security headers
functions/api/
  contact.ts              # POST /api/contact email/webhook alerts
  waitlist-notify.ts      # POST /api/waitlist-notify email/webhook alerts
  request-notify.ts       # POST /api/request-notify email/webhook alerts
  consultation-notify.ts  # POST /api/consultation-notify email/webhook alerts
server.ts            # Express server with Vite middleware & email alert routes
firestore.rules      # Hardened zero-trust RBAC Firestore security rules
firebase-blueprint.json # Data model blueprint for all 17 platform collections
```

> **Note on file uploads:** Project files in `/portal` and `/admin` store validated HTTPS links (e.g., Google Drive, Dropbox, Figma, OneDrive) rather than base64 blobs in Firestore. Direct binary uploads require enabling Firebase Storage or Cloudflare R2.

## Dual Live Contact Delivery

Every inquiry and Digital Control early-access signup uses a dual destination:

1. **Built-in Studio Inbox (`/admin`):** Submissions are saved immediately to Firebase Firestore (`inquiries` and `waitlist` collections) and are visible only inside `/admin` after signing in with the verified administrator Google account (`elishawangana@gmail.com`).
2. **Instant Email / Webhook Alerts:** At the same time, the frontend notifies `/api/contact` (or `/api/waitlist-notify`). Configure either Option A or Option B in server environment variables (or Cloudflare Pages Settings → Environment variables):
   - **Option A (Resend email):** `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`
   - **Option B (HTTPS webhook):** `CONTACT_WEBHOOK_URL`

If email credentials are not set yet, inquiries are still saved reliably in the Studio Inbox and the UI honestly notifies the user that email alerts are not yet active.

## Updating Company Information

Edit `src/config/siteConfig.ts` to update:

- Public email, location, and availability note (`contact`)
- Optional Cloudflare Turnstile public key (`contact.turnstileSiteKey`)
- Official social links (`socialLinks` — only non-empty URLs render)
- Services (`services`) and Process Steps (`processSteps`)
- Products (`products` — set `externalUrl` once Digital Control launches)
- Portfolio entries (`projects`)

Before launching publicly, replace `https://ewdigitallabs.example` in `public/robots.txt` and `public/sitemap.xml` with your production domain.

## Local Development & Verification

```bash
npm install
npm run dev
npm run lint
npm run build
npx eslint firestore.rules
```

## Deploying to Cloudflare Pages

1. Push this repository to GitHub.
2. Connect the repository in Cloudflare Pages (**Framework preset**: Vite, **Build command**: `npm run build`, **Build output directory**: `dist`).
3. Add your optional email delivery environment variables under **Settings → Environment variables**.
4. Deploy. Cloudflare Pages serves `dist/`, applies `_redirects` and `_headers`, and mounts `functions/api/*`.
