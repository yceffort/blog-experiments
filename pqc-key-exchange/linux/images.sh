#!/bin/sh
# Which OpenSSL does each common Linux base image / Node.js image / nginx image carry?
set -u
echo '== distro libssl in base image (debian:12 base has none; see distro-node.sh)'
for img in ubuntu:22.04 ubuntu:24.04 ubuntu:26.04 debian:12 debian:13; do
  printf '%-16s ' "$img"
  docker run --rm "$img" sh -c "dpkg-query -W -f='\${Package} \${Version} ' 'libssl3*' 2>/dev/null; echo" 2>&1 | tail -1
done
printf '%-16s ' amazonlinux:2023
docker run --rm amazonlinux:2023 sh -c 'rpm -q openssl-libs' 2>&1 | tail -1

echo '== distro nodejs package version (linked OpenSSL: see distro-node.sh)'
for img in ubuntu:24.04 ubuntu:26.04 debian:13; do
  printf '%-16s ' "$img"
  docker run --rm "$img" sh -c "apt-get update -qq >/dev/null 2>&1; apt-cache show nodejs 2>/dev/null | awk '/^Version:/{v=\$2} /^Depends:/{d=\$0} END{print v; print d}' | tr '\n' ' ' | grep -o -E '^[^ ]+|libssl[^ ,]*' | tr '\n' ' '; echo" 2>&1 | tail -1
done

echo '== official node images: bundled OpenSSL'
for img in node:20-slim node:22-slim node:24-slim node:24-alpine; do
  printf '%-16s ' "$img"
  docker run --rm "$img" node -p "process.version + ' openssl ' + process.versions.openssl" 2>&1 | tail -1
done

echo '== AWS Lambda Node.js base images'
for tag in 20 22 24; do
  printf '%-16s ' "lambda/nodejs:$tag"
  docker run --rm --entrypoint node "public.ecr.aws/lambda/nodejs:$tag" -p "process.version + ' openssl ' + process.versions.openssl" 2>&1 | tail -1
done

echo '== official nginx images'
for img in nginx:stable nginx:alpine; do
  printf '%-16s ' "$img"
  docker run --rm "$img" sh -c 'nginx -v 2>&1; nginx -V 2>&1 | grep -o "OpenSSL [0-9.]*" | head -2 | tr "\n" " "; echo' 2>&1 | tr '\n' ' '; echo
done
