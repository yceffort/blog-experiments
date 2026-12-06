// Measure TLS handshake time with and without HelloRetryRequest against one host.
// A: key share for X25519MLKEM768 first (server can pick it directly)
// B: key share for X25519 only; a server that prefers the hybrid answers with HRR
import tls from 'node:tls'
import net from 'node:net'

const host = process.argv[2] ?? 'yceffort.kr'
const runs = Number(process.argv[3] ?? 20)
const configs = { A_hybrid_first: 'X25519MLKEM768:X25519', B_x25519_first: 'X25519:X25519MLKEM768' }

function once(ecdhCurve) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now()
    let tcp
    const s = tls.connect({ host, port: 443, servername: host, ecdhCurve, session: undefined })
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

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }

for (const [name, curve] of Object.entries(configs)) {
  const rows = []
  for (let i = 0; i < runs; i++) rows.push(await once(curve))
  console.log(name, curve,
    'tcp_median=' + median(rows.map(r => r.tcp)).toFixed(1) + 'ms',
    'tls_median=' + median(rows.map(r => r.tlsMs)).toFixed(1) + 'ms',
    'key=' + [...new Set(rows.map(r => r.key))].join(','))
}
