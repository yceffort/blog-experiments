#!/bin/sh
# 배포판의 nodejs 패키지를 설치해 Node.js 버전, 링크된 OpenSSL, yceffort.kr과 협상된 그룹을 찍는다.
# Debian 12의 libssl3는 기본 이미지에 없어서 apt 후보 버전으로 확인한다.
printf '%-14s ' debian:12
docker run --rm debian:12 sh -c "apt-get update -qq >/dev/null 2>&1; apt-cache policy libssl3 | awk '/Candidate/{print \"libssl3 candidate\", \$2}'"
J="const s=require('tls').connect({host:'yceffort.kr',port:443,servername:'yceffort.kr'},()=>{console.log(process.version,'openssl',process.versions.openssl,'->',JSON.stringify(s.getEphemeralKeyInfo()));s.end()})"
for img in debian:13 ubuntu:24.04 ubuntu:26.04; do
  printf '%-14s ' "$img"
  docker run --rm "$img" sh -c "apt-get update -qq >/dev/null 2>&1; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs ca-certificates >/dev/null 2>&1; node -e \"$J\"; ldd \$(command -v node) | grep -o 'libssl[^ ]*' | head -1" 2>&1 | tr '\n' ' '
  echo
done
