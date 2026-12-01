# 결과 요약

Chromium 156.0.8078.4, 430x480, DPR 1. 시각은 클릭 이벤트가 시작된 때부터 잰 ms다.

## 스크롤이 없는 탭 (0 → 1)

| 조건 | 횟수 | 긴 작업(ms) | 전환 | 긴 작업 중 프레임 | 새 탭 아래 도착(ms) | Layout 횟수 | 최종 left / width / scrollLeft | 클릭 작업 안의 강제 계산 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `left-width` | 3 | 31.8~32.7 → 332.6~333.6 | left(실패 8224), width(실패 8224) | 0~1 | 344.6~345.6 | 4 | 71 / 78 / 0 | UpdateLayoutTree left-width/TabBar.js:13 0.24~0.259ms |
| `left-width-will-change` | 3 | 30.5~32.7 → 331.2~333.8 | left(실패 8192), width(실패 8192) | 0 | 343.1~345.5 | 3~4 | 71 / 78 / 0 | UpdateLayoutTree left-width-will-change/TabBar.js:13 0.199~0.248ms |
| `left-width-translate3d` | 3 | 31.8~33.6 → 332.6~334.7 | left(실패 8192), width(실패 8192) | 0~1 | 344.3~346.8 | 2~4 | 71 / 78 / 0 | UpdateLayoutTree left-width-translate3d/TabBar.js:13 0.243~0.264ms |
| `transform` | 3 | 31.5~32.7 → 332.5~333.5 | transform(합성) | 11 | 178.9~187.7 | 1 | 71 / 78 / 0 | UpdateLayoutTree transform/TabBar.js:13 0.214~0.247ms |

## 스크롤이 따르는 탭 (0 → 5)

| 조건 | 횟수 | 긴 작업(ms) | 전환 | 긴 작업 중 프레임 | 새 탭 아래 도착(ms) | Layout 횟수 | 최종 left / width / scrollLeft | 클릭 작업 안의 강제 계산 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `left-width` | 3 | 30.9~33 → 331.7~334.3 | left(실패 8224), width(실패 8224) | 11~12 | 342.3~344.9 | 3~4 | 191 / 47 / 162 | UpdateLayoutTree left-width/TabBar.js:13 0.246~0.262ms |
| `transform` | 3 | 30.9~33.2 → 331.8~333.9 | transform(합성) | 11 | 209.7~217.8 | 1 | 191 / 47 / 162 | UpdateLayoutTree transform/TabBar.js:13 0.232~0.245ms |

## 목록 데이터가 지연 없이 도착할 때 (dataDelay=0)

| 조건 | 횟수 | 긴 작업(ms) | 전환 | 긴 작업 중 프레임 | 새 탭 아래 도착(ms) | Layout 횟수 | 최종 left / width / scrollLeft | 클릭 작업 안의 강제 계산 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `left-width mouse` | 3 | 3.5~4.7 → 304.2~305.6 | left(실패 8224), width(실패 8224) | 0 | 316.3~317.9 | 1 | 71 / 78 / 0 | UpdateLayoutTree left-width/TabBar.js:13 0.218~0.293ms |
| `left-width js` | 3 | 3.3~4.4 → 304.1~305.4 | left(실패 8224), width(실패 8224) | 0 | 315.9~322.7 | 1~2 | 71 / 78 / 0 | 기록 없음 |
| `transform mouse` | 3 | 4.1~5.1 → 305.5~306.2 | transform(합성) | 13 | 192.4~208.6 | 1 | 71 / 78 / 0 | UpdateLayoutTree transform/TabBar.js:13 0.232~0.261ms |
| `transform js` | 3 | 5.8~6.3 → 306.6~307.2 | transform(합성) | 13~14 | 194.7~223.6 | 1 | 71 / 78 / 0 | 기록 없음 |

## transform 전환 네 가지의 도착 시각 (0 → 1, 10회씩)

| 조건 | 횟수 | 새 탭 아래 도착(ms) | 중앙값 | 긴 작업 중 프레임 | 클릭 작업 안의 강제 계산 |
| --- | --- | --- | --- | --- | --- |
| `transform` | 10 | 177.5~192.1 | 186.6 | 11~12 | UpdateLayoutTree transform/TabBar.js:13 0.218~0.355ms |
| `transform-will-change` | 10 | 176~192.3 | 187.3 | 11~12 | UpdateLayoutTree transform-will-change/TabBar.js:13 0.237~0.336ms |
| `transform-cached` | 10 | 175.1~193.5 | 181.1 | 11~12 | UpdateLayoutTree transform-cached/TabBar.js:20 0.21~0.302ms |
| `transform-observer` | 10 | 175.9~191.7 | 186.6 | 11~12 | UpdateLayoutTree transform-observer/TabBar.js:13 0.204~0.308ms |

## 목록을 클릭 작업 안에서 바로 그릴 때 (dataDelay=sync)

| 조건 | 횟수 | 긴 작업(ms) | 첫 커밋(ms) | 전환 | 새 탭 아래 도착(ms) |
| --- | --- | --- | --- | --- | --- |
| `left-width` | 3 | -0.4~-0.2 → 308.1~308.4 | 308.6~308.9 | left(실패 8224), width(실패 8224) | 485.9~496.5 |
| `transform` | 3 | -0.3~-0.2 → 308.2~308.4 | 308.7~308.9 | transform(합성) | 494.3~496.4 |

## 지연 없이 도착할 때의 첫 커밋과 긴 작업의 순서 (dataDelay=0)

| 조건 | 횟수 | 첫 커밋(ms) | 긴 작업 시작(ms) |
| --- | --- | --- | --- |
| `left-width mouse` | 3 | 3.1~4.3 | 3.5~4.7 |
| `left-width js` | 3 | 3~312 | 3.3~4.4 |
| `transform mouse` | 3 | 3.6~4.5 | 4.1~5.1 |
| `transform js` | 3 | 5.5~5.6 | 5.8~6.3 |

## 페이지 안에서 requestAnimationFrame 으로 읽은 위치와 스크린샷에서 읽은 위치 (각 조건의 첫 회)

- `left-width` 긴 작업 30.9~331.7ms
  - 페이지 안: 11.8ms 24/31, 28.7ms 30.3/37.3, 338.3ms 36.3/43.3, 339.1ms 71/78, 343.7ms 71/78, 361.6ms 71/78, 378.2ms 71/78
  - 스크린샷: 17ms 24/31, 34ms 30/38, 343.9ms 36/44, 346.3ms 71/78
- `transform` 긴 작업 32.1~333.6ms
  - 페이지 안: 16ms 24/31, 339.9ms 30.3/37.3, 341.1ms 71/78, 349.1ms 71/78, 365.7ms 71/78
  - 스크린샷: 21ms 24/31, 56.7ms 30/38, 68.4ms 36/43, 84.9ms 42/48, 101.3ms 47/54, 118ms 52/58, 134.4ms 56/63, 151.3ms 60/67, 168ms 64/70, 184.7ms 67/73, 201.3ms 69/76, 218ms 71/77, 234.6ms 71/78, 251.3ms 71/78, 345.6ms 71/78, 351.7ms 71/78

## 프레임별 인디케이터 위치 (각 조건의 첫 회)

- `left-width` (click): 7.4ms 24/31, 21.8ms 30/38, 38.7ms 36/43, 345ms 71/78
- `left-width-will-change` (click): 7.6ms 24/31, 18.6ms 30/38, 36ms 36/44, 345.5ms 71/78
- `left-width-translate3d` (click): 10.5ms 24/31, 14.2ms 30/38, 30.4ms 36/43, 344.3ms 71/78
- `transform` (click): 7.2ms 24/31, 20.9ms 30/38, 32.3ms 36/43, 48.5ms 42/48, 65.1ms 47/54, 81.3ms 52/58, 97.9ms 56/63, 116.9ms 60/67, 131.3ms 64/70, 147.4ms 67/73, 164.6ms 69/76, 181.3ms 71/77, 198ms 71/78, 214.6ms 71/78, 344.3ms 71/78
- `left-width` (scroll): 8.1ms 24/31 라벨 365, 18.8ms 65/33 라벨 362, 36ms 94/35 라벨 349, 65.6ms 54/35 라벨 309, 84.1ms 11/35 라벨 266, 98.5ms 0/23 라벨 243, 115.1ms 0/9 라벨 229, 131.8ms 화면 밖 라벨 220, 148.5ms 화면 밖 라벨 213, 167.4ms 화면 밖 라벨 209, 181.8ms 화면 밖 라벨 206, 198.5ms 화면 밖 라벨 204, 215.1ms 화면 밖 라벨 203, 231.8ms 화면 밖 라벨 203, 343.8ms 191/47 라벨 203, 350ms 191/47 라벨 203
- `transform` (scroll): 8.1ms 24/31 라벨 365, 16.7ms 65/33 라벨 362, 29.4ms 94/35 라벨 349, 60.2ms 93/36 라벨 309, 76.6ms 86/38 라벨 266, 93.1ms 96/41 라벨 243, 109.5ms 113/42 라벨 229, 125.9ms 132/43 라벨 220, 143.1ms 150/44 라벨 213, 159.7ms 166/46 라벨 209, 176.4ms 179/47 라벨 206, 193.1ms 188/47 라벨 204, 209.7ms 191/47 라벨 203, 226.3ms 191/47 라벨 203, 341.9ms 191/47 라벨 203, 344.3ms 191/47 라벨 203

## 속성별 합성 레이어

| 건 속성 | 인디케이터 레이어의 합성 이유 | 탭 바 레이어의 합성 이유 |
| --- | --- | --- |
| 없음 | 레이어 없음 | OverflowScrolling, Overlap |
| indicator will-change: width, left | WillChangeOther | OverflowScrolling, Overlap |
| indicator will-change: width | 레이어 없음 | OverflowScrolling, Overlap |
| indicator will-change: left | WillChangeOther | OverflowScrolling, Overlap |
| indicator will-change: transform | WillChangeTransform | OverflowScrolling, Overlap |
| indicator transform: translate3d(0, 0, 0) | (이유 표시 없음) | OverflowScrolling, Overlap |
| indicator transform: translateX(0) | 레이어 없음 | OverflowScrolling, Overlap |
| transform at rest | 레이어 없음 |  |
| transform-will-change at rest | WillChangeTransform |  |

## 글꼴 크기와 화면 폭이 바뀐 뒤의 어긋남 (인디케이터에서 선택된 탭을 뺀 px)

| 조건 | 변화 | 변화 전 | 변화 직후 | 다음 탭을 누른 뒤 | ResizeObserver 콜백(로드 뒤 / 클릭 뒤 / 글꼴 변경 뒤) |
| --- | --- | --- | --- | --- | --- |
| `left-width` | font 18px to 24px | left -0.1, width 0.1 | left -10.5, width -25.8 | left -0.3, width -0.3 | 0 / 0 / 0 |
| `left-width` | rotate 390x844 to 844x390 | left -0.4, width 0.3 | left -0.4, width 0.3 |  |  |
| `transform` | font 18px to 24px | left -0.1, width 0.1 | left -10.5, width -25.8 | left -0.3, width -0.3 | 0 / 0 / 0 |
| `transform` | rotate 390x844 to 844x390 | left -0.4, width 0.3 | left -0.4, width 0.3 |  |  |
| `transform-cached` | font 18px to 24px | left -0.1, width 0.1 | left -10.5, width -25.8 | left -36.3, width -15.3 | 0 / 0 / 0 |
| `transform-cached` | rotate 390x844 to 844x390 | left -0.4, width 0.3 | left -0.4, width 0.3 |  |  |
| `transform-observer` | font 18px to 24px | left -0.1, width 0.1 | left 0.5, width 0.2 | left -0.3, width -0.3 | 1 / 1 / 2 |
| `transform-observer` | rotate 390x844 to 844x390 | left -0.4, width 0.3 | left -0.4, width 0.3 |  |  |

