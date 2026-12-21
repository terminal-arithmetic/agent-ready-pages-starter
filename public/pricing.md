# Acme Compute — Pricing

> Non-binding "starting at" prices in USD. A formal written quote follows each request. Machine-readable version: [catalog.json](https://example.pages.dev/catalog.json).

| Product | Starting price | Lead time | Notes |
|---|---|---|---|
| Starter Workstation (`starter`) | $4,900 | 10 business days | Single user |
| Team Server (`team`) | $14,900 | 15 business days | Small team, setup included |
| Custom Build (`custom`) | Quoted | Per project | Scoped to requirements |

## Add-ons

| Add-on | Price |
|---|---|
| Basic Support (`support_basic`) | $1,200 / year |
| Priority Support (`support_priority`) | $3,600 / year |

## Request a quote (people and AI agents)

`GET https://example.pages.dev/api/rfq` returns the request schema.

Validate a request without sending it:

```bash
curl -X POST https://example.pages.dev/api/rfq \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe","email":"jane@example.com","organization":"Example Co","product":"team","quantity":1,"addon":"support_basic","dry_run":true}'
```

Set `"dry_run": false` (or omit it) to submit the request.
