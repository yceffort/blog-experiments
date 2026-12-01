// 트레이스에서 클릭 뒤 메인 스레드와 합성 스레드가 한 일을 시간순으로 뽑아 JSON 한 줄로 낸다.
// usage: node threads.mjs <trace.json> [fromMs] [toMs]
import { readFileSync } from 'node:fs';

const [file, from = -2, to = 380] = process.argv.slice(2);
const { traceEvents: events } = JSON.parse(readFileSync(file, 'utf8'));
const threads = new Map();
for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args.name);
const click = events.find(e => e.name === 'EventDispatch' && e.args?.data?.type === 'click');
const ms = e => +((e.ts - click.ts) / 1000).toFixed(1);
const on = name => e => e.pid === click.pid && threads.get(`${e.pid}:${e.tid}`) === name && ms(e) >= +from && ms(e) <= +to;
const main = events.filter(on('CrRendererMain'));
const impl = events.filter(on('Compositor'));

// 메인 스레드의 작업(RunTask) 가운데 0.2ms 이상인 것과, 그 안에서 한 일
const inside = (task, name) => main.filter(e => e.ph === 'X' && e.name === name && e.ts >= task.ts && e.ts <= task.ts + task.dur);
const sum = list => +(list.reduce((a, e) => a + e.dur, 0) / 1000).toFixed(1);
const tasks = main
  .filter(e => e.ph === 'X' && e.name === 'RunTask' && e.dur >= 200)
  .map(task => {
    const dispatched = inside(task, 'EventDispatch').map(e => e.args?.data?.type);
    return {
      start: ms(task),
      dur: +(task.dur / 1000).toFixed(1),
      events: [...new Set(dispatched)],
      timer: inside(task, 'TimerFire').length,
      raf: inside(task, 'FireAnimationFrame').length,
      script: sum(inside(task, 'FunctionCall')),
      style: sum(inside(task, 'UpdateLayoutTree')),
      layout: sum(inside(task, 'Layout')),
      paint: sum(inside(task, 'Paint')),
      commit: inside(task, 'Commit').length,
    };
  });

const at = (list, name, ph) => list.filter(e => e.name === name && (!ph || e.ph === ph)).map(ms);
console.log(
  JSON.stringify({
    file,
    tasks,
    mainFrames: at(main, 'BeginMainThreadFrame'),
    commits: at(main, 'Commit', 'X'),
    beginFrames: at(impl, 'BeginFrame'),
    draws: at(impl, 'DrawFrame'),
    dropped: at(impl, 'DroppedFrame'),
  }),
);
