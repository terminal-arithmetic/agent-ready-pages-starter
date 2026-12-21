#!/usr/bin/env bash
# indexnow_ping.sh - notify IndexNow search engines (Bing, Yandex, Seznam, Naver, and others)
# that URLs on your site were added or updated.
#
# Setup (once):
#   1. Generate a key:  openssl rand -hex 16
#   2. Put the key, and nothing else, in public/<KEY>.txt and deploy, so that
#      https://<host>/<KEY>.txt returns the key with HTTP 200.
#
# Usage:
#   INDEXNOW_KEY=<key> scripts/indexnow_ping.sh [--dry-run] <host> [url ...]
#   If no URLs are given, the homepage and the agent entry points are pinged.
#
# Examples:
#   INDEXNOW_KEY=0123... scripts/indexnow_ping.sh --dry-run example.pages.dev
#   INDEXNOW_KEY=0123... scripts/indexnow_ping.sh example.pages.dev https://example.pages.dev/ https://example.pages.dev/llms.txt
set -euo pipefail

DRY_RUN=0
if [[ "${1:-}" == "--dry-run" ]]; then DRY_RUN=1; shift; fi

HOST="${1:-}"
if [[ -z "$HOST" ]]; then
  echo "Usage: INDEXNOW_KEY=<key> $0 [--dry-run] <host> [url ...]" >&2
  exit 2
fi
shift
HOST="${HOST#https://}"; HOST="${HOST#http://}"; HOST="${HOST%%/*}"

KEY="${INDEXNOW_KEY:-}"
if [[ -z "$KEY" ]]; then
  echo "ERROR: set INDEXNOW_KEY to your IndexNow key (the name of public/<KEY>.txt)." >&2
  exit 2
fi
if [[ ! "$KEY" =~ ^[A-Za-z0-9-]{8,128}$ ]]; then
  echo "ERROR: INDEXNOW_KEY must be 8-128 characters of letters, digits, or dashes." >&2
  exit 2
fi

URLS=("$@")
if [[ ${#URLS[@]} -eq 0 ]]; then
  URLS=("https://$HOST/" "https://$HOST/index.md" "https://$HOST/pricing.md" "https://$HOST/catalog.json" "https://$HOST/llms.txt" "https://$HOST/llms-full.txt")
fi

for u in "${URLS[@]}"; do
  if [[ "$u" != "https://$HOST/"* && "$u" != "https://$HOST" ]]; then
    echo "ERROR: $u is not on host $HOST." >&2
    exit 2
  fi
done

ENDPOINT="https://api.indexnow.org/IndexNow"
urls_json=""
for u in "${URLS[@]}"; do
  [[ -n "$urls_json" ]] && urls_json+=","
  urls_json+=$(printf '"%s"' "$u")
done

payload=$(cat <<JSON
{
  "host": "$HOST",
  "key": "$KEY",
  "keyLocation": "https://$HOST/$KEY.txt",
  "urlList": [$urls_json]
}
JSON
)

echo "=== IndexNow: $HOST (${#URLS[@]} URL(s)) ==="
if command -v python3 >/dev/null 2>&1; then
  echo "$payload" | python3 -m json.tool >/dev/null || { echo "ERROR: payload is not valid JSON" >&2; exit 1; }
fi

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[DRY RUN] Would POST to $ENDPOINT:"
  echo "$payload"
  exit 0
fi

key_code=$(curl -s -o /dev/null -w '%{http_code}' "https://$HOST/$KEY.txt")
if [[ "$key_code" != "200" ]]; then
  echo "ERROR: https://$HOST/$KEY.txt returned HTTP $key_code (expected 200). Deploy the key file first." >&2
  exit 1
fi

resp=$(mktemp)
code=$(curl -s -o "$resp" -w '%{http_code}' -X POST "$ENDPOINT" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "$payload")
echo "HTTP $code (200 or 202 = accepted)"
if [[ -s "$resp" ]]; then cat "$resp"; echo ""; fi
rm -f "$resp"
[[ "$code" == "200" || "$code" == "202" ]]
