// 인디케이터와 탭 바에 속성을 하나씩 걸어 보고 합성 레이어가 생기는지, 이유가 무엇인지 JSON 줄로 낸다.
// usage: node layers.mjs
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const context = await browser.newContext({ viewport: { width: 430, height: 480 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto(`${pathToFileURL(path.join(import.meta.dirname, 'index.html')).href}?v=left-width`);
await page.waitForTimeout(1500);
const cdp = await context.newCDPSession(page);
await cdp.send('DOM.enable');
let layers = [];
cdp.on('LayerTree.layerTreeDidChange', e => {
  if (e.layers) layers = e.layers;
});
await cdp.send('LayerTree.enable');

const nodeName = async backendNodeId => {
  const { node } = await cdp.send('DOM.describeNode', { backendNodeId });
  const attrs = node.attributes ?? [];
  const cls = attrs.indexOf('class');
  return node.nodeName.toLowerCase() + (cls >= 0 ? `.${attrs[cls + 1]}` : '');
};

const probe = async (label, target, css) => {
  await page.evaluate(
    ({ target, css }) => {
      // 조사하는 속성만 남기려고 앞에서 건 것을 지운다
      document.querySelector('.indicator').style.cssText = 'width: 31px; left: 24px;';
      document.querySelector('.bar').style.cssText = '';
      if (target) document.querySelector(target).style.cssText += css;
    },
    { target, css },
  );
  await page.waitForTimeout(500);
  const found = { indicator: null, bar: [] };
  for (const l of layers) {
    if (!l.backendNodeId) continue;
    const name = await nodeName(l.backendNodeId);
    const { compositingReasonIds } = await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId });
    if (name === 'span.indicator') found.indicator = compositingReasonIds;
    if (name === 'div.bar') found.bar.push(compositingReasonIds);
  }
  console.log(JSON.stringify({ probe: label, browser: browser.version(), layers: layers.length, ...found }));
};

await probe('없음');
await probe('indicator will-change: width, left', '.indicator', 'will-change: width, left');
await probe('indicator will-change: width', '.indicator', 'will-change: width');
await probe('indicator will-change: left', '.indicator', 'will-change: left');
await probe('indicator will-change: transform', '.indicator', 'will-change: transform');
await probe('indicator transform: translate3d(0, 0, 0)', '.indicator', 'transform: translate3d(0, 0, 0)');
await probe('indicator transform: translateX(0)', '.indicator', 'transform: translateX(0)');

// 수정본이 가만히 있을 때 인디케이터가 레이어를 갖는지. 변형마다 새 페이지에서 본다
for (const variant of ['transform', 'transform-will-change']) {
  const p = await context.newPage();
  await p.goto(`${pathToFileURL(path.join(import.meta.dirname, 'index.html')).href}?v=${variant}`);
  await p.waitForTimeout(1500);
  const c = await context.newCDPSession(p);
  await c.send('DOM.enable');
  let found = [];
  c.on('LayerTree.layerTreeDidChange', e => {
    if (e.layers) found = e.layers;
  });
  await c.send('LayerTree.enable');
  // 레이어 목록은 바뀔 때만 통지되므로, 임시 레이어를 하나 만들었다 지워서 현재 상태를 받는다
  await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<i id="poke" style="will-change: opacity"></i>'));
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('poke').remove());
  await p.waitForTimeout(500);
  let indicator = null;
  for (const l of found) {
    if (!l.backendNodeId) continue;
    const { node } = await c.send('DOM.describeNode', { backendNodeId: l.backendNodeId });
    if ((node.attributes ?? []).includes('indicator')) {
      indicator = (await c.send('LayerTree.compositingReasons', { layerId: l.layerId })).compositingReasonIds;
    }
  }
  console.log(JSON.stringify({ probe: `${variant} at rest`, browser: browser.version(), layers: found.length, indicator, bar: [] }));
  await p.close();
}

await browser.close();
