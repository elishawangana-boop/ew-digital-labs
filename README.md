# EW Digital Labs — Official Website

Official corporate website for **EW Digital Labs**, an independent software development studio founded by Elisha Wangana.

> "Technology designed to make a difference."

## Project Structure

```text
src/
  assets/images/     # Brand visual assets generated for the site
  components/        # Reusable UI components (Header, Footer, BrandLogo, LegalPage, SafeImage)
  config/
    siteConfig.ts    # Centralized company info, services, products, portfolio, contact & social links
  sections/          # Hero, About, Services, Products, Portfolio, Contact
  App.tsx            # Single-page layout + /privacy and /terms SPA routes
  index.css          # Tailwind v4 theme tokens & global styles
  main.tsx           # Application entry point
public/
  favicon.svg        # Brand favicon
  robots.txt         # Search crawler directives (update sitemap domain before launch)
  sitemap.xml        # Sitemap (update production domain before launch)
  _redirects         # Cloudflare Pages SPA fallback routes
  _headers           # Cloudflare Pages security headers
functions/
  api/contact.ts     # Cloudflare Pages Function for POST /api/contact
server.ts            # Local/Node Express server with Vite middleware and POST /api/contact
```

## Updating Company Information

Edit `src/config/siteConfig.ts` to update:

- Public email, location, and availability note (`contact`)
- Official social links (`socialLinks` — only non-empty URLs render)
- Services (`services`)
- Products (`products` — set `externalUrl` once Digital Control is published to enable the live store link)
- Portfolio entries (`projects`)

Before launching publicly, replace `https://ewdigitallabs.example` in `public/robots.txt` and `public/sitemap.xml` with your live domain.

## Contact Form Delivery Setup

The contact form submits to `POST /api/contact`. It **never** fakes successful delivery when no backend transport is configured—it returns HTTP `503` with an honest status message until one of the following is configured in server environment variables (or Cloudflare Pages Settings → Environment variables):

### Option A: Resend Email Delivery
- `RESEND_API_KEY`
- `CONTACT_FROM_EMAIL`
- `CONTACT_TO_EMAIL`

### Option B: HTTPS Webhook
- `CONTACT_WEBHOOK_URL` (must be an `https://` URL pointing to a public host)

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run lint
npm run build
```

## Deploying to Cloudflare Pages

1. Push this repository to GitHub.
2. In Cloudflare Pages, create a new project connected to the repository.
3. Configure build settings:
   - **Framework preset**: Vite
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add your contact delivery environment variables (Option A or Option B above) under **Settings → Environment variables**.
5. Deploy. Cloudflare Pages automatically serves `dist/`, applies `public/_redirects` and `public/_headers`, and mounts `functions/api/contact.ts` at `/api/contact`.
