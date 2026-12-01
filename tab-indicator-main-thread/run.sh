#!/bin/sh
# 조건 전체를 잰다. 결과는 results/ 아래 JSON 줄 파일로 쌓인다.
set -eu
cd "$(dirname "$0")"
mkdir -p results work

# 스크롤이 없는 탭(0 → 1). left, width 전환과 거기에 레이어 힌트를 더한 것, transform 전환
: > results/click.jsonl
# 스크롤이 따르는 탭(0 → 5)
: > results/scroll.jsonl
# 목록 데이터가 지연 없이 도착하는 경우. 마우스 클릭과 프레임에 맞춰지지 않은 click()
: > results/delay0.jsonl
# 목록을 클릭 작업 안에서 바로 그리는 경우
: > results/sync.jsonl
for i in 1 2 3; do
  for v in left-width left-width-will-change left-width-translate3d transform; do
    node measure.mjs v=$v tab=1 warm=2,0 >> results/click.jsonl
  done
  for v in left-width transform; do
    node measure.mjs v=$v tab=5 warm=2,0 >> results/scroll.jsonl
    node measure.mjs v=$v tab=1 warm=2,0 query=dataDelay=0 >> results/delay0.jsonl
    node measure.mjs v=$v tab=1 warm=2,0 query=dataDelay=0 click=js >> results/delay0.jsonl
    node measure.mjs v=$v tab=1 warm=2,0 query=dataDelay=sync >> results/sync.jsonl
  done
done

# transform 전환 네 가지의 도착 시각 분포
: > results/repeat.jsonl
for i in 1 2 3 4 5 6 7 8 9 10; do
  for v in transform transform-will-change transform-cached transform-observer; do
    node measure.mjs v=$v tab=1 warm=2,0 >> results/repeat.jsonl
  done
done

# 페이지 안에서 requestAnimationFrame 으로 읽은 위치. 스크린샷에서 읽은 위치와 비교한다
: > results/js-sampling.jsonl
for i in 1 2 3; do
  for v in left-width transform; do
    node measure.mjs v=$v tab=1 warm=2,0 sample=js >> results/js-sampling.jsonl
  done
done

# 스레드별 타임라인. 트레이스를 남기고 메인 스레드 작업과 합성 스레드 프레임을 뽑는다
: > results/threads.jsonl
for v in left-width transform; do
  node measure.mjs v=$v tab=1 warm=2,0 trace=work/$v.trace.json >> results/threads.jsonl
  node threads.mjs work/$v.trace.json >> results/threads.jsonl
done

# 지연 0ms에서 커밋과 목록 렌더링의 순서. 트레이스 한 회를 시간순으로 옮긴다
node measure.mjs v=transform tab=1 warm=2,0 query=dataDelay=0 trace=work/transform-delay0.trace.json > work/transform-delay0.json
node timeline.mjs work/transform-delay0.trace.json -2 20 > results/delay0-order.txt

node layers.mjs > results/layers.jsonl
node resize.mjs left-width transform transform-cached transform-observer > results/resize.jsonl
node summarize.mjs > results/summary.md
