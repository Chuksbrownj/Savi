#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-https://staging-api.example.com}"

echo "[1/3] Health"
curl --fail --silent --show-error "${API_URL}/health"
echo

echo "[2/3] Public API reachability"
status="$(curl --silent --output /dev/null --write-out '%{http_code}' "${API_URL}/api/v1")"
case "$status" in
  200|204|401|404) echo "API responded with HTTP ${status}" ;;
  *) echo "Unexpected API response: HTTP ${status}" >&2; exit 1 ;;
esac

echo "[3/3] CORS preflight"
curl --fail --silent --show-error --output /dev/null \
  -X OPTIONS "${API_URL}/api/v1/auth/login" \
  -H "Origin: ${STAGING_ORIGIN:-https://staging-app.example.com}" \
  -H 'Access-Control-Request-Method: POST'

echo "Staging smoke checks passed."
