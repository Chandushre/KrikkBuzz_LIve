#!/usr/bin/env bash
set -euo pipefail
API="${API_URL:-http://localhost:4000}"
email="fan-$RANDOM@example.test"
printf '\n[1/5] health contract\n'
curl -fsS "$API/api/health" | grep -F '{"status":"ok"'
printf '\n[2/5] signup fan (server assigns role)\n'
curl -fsS -X POST "$API/api/auth/signup" -H 'content-type: application/json' -d "{\"email\":\"$email\",\"password\":\"StrongPass123!\",\"name\":\"Acceptance Fan\",\"role\":\"admin\"}" 
printf '\n[3/5] login and capture token\n'
TOKEN=$(curl -fsS -X POST "$API/api/auth/login" -H 'content-type: application/json' -d "{\"email\":\"$email\",\"password\":\"StrongPass123!\"}" | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).token')
printf '\n[4/5] authenticated match and ball cursor\n'
curl -fsS "$API/api/matches" -H "authorization: Bearer $TOKEN"
curl -fsS "$API/api/matches/demo/balls?since=0" -H "authorization: Bearer $TOKEN"
printf '\n[5/5] fan cannot simulate (must be 403)\n'
code=$(curl -sS -o /tmp/krikbuzz-rbac.json -w '%{http_code}' -X POST "$API/api/matches/demo/simulate" -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"action":"step"}')
test "$code" = 403 && echo 'PASS: fan blocked from admin simulation' || { cat /tmp/krikbuzz-rbac.json; echo "Expected 403, got $code"; exit 1; }
echo 'Basic acceptance checks passed. Continue with README checklist for WS replay, predictions, moderation and multi-client fan-out.'
