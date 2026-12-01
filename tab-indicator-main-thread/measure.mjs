// 탭을 한 번 누르고 그 뒤 700ms를 트레이스로 기록해 JSON 한 줄로 낸다.
// usage: node measure.mjs v=<variant> tab=<index> [warm=2,0] [query=dataDelay=0] [click=js] [sample=js] [trace=work/a.json]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
const variant = args.v ?? 'left-width';
const tabIndex = +(args.tab ?? 1);
const warm = args.warm ? args.warm.split(',').map(Number) : [];
const VIEW = { width: 430, height: 480 };

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 });
const page = await context.newPage();
const url = `${pathToFileURL(path.join(import.meta.dirname, 'index.html')).href}?v=${variant}${args.query ? `&${args.query}` : ''}`;
await page.goto(url);
await page.waitForTimeout(1500);

const tabCenter = i =>
  page.evaluate(i => {
    const b = document.querySelectorAll('.tab')[i].getBoundingClientRect();
    return b.left + b.width / 2;
  }, i);
const finalState = () =>
  page.evaluate(() => {
    const r = document.querySelector('.indicator').getBoundingClientRect();
    return { left: +r.left.toFixed(2), width: +r.width.toFixed(2), scrollLeft: document.querySelector('.bar').scrollLeft };
  });

// 첫 전환에만 드는 비용(GPU 파이프라인 컴파일 등)이 섞이지 않게 먼저 눌러 둔다
for (const w of warm) {
  await page.mouse.click(await tabCenter(w), 24);
  await page.waitForTimeout(1200);
}

const cdp = await context.newCDPSession(page);
const events = [];
cdp.on('Tracing.dataCollected', d => events.push(...d.value));
const done = new Promise(res => cdp.once('Tracing.tracingComplete', res));
await cdp.send('Tracing.start', {
  transferMode: 'ReportEvents',
  traceConfig: {
    includedCategories: [
      'devtools.timeline',
      'disabled-by-default-devtools.timeline',
      'disabled-by-default-devtools.timeline.frame',
      'disabled-by-default-devtools.timeline.stack',
      'disabled-by-default-devtools.screenshot',
      'blink.animations',
      'toplevel',
    ],
  },
});
await page.waitForTimeout(300);
if (args.sample === 'js') {
  // 페이지 안에서 requestAnimationFrame 마다 getBoundingClientRect() 로 인디케이터 위치를 적는다
  await page.evaluate(() => {
    window.__samples = [];
    document.addEventListener('click', () => (window.__clickAt = performance.now()), { capture: true, once: true });
    const indicator = document.querySelector('.indicator');
    const tick = () => {
      const r = indicator.getBoundingClientRect();
      window.__samples.push([performance.now(), r.left, r.width]);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
if (args.click === 'js') {
  // 프레임에 맞춰지지 않은 클릭: 임의 시점의 태스크에서 click() 을 부른다
  await page.evaluate(i => new Promise(res => setTimeout(() => (document.querySelectorAll('.tab')[i].click(), res()), 7)), tabIndex);
} else {
  await page.mouse.click(await tabCenter(tabIndex), 24);
}
await page.waitForTimeout(1200);
await cdp.send('Tracing.end');
await done;
const final = await finalState();
const jsFrames =
  args.sample === 'js'
    ? await page.evaluate(() => window.__samples.map(([t, left, width]) => [+(t - window.__clickAt).toFixed(1), +left.toFixed(1), +width.toFixed(1)]).filter(([t]) => t > -20 && t < 700))
    : undefined;
if (args.trace) writeFileSync(args.trace, JSON.stringify({ traceEvents: events }));

const click = events.find(e => e.name === 'EventDispatch' && e.args?.data?.type === 'click');
if (!click) throw new Error('click EventDispatch not found');
const t0 = click.ts;
const rel = ts => +((ts - t0) / 1000).toFixed(1);
const onMain = e => e.pid === click.pid && e.tid === click.tid;
const within = (e, a, b) => rel(e.ts) >= a && rel(e.ts) <= b;

// 메인 스레드를 50ms 넘게 잡은 작업
const long = events.find(e => onMain(e) && e.ph === 'X' && e.name === 'RunTask' && e.dur > 50000 && within(e, -5, 700));
const block = long ? { start: rel(long.ts), end: rel(long.ts + long.dur) } : null;

// 인디케이터의 전환. compositeFailed 가 0이 아니면 컴포지터에서 돌지 못한 것이다
const animations = [];
for (const e of events) {
  if (e.name !== 'Animation' || !within(e, -5, 900)) continue;
  const id = e.id2?.local ?? e.id;
  if (e.ph === 'b') animations.push({ id, property: e.args?.data?.displayName, compositeFailed: 0, unsupportedProperties: [] });
  const a = animations.find(a => a.id === id);
  if (a && e.args?.data?.compositeFailed) {
    a.compositeFailed = e.args.data.compositeFailed;
    a.unsupportedProperties = e.args.data.unsupportedProperties ?? [];
  }
}

// 클릭 작업 안에서 강제된 스타일 계산과 레이아웃, 그리고 그것을 일으킨 줄
const clickEnd = click.ts + click.dur;
const forced = events
  .filter(e => onMain(e) && e.ph === 'X' && (e.name === 'UpdateLayoutTree' || e.name === 'Layout') && e.ts >= click.ts && e.ts <= clickEnd)
  .map(e => {
    const top = (e.args?.beginData?.stackTrace ?? [])[0];
    return { name: e.name, ms: +(e.dur / 1000).toFixed(3), at: top ? `${top.url.split('/').slice(-2).join('/')}:${top.lineNumber}` : null };
  });

// 클릭 뒤 메인 스레드가 합성 스레드로 넘긴 첫 커밋
const firstCommit = events.filter(e => onMain(e) && e.name === 'Commit' && e.ph === 'X' && e.ts >= click.ts).sort((a, b) => a.ts - b.ts)[0];

const count = name => events.filter(e => onMain(e) && e.name === name && e.ph === 'X' && within(e, 0, 700)).length;

// 화면에 실제로 나간 프레임에서 인디케이터와 선택된 라벨의 위치를 읽는다
const shots = events
  .filter(e => e.name === 'Screenshot' && within(e, -50, 700))
  .map(e => ({ t: rel(e.ts), data: e.args?.snapshot ?? e.args?.dataUri }))
  .filter(s => s.data)
  .sort((a, b) => a.t - b.t);
const reader = await context.newPage();
const frames = [];
for (const s of shots) {
  const src = s.data.startsWith('data:') ? s.data : `data:image/jpeg;base64,${s.data}`;
  const r = await reader.evaluate(
    async ({ src, cssWidth }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const scale = img.width / cssWidth;
      const darkRun = cssY => {
        const d = g.getImageData(0, Math.round(cssY * scale), img.width, 1).data;
        let first = -1;
        let last = -1;
        for (let x = 0; x < img.width; x++) {
          if (0.299 * d[x * 4] + 0.587 * d[x * 4 + 1] + 0.114 * d[x * 4 + 2] < 110) {
            if (first < 0) first = x;
            last = x;
          }
        }
        return first < 0 ? null : [+(first / scale).toFixed(1), +((last - first + 1) / scale).toFixed(1)];
      };
      // 인디케이터는 탭 바(48px)의 맨 아래 2px, 선택된 라벨(#111)은 세로 가운데에 있다
      return { indicator: darkRun(46.5), label: darkRun(24) };
    },
    { src, cssWidth: VIEW.width },
  );
  frames.push({ t: s.t, left: r.indicator?.[0] ?? null, width: r.indicator?.[1] ?? null, label: r.label?.[0] ?? null });
}

// 인디케이터가 새 탭 아래에 도착한 첫 프레임. 스크롤 중에도 판정할 수 있게 선택된 라벨과의 거리로 본다.
// 스크린샷 픽셀에서 읽은 값이라 최종 값과 위치 2px, 너비 1.5px 안이면 도착으로 센다
const last = frames.at(-1);
const settled = f => f.left !== null && f.label !== null && Math.abs(f.left - f.label - (last.left - last.label)) <= 2 && Math.abs(f.width - last.width) <= 1.5;
const arrived = frames.find((f, i) => settled(f) && frames.slice(i).every(settled));
const inBlock = block ? frames.filter(f => f.t > block.start + 5 && f.t < block.end) : [];

console.log(
  JSON.stringify({
    variant,
    tab: tabIndex,
    query: args.query ?? '',
    click: args.click ?? 'mouse',
    browser: browser.version(),
    block,
    animations: animations.map(({ property, compositeFailed, unsupportedProperties }) => ({ property, compositeFailed, unsupportedProperties })),
    framesInBlock: inBlock.length,
    arrivedMs: arrived?.t ?? null,
    final,
    forced,
    layouts: count('Layout'),
    firstCommitMs: firstCommit ? rel(firstCommit.ts) : null,
    jsFrames,
    frames: frames.map(f => [f.t, f.left, f.width, f.label]),
  }),
);
await browser.close();
