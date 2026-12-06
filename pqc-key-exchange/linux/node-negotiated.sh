#!/bin/sh
# Node.js 공식 이미지와 Lambda 이미지에서 yceffort.kr에 접속해 getEphemeralKeyInfo().name을 찍는다.
# Node.js 22는 하이브리드로 연결해도 빈 객체를 돌려주므로 name이 undefined로 나온다. 실제 그룹은 server-side.sh로 확인한다.
J="const s=require('tls').connect({host:'yceffort.kr',port:443,servername:'yceffort.kr'},()=>{console.log(process.version,'openssl',process.versions.openssl,'->',s.getEphemeralKeyInfo().name);s.end()})"
for img in node:20-slim node:22-slim node:24-slim; do
  printf '%-22s ' "$img"
  docker run --rm "$img" node -e "$J" 2>&1 | tail -1
done
for t in 20 22 24; do
  printf '%-22s ' "lambda/nodejs:$t"
  docker run --rm --entrypoint node "public.ecr.aws/lambda/nodejs:$t" -e "$J" 2>&1 | tail -1
done
