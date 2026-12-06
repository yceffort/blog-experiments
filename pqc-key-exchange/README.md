# 웹 서비스의 양자 내성 키 교환(X25519MLKEM768) 실측

TLS 1.3에서 하이브리드 키 교환 X25519MLKEM768이 실제로 협상되는지 구간별로 잰 코드와 원자료다. 사이트와 API 엔드포인트에 직접 접속한 결과, 로컬에서 재현한 nginx 설정과 중간 장비, 리눅스 배포판과 Node.js 런타임 이미지별 결과가 들어 있다.

측정은 2026-12-06, Apple M5와 macOS 27.2.1에서 했다. 사이트 측정에는 OpenSSL 4.0.3, 로컬 재현에는 nginx 1.29.7(OpenSSL 3.6.1로 빌드), Node.js 24.20.0(OpenSSL 3.5.7), Python 3.15.0(OpenSSL 4.0.3), Chrome 160, macOS 기본 curl 8.7.1(LibreSSL 3.3.6), Docker 29.4.0(arm64 이미지)을 썼다.

## 익명화

증권사, 은행, 핀테크 서비스 호스트는 이름을 밝히지 않는다. 이 호스트들의 원문 출력에는 호스트 이름, IP, 인증서 주체가 들어 있어서 싣지 않았고, `hosts/results.md`에 "증권사 A"처럼 익명으로 결과만 적었다. 측정 과정에서 내려받은 웹 페이지와 스크립트 번들, 응답 헤더 전문도 싣지 않았다. 응답 헤더는 앞단을 추정하는 데 쓴 `server`, `via` 두 줄만 남겼다.

## 구성

| 디렉터리     | 내용                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `hosts`      | `probe.sh`로 호스트마다 세 가지 그룹 설정으로 접속하고 `parse.sh`로 협상 결과를 뽑는다. 결과는 `results.md`, 원문은 `raw/` |
| `clients`    | 로컬 `openssl s_server -trace`로 클라이언트별 ClientHello(지원 그룹, 키 공유, 크기)를 기록한다                               |
| `hrr`        | `hrr.mjs`로 HelloRetryRequest가 있을 때와 없을 때의 TLS 핸드셰이크 시간을 Node.js에서 잰다(yceffort.kr, 두 조건을 번갈아 20회씩, 중앙값)          |
| `nginx`      | 그룹 설정만 다른 서버 블록(설정 없음, P-256만, 콜론 목록, `/` 목록)에 클라이언트를 붙여 `$ssl_curve`를 모은다(`run.sh`). `preference.sh`는 X25519 키만 보내는 클라이언트로 설정별 선택과 HelloRetryRequest를 비교한다 |
| `middlebox`  | ClientHello를 1460바이트씩 나눠 전달하는 구간과 첫 읽기만 보고 SNI를 찾는 프록시로 중간 장비 고장을 재현한다                  |
| `linux`      | 배포판, Node.js 공식 이미지, AWS Lambda Node.js 이미지, nginx 공식 이미지의 OpenSSL 버전과 실제 협상 결과를 Docker로 확인한다 |

## 실행

OpenSSL 3.5 이상의 `openssl`이 `PATH` 앞에 있어야 한다. macOS 기본 `openssl`은 LibreSSL이라 하이브리드를 시험할 수 없다(Homebrew `openssl@3` 또는 `openssl@4`). `nginx`와 `linux`는 OpenSSL 3.5 이상과 함께 빌드한 nginx가 필요하고, `linux`는 Docker가 필요하다.

```sh
cd pqc-key-exchange
./hosts/probe.sh yceffort.kr www.naver.com
./hosts/parse.sh yceffort.kr www.naver.com
./clients/clients.sh
node hrr/hrr.mjs yceffort.kr 20
./nginx/run.sh
./nginx/preference.sh
./middlebox/middlebox.sh
./linux/images.sh
./linux/distro-node.sh
./linux/node-negotiated.sh
./linux/server-side.sh
```

`clients/logs/chrome160.log`는 스크립트가 만들지 않는다. `clients.sh`와 같은 `s_server`를 띄워 둔 채 Chrome으로 `https://localhost:4433/`을 열어 기록했다. 인증서 경고 화면이 나와도 ClientHello는 이미 기록된다.

## 결과 요약

- 하이브리드로 연결된 사이트 호스트는 모두 CDN이나 대형 플랫폼 앞단(Vercel, nfront, CloudFront, Akamai, Google, Cloudflare)이었다. 증권사 A는 CloudFront 뒤 호스트만 하이브리드였고 nginx가 받는 거래, 인증, 알림 API는 P-256만 허용했다.
- AWS 서울 리전 API는 KMS, Secrets Manager, ACM, S3, DynamoDB, STS, SQS, Cognito가 하이브리드, Lambda API만 X25519였다.
- Chrome 160, Node.js 24, Python 3.15, Apple 네트워크 스택(`nscurl`)은 GREASE를 빼면 X25519MLKEM768과 X25519 키를 보낸다. P-256 키는 보내지 않으므로 P-256만 허용하는 서버는 새 연결마다 HelloRetryRequest를 보낸다(`nginx/results/p256-hrr-trace.txt`, `hosts/securities-a-trading-api-hrr.txt`). 재요청은 yceffort.kr에서 TLS 핸드셰이크 중앙값을 18.2ms에서 33.7ms로 늘렸다(`hrr/result.txt`).
- `ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1`(콜론)은 하이브리드와 X25519를 같은 묶음에 넣어서, X25519 키만 보내는 클라이언트에게 X25519를 골랐다. 설정 없음(`auto`)과 `X25519MLKEM768/X25519:prime256v1`(`/`)은 HelloRetryRequest로 하이브리드를 요구했다(`nginx/results/preference.txt`). 두 키를 모두 보내는 클라이언트에서는 셋 다 하이브리드였다.
- `hosts/probe.sh`의 두 번째, 세 번째 설정은 TLS 1.2를 막지 않아서, TLS 1.2 서버와 Lambda API 엔드포인트는 TLS 1.2로 내려가 접속에 성공했다. 하이브리드 지원을 판정할 때는 `-tls1_3`을 붙이거나 결과의 `Protocol version`을 먼저 봐야 한다.
- Ubuntu 22.04, 24.04와 Debian 12는 OpenSSL 3.0이라 배포판 nginx로는 하이브리드를 쓸 수 없다. Ubuntu 26.04, Debian 13, Amazon Linux 2023, nginx 공식 이미지는 OpenSSL 3.5다.
- Node.js는 메이저 버전이 아니라 OpenSSL 버전이 결과를 정한다. 공식 이미지 Node.js 20(OpenSSL 3.0.19)과 Lambda `nodejs:20`(3.2.6)은 X25519, Debian 13의 `apt` Node.js 20.19.2(시스템 OpenSSL 3.5.10)는 X25519MLKEM768이었다.
- Node.js 22는 하이브리드로 연결해도 `getEphemeralKeyInfo()`가 `{}`를 돌려준다. 그룹 이름은 Node.js 24에서만 나왔다(`linux/results/server-side.out`). 이 기능은 Node.js 24.19.0과 26.5.0에 들어갔다(nodejs/node `d3ed6c153c`).
- 하이브리드 ClientHello(1548바이트 레코드)는 첫 읽기만 보는 프록시에서 끊겼고, X25519만 제시한 308바이트는 통과했다(`middlebox/proxy.log`).
