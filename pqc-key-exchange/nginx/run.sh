#!/bin/sh
# 그룹 설정만 다른 nginx 서버 블록 세 개에 로컬 클라이언트로 접속하고 $ssl_curve 로그를 모은다.
# OpenSSL 3.5 이상과 함께 빌드한 nginx, OpenSSL 3.5 이상의 openssl이 PATH에 있어야 한다.
DIR=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d)
mkdir -p "$DIR/results"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 \
  -subj /CN=localhost -addext subjectAltName=DNS:localhost -keyout "$TMP/key.pem" -out "$TMP/cert.pem" 2>/dev/null
sed "s#@TMP@#$TMP#g" "$DIR/nginx.conf.template" >"$TMP/nginx.conf"
nginx -c "$TMP/nginx.conf" -p "$TMP" &
N=$!
sleep 1
for port in 8441 8442 8443; do
  NODE_TLS_REJECT_UNAUTHORIZED=0 node -e "fetch('https://localhost:$port/',{headers:{'user-agent':'node-fetch-'+process.version}}).then(r=>r.text()).catch(()=>{}).finally(()=>process.exit())" 2>/dev/null
  python3 -c "import ssl,urllib.request as u;u.urlopen(u.Request('https://localhost:$port/',headers={'User-Agent':'python'}),context=ssl._create_unverified_context()).read()" 2>/dev/null
  /usr/bin/curl -sk -A curl-macos-libressl "https://localhost:$port/" >/dev/null
  printf 'GET / HTTP/1.0\r\nHost: localhost\r\nUser-Agent: openssl-default\r\n\r\n' | openssl s_client -quiet -connect "localhost:$port" >/dev/null 2>&1
  printf 'GET / HTTP/1.0\r\nHost: localhost\r\nUser-Agent: openssl-x25519-only\r\n\r\n' | openssl s_client -quiet -groups X25519 -connect "localhost:$port" >/dev/null 2>&1
done
# P-256 전용 포트에서 HelloRetryRequest가 일어나는지: 첫 ServerHello(84바이트)가 재요청이다
openssl s_client -connect localhost:8442 -trace </dev/null 2>&1 | grep -E 'ClientHello, Length|ServerHello, Length|^ +NamedGroup' >"$DIR/results/p256-hrr-trace.txt"
kill $N; wait $N 2>/dev/null
cp "$TMP/access.log" "$DIR/results/local-clients.log"
rm -rf "$TMP"
cat "$DIR/results/local-clients.log"
