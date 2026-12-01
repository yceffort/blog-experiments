// results/*.jsonl 을 읽어 요약 표를 마크다운으로 낸다.
// usage: node summarize.mjs > results/summary.md
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = name =>
  readFileSync(path.join(import.meta.dirname, 'results', name), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(l => JSON.parse(l));
const range = xs => {
  const s = [...xs].sort((a, b) => a - b);
  return s[0] === s.at(-1) ? `${s[0]}` : `${s[0]}~${s.at(-1)}`;
};
const groupBy = (rows, key) => {
  const m = new Map();
  for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
  return [...m];
};
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
const anim = r => r.animations.map(a => (a.compositeFailed ? `${a.property}(실패 ${a.compositeFailed})` : `${a.property}(합성)`)).join(', ');
const timing = (rows, key = r => r.variant) =>
  groupBy(rows, key).map(([k, rs]) => [
    `\`${k}\``,
    rs.length,
    range(rs.map(r => r.block.start)) + ' → ' + range(rs.map(r => r.block.end)),
    anim(rs[0]),
    range(rs.map(r => r.framesInBlock)),
    range(rs.map(r => r.arrivedMs)),
    range(rs.map(r => r.layouts)),
    `${rs[0].final.left} / ${rs[0].final.width} / ${rs[0].final.scrollLeft}`,
    rs.some(r => r.forced.length) ? [...new Set(rs.flatMap(r => r.forced.map(f => `${f.name} ${f.at}`)))].join(', ') + ' ' + range(rs.flatMap(r => r.forced.map(f => f.ms))) + 'ms' : '기록 없음',
  ]);
const head = ['조건', '횟수', '긴 작업(ms)', '전환', '긴 작업 중 프레임', '새 탭 아래 도착(ms)', 'Layout 횟수', '최종 left / width / scrollLeft', '클릭 작업 안의 강제 계산'];

const click = read('click.jsonl');
const out = [`# 결과 요약\n`, `Chromium ${click[0].browser}, 430x480, DPR 1. 시각은 클릭 이벤트가 시작된 때부터 잰 ms다.\n`];
out.push('## 스크롤이 없는 탭 (0 → 1)\n', table(head, timing(click)), '');
out.push('## 스크롤이 따르는 탭 (0 → 5)\n', table(head, timing(read('scroll.jsonl'))), '');
out.push('## 목록 데이터가 지연 없이 도착할 때 (dataDelay=0)\n', table(head, timing(read('delay0.jsonl'), r => `${r.variant} ${r.click}`)), '');

const median = xs => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : +((s[s.length / 2 - 1] + s[s.length / 2]) / 2).toFixed(1);
};
out.push(
  '## transform 전환 네 가지의 도착 시각 (0 → 1, 10회씩)\n',
  table(
    ['조건', '횟수', '새 탭 아래 도착(ms)', '중앙값', '긴 작업 중 프레임', '클릭 작업 안의 강제 계산'],
    groupBy(read('repeat.jsonl'), r => r.variant).map(([k, rs]) => [
      `\`${k}\``,
      rs.length,
      range(rs.map(r => r.arrivedMs)),
      median(rs.map(r => r.arrivedMs)),
      range(rs.map(r => r.framesInBlock)),
      [...new Set(rs.flatMap(r => r.forced.map(f => `${f.name} ${f.at}`)))].join(', ') + ' ' + range(rs.flatMap(r => r.forced.map(f => f.ms))) + 'ms',
    ]),
  ),
  '',
);
out.push(
  '## 목록을 클릭 작업 안에서 바로 그릴 때 (dataDelay=sync)\n',
  table(
    ['조건', '횟수', '긴 작업(ms)', '첫 커밋(ms)', '전환', '새 탭 아래 도착(ms)'],
    groupBy(read('sync.jsonl'), r => r.variant).map(([k, rs]) => [`\`${k}\``, rs.length, range(rs.map(r => r.block.start)) + ' → ' + range(rs.map(r => r.block.end)), range(rs.map(r => r.firstCommitMs)), anim(rs[0]), range(rs.map(r => r.arrivedMs))]),
  ),
  '',
);

out.push('## 지연 없이 도착할 때의 첫 커밋과 긴 작업의 순서 (dataDelay=0)\n', table(['조건', '횟수', '첫 커밋(ms)', '긴 작업 시작(ms)'], groupBy(read('delay0.jsonl'), r => `${r.variant} ${r.click}`).map(([k, rs]) => [`\`${k}\``, rs.length, range(rs.map(r => r.firstCommitMs)), range(rs.map(r => r.block.start))])), '');

out.push('## 페이지 안에서 requestAnimationFrame 으로 읽은 위치와 스크린샷에서 읽은 위치 (각 조건의 첫 회)\n');
for (const [k, rs] of groupBy(read('js-sampling.jsonl'), r => r.variant)) {
  const r = rs[0];
  const upto = fs => fs.filter(([t]) => t >= 0 && t < 380).map(([t, left, width]) => `${t}ms ${left}/${width}`).join(', ');
  out.push(`- \`${k}\` 긴 작업 ${r.block.start}~${r.block.end}ms`, `  - 페이지 안: ${upto(r.jsFrames)}`, `  - 스크린샷: ${upto(r.frames)}`);
}
out.push('');

out.push('## 프레임별 인디케이터 위치 (각 조건의 첫 회)\n');
for (const [name, rows] of [
  ['click', click],
  ['scroll', read('scroll.jsonl')],
]) {
  for (const [k, rs] of groupBy(rows, r => r.variant)) {
    out.push(`- \`${k}\` (${name}): ` + rs[0].frames.map(([t, left, width, label]) => `${t}ms ${left === null ? '화면 밖' : `${left}/${width}`}${name === 'scroll' ? ` 라벨 ${label}` : ''}`).join(', '));
  }
}
out.push('');

out.push('## 속성별 합성 레이어\n', table(['건 속성', '인디케이터 레이어의 합성 이유', '탭 바 레이어의 합성 이유'], read('layers.jsonl').filter(r => r.probe !== 'CSS.supports').map(r => [r.probe, r.indicator ? (r.indicator.join(', ') || '(이유 표시 없음)') : '레이어 없음', r.bar.map(b => b.join('+')).join(', ')])), '');
const g = v => `left ${v.left}, width ${v.width}`;
out.push('## 글꼴 크기와 화면 폭이 바뀐 뒤의 어긋남 (인디케이터에서 선택된 탭을 뺀 px)\n', table(['조건', '변화', '변화 전', '변화 직후', '다음 탭을 누른 뒤', 'ResizeObserver 콜백(로드 뒤 / 클릭 뒤 / 글꼴 변경 뒤)'], read('resize.jsonl').map(r => [`\`${r.variant}\``, r.change, g(r.before), g(r.afterChange), r.afterNextClick ? g(r.afterNextClick) : '', r.roCallbacks ? `${r.roCallbacks.afterLoad} / ${r.roCallbacks.afterClick} / ${r.roCallbacks.afterFontChange}` : ''])), '');
console.log(out.join('\n'));
