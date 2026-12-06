#!/bin/sh
# 호스트마다 세 가지 그룹 설정으로 TLS 핸드셰이크를 한 번씩 하고 raw/에 저장한다.
# OpenSSL 3.5 이상의 openssl이 PATH 앞에 있어야 한다(macOS 기본 openssl은 LibreSSL이라 안 된다).
# usage: ./probe.sh yceffort.kr www.naver.com ...
DIR=$(cd "$(dirname "$0")" && pwd)
OUT="$DIR/raw"
mkdir -p "$OUT"
for h in "$@"; do
  # 1) 기본값: X25519MLKEM768과 X25519 키를 함께 보낸다
  openssl s_client -connect "$h:443" -servername "$h" -brief </dev/null >"$OUT/$h.default.txt" 2>&1
  # 2) 하이브리드만 제시한다
  openssl s_client -connect "$h:443" -servername "$h" -brief -groups X25519MLKEM768 </dev/null >"$OUT/$h.mlkem.txt" 2>&1
  # 3) X25519 키만 보내고 하이브리드는 목록에만 넣는다. 결과가 X25519MLKEM768이면 HelloRetryRequest가 있었다
  openssl s_client -connect "$h:443" -servername "$h" -brief -groups X25519:X25519MLKEM768 </dev/null >"$OUT/$h.x25519first.txt" 2>&1
  # 앞단은 응답 헤더의 server, via로 추정한다. 쿠키가 섞이지 않게 두 헤더만 남긴다
  curl -sI --max-time 10 "https://$h/" 2>/dev/null | tr -d '\r' | grep -i -E '^(server|via):' >"$OUT/$h.front.txt"
done
