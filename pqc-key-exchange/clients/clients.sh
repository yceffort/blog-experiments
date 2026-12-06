#!/bin/sh
# 로컬에 ClientHello를 기록하는 TLS 서버(openssl s_server -trace)를 띄우고,
# 클라이언트마다 접속시켜 지원 그룹, 키 공유, ClientHello 크기를 뽑는다.
# OpenSSL 3.5 이상의 openssl이 PATH 앞에 있어야 한다.
DIR=$(cd "$(dirname "$0")" && pwd)
LOGS="$DIR/logs"
TMP=$(mktemp -d)
mkdir -p "$LOGS"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 \
  -subj /CN=localhost -addext subjectAltName=DNS:localhost -keyout "$TMP/key.pem" -out "$TMP/cert.pem" 2>/dev/null

summary() {
  name=$1
  len=$(grep -m1 'ClientHello, Length=' "$LOGS/$name.log" | sed 's/.*Length=//')
  groups=$(awk '/extension_type=supported_groups/{f=1;next} f&&/extension_type=/{exit} f' "$LOGS/$name.log" | sed -n 's/^ *\([A-Za-z0-9_-]*\) .*(\([0-9]*\))$/\1/p' | tr '\n' ' ')
  shares=$(awk '/extension_type=key_share/{f=1;next} f&&/extension_type=/{exit} f' "$LOGS/$name.log" | sed -n 's/^ *NamedGroup: \([A-Za-z0-9_]*\).*/\1/p' | tr '\n' ' ')
  printf '%-14s ClientHello=%-5s groups=[%s] key_share=[%s]\n' "$name" "$len" "$groups" "$shares"
}

run() {
  name=$1; shift
  openssl s_server -accept 4433 -cert "$TMP/cert.pem" -key "$TMP/key.pem" -trace -www >"$LOGS/$name.log" 2>&1 &
  pid=$!
  sleep 1
  "$@" >/dev/null 2>&1
  sleep 1
  kill $pid 2>/dev/null; wait $pid 2>/dev/null
  summary "$name"
}

run node24 node -e "require('https').get('https://localhost:4433/',{rejectUnauthorized:false},r=>{r.resume();r.on('end',()=>process.exit())}).on('error',()=>process.exit())"
run node24-fetch env NODE_TLS_REJECT_UNAUTHORIZED=0 node -e "fetch('https://localhost:4433/').then(r=>r.text()).catch(()=>{}).finally(()=>process.exit())"
run python315 python3 -c "import ssl,urllib.request;urllib.request.urlopen('https://localhost:4433/',context=ssl._create_unverified_context()).read()"
run curl-macos /usr/bin/curl -sk --max-time 5 https://localhost:4433/
run openssl4 sh -c "openssl s_client -connect localhost:4433 -brief </dev/null"
if command -v nscurl >/dev/null; then run nscurl nscurl https://localhost:4433/; fi

# Chrome은 이 스크립트가 띄우지 않는다. 같은 s_server를 띄워 둔 채 Chrome으로 https://localhost:4433/ 을 열어
# logs/chrome160.log를 만들었다(인증서 경고 화면이 나와도 ClientHello는 이미 기록된다).
[ -f "$LOGS/chrome160.log" ] && summary chrome160
rm -rf "$TMP"
