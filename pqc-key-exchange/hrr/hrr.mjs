// Measure TLS handshake time with and without HelloRetryRequest against one host.
// A: key share for X25519MLKEM768 first (server can pick it directly)
// B: key share for X25519 only; a server that prefers the hybrid answers with HRR
// A and B alternate on every run so network drift affects both equally.
import tls from 'node:tls'

const host = process.argv[2] ?? 'yceffort.kr'
const runs = Number(process.argv[3] ?? 20)
const configs = { A_hybrid_first: 'X25519MLKEM768:X25519', B_x25519_first: 'X25519:X25519MLKEM768' }

function once(ecdhCurve) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now()
    let tcp
    const s = tls.connect({ host, port: 443, servername: host, ecdhCurve })
    s.once('connect', () => { tcp = performance.now() - t0 })
    s.once('secureConnect', () => {
      const tlsMs = performance.now() - t0 - tcp
      const key = s.getEphemeralKeyInfo()
      s.destroy()
      resolve({ tcp, tlsMs, key: key?.name ?? JSON.stringify(key) })
    })
    s.once('error', reject)
  })
}

const median = (a) => {
  const s = [...a].sort((x, y) => x - y)
  const m = s.length / 2
  return s.length % 2 ? s[Math.floor(m)] : (s[m - 1] + s[m]) / 2
}

const rows = Object.fromEntries(Object.keys(configs).map((k) => [k, []]))
for (let i = 0; i < runs; i++) {
  const order = i % 2 ? Object.keys(configs).reverse() : Object.keys(configs)
  for (const name of order) rows[name].push(await once(configs[name]))
}

console.log(`node ${process.version} openssl ${process.versions.openssl} host=${host} runs=${runs} (A/B alternating)`)
for (const [name, curve] of Object.entries(configs)) {
  const r = rows[name]
  console.log(name, curve,
    'tcp_median=' + median(r.map((x) => x.tcp)).toFixed(1) + 'ms',
    'tls_median=' + median(r.map((x) => x.tlsMs)).toFixed(1) + 'ms',
    'key=' + [...new Set(r.map((x) => x.key))].join(','))
  console.log('  tls_ms', r.map((x) => x.tlsMs.toFixed(1)).join(' '))
  console.log('  tcp_ms', r.map((x) => x.tcp.toFixed(1)).join(' '))
}
