#!/bin/zsh
# Dev-only: boot the extracted DSH runtime against the isolated test home and print its URL.
# usage: tools/dev-server.sh   (test home: /tmp/dsh-test-home, runtime: /tmp/dsh-run/dsh)
set -e
pkill -f "node_modules/@deepseek-ai/dsh/lib/bin.js web" 2>/dev/null || true
sleep 0.3
cd /tmp/dsh-run/dsh
: > /tmp/dsh-test-server.log
DSH_HOME=/tmp/dsh-test-home nohup node node_modules/@deepseek-ai/dsh/lib/bin.js web --port 0 --no-open > /tmp/dsh-test-server.log 2>&1 &
for _ in {1..80}; do
  url=$(grep -o 'http://127\.0\.0\.1:[0-9]*/?token=[A-Za-z0-9_-]*' /tmp/dsh-test-server.log | head -1 || true)
  if [[ -n "$url" ]]; then echo "$url"; exit 0; fi
  sleep 0.25
done
echo "boot timed out" >&2
tail -30 /tmp/dsh-test-server.log >&2
exit 1
