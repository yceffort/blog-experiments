import { readFileSync, writeFileSync } from 'node:fs';

const raw = JSON.parse(readFileSync('results/raw.json', 'utf8'));
const LEADERS = ['main', 'raf', 'compositor'];
const FOLLOWERS = ['main', 'compositor'];
const NAME = { main: '메인 스레드', raf: 'JS rAF', compositor: '컴포지터' };
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const range = (xs) => `${Math.min(...xs)}, ${median(xs)}, ${Math.max(...xs)}`;
const runsOf = (l, f) => raw.runs.filter((r) => r.leader === l && r.follower === f);

const out = [];
out.push(`# 결과\n\nChromium ${raw.chromium}, 조건마다 ${raw.runs.length / 6}회. 칸의 세 수는 최솟값, 중앙값, 최댓값이다.\n`);
out.push('## 폭을 6번 바꾸는 동안의 스타일 재계산\n');
out.push('| 막대 | 라벨 | UpdateLayoutTree 수 | 합계(ms) | 라벨의 Animation 무효화 수 | 막대 합성 실패 | 라벨 합성 실패 |');
out.push('| --- | --- | --- | --- | --- | --- | --- |');
for (const l of LEADERS) for (const f of FOLLOWERS) {
  const rs = runsOf(l, f);
  out.push(`| ${NAME[l]} | ${NAME[f]} | ${range(rs.map((r) => r.trace.recalcs))} | ${range(rs.map((r) => +r.trace.recalcMs.toFixed(1)))} | ${range(rs.map((r) => r.trace.labelInvalidations))} | ${[...new Set(rs.flatMap((r) => r.trace.barFailed))].join(', ') || '없음'} | ${[...new Set(rs.flatMap((r) => r.trace.labelFailed))].join(', ') || '없음'} |`);
}
out.push('\n## 간격이 멈춰 있을 때보다 가장 크게 달라진 값(px)\n');
out.push('음수는 라벨이 막대 쪽으로 붙은 것, 양수는 벌어진 것이다. interrupt 는 10배 느리게 재고 애니메이션 시간으로 환산했다.\n');
out.push('| 막대 | 라벨 | steady | jank | jank 녹화 프레임 수 | interrupt |');
out.push('| --- | --- | --- | --- | --- | --- |');
for (const l of LEADERS) for (const f of FOLLOWERS) {
  const rs = runsOf(l, f);
  out.push(`| ${NAME[l]} | ${NAME[f]} | ${range(rs.map((r) => r.steady.maxDev))} | ${range(rs.map((r) => r.jank.maxDev))} | ${range(rs.map((r) => r.jank.frames))} | ${range(rs.map((r) => r.interrupt.maxDev))} |`);
}
writeFileSync('results/summary.md', `${out.join('\n')}\n`);

// 블로그 차트 문서. 각 조합에서 중앙값 회차의 프레임을 쓴다
import './easing.js';
const ease = globalThis.cubicBezier(0.2, 0, 0, 1);
const R = (s) => (s < 0 ? 1 : s >= 900 ? 0 : 1 - ease(s / 900));
const T = {
  ko: { main: '메인 스레드', raf: 'JS rAF', compositor: '컴포지터', pair: (l, f) => `막대 ${T.ko[l]}, 라벨 ${T.ko[f]}`, model: '막대 메인 스레드, 라벨 컴포지터 (계산)' },
  en: { main: 'main thread', raf: 'JS rAF', compositor: 'compositor', pair: (l, f) => `bar ${T.en[l]}, label ${T.en[f]}`, model: 'bar main thread, label compositor (model)' },
};
function framesOf(scenario, l, f) {
  const rs = runsOf(l, f);
  const mid = median(rs.map((r) => r[scenario].maxDev));
  const { rep } = rs.find((r) => r[scenario].maxDev === mid);
  // interrupt 는 10배 느리게 녹화해 프레임이 많으므로 세 프레임에 하나만 남긴다
  return JSON.parse(readFileSync(`results/frames/${scenario}-${l}-${f}-${rep}.json`, 'utf8'))
    .filter((p, i) => p.t <= 1000 && (scenario !== 'interrupt' || i % 3 === 0));
}
const PAIRS = [['main', 'main'], ['main', 'compositor'], ['compositor', 'main'], ['compositor', 'compositor']];
for (const locale of ['ko', 'en']) {
  const t = T[locale];
  const ko = locale === 'ko';
  const jank = {
    version: 1, locale,
    title: ko ? '메인 스레드를 400ms 막았을 때 막대와 라벨 사이 간격의 변화' : 'Change in the gap between bar and label when the main thread is blocked for 400ms',
    description: ko
      ? `폭을 120px에서 360px로 바꾸고 150ms 뒤 메인 스레드를 400ms 막았다. 멈춰 있을 때의 간격을 0으로 두고, 양수는 벌어진 것, 음수는 막대가 라벨을 덮은 것이다. 조합마다 3회 측정 중 중앙값 회차이고, JS rAF 막대는 메인 스레드 막대와 같은 결과라 뺐다. Chromium ${raw.chromium} headless.`
      : `The width changed from 120px to 360px and the main thread was blocked for 400ms after 150ms. The resting gap is 0; positive means the gap opened and negative means the bar covered the label. Each line is the median of three runs. The JS rAF bar matched the main-thread bar and is omitted. Headless Chromium ${raw.chromium}.`,
    views: [{
      id: 'default', label: ko ? '간격 변화' : 'Gap change', kind: 'line',
      xLabel: ko ? '폭을 바꾼 뒤 경과 시간 (ms)' : 'Time after the width change (ms)',
      yLabel: ko ? '간격 변화 (px)' : 'Gap change (px)', unit: 'px', decimals: 0,
      xDomain: [0, 1000], domain: [-140, 140], ticks: [-140, -70, 0, 70, 140],
      series: PAIRS.map(([l, f], i) => ({ id: `${l}-${f}`, label: t.pair(l, f), color: i, values: framesOf('jank', l, f).map((p) => ({ x: p.t, y: p.dev })) })),
    }],
  };
  const measuredInterrupt = PAIRS.filter(([l, f]) => !(l === 'compositor' && f === 'main'));
  const interrupt = {
    version: 1, locale,
    title: ko ? '이동 도중 폭을 다시 바꿨을 때 막대와 라벨 사이 간격의 변화' : 'Change in the gap when the width changes again midway',
    description: ko
      ? `폭을 120px에서 360px로 바꾸고 애니메이션 시간 150ms에 600px로 다시 바꿨다. CDP로 애니메이션을 10배 느리게 재고 애니메이션 시간으로 환산했다. 계산 선은 남은 기여를 더하는 방식과 지금 위치에서 다시 출발하는 방식의 차이를 같은 easing으로 계산한 값이다. 막대 컴포지터, 라벨 메인 스레드 조합은 방향만 반대라서, JS rAF 막대는 메인 스레드 막대와 같은 결과라서 뺐다. Chromium ${raw.chromium} headless.`
      : `The width changed from 120px to 360px, then to 600px at 150ms of animation time. Animations ran 10x slower through CDP and time is converted back to animation time. The model line is the computed difference between summing the remaining contributions and restarting from the current position with the same easing. The compositor bar with the main-thread label is the same offset in the opposite direction, and the JS rAF bar matched the main-thread bar, so both are omitted. Headless Chromium ${raw.chromium}.`,
    views: [{
      id: 'default', label: ko ? '간격 변화' : 'Gap change', kind: 'line',
      xLabel: ko ? '처음 폭을 바꾼 뒤 애니메이션 시간 (ms)' : 'Animation time after the first change (ms)',
      yLabel: ko ? '간격 변화 (px)' : 'Gap change (px)', unit: 'px', decimals: 0,
      xDomain: [0, 1000], domain: [-40, 10], ticks: [-40, -30, -20, -10, 0, 10],
      series: [
        ...measuredInterrupt.map(([l, f], i) => ({ id: `${l}-${f}`, label: t.pair(l, f), color: i, values: framesOf('interrupt', l, f).map((p) => ({ x: p.t, y: p.dev })) })),
        { id: 'model', label: t.model, color: 3, values: Array.from({ length: 101 }, (_, i) => i * 10).map((x) => ({ x, y: x < 150 ? 0 : +(-240 * (R(150) * R(x - 150) - R(x))).toFixed(2) })) },
      ],
    }],
  };
  writeFileSync(`results/chart-jank.${locale}.json`, `${JSON.stringify(jank, null, 1)}\n`);
  writeFileSync(`results/chart-interrupt.${locale}.json`, `${JSON.stringify(interrupt, null, 1)}\n`);
}
