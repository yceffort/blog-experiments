// 글꼴 크기나 화면 폭이 바뀐 뒤 인디케이터가 선택된 탭과 얼마나 어긋나는지 JSON 줄로 낸다.
// usage: node resize.mjs <variant>...
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = async (variant, viewport) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  // ResizeObserver 콜백이 불린 횟수를 센다
  await context.addInitScript(() => {
    window.__roCallbacks = 0;
    const Native = window.ResizeObserver;
    window.ResizeObserver = class extends Native {
      constructor(callback) {
        super((entries, observer) => {
          window.__roCallbacks++;
          callback(entries, observer);
        });
      }
    };
  });
  const p = await context.newPage();
  await p.goto(`${pathToFileURL(path.join(import.meta.dirname, 'index.html')).href}?v=${variant}`);
  await p.waitForTimeout(1500);
  return p;
};
// 인디케이터에서 선택된 탭을 뺀 값. 둘 다 0에 가까우면 맞는 것이다
const gap = (p, i) =>
  p.evaluate(i => {
    const a = document.querySelector('.indicator').getBoundingClientRect();
    const b = document.querySelectorAll('.tab')[i].getBoundingClientRect();
    return { left: +(a.left - b.left).toFixed(1), width: +(a.width - b.width).toFixed(1) };
  }, i);
const click = async (p, i) => {
  const x = await p.evaluate(i => {
    const b = document.querySelectorAll('.tab')[i].getBoundingClientRect();
    return b.left + b.width / 2;
  }, i);
  await p.mouse.click(x, 24);
  await p.waitForTimeout(1200);
};

for (const variant of process.argv.slice(2)) {
  // 글꼴 크기: 탭 1을 누르고, 라벨을 18px에서 24px로 키우고, 탭 2를 누른다
  const font = await page(variant, { width: 430, height: 480 });
  const callbacks = () => font.evaluate(() => window.__roCallbacks);
  const roCallbacks = { afterLoad: await callbacks() };
  await click(font, 1);
  roCallbacks.afterClick = await callbacks();
  const before = await gap(font, 1);
  await font.addStyleTag({ content: '.label { font-size: 24px !important; }' });
  await font.waitForTimeout(600);
  roCallbacks.afterFontChange = await callbacks();
  const afterFont = await gap(font, 1);
  await click(font, 2);
  const afterNextClick = await gap(font, 2);
  console.log(JSON.stringify({ variant, change: 'font 18px to 24px', browser: browser.version(), before, afterChange: afterFont, afterNextClick, roCallbacks }));
  await font.context().close();

  // 회전: 세로(390x844)에서 탭 4를 누르고 가로(844x390)로 돌린다
  const rotate = await page(variant, { width: 390, height: 844 });
  await click(rotate, 4);
  const portrait = await gap(rotate, 4);
  await rotate.setViewportSize({ width: 844, height: 390 });
  await rotate.waitForTimeout(800);
  const landscape = await gap(rotate, 4);
  console.log(JSON.stringify({ variant, change: 'rotate 390x844 to 844x390', browser: browser.version(), before: portrait, afterChange: landscape }));
  await rotate.context().close();
}
await browser.close();
