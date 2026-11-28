#!/bin/bash
# Installs a test build of the example on a booted simulator, launches it
# behind the blocking proxy and proves the block before the example opens.
# Prints NETBLOCK-RN-IOS OK and leaves the example running; any failed step
# stops the app and exits non-zero.
#
#   SIM=<booted simulator UDID> APP=<test build .app> PASS_URL=<https URL that must pass> \
#     example/netblock/prove-ios.sh
#
# PASS_URL is the control: an address the proxy lets through, normally your
# test API's health URL. It must answer 2xx.
set -u
D=$(cd "$(dirname "$0")" && pwd)
SIM=${SIM:?booted simulator UDID}
APP=${APP:?test build .app from build-ios.sh}
PASS_URL=${PASS_URL:?an https URL that must pass}
BID=${BID:-io.seatlayer.example}
PROXY=8899
CONTROL=8898
LOG="$D/.run/proxy.log"
RESULT="$D/.run/result.txt"
# No proxy variable of this shell may route curl around the proxy.
curl() { env -u NO_PROXY -u no_proxy -u HTTPS_PROXY -u https_proxy -u HTTP_PROXY -u http_proxy -u ALL_PROXY -u all_proxy /usr/bin/curl "$@"; }
stop() { xcrun simctl terminate "$SIM" "$BID" >/dev/null 2>&1; echo "STOP: $1"; exit 1; }

# 1. The proxy, proved from the Mac.
mkdir -p "$D/.run"
if ! nc -z 127.0.0.1 $PROXY 2>/dev/null; then
  (cd "$D" && nohup node proxy.mjs >> "$D/.run/proxy.err" 2>&1 < /dev/null &) > /dev/null 2>&1 < /dev/null
  for _ in $(seq 1 25); do nc -z 127.0.0.1 $PROXY 2>/dev/null && nc -z 127.0.0.1 $CONTROL 2>/dev/null && break; sleep 0.2; done
fi
nc -z 127.0.0.1 $PROXY 2>/dev/null && nc -z 127.0.0.1 $CONTROL 2>/dev/null || { echo "STOP: the proxy is not listening"; exit 1; }
for host in api.seatlayer.io app.seatlayer.io; do
  out=$(curl -sS -o /dev/null --max-time 8 -x "http://127.0.0.1:$PROXY" "https://$host/" 2>&1)
  case "$out" in *"response 403"*) ;; *) echo "STOP: the proxy let $host through: $out"; exit 1;; esac
done
code=$(curl -sS -o /dev/null --max-time 15 -x "http://127.0.0.1:$PROXY" -w '%{http_code}' "$PASS_URL" 2>&1)
case "$code" in 2??) ;; *) echo "STOP: PASS_URL does not pass the proxy: $code"; exit 1;; esac
echo "proxy: production names refused, PASS_URL passes"

# 2. The app's web view, fetch and XMLHttpRequest go through the proxy. They
#    ask only for .invalid names until the proxy has seen all three.
xcrun simctl list devices booted | grep -q "$SIM" || { echo "STOP: $SIM is not booted"; exit 1; }
curl -sS -X POST "http://127.0.0.1:$CONTROL/reset" >/dev/null || { echo "STOP: no control port"; exit 1; }
xcrun simctl terminate "$SIM" "$BID" >/dev/null 2>&1
xcrun simctl install "$SIM" "$APP" || { echo "STOP: install failed"; exit 1; }
MARK=$(wc -l < "$LOG" | tr -d ' ')
since() { tail -n +$((MARK + 1)) "$LOG"; }
SIMCTL_CHILD_SEATLAYER_TEST_PROXY_PORT=$PROXY xcrun simctl launch "$SIM" "$BID" \
  -SeatLayerTestNetBlock 1 -SeatLayerTestControl "http://127.0.0.1:$CONTROL" -SeatLayerTestPassUrl "$PASS_URL" \
  >/dev/null || stop "launch failed"
for _ in $(seq 1 120); do
  since | grep -q "CHECK web-check.invalid" && since | grep -q "CHECK native-check.invalid" \
    && since | grep -q "CHECK xhr-check.invalid" && break
  sleep 0.5
done
since | grep -q "CHECK web-check.invalid" || stop "the app's web view does not go through the proxy"
since | grep -q "CHECK native-check.invalid" || stop "the app's fetch does not go through the proxy"
since | grep -q "CHECK xhr-check.invalid" || stop "the app's XMLHttpRequest does not go through the proxy"
echo "in the app: web view, fetch and XMLHttpRequest go through the proxy"

# 3. Only now the production names, from page code and from fetch.
GO=$(wc -l < "$LOG" | tr -d ' ')
after() { tail -n +$((GO + 1)) "$LOG"; }
curl -sS -X POST "http://127.0.0.1:$CONTROL/arm/go" >/dev/null
for _ in $(seq 1 120); do grep -q '^DONE' "$RESULT" 2>/dev/null && break; sleep 0.5; done
grep -q '^DONE' "$RESULT" 2>/dev/null || stop "the app's proof did not finish"
grep -v '^DONE' "$RESULT" | sed 's/^/  /'
grep -q '^web pass reached' "$RESULT" || stop "missing: web pass reached"
grep -Eq '^native pass reached 2[0-9][0-9]$' "$RESULT" || stop "missing: native pass reached 2xx"
for want in "web api.seatlayer.io blocked:" "web app.seatlayer.io blocked:" \
            "native api.seatlayer.io blocked:" "native app.seatlayer.io blocked:"; do
  grep -q "^$want" "$RESULT" || stop "missing: $want"
done
[ "$(after | grep -c 'BLOCKED api.seatlayer.io:443')" -ge 2 ] || stop "the proxy did not refuse api.seatlayer.io from both"
[ "$(after | grep -c 'BLOCKED app.seatlayer.io:443')" -ge 2 ] || stop "the proxy did not refuse app.seatlayer.io from both"
since | grep -Eq '^\S+ OPEN (api|app)\.seatlayer\.io' && stop "a production name passed the proxy"
echo "in the app: api.seatlayer.io and app.seatlayer.io refused at the proxy (page and fetch), PASS_URL reached"

# 4. The example opens; its map must load through the proxy.
RUN=$(wc -l < "$LOG" | tr -d ' ')
curl -sS -X POST "http://127.0.0.1:$CONTROL/arm/run" >/dev/null
for _ in $(seq 1 60); do tail -n +$((RUN + 1)) "$LOG" | grep -q "OPEN cdn.seatlayer.io:443" && break; sleep 0.5; done
tail -n +$((RUN + 1)) "$LOG" | grep -q "OPEN cdn.seatlayer.io:443" || stop "the map did not load through the proxy"
since | grep -Eq '^\S+ OPEN (api|app)\.seatlayer\.io' && stop "a production name passed the proxy"
echo "the map loads through the proxy; refused so far: $(since | grep -c BLOCKED), production names passed: 0"
echo "NETBLOCK-RN-IOS OK"
