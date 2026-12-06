#!/bin/sh
# client -> 분할 구간(:8443, 1460바이트씩 전달) -> 첫 읽기만 보는 SNI 프록시(:9443) -> openssl s_server(:4433)
# OpenSSL 3.5 이상의 openssl이 PATH 앞에 있어야 한다.
DIR=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d)
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 \
  -subj /CN=localhost -addext subjectAltName=DNS:localhost -keyout "$TMP/key.pem" -out "$TMP/cert.pem" 2>/dev/null
openssl s_server -accept 4433 -cert "$TMP/cert.pem" -key "$TMP/key.pem" -www >/dev/null 2>&1 &
S=$!
node "$DIR/middlebox.mjs" >"$DIR/proxy.log" 2>&1 &
P=$!
sleep 1
echo '--- X25519만 제시'
openssl s_client -connect 127.0.0.1:8443 -servername localhost -groups X25519 -brief </dev/null 2>&1 | grep -E 'Protocol|Temp Key|group|error' | head -2
echo '--- 하이브리드 제시(OpenSSL 3.5 이상 기본값)'
openssl s_client -connect 127.0.0.1:8443 -servername localhost -brief </dev/null 2>&1 | grep -E 'Protocol|Temp Key|group|error' | head -2
echo '--- 하이브리드로 실패하면 X25519만 제시해 다시 접속'
openssl s_client -connect 127.0.0.1:8443 -servername localhost -brief </dev/null >/dev/null 2>&1 ||
  openssl s_client -connect 127.0.0.1:8443 -servername localhost -groups X25519 -brief </dev/null 2>&1 | grep -E 'Protocol|Temp Key' | head -2
sleep 1
kill $P $S 2>/dev/null
wait 2>/dev/null
rm -rf "$TMP"
echo '--- proxy.log'
cat "$DIR/proxy.log"
