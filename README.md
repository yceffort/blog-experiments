# blog-experiments

[yceffort.kr](https://yceffort.kr) 글에 쓴 실측 코드와 원자료다. 실험마다 의존성과 실행 방법이 따로 있으니 각 디렉터리의 README나 FINDINGS.md를 따른다.

| 디렉터리                                             | 글                                                                                                                                             |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| [`javascript-size`](javascript-size)                 | [실행하지 않는 JavaScript를 10MiB까지 늘려봤다](https://yceffort.kr/2026/09/unused-javascript-cost)                                            |
| [`library-side-effects`](library-side-effects)       | [실행하지 않는 JavaScript를 10MiB까지 늘려봤다](https://yceffort.kr/2026/09/unused-javascript-cost)                                            |
| [`bundler-import-memory`](bundler-import-memory)     | 준비 중                                                                                                                                        |
| [`number-flow-webkit-mask`](number-flow-webkit-mask) | [number-flow를 구형 브라우저로 이식하기](https://yceffort.kr/2026/08/number-flow-fork-for-old-browsers) 정정, number-flow 성능 개선기(준비 중) |
| [`number-flow-forced-layout`](number-flow-forced-layout) | number-flow 갱신 비용 줄이기(준비 중). 0.2.0, PR #18, 0.2.1의 강제 동기 레이아웃 비교                                                                 |
| [`swe-bench`](swe-bench)                             | SWE-bench로 코딩 에이전트의 모델을 비교하는 방법(준비 중)                                                                                      |
| [`cwv-otel-grafana`](cwv-otel-grafana)               | 시리즈 [Core Web Vitals 직접 수집하기](https://yceffort.kr/series/cwv-collection) (1, 2편 공개, 3, 4편 준비 중)                                  |
| [`sticky-z-index-layerize`](sticky-z-index-layerize) | z-index: 1이 Chrome의 레이어 합치기를 느리게 만드는 조건(준비 중)                                                                             |
| [`tab-indicator-main-thread`](tab-indicator-main-thread) | 탭 인디케이터를 left로 움직이면 목록을 렌더링하는 0.3초 동안 멈춘다(준비 중) |
| [`pqc-key-exchange`](pqc-key-exchange) | [양자 내성 암호, 웹 개발자가 대응해야 하는 것](https://yceffort.kr/2026/12/post-quantum-key-exchange-web-service) |
| [`composited-follower-animation`](composited-follower-animation) | [막대를 따라가는 라벨만 컴포지터로 옮기면 왜 스타일 재계산이 줄지 않는가](https://yceffort.kr/2026/12/composited-follower-animation) |

`javascript-size`와 `library-side-effects`는 2026-10-06 [블로그 저장소](https://github.com/yceffort/blog) 커밋 `9113c2e2`의 `experiments/`에서 옮겼다. 그 전 이력은 블로그 저장소에 남아 있다.
