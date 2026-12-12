// 지금 위치에서 다시 출발하는 방식과 남은 기여를 더하는 방식(accumulate)의 위치 차이
// 앞 이동량 d1 에 대한 비율로 계산한다. 차이는 다음 이동량 d2 와 무관하다
import './easing.js';
const { cubicBezier } = globalThis;
const D = 900;
const ease = cubicBezier(0.2, 0, 0, 1);
const R = (s) => (s < 0 ? 1 : s >= D ? 0 : 1 - ease(s / D));
const ratio = (tau, t) => R(tau) * R(t - tau) - R(t); // (restart - accumulate) / d1

let worst = { r: 0 };
for (let tau = 1; tau < D; tau++) for (let t = tau; t <= tau + D; t++) {
  const r = ratio(tau, t);
  if (Math.abs(r) > Math.abs(worst.r)) worst = { r, tau, t };
}
console.log(`한 번 끼어들 때 최대 차이: 앞 이동량의 ${(Math.abs(worst.r) * 100).toFixed(1)}% (끼어든 시점 ${worst.tau}ms, 그 뒤 ${worst.t - worst.tau}ms)`);
for (const tau of [100, 150, 200, 300, 500]) {
  let m = { r: 0 };
  for (let t = tau; t <= tau + D; t++) { const r = ratio(tau, t); if (Math.abs(r) > Math.abs(m.r)) m = { r, t }; }
  console.log(`  ${tau}ms에 끼어들면 최대 ${(Math.abs(m.r) * 100).toFixed(1)}% (그 뒤 ${m.t - tau}ms)`);
}
