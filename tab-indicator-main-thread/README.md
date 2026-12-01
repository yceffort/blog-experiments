# 목록 렌더링 중에 멈추는 탭 인디케이터

탭을 누르면 인디케이터(2px 막대)가 새 탭 아래로 옮겨 가고, 30ms 뒤 목록 200줄을 새로 그리느라 메인 스레드가 약 300ms 묶이는 화면이다. 인디케이터를 구현하는 방법을 하나씩 나눠 놓고, 목록을 그리는 동안에도 인디케이터가 움직이는지를 같은 방법으로 잰다.

## 예제 페이지

`index.html`을 연다. 쿼리 문자열로 조건을 바꾼다.

| 파라미터    | 기본값     | 뜻                                              |
| ----------- | ---------- | ----------------------------------------------- |
| `v`         | `left-width` | `variants/` 아래의 디렉터리 이름                |
| `rows`      | `200`      | 목록 줄 수                                      |
| `rowCost`   | `1.5`      | 줄 하나를 그리는 데 드는 시간(ms, busy-wait)    |
| `dataDelay` | `30`       | 탭을 누른 뒤 목록 데이터가 도착하기까지의 시간(ms). `sync`면 클릭을 처리하는 작업 안에서 바로 그린다 |
| `lang`      | 없음       | `en`이면 탭과 목록의 글자를 영어로 쓴다 |

React 18.3.1 production UMD 빌드를 `vendor/`에 넣어 두었다(npm `react@18.3.1`, `react-dom@18.3.1`의 `umd/` 파일 그대로).

## 변형

`variants/<이름>/TabBar.js`, `TabBar.css`가 탭 바 하나다. 서로 `diff`로 비교할 수 있다.

| 이름                     | 내용                                                                          |
| ------------------------ | ----------------------------------------------------------------------------- |
| `left-width`             | 선택된 탭의 위치와 너비를 읽어 인디케이터의 `left`, `width`를 전환한다        |
| `left-width-will-change` | `left-width`의 인디케이터에 `will-change: left, width`를 더한 것              |
| `left-width-translate3d` | `left-width`의 인디케이터에 `transform: translate3d(0, 0, 0)`을 더한 것       |
| `transform`              | 위치와 너비를 `transform: translateX() scaleX()` 하나로 전환한다              |
| `transform-will-change`  | `transform`의 인디케이터에 `will-change: transform`을 더한 것                 |
| `transform-cached`       | `transform`에서 탭 위치를 탭 목록이 바뀔 때만 재서 기억해 두는 것             |
| `transform-observer`     | `transform`에 탭 크기를 지켜보는 `ResizeObserver`를 더한 것                   |

## 실행

```sh
cd tab-indicator-main-thread
npm install
npx playwright-core install chromium
./run.sh
```

- `measure.mjs`: 탭을 한 번 누르고 그 뒤 700ms를 트레이스로 기록한다. 메인 스레드의 긴 작업, `Animation` 이벤트의 `compositeFailed`, 클릭 작업 안에서 강제된 스타일 계산과 그것을 일으킨 줄, `Layout` 횟수를 뽑는다. 프레임별 인디케이터 위치는 트레이스에 든 스크린샷에서 읽는다. `sample=js`를 주면 페이지 안에서 `requestAnimationFrame`마다 `getBoundingClientRect()`로 읽은 위치도 함께 낸다. 메인 스레드가 묶인 동안에는 `requestAnimationFrame`이나 `getBoundingClientRect()`로 화면에 나간 위치를 알 수 없기 때문이다. 탭 바 맨 아래 2px 줄에서 어두운 픽셀이 이어진 구간이 인디케이터이고, 세로 가운데 줄의 어두운 구간이 선택된 탭의 라벨이다.
- `layers.mjs`: 속성을 하나씩 걸고 CDP `LayerTree` 도메인으로 합성 레이어와 합성 이유를 읽는다.
- `resize.mjs`: 라벨 글꼴을 18px에서 24px로 키웠을 때와 화면을 390x844에서 844x390으로 돌렸을 때 인디케이터와 선택된 탭의 차이를 잰다. `ResizeObserver` 콜백이 불린 횟수도 함께 낸다.
- `run.sh`: 조건 전체를 3번씩 재고, `transform` 전환 네 가지는 10번씩 잰다. 측정하는 클릭 전에 다른 탭을 두 번 눌러 둔다(`warm=2,0`). 브라우저를 새로 띄운 뒤의 첫 전환에만 드는 비용이 섞이지 않게 하려는 것이다.
- `timeline.mjs`: `measure.mjs`에 `trace=`로 남긴 트레이스에서 클릭 뒤 프레임 요청, 커밋, 타이머 실행의 순서를 뽑는다. `run.sh`는 지연 0ms 조건의 한 회차를 [`results/delay0-order.txt`](results/delay0-order.txt)에 남긴다.
- `threads.mjs`: 같은 트레이스에서 메인 스레드의 작업(0.2ms 이상)과 그 안에서 한 일, 합성 스레드가 그린 프레임과 그리지 못한 프레임의 시각을 뽑는다. 글의 타임라인 그림은 [`results/threads.jsonl`](results/threads.jsonl)의 값으로 그렸다.
- `summarize.mjs`: `results/*.jsonl`로 `results/summary.md`를 만든다.

## 결과

[요약](results/summary.md), 측정값은 [`results/click.jsonl`](results/click.jsonl), [`results/scroll.jsonl`](results/scroll.jsonl), [`results/delay0.jsonl`](results/delay0.jsonl), [`results/repeat.jsonl`](results/repeat.jsonl), [`results/sync.jsonl`](results/sync.jsonl), [`results/js-sampling.jsonl`](results/js-sampling.jsonl), [`results/threads.jsonl`](results/threads.jsonl), [`results/layers.jsonl`](results/layers.jsonl), [`results/resize.jsonl`](results/resize.jsonl).

2026-12-01(KST) Apple M5, macOS 27.2.1에서 Playwright 1.64.1이 받는 Chromium 156.0.8078.4를 헤드리스로 띄워 쟀다. 화면은 430x480, DPR 1이다.

"새 탭 아래 도착"은 인디케이터와 선택된 라벨의 간격이 최종 값과 2px 안으로, 인디케이터의 너비가 1.5px 안으로 들어온 첫 프레임의 시각이다.
