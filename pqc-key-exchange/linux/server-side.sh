#!/bin/sh
# Node.js 런타임 이미지마다 호스트의 nginx(그룹 설정 없음, 8441)에 접속해
# Node.js가 보고하는 getEphemeralKeyInfo()와 nginx가 남긴 $ssl_curve를 비교한다.
# Docker, OpenSSL 3.5 이상과 함께 빌드한 nginx, openssl이 필요하다. 컨테이너에서 host.docker.internal로 호스트에 닿아야 한다.
DIR=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d)
mkdir -p "$DIR/results"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 \
  -subj /CN=localhost -addext subjectAltName=DNS:localhost -keyout "$TMP/key.pem" -out "$TMP/cert.pem" 2>/dev/null
sed "s#@TMP@#$TMP#g" "$DIR/../nginx/nginx.conf.template" >"$TMP/nginx.conf"
nginx -c "$TMP/nginx.conf" -p "$TMP" &
N=$!
sleep 1

J='const ua=process.argv[1];const s=require("tls").connect({host:"host.docker.internal",port:8441,servername:"localhost",rejectUnauthorized:false},()=>{console.log(ua,JSON.stringify(s.getEphemeralKeyInfo()));s.write("GET / HTTP/1.0\r\nHost: localhost\r\nUser-Agent: "+ua+"\r\n\r\n");s.on("data",()=>{});s.on("end",()=>process.exit())})'
for img in node:20-slim node:22-slim node:24-slim; do
  docker run --rm "$img" node -e "$J" "$img" 2>&1 | tail -1
done
for t in 20 22 24; do
  docker run --rm --entrypoint node "public.ecr.aws/lambda/nodejs:$t" -e "$J" "lambda-nodejs$t" 2>&1 | tail -1
done
docker run --rm debian:13 sh -c "apt-get update -qq >/dev/null 2>&1; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs >/dev/null 2>&1; node -e '$J' debian13-apt-nodejs" 2>&1 | tail -1

sleep 1
kill $N; wait $N 2>/dev/null
echo '--- nginx access.log ($server_port $ssl_protocol $ssl_curve UA)'
cp "$TMP/access.log" "$DIR/results/server-side-nginx.log"
cat "$DIR/results/server-side-nginx.log"
rm -rf "$TMP"
