#!/usr/bin/env bash
# Puts the publishable key from key.txt into config.js and builds dist/.
set -euo pipefail
if grep -q 'sb_secret_' key.txt; then echo "::error::key.txt holds a SECRET key. Remove it and rotate it in Supabase."; exit 1; fi
KEY=$(grep -oE 'sb_publishable_[A-Za-z0-9_-]+' key.txt | head -1 || true)
if [ -n "$KEY" ]; then sed -i "s|PASTE-PUBLISHABLE-KEY-HERE|$KEY|" public/config.js; echo "Key found"; else echo "::warning::key.txt has no publishable key yet"; fi
npm install --no-audit --no-fund
node scripts/make-icons.mjs
npm run build
