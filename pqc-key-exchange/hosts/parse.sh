#!/bin/sh
# raw/의 s_client -brief 출력에서 프로토콜과 협상된 그룹을 뽑아 표로 찍는다.
# OpenSSL 4는 하이브리드면 "Negotiated TLS1.3 group:", 고전 방식이면 "Peer Temp Key:"를 찍는다.
# usage: ./parse.sh yceffort.kr www.naver.com ...
RAW=$(cd "$(dirname "$0")" && pwd)/raw
g() {
  f="$RAW/$1.$2.txt"
  p=$(sed -n 's/^Protocol version: //p' "$f")
  n=$(sed -n 's/^Negotiated TLS1.3 group: //p' "$f")
  [ -z "$n" ] && n=$(sed -n 's/^Peer Temp Key: \([^,]*\), *\([^,]*\).*/\1 \2/p' "$f" | sed 's/^X25519 .*/X25519/; s/^ECDH //')
  if [ -z "$p" ]; then
    a=$(grep -o 'SSL alert number [0-9]*' "$f" | head -1)
    echo "fail(${a:-noalert})"
  else
    echo "$p/$n"
  fi
}
printf '%-42s %-24s %-24s %-24s %s\n' host default mlkem_only x25519_first front
for h in "$@"; do
  front=$(tr '\n' ' ' <"$RAW/$h.front.txt" 2>/dev/null)
  printf '%-42s %-24s %-24s %-24s %s\n' "$h" "$(g "$h" default)" "$(g "$h" mlkem)" "$(g "$h" x25519first)" "$front"
done
