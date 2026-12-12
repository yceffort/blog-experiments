import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const PAGE = pathToFileURL(new URL('./index.html', import.meta.url).pathname).href;
const LEADERS = ['main', 'raf', 'compositor'];
const FOLLOWERS = ['main', 'compositor'];
const REPS = 3;
const VIEWPORT = { width: 800, height: 100 };

mkdirSync('results/frames', { recursive: true });
mkdirSync('work', { recursive: true });

// 막대(검정)의 오른쪽 끝과 라벨(빨강)의 왼쪽 끝 사이 픽셀 수
// 라벨은 y 20~36, 막대는 y 24~64 에 있다. 막대 끝은 라벨이 없는 아래쪽 줄에서 찾아야
// 라벨이 막대 끝을 덮어도 읽을 수 있다
function gapOf(buf) {
  const { width, data } = PNG.sync.read(buf);
  const rgb = (x, y) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  let barRight = -1, labelLeft = Infinity;
  for (let y = 22; y < 34; y++) for (let x = 0; x < width; x++) {
    const [r, g, b] = rgb(x, y);
    if (r > 200 && g < 80 && b < 80) labelLeft = Math.min(labelLeft, x);
  }
  for (let y = 44; y < 62; y++) for (let x = 0; x < width; x++) {
    const [r, g, b] = rgb(x, y);
    if (r < 100 && g < 100 && b < 100) barRight = Math.max(barRight, x);
  }
  return labelLeft - barRight;
}

async function open(browser, leader, follower) {
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.goto(`${PAGE}?leader=${leader}&follower=${follower}`);
  await page.waitForFunction(() => window.__ready);
  await page.waitForTimeout(500);
  return page;
}

// 6번 폭을 바꾸는 동안 스타일 재계산 수, 라벨의 애니메이션 무효화 수, 합성 실패 사유
async function traceRun(browser, leader, follower) {
  const page = await open(browser, leader, follower);
  const path = `work/trace-${leader}-${follower}.json`;
  await browser.startTracing(page, {
    path,
    categories: ['devtools.timeline', 'blink.animations', 'disabled-by-default-devtools.timeline.invalidationTracking'],
  });
  for (let i = 0; i < 6; i++) {
    await page.evaluate((v) => __set(v), i % 2 ? 120 : 360);
    await page.waitForTimeout(1100);
  }
  await browser.stopTracing();
  await page.close();
  const events = JSON.parse(readFileSync(path, 'utf8')).traceEvents;
  rmSync(path);
  const recalcs = events.filter((e) => e.name === 'UpdateLayoutTree' && e.ph === 'X');
  const nodeOf = new Map();
  for (const e of events) if (e.name === 'Animation' && e.ph === 'b') nodeOf.set(`${e.pid}:${e.id2?.local ?? e.id}`, e.args.data.nodeName);
  const failed = { bar: new Set(), label: new Set() };
  for (const e of events) {
    if (e.name !== 'Animation' || e.ph !== 'n' || e.args?.data?.compositeFailed == null) continue;
    const node = nodeOf.get(`${e.pid}:${e.id2?.local ?? e.id}`) ?? '';
    if (node.includes("id='bar'")) failed.bar.add(e.args.data.compositeFailed);
    if (node.includes("id='label'")) failed.label.add(e.args.data.compositeFailed);
  }
  return {
    recalcs: recalcs.length,
    recalcMs: recalcs.reduce((s, e) => s + e.dur, 0) / 1000,
    labelInvalidations: events.filter((e) => e.name === 'StyleRecalcInvalidationTracking'
      && e.args?.data?.reason === 'Animation' && JSON.stringify(e.args).includes("id='label'")).length,
    barFailed: [...failed.bar].sort((a, b) => a - b),
    labelFailed: [...failed.label].sort((a, b) => a - b),
  };
}

// interrupt 는 CDP 로 애니메이션을 10배 느리게 돌려, 시작 프레임이 한 프레임 어긋나는 잡음을 줄인다
// 그래서 애니메이션 시간 150ms 는 실제 1500ms 다
const SLOW = 10;
const SCENARIOS = {
  steady: { run: () => __set(360), rate: 1 },
  jank: { run: () => { __set(360); setTimeout(() => __busy(400), 150); }, rate: 1 },
  interrupt: { run: () => { __set(360); setTimeout(() => __set(600), 1500); }, rate: SLOW },
};

// 스크린캐스트 프레임마다 간격을 재고, 멈춰 있을 때의 간격과의 차이를 본다
async function frameRun(browser, leader, follower, scenario) {
  const page = await open(browser, leader, follower);
  const rest = gapOf(await page.screenshot());
  const cdp = await page.context().newCDPSession(page);
  const { rate } = SCENARIOS[scenario];
  if (rate !== 1) {
    await cdp.send('Animation.enable');
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / rate });
  }
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ t: metadata.timestamp * 1000, gap: gapOf(Buffer.from(data, 'base64')) });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await page.waitForTimeout(200);
  const t0 = await page.evaluate(`(() => { const t = Date.now(); (${SCENARIOS[scenario].run})(); return t; })()`);
  await page.waitForTimeout(1800 * rate);
  await cdp.send('Page.stopScreencast');
  const end = gapOf(await page.screenshot());
  await page.close();
  // t 는 애니메이션 시간(ms)으로 환산한다
  const series = frames.filter((f) => f.t >= t0).map((f) => ({ t: Math.round((f.t - t0) / rate), dev: f.gap - rest }));
  const worst = series.reduce((a, f) => (Math.abs(f.dev) > Math.abs(a.dev) ? f : a), { t: 0, dev: 0 });
  return { rest, end, frames: series.length, maxDev: worst.dev, maxDevAt: worst.t, series };
}

const browser = await chromium.launch();
const raw = { chromium: browser.version(), runs: [] };
const combos = LEADERS.flatMap((leader) => FOLLOWERS.map((follower) => [leader, follower]));
for (let rep = 0; rep < REPS; rep++) {
  // 두 번째 반복은 조건 순서를 뒤집는다
  const order = rep === 1 ? [...combos].reverse() : combos;
  for (const [leader, follower] of order) {
    const run = { rep, leader, follower, trace: await traceRun(browser, leader, follower) };
    for (const scenario of Object.keys(SCENARIOS)) {
      const { series, ...rest } = await frameRun(browser, leader, follower, scenario);
      run[scenario] = rest;
      writeFileSync(`results/frames/${scenario}-${leader}-${follower}-${rep}.json`, JSON.stringify(series));
    }
    raw.runs.push(run);
    console.error(`rep ${rep} ${leader}/${follower} recalcs ${run.trace.recalcs} label ${run.trace.labelInvalidations} steady ${run.steady.maxDev} jank ${run.jank.maxDev} interrupt ${run.interrupt.maxDev}`);
  }
}
await browser.close();
writeFileSync('results/raw.json', JSON.stringify(raw, null, 1));
