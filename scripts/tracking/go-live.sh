#!/usr/bin/env bash
# Go live with the tracking branch: push ONLY the theme files changed since the
# 27 Nov live snapshot (299ee06), never the whole theme. Needs Adam's yes.
set -euo pipefail
WT=/Users/adam/lurafi-wt-tracking; ROOT=/Users/adam/lurafi; LURAFI_ROOT="$ROOT"; BASE=299ee06; LIVE=185079038330
source "$ROOT/scripts/lib/shopify-env.sh"; source "$ROOT/scripts/lib/live-theme.sh"; shopify_load_dotenv >/dev/null 2>&1
STORE="$(live_theme_store)"; T="$(shopify_require_theme_password)"
api() { curl -sS -H "X-Shopify-Access-Token: ${T}" "https://${STORE}/admin/api/2025-01/$1"; }
cd "$WT"
FILES=(); while IFS= read -r f; do FILES+=("$f"); done < <(git diff --name-only "$BASE"..HEAD -- assets config layout locales sections snippets templates)
echo "files to push: ${#FILES[@]}"
main=$(api themes.json | python3 -c "import json,sys;print([t['id'] for t in json.load(sys.stdin)['themes'] if t['role']=='main'][0])")
[ "$main" = "$LIVE" ] || { echo "live theme is $main, not $LIVE: stopping"; exit 1; }
# 1. live must still equal the snapshot for every file we replace
api "themes/$LIVE/assets.json" > /tmp/kevin-golive-before.json
python3 - "$BASE" "${FILES[@]}" <<'PY' || { echo "live changed since the snapshot: stopping"; exit 1; }
import json,sys,subprocess,hashlib
base,files=sys.argv[1],sys.argv[2:]; live={a['key']:a for a in json.load(open('/tmp/kevin-golive-before.json'))['assets']}
bad=[]
for f in files:
    old=subprocess.run(['git','show',base+':'+f],capture_output=True)
    if old.returncode!=0: continue            # new file
    if f.endswith('.json'): continue         # Shopify json checksums are not md5 of the text
    if f not in live or hashlib.md5(old.stdout).hexdigest()!=live[f]['checksum']: bad.append(f)
print('changed on live since snapshot:', bad or 'none'); sys.exit(1 if bad else 0)
PY
# 2. push only those files (the CLI hangs after uploading: run it in the background)
ARGS=(); for f in "${FILES[@]}"; do ARGS+=(--only "$f"); done
( cd "$ROOT" && LURAFI_ALLOW_LIVE=1 ./scripts/deploy-theme-live.sh --path "$WT" --nodelete "${ARGS[@]}" >/tmp/kevin-golive.log 2>&1 & echo $! >/tmp/kevin-golive.pid )
# 3. wait until every non-json file on live matches the branch
for i in $(seq 1 60); do sleep 5
  api "themes/$LIVE/assets.json" > /tmp/kevin-golive-after.json
  left=$(python3 - "${FILES[@]}" <<'PY'
import json,sys,hashlib
live={a['key']:a for a in json.load(open('/tmp/kevin-golive-after.json'))['assets']}
print(sum(1 for f in sys.argv[1:] if not f.endswith('.json') and (f not in live or hashlib.md5(open(f,'rb').read()).hexdigest()!=live[f]['checksum'])))
PY
)
  echo "waiting: $left files not yet live"; [ "$left" = 0 ] && break
done
sleep 20; kill "$(cat /tmp/kevin-golive.pid)" 2>/dev/null || true; pkill -f "shopify theme push" 2>/dev/null || true
# 4. check the storefront
main=$(api themes.json | python3 -c "import json,sys;print([t['id'] for t in json.load(sys.stdin)['themes'] if t['role']=='main'][0])")
echo "files left: $left; live theme still: $main"
curl -sS "https://mitipi.eu/?_cb=$(date +%s)" | grep -c 'kevin-analytics' | sed 's/^/storefront mentions kevin-analytics: /'
