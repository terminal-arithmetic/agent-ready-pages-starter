// Cloudflare Pages Function: /api/rfq
// Accepts JSON quote requests (RFQs) from web forms and AI agents, validates them,
// computes a non-binding estimate from the product table below, and forwards the
// request to Web3Forms (env.WEB3FORMS_ACCESS_KEY) or a webhook (env.RFQ_WEBHOOK_URL).
//
// No keys are stored in this file. Configure secrets on the Pages project:
//   npx wrangler pages secret put WEB3FORMS_ACCESS_KEY
//   npx wrangler pages secret put RFQ_WEBHOOK_URL
//
// dry_run: true validates the request and returns the estimate without sending anything.

const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
const VENDOR_NAME = "Acme Compute";

// Keep in sync with public/catalog.json.
const PRODUCTS = {
  starter: { name: "Starter Workstation", price: 4900 },
  team: { name: "Team Server", price: 14900 },
  custom: { name: "Custom Build", price: null }
};

const ADDONS = {
  none: { name: "None", price: 0 },
  support_basic: { name: "Basic Support", price: 1200 },
  support_priority: { name: "Priority Support", price: 3600 }
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), { status, headers: CORS_HEADERS });
}

function cleanStr(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet() {
  return jsonResponse({
    endpoint: "/api/rfq",
    vendor: VENDOR_NAME,
    catalog_url: "/catalog.json",
    pricing_url: "/pricing.md",
    method: "POST",
    content_type: "application/json",
    supports_dry_run: true,
    required_fields: ["name", "email", "organization"],
    optional_fields: {
      product: Object.keys(PRODUCTS),
      quantity: "integer 1-100 (default 1)",
      addon: Object.keys(ADDONS),
      notes: "string, max 2000 characters",
      dry_run: "boolean; true validates and estimates without sending"
    },
    example: {
      name: "Jane Doe",
      email: "jane@example.com",
      organization: "Example Co",
      product: "team",
      quantity: 1,
      addon: "support_basic",
      dry_run: true
    }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: "Request body must be a JSON object." }, 400);
  }

  // Honeypot: real users and agents leave this empty.
  if (body.website || body.honeypot) {
    return jsonResponse({ ok: false, error: "Invalid request." }, 400);
  }

  const errors = [];
  const name = cleanStr(body.name, 120);
  const email = cleanStr(body.email, 160);
  const organization = cleanStr(body.organization, 160);
  const product = cleanStr(body.product ?? "starter", 40).toLowerCase() || "starter";
  const addon = cleanStr(body.addon ?? "none", 40).toLowerCase() || "none";
  const notes = cleanStr(body.notes ?? "", 2000);

  if (name.length < 2) errors.push("Field 'name' is required (min 2 chars).");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Field 'email' must be a valid email address.");
  if (organization.length < 2) errors.push("Field 'organization' is required (min 2 chars).");
  if (!Object.prototype.hasOwnProperty.call(PRODUCTS, product)) {
    errors.push("Field 'product' must be one of: " + Object.keys(PRODUCTS).join(", ") + ".");
  }
  if (!Object.prototype.hasOwnProperty.call(ADDONS, addon)) {
    errors.push("Field 'addon' must be one of: " + Object.keys(ADDONS).join(", ") + ".");
  }

  let quantity = 1;
  if (body.quantity !== undefined) {
    quantity = Number(body.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      errors.push("Field 'quantity' must be an integer between 1 and 100.");
    }
  }
  if (body.notes !== undefined && typeof body.notes !== "string") {
    errors.push("Field 'notes' must be a string.");
  }
  if (body.dry_run !== undefined && typeof body.dry_run !== "boolean") {
    errors.push("Field 'dry_run' must be a boolean.");
  }

  if (errors.length > 0) {
    return jsonResponse({ ok: false, errors }, 400);
  }

  const unit = PRODUCTS[product].price;
  const estimateUsd = unit === null ? null : unit * quantity + ADDONS[addon].price;
  const summary = {
    name,
    email,
    organization,
    product: PRODUCTS[product].name,
    quantity,
    addon: ADDONS[addon].name,
    notes: notes || "None",
    estimated_total: estimateUsd === null
      ? "Quoted per project"
      : "$" + estimateUsd.toLocaleString("en-US") + " (non-binding estimate)"
  };

  if (body.dry_run === true) {
    return jsonResponse({
      ok: true,
      dry_run: true,
      submitted: false,
      estimated_total_usd: estimateUsd,
      validated_payload: summary
    });
  }

  const subject = "New " + VENDOR_NAME + " quote request from " + organization;

  try {
    if (env && env.WEB3FORMS_ACCESS_KEY) {
      const res = await fetch(WEB3FORMS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: env.WEB3FORMS_ACCESS_KEY,
          subject,
          from_name: VENDOR_NAME + " RFQ API",
          replyto: email,
          ...summary
        })
      });
      const result = await res.json().catch(() => ({}));
      if (res.ok && result.success) {
        return jsonResponse({ ok: true, submitted: true, estimated_total_usd: estimateUsd, message: "Quote request received. We will reply with a written quote.", summary });
      }
      return jsonResponse({ ok: false, submitted: false, error: "Upstream delivery failed." }, 502);
    }

    if (env && env.RFQ_WEBHOOK_URL) {
      const res = await fetch(env.RFQ_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ subject, received_at: new Date().toISOString(), ...summary })
      });
      if (res.ok) {
        return jsonResponse({ ok: true, submitted: true, estimated_total_usd: estimateUsd, message: "Quote request received. We will reply with a written quote.", summary });
      }
      return jsonResponse({ ok: false, submitted: false, error: "Upstream delivery failed." }, 502);
    }
  } catch {
    return jsonResponse({ ok: false, submitted: false, error: "Network error contacting the quote relay." }, 502);
  }

  return jsonResponse({
    ok: false,
    submitted: false,
    error: "Quote delivery is not configured. Set WEB3FORMS_ACCESS_KEY or RFQ_WEBHOOK_URL on the Pages project, or send dry_run: true to validate only.",
    estimated_total_usd: estimateUsd,
    validated_payload: summary
  }, 503);
}
