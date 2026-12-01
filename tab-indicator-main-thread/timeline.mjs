// 트레이스에서 클릭 뒤 프레임이 만들어지는 순서를 뽑아 낸다.
// usage: node timeline.mjs <trace.json> [fromMs] [toMs]
import { readFileSync } from 'node:fs';

const [file, from = -20, to = 60] = process.argv.slice(2);
const { traceEvents: events } = JSON.parse(readFileSync(file, 'utf8'));
const threads = new Map();
for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args.name);
const click = events.find(e => e.name === 'EventDispatch' && e.args?.data?.type === 'click');
const names = new Set(['BeginFrame', 'RequestMainThreadFrame', 'BeginMainThreadFrame', 'FireAnimationFrame', 'Commit', 'TimerFire', 'ActivateLayerTree', 'DrawFrame']);
const rows = events
  .filter(e => e.pid === click.pid && (names.has(e.name) || e === click) && e.ph !== 'E' && e.ph !== 'e')
  .map(e => ({ t: (e.ts - click.ts) / 1000, name: e === click ? 'EventDispatch click' : e.name, thread: threads.get(`${e.pid}:${e.tid}`), dur: e.dur ? e.dur / 1000 : null }))
  .filter(r => r.t >= +from && r.t <= +to)
  .sort((a, b) => a.t - b.t);
for (const r of rows) console.log(`${r.t.toFixed(1).padStart(7)}ms  ${r.thread.padEnd(16)} ${r.name}${r.dur ? ` (${r.dur.toFixed(1)}ms)` : ''}`);
