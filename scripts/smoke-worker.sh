#!/usr/bin/env bash
# Runs the built Worker locally and loads the home page with and without a
# cookie. Returning visitors always send cookies, and a dependency update once
# made every such request crash while cookie-less checks still passed.
set -euo pipefail
PORT=8799
LOG=$(mktemp)
bunx wrangler dev --local --port "$PORT" >"$LOG" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  curl -s -o /dev/null "http://localhost:$PORT/" && break
  sleep 1
done
fail=0
for cookie in "" "ph_test=1; foo=bar"; do
  code=$(curl -s -o /dev/null -w '%{http_code}' ${cookie:+-H "Cookie: $cookie"} "http://localhost:$PORT/")
  echo "GET / cookie='${cookie}' -> $code"
  [ "$code" = "200" ] || fail=1
done
if [ "$fail" = 1 ]; then
  cat "$LOG"
  exit 1
fi

# A browser can reuse the document across visits. Router fetches with the
# same cookies and URL must still get the component stream through OpenNext.
base="http://localhost:$PORT"
etag=$(curl -fsSI "$base/" | tr -d '\r' | awk 'tolower($1)=="etag:" {print $2}')
test -n "$etag"
test "$(curl -sS -o /dev/null -w '%{http_code}' -H "If-None-Match: $etag" "$base/")" = 304
for path in /old /old/about /old/projects /old/experience; do
  test "$(curl -sS -o /dev/null -w '%{http_code}' -H "If-None-Match: $etag" "$base$path")" = 200
done
mime=$(curl -fsSL -o /dev/null -w '%{content_type}' -H 'RSC: 1' -H 'Cookie: ph_test=1; foo=bar' "$base/")
[[ "$mime" == text/x-component* ]]
modified=$(curl -fsSI "$base/" | tr -d '\r' | sed -n 's/^Last-Modified: //ip')
date -d "$modified" >/dev/null
test -n "$modified"
test "$(curl -sS -o /dev/null -w '%{http_code}' -H "If-Modified-Since: $modified" "$base/")" = 304
test "$(curl -sS -o /dev/null -w '%{http_code}' -H "If-Modified-Since: $modified" -H 'If-None-Match: "stale"' "$base/")" = 200
