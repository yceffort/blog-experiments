// client -> segmenter(:8443, splits writes at 1460 bytes like a real MSS)
//        -> naive SNI proxy(:9443, inspects only the first read)
//        -> openssl s_server(:4433)
// The naive proxy is the bug class where a middlebox assumes the whole ClientHello arrives in one read.
import net from 'node:net'

const MSS = 1460

net.createServer((client) => {
  client.setNoDelay(true)
  const up = net.connect(9443, '127.0.0.1')
  up.setNoDelay(true)
  let queue = Promise.resolve()
  client.on('data', (buf) => {
    for (let i = 0; i < buf.length; i += MSS) {
      const part = buf.subarray(i, i + MSS)
      queue = queue.then(() => new Promise((r) => { up.write(part); setTimeout(r, 20) }))
    }
  })
  up.on('data', (b) => client.write(b))
  const end = () => { client.destroy(); up.destroy() }
  client.on('close', end); up.on('close', end); client.on('error', end); up.on('error', end)
}).listen(8443)

net.createServer((client) => {
  client.once('data', (first) => {
    const recordLen = first.readUInt16BE(3)
    if (first.length < 5 + recordLen) {
      console.log(`[proxy] first read ${first.length}B < ClientHello record ${5 + recordLen}B -> cannot find SNI, reset`)
      client.resetAndDestroy()
      return
    }
    console.log(`[proxy] first read ${first.length}B holds whole ClientHello -> forward`)
    const up = net.connect(4433, '127.0.0.1', () => { up.write(first); client.pipe(up); up.pipe(client) })
    const end = () => { client.destroy(); up.destroy() }
    client.on('error', end); up.on('error', end); up.on('close', end)
  })
}).listen(9443)

console.log('listening 8443 -> 9443 -> 4433')
