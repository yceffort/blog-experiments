# 호스트별 키 교환 그룹 (2026-12-06)

`probe.sh`로 호스트마다 세 가지 설정으로 한 번씩 접속하고 `parse.sh`로 뽑은 값이다. OpenSSL 4.0.3, macOS 27.2.1, 측정 위치는 서울 한 곳이다.

- `default`: OpenSSL 기본값. X25519MLKEM768과 X25519 키를 함께 보낸다.
- `mlkem_only`: `-groups X25519MLKEM768`. 하이브리드만 제시한다.
- `x25519_first`: `-groups X25519:X25519MLKEM768`. X25519 키만 보내므로, 결과가 X25519MLKEM768이면 서버가 HelloRetryRequest를 보낸 것이다.
- `front`: 응답 헤더의 `server`, `via`.

## 공개 호스트

원문 출력은 `raw/`에 있다.

```text
host                                       default                  mlkem_only               x25519_first             front
yceffort.kr                                TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: Vercel
www.naver.com                              TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: nfront
m.naver.com                                TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: nfront
news.naver.com                             TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: nfront
s.pstatic.net                              TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
ssl.pstatic.net                            TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
www.coupang.com                            TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519           server: AkamaiGHost
www.google.com                             TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: gws
www.googletagmanager.com                   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: Google Tag Manager
www.cloudflare.com                         TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: cloudflare
github.com                                 TLSv1.3/X25519           fail(SSL alert number 40) TLSv1.3/X25519           server: github.com
api.cloudflare.com                         TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   server: cloudflare
kms.ap-northeast-2.amazonaws.com           TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
secretsmanager.ap-northeast-2.amazonaws.com TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
acm.ap-northeast-2.amazonaws.com           TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
s3.ap-northeast-2.amazonaws.com            TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   Server: AmazonS3
dynamodb.ap-northeast-2.amazonaws.com      TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   Server: Server
sts.ap-northeast-2.amazonaws.com           TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
sqs.ap-northeast-2.amazonaws.com           TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
lambda.ap-northeast-2.amazonaws.com        TLSv1.3/X25519           TLSv1.2/                 TLSv1.3/X25519
cognito-idp.ap-northeast-2.amazonaws.com   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768   TLSv1.3/X25519MLKEM768
```

## 금융 서비스 호스트(익명)

증권사, 은행, 핀테크 서비스 호스트는 이름을 밝히지 않는다. 호스트 이름, IP, 인증서 주체가 원문 출력에 들어 있어서 원문은 싣지 않고 결과만 적는다. 증권사 A의 호스트 용도는 호스트 이름으로 추정했다.

| 호스트                          | front      | default         | mlkem_only                | x25519_first     |
| ------------------------------- | ---------- | --------------- | ------------------------- | ---------------- |
| 증권사 A 웹 화면                | CloudFront | TLSv1.3/X25519MLKEM768 | TLSv1.3/X25519MLKEM768 | TLSv1.3/X25519MLKEM768 |
| 증권사 A 정적 자원 2곳, 이미지  | CloudFront | TLSv1.3/X25519MLKEM768 | TLSv1.3/X25519MLKEM768 | TLSv1.3/X25519MLKEM768 |
| 증권사 A 정보 조회 API          | CloudFront | TLSv1.3/X25519MLKEM768 | TLSv1.3/X25519MLKEM768 | TLSv1.3/X25519MLKEM768 |
| 증권사 A 거래 API               | nginx      | TLSv1.3/prime256v1 | fail(SSL alert number 40) | fail(SSL alert number 40) |
| 증권사 A 인증 API               | nginx      | TLSv1.3/prime256v1 | fail(SSL alert number 40) | fail(SSL alert number 40) |
| 증권사 A 알림(SSE)              | nginx      | TLSv1.3/prime256v1 | fail(SSL alert number 40) | fail(SSL alert number 40) |
| 증권사 A 실시간 시세(웹소켓)    | 없음       | TLSv1.3/X25519  | fail(noalert)             | TLSv1.3/X25519   |
| 증권사 B, C, D                  | 없음       | TLSv1.3/X25519  | fail(SSL alert number 40 또는 noalert) | TLSv1.3/X25519 |
| 증권사 E                        | 없음       | TLSv1.2/X25519  | TLSv1.2/DH 2048 bits      | TLSv1.2/X25519   |
| 은행 A, B                       | 없음       | TLSv1.2/prime256v1 | TLSv1.2/(정적 RSA 키 교환) | TLSv1.2/X25519 |
| 핀테크 서비스 A                 | nginx      | TLSv1.2/prime256v1 | fail(wrong curve)        | TLSv1.2/X25519   |

`mlkem_only`에서 TLS 1.2 서버가 DH나 정적 RSA 키 교환으로 내려간 것은 `-groups`에 타원 곡선이 하나도 남지 않은 이 설정의 부작용이다. 브라우저 접속과는 관계없다.

`mlkem_only`, `x25519_first`는 TLS 1.2를 막지 않는다. TLS 1.2로 내려가 성공한 결과(`TLSv1.2/...`)는 하이브리드 지원으로 읽지 않는다. Lambda API 엔드포인트의 `mlkem_only`도 TLS 1.2 정적 RSA 키 교환으로 성공했다.

`securities-a-trading-api-hrr.txt`는 증권사 A 거래 API에 `openssl s_client -trace`로 한 번 접속한 기록에서 메시지 길이, 그룹 줄, HelloRetryRequest 판별 줄만 남긴 것이다. OpenSSL은 HelloRetryRequest를 `ServerHello`로 표시한다. HelloRetryRequest는 Random을 RFC 8446 4.1.3절의 고정값으로 채우며, OpenSSL trace에서는 `gmt_unix_time=0xCF21AD74`로 시작한다. 첫 `ServerHello`가 이 값이고 P-256을 요구하며, 그 뒤에 P-256 키를 담은 두 번째 ClientHello가 온다.
