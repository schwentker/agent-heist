#!/usr/bin/env bash
# One-time JFrog setup for the vault. Safe to re-run.
#   bash scripts/jfrog-setup.sh
# Reads JFROG_URL and JFROG_TOKEN from the environment, .env, or ~/.jfrog-customs.env.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in .env "$HOME/.jfrog-customs.env"; do [ -f "$f" ] && set -a && . "$f" && set +a; done
: "${JFROG_URL:?set JFROG_URL}" "${JFROG_TOKEN:?set JFROG_TOKEN}"
case "$JFROG_URL" in http*) ;; *) JFROG_URL="https://$JFROG_URL" ;; esac
JFROG_URL="${JFROG_URL%/}"
NPM_REMOTE="${JFROG_NPM_REMOTE:-npm-remote}"
EVIDENCE_REPO="${JFROG_EVIDENCE_REPO:-vault-footage}"
HF_REMOTE="${JFROG_HF_REMOTE:-hf-remote}"
auth=(-H "Authorization: Bearer $JFROG_TOKEN")

say() { printf '%-34s %s\n' "$1" "$2"; }

say "Artifactory ping" "$(curl -s "${auth[@]}" "$JFROG_URL/artifactory/api/system/ping")"

code=$(curl -s -o /dev/null -w '%{http_code}' "${auth[@]}" "$JFROG_URL/artifactory/api/repositories/$NPM_REMOTE")
if [ "$code" = 200 ]; then say "npm remote $NPM_REMOTE" "exists"; else
  code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "${auth[@]}" -H 'Content-Type: application/json' \
    "$JFROG_URL/artifactory/api/repositories/$NPM_REMOTE" \
    -d "{\"key\":\"$NPM_REMOTE\",\"rclass\":\"remote\",\"packageType\":\"npm\",\"url\":\"https://registry.npmjs.org\",\"xrayIndex\":true}")
  say "npm remote $NPM_REMOTE" "created (HTTP $code)"
fi

code=$(curl -s -o /dev/null -w '%{http_code}' "${auth[@]}" "$JFROG_URL/artifactory/api/repositories/$EVIDENCE_REPO")
if [ "$code" = 200 ]; then say "footage repo $EVIDENCE_REPO" "exists"; else
  code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "${auth[@]}" -H 'Content-Type: application/json' \
    "$JFROG_URL/artifactory/api/repositories/$EVIDENCE_REPO" \
    -d "{\"key\":\"$EVIDENCE_REPO\",\"rclass\":\"local\",\"packageType\":\"generic\",\"description\":\"Signed security footage from the vault\"}")
  say "footage repo $EVIDENCE_REPO" "created (HTTP $code)"
fi

code=$(curl -s -o /dev/null -w '%{http_code}' "${auth[@]}" "$JFROG_URL/artifactory/api/repositories/$HF_REMOTE")
if [ "$code" = 200 ]; then say "Hugging Face remote $HF_REMOTE" "exists"; else
  code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "${auth[@]}" -H 'Content-Type: application/json' \
    "$JFROG_URL/artifactory/api/repositories/$HF_REMOTE" \
    -d "{\"key\":\"$HF_REMOTE\",\"rclass\":\"remote\",\"packageType\":\"huggingfaceml\",\"url\":\"https://huggingface.co\",\"xrayIndex\":true}")
  say "Hugging Face remote $HF_REMOTE" "created (HTTP $code)"
fi
code=$(curl -s -o /dev/null -w '%{http_code}' "${auth[@]}" "$JFROG_URL/artifactory/api/huggingfaceml/$HF_REMOTE/api/models/openai-community/gpt2/revision/main")
say "gpt2 metadata via $HF_REMOTE" "HTTP $code (200 means set JFROG_HF_REMOTE=$HF_REMOTE)"

code=$(curl -s -o /dev/null -w '%{http_code}' "${auth[@]}" "$JFROG_URL/artifactory/api/npm/$NPM_REMOTE/lodash")
say "lodash via $NPM_REMOTE" "HTTP $code"

code=$(curl -s -o /dev/null -w '%{http_code}' "${auth[@]}" "$JFROG_URL/xray/api/v1/system/ping")
say "Xray ping" "HTTP $code (200 means set USE_XRAY=1)"

if command -v jf >/dev/null 2>&1; then
  mkdir -p "$HOME/.vault-keys"
  if [ ! -f "$HOME/.vault-keys/vault-evidence.key" ]; then
    jf evd generate-key-pair --url "$JFROG_URL" --access-token "$JFROG_TOKEN" \
      --key-file-path "$HOME/.vault-keys" --key-file-name vault-evidence --key-alias vault-evidence \
      && say "evidence signing key" "~/.vault-keys/vault-evidence.key (alias vault-evidence)" \
      || say "evidence signing key" "skipped: run 'jf config add' first, then re-run"
  else say "evidence signing key" "already in ~/.vault-keys"; fi
  if jf malicious-scan --help >/dev/null 2>&1; then say "jf malicious-scan" "available (beta; set JF_MALICIOUS_SCAN=1 to use it on uploaded weights)"
  else say "jf malicious-scan" "not in this jf version (jf update)"; fi
else
  say "JFrog CLI" "not installed (brew install jfrog-cli) - needed only for signed build evidence"
fi

cat <<NEXT

GitHub repo settings for CI (Settings > Secrets and variables > Actions):
  variable JF_URL                = $JFROG_URL
  secret   JF_ACCESS_TOKEN       = your JFrog access token
  variable JF_NPM_REMOTE         = $NPM_REMOTE
  variable JF_EVIDENCE_REPO      = $EVIDENCE_REPO
  variable USE_XRAY              = 1   (if Xray ping said 200)
  variable JF_HF_REMOTE          = $HF_REMOTE   (if the gpt2 metadata check said 200)
  variable JF_MALICIOUS_SCAN     = 1   (if your licence includes the AI Catalog)
  variable JF_EVIDENCE_KEY_ALIAS = vault-evidence   (if the key was created)
  secret   JF_EVIDENCE_PRIVATE_KEY = contents of ~/.vault-keys/vault-evidence.key
  secret   ANTHROPIC_API_KEY     = optional, adds the Claude eval run
NEXT
