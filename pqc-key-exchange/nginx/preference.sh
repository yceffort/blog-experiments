#!/bin/sh
# 하이브리드를 "우선"하는 설정이 실제로 하이브리드를 고르는지 확인한다.
# X25519 키만 보내는 클라이언트(-groups X25519:X25519MLKEM768)로 접속했을 때
# 서버가 HelloRetryRequest로 하이브리드를 요구하는지, X25519를 그대로 받는지 본다.
# HelloRetryRequest는 ServerHello의 Random이 고정값 CF21AD74...로 시작하는 것으로 판별한다(RFC 8446 4.1.3).
DIR=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d)
mkdir -p "$DIR/results"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 \
  -subj /CN=localhost -addext subjectAltName=DNS:localhost -keyout "$TMP/key.pem" -out "$TMP/cert.pem" 2>/dev/null
sed "s#@TMP@#$TMP#g" "$DIR/nginx.conf.template" >"$TMP/nginx.conf"
nginx -c "$TMP/nginx.conf" -p "$TMP" &
N=$!
sleep 1
for port in 8441 8443 8444; do
  case $port in
    8441) conf='(설정 없음, OpenSSL 기본 목록)' ;;
    8443) conf='X25519MLKEM768:X25519:prime256v1' ;;
    8444) conf='X25519MLKEM768/X25519:prime256v1' ;;
  esac
  for client in default x25519-first; do
    if [ "$client" = default ]; then
      out=$(openssl s_client -connect "localhost:$port" -trace -brief </dev/null 2>&1)
    else
      out=$(openssl s_client -connect "localhost:$port" -groups X25519:X25519MLKEM768 -trace -brief </dev/null 2>&1)
    fi
    group=$(printf '%s\n' "$out" | sed -n 's/^Negotiated TLS1.3 group: //p; s/^Peer Temp Key: \([^,]*\).*/\1/p' | head -1)
    hrr=$(printf '%s\n' "$out" | grep -c 'gmt_unix_time=0xCF21AD74')
    printf '%-40s client=%-13s group=%-15s HelloRetryRequest=%s\n' "$conf" "$client" "$group" "$hrr"
  done
done
kill $N; wait $N 2>/dev/null
rm -rf "$TMP"
