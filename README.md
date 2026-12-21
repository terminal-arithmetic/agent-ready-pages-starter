# agent-ready-pages-starter

**Make any Cloudflare Pages site readable, discoverable, and callable by AI agents in 5 minutes.**

A small, dependency-free starter for a static site on Cloudflare Pages that search engines, AI answer engines, and AI agents can all read and act on:

- **Readable:** Markdown copies of your pages, plus `llms.txt` and `llms-full.txt`.
- **Discoverable:** `robots.txt`, `sitemap.xml`, canonical and Open Graph tags, JSON-LD (`Organization`, `Product`/`Offer`, `FAQPage`), real HTTP 404s, and an IndexNow ping script.
- **Callable:** a machine-readable `catalog.json`, a Markdown `pricing.md`, and a `/api/rfq` quote-request endpoint that validates JSON and supports `dry_run: true`.

The sample content uses the placeholder company **Acme Compute** on `example.pages.dev`. Replace it with your own.

## Quickstart

```bash
git clone https://github.com/terminal-arithmetic/agent-ready-pages-starter.git && cd agent-ready-pages-starter
npx wrangler pages deploy public --project-name my-site
```

Then replace `example.pages.dev` and "Acme Compute" with your domain and name (see the checklist below).

To try it locally, including the `/api/rfq` function:

```bash
npx wrangler pages dev public
curl http://localhost:8788/api/rfq
```

## File map

| Path | Purpose |
|---|---|
| `public/index.html` | Responsive landing page with JSON-LD, canonical, and OG tags, plus a quote form that posts to `/api/rfq` |
| `public/404.html` | Real 404 page. Cloudflare Pages serves it with HTTP 404 for missing paths |
| `public/robots.txt` | Allows crawlers, points to the sitemap, and lists the agent entry points |
| `public/sitemap.xml` | Sitemap of HTML and machine-readable URLs |
| `public/llms.txt` | Short Markdown index of the site for language models |
| `public/llms-full.txt` | Overview, pricing, and FAQ in one plain-text file |
| `public/index.md` | Markdown copy of the homepage |
| `public/catalog.json` | Structured product/service catalog and RFQ field schema |
| `public/pricing.md` | Pricing tables in Markdown, with a curl example |
| `functions/api/rfq.js` | Pages Function for `/api/rfq`: GET returns the schema; POST validates JSON, supports `dry_run: true`, and forwards to Web3Forms or a webhook |
| `scripts/indexnow_ping.sh` | IndexNow ping helper with `--dry-run` |
| `wrangler.toml` | Cloudflare Pages config (`pages_build_output_dir = "public"`) |
| `LICENSE` | MITNC-1.0 (`LicenseRef-MITNC-1.0`, source-available) |

## Quote requests (`/api/rfq`)

No keys are committed. Set one delivery target as a Pages secret:

```bash
npx wrangler pages secret put WEB3FORMS_ACCESS_KEY   # forward to Web3Forms
# or
npx wrangler pages secret put RFQ_WEBHOOK_URL        # forward JSON to your own webhook (Slack, Zapier, n8n, ...)
```

If neither is set, a real submission returns HTTP 503 with the validated payload, and `dry_run: true` still works.

```bash
# Schema
curl https://example.pages.dev/api/rfq

# Validate and estimate without sending
curl -X POST https://example.pages.dev/api/rfq \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe","email":"jane@example.com","organization":"Example Co","product":"team","quantity":2,"addon":"support_basic","dry_run":true}'
```

Product and add-on prices live in `PRODUCTS` and `ADDONS` at the top of `functions/api/rfq.js`. Keep them in sync with `public/catalog.json`.

## IndexNow

```bash
KEY=$(openssl rand -hex 16)
printf '%s' "$KEY" > "public/$KEY.txt"        # deploy this file with your site
INDEXNOW_KEY=$KEY ./scripts/indexnow_ping.sh --dry-run your-site.pages.dev
INDEXNOW_KEY=$KEY ./scripts/indexnow_ping.sh your-site.pages.dev
```

## Verification checklist

- [ ] `example.pages.dev` and "Acme Compute" replaced everywhere (`grep -r example.pages.dev .`)
- [ ] `/` returns 200 and a made-up path such as `/does-not-exist` returns **404**, not the homepage
- [ ] `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, `/index.md`, `/pricing.md`, and `/catalog.json` return 200
- [ ] JSON-LD validates in the [Rich Results Test](https://search.google.com/test/rich-results) or Schema Markup Validator
- [ ] `GET /api/rfq` returns the schema; a POST with `dry_run: true` returns an estimate and sends nothing
- [ ] A POST with a bad email returns 400 with `errors`
- [ ] `WEB3FORMS_ACCESS_KEY` or `RFQ_WEBHOOK_URL` is set as a secret, not committed
- [ ] IndexNow key file returns 200, and the ping returns HTTP 200 or 202

## License

MIT + NO CLAUDE License (`MITNC-1.0`, SPDX `LicenseRef-MITNC-1.0`). It is source-available: it grants MIT-style rights to everyone except Anthropic, PBC. Copyright (c) 2026 Terminal Arithmetic. See [LICENSE](LICENSE).
