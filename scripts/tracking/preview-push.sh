#!/usr/bin/env bash
# Upload the tracking branch as a NEW hidden (unpublished) theme. Never touches the live theme.
set -euo pipefail
WT=/Users/adam/lurafi-wt-tracking; ROOT=/Users/adam/lurafi; LURAFI_ROOT="$ROOT"
NAME="KEVIN tracking preview 2026-11-27"
source "$ROOT/scripts/lib/shopify-env.sh"; source "$ROOT/scripts/lib/live-theme.sh"
shopify_load_dotenv >/dev/null 2>&1
STORE="$(live_theme_store)"; LIVE_ID="$(live_theme_id)"; T="$(shopify_require_theme_password)"
api() { curl -sS -H "X-Shopify-Access-Token: ${T}" "https://${STORE}/admin/api/2025-01/$1"; }
before=$(api themes.json | python3 -c "import json,sys;print([t['id'] for t in json.load(sys.stdin)['themes'] if t['role']=='main'][0])")
[ "$before" = "$LIVE_ID" ] || { echo "live theme is not $LIVE_ID, stopping"; exit 1; }
cd "$WT"
( SHOPIFY_CLI_NO_ANALYTICS=1 shopify theme push -s "$STORE" --unpublished --theme "$NAME" --password "$T" --path "$WT" >/tmp/kevin-preview-push.log 2>&1 & echo $! > /tmp/kevin-preview-push.pid )
for i in $(seq 1 60); do sleep 5
  id=$(api themes.json | python3 -c "import json,sys;n=sys.argv[1];print(next((t['id'] for t in json.load(sys.stdin)['themes'] if t['name']==n),''))" "$NAME")
  [ -n "$id" ] && n=$(api "themes/$id/assets.json" | python3 -c "import json,sys;print(len(json.load(sys.stdin)['assets']))") && [ "$n" -ge 230 ] && break
done
sleep 15; kill "$(cat /tmp/kevin-preview-push.pid)" 2>/dev/null || true; pkill -f "theme push.*--unpublished" 2>/dev/null || true
after=$(api themes.json | python3 -c "import json,sys;print([t['id'] for t in json.load(sys.stdin)['themes'] if t['role']=='main'][0])")
echo "preview theme id: ${id:-none}, files: ${n:-0}; live theme still: $after"
echo "preview URL: https://mitipi.eu/?preview_theme_id=${id:-}"
