# 따라가는 애니메이션과 컴포지터

[막대를 따라가는 라벨만 컴포지터로 옮기면 왜 스타일 재계산이 줄지 않는가](https://yceffort.kr/2026/12/composited-follower-animation)의 재현 페이지와 측정 스크립트, 결과다.

## 재현 페이지

`index.html` 하나다. 검은 막대의 폭이 바뀌면 보이는 폭이 FLIP으로 천천히 따라가고, 옆의 빨간 라벨은 `ResizeObserver`로 막대의 폭 변화만 보고 따라간다. 쿼리 문자열로 둘이 어느 스레드에서 움직일지 고른다.

| 파라미터 | 값 | 뜻 |
| --- | --- | --- |
| `leader` | `main` | 등록된 커스텀 프로퍼티 `--dw`를 `composite: 'accumulate'`로 애니메이션하고 `scaleX(calc(1 + var(--dw) / var(--w)))`로 그린다. 메인 스레드에서 돈다 |
| | `raf` | `requestAnimationFrame`마다 JavaScript가 남은 기여를 더해 `transform`을 쓴다 |
| | `compositor` | `transform: scaleX()` 하나를 기본값 `replace`로 재생한다. 진행 중에 바뀌면 지금 보이는 폭을 읽어 그 자리에서 다시 출발한다 |
| `follower` | `main` | `translateX()`를 `composite: 'accumulate'`로 겹친다 |
| | `compositor` | `translateX()`를 `replace`로 재생하고, 진행 중이면 지금 위치를 읽어 다시 출발한다 |

모든 애니메이션은 900ms, `cubic-bezier(0.2, 0, 0, 1)`이다. `easing.js`는 같은 곡선을 JavaScript로 계산한다.

## 측정

`measure.mjs`가 Playwright 1.64.1의 headless Chromium으로 여섯 조합을 3회씩 잰다. 두 번째 반복은 조합 순서를 뒤집는다.

1. **트레이스**: 폭을 120px과 360px 사이에서 1.1초 간격으로 6번 바꾸는 동안 `devtools.timeline`, `blink.animations`, `disabled-by-default-devtools.timeline.invalidationTracking` 카테고리로 트레이스를 찍는다. `UpdateLayoutTree` 수와 시간 합계, 라벨 요소에 `Animation` 사유로 기록된 `StyleRecalcInvalidationTracking` 수, `Animation` 이벤트의 `compositeFailed` 값을 센다.
2. **프레임**: CDP `Page.startScreencast`로 프레임마다 화면을 받아, 막대의 오른쪽 끝과 라벨의 왼쪽 끝 사이 픽셀 수를 잰다. 라벨은 막대 위쪽 16px에만 걸쳐 있어서, 둘이 겹쳐도 막대 끝은 라벨이 없는 아래쪽 줄에서 읽는다. 멈춰 있을 때의 간격과의 차이 가운데 절댓값이 가장 큰 것을 기록한다.
   - `steady`: 120px에서 360px로 한 번 바꾼다.
   - `jank`: 바꾸고 150ms 뒤 메인 스레드를 400ms 막는다.
   - `interrupt`: 바꾸고 애니메이션 시간 150ms에 600px로 다시 바꾼다. 시작 프레임이 한 프레임씩 어긋나는 잡음을 줄이려고 CDP `Animation.setPlaybackRate`로 10배 느리게 돌리고, 시간은 애니메이션 시간으로 환산한다.

`model.mjs`는 지금 위치에서 다시 출발하는 방식과 남은 기여를 더하는 방식의 위치 차이를 같은 easing으로 계산한다.

## 실행

```sh
cd composited-follower-animation
npm install
node measure.mjs
node summarize.mjs
node model.mjs
```

2026-12-12 Apple Silicon macOS에서 측정했다. 프레임별 원자료는 `results/frames/`, 조합별 수치는 `results/raw.json`에 있다. `results/chart-*.json`은 글에 넣은 차트 문서다.

## 결과

전체 표는 [`results/summary.md`](results/summary.md)에 있다. 칸의 세 수는 최솟값, 중앙값, 최댓값이다.

| 막대 | 라벨 | UpdateLayoutTree 수 | 라벨의 Animation 무효화 수 | 메인 스레드를 막았을 때 간격 변화(px) | 다시 바꿨을 때 간격 변화(px) |
| --- | --- | --- | --- | --- | --- |
| 메인 스레드 | 메인 스레드 | 340, 341, 342 | 334, 335, 336 | 1, 1, 1 | 1, 1, 1 |
| 메인 스레드 | 컴포지터 | 340, 341, 341 | 334, 335, 335 | 125, 125, 125 | -34, -34, -34 |
| JS rAF | 메인 스레드 | 340, 341, 342 | 334, 335, 336 | 1, 1, 1 | 1, 1, 1 |
| JS rAF | 컴포지터 | 341, 343, 343 | 334, 336, 336 | 125, 125, 125 | -34, -34, -34 |
| 컴포지터 | 메인 스레드 | 339, 341, 342 | 333, 335, 336 | -124, -124, -124 | 36, 36, 36 |
| 컴포지터 | 컴포지터 | 39, 41, 41 | 33, 35, 35 | 1, 1, 1 | 2, 2, 2 |

- 둘 중 하나만 컴포지터에서 움직이면 스타일 재계산 수는 둘 다 메인 스레드일 때와 같다. 컴포지터에서 움직이는 라벨도 메인 프레임마다 `Animation` 사유로 다시 계산된다.
- 메인 스레드를 막으면 같은 스레드끼리는 함께 멈추고, 갈라진 쌍은 컴포지터 쪽만 움직여 간격이 120px 넘게 달라진다.
- 끼어들기를 처리하는 방식이 서로 다르면 34px(반대 조합은 36px) 어긋난다. `model.mjs`의 계산값은 34.0px(앞 이동량 240px의 14.2%)이다.
