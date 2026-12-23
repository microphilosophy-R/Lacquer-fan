// Generates default app icons directly from the studio's real WebGL2 marbling
// and Canvas 2D fan renderer via headless Chromium. Zero external dependencies.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createConnection, createServer as createNetServer } from 'node:net'
import { once } from 'node:events'
import { extname, join, resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
}

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  const local = process.env.LOCALAPPDATA
  if (local) {
    const pwDir = join(local, 'ms-playwright')
    if (existsSync(pwDir)) {
      const dirs = readdirSync(pwDir).filter(d => d.startsWith('chromium-')).sort().reverse()
      for (const d of dirs) {
        const exe = join(pwDir, d, 'chrome-win64', 'chrome.exe')
        if (existsSync(exe)) return exe
      }
    }
  }
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ]
  for (const c of candidates) {
    if (existsSync(c)) return c
  }
  throw new Error('Could not find Chromium/Chrome. Set CHROME_PATH and retry.')
}

function freePort() {
  return new Promise((resolvePort, reject) => {
    const srv = createNetServer()
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      srv.close(() => resolvePort(addr.port))
    })
    srv.on('error', reject)
  })
}

async function waitForPort(port, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((ok, fail) => {
        const sock = createConnection({ host: '127.0.0.1', port })
        sock.once('connect', () => { sock.destroy(); ok() })
        sock.once('error', fail)
      })
      return
    } catch {
      await new Promise(r => setTimeout(r, 150))
    }
  }
  throw new Error(`Timed out waiting for port ${port}`)
}

// Minimal CRC32 + PNG encoder for strict opaque RGB (colorType = 2) PNG output.
const CRC_TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  CRC_TABLE[i] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}
function encodeRgbPng(width, height, rgb) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.writeUInt8(8, 8) // bit depth
  ihdr.writeUInt8(2, 9) // color type 2: RGB (opaque, no alpha)
  ihdr.writeUInt8(0, 10) // compression
  ihdr.writeUInt8(0, 11) // filter
  ihdr.writeUInt8(0, 12) // interlace

  const stride = width * 3
  const raw = Buffer.alloc(height * (stride + 1))
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0 // filter: none
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const idat = deflateSync(raw, { level: 9 })
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))])
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.seq = 0
    this.pending = new Map()
    this.ready = once(this.ws, 'open')
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id) {
        const entry = this.pending.get(msg.id)
        if (entry) {
          this.pending.delete(msg.id)
          if (msg.error) entry.reject(new Error(JSON.stringify(msg.error)))
          else entry.resolve(msg.result)
        }
      }
    })
  }
  async send(method, params = {}, sessionId) {
    await this.ready
    const id = ++this.seq
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params }
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej })
      this.ws.send(JSON.stringify(payload))
    })
  }
  async eval(sessionId, expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`)
    }
    return res.result?.value
  }
  close() {
    this.ws.close()
  }
}

const distDir = resolve('dist')
if (!existsSync(join(distDir, 'index.html'))) {
  throw new Error('dist/index.html missing. Run npm run build first.')
}

const httpServer = createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0]
  const filePath = join(distDir, reqPath === '/' ? 'index.html' : reqPath.replace(/^\//, ''))
  if (!existsSync(filePath)) {
    // Allow missing /app-icon.png during bootstrap before first icon generation.
    res.writeHead(404)
    res.end('Not Found')
    return
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' })
  res.end(readFileSync(filePath))
})

let chrome
try {
  await new Promise(ok => httpServer.listen(0, '127.0.0.1', ok))
  const httpPort = httpServer.address().port
  const cdpPort = await freePort()
  const chromePath = findChrome()

  chrome = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu-sandbox',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=swiftshader-webgl',
    '--enable-unsafe-swiftshader',
    'about:blank'
  ], { stdio: 'ignore', windowsHide: true })

  await waitForPort(cdpPort)
  const ver = await fetch(`http://127.0.0.1:${cdpPort}/json/version`).then(r => r.json())
  const cdp = new CDP(ver.webSocketDebuggerUrl)
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
  await cdp.send('Page.enable', {}, sessionId)
  await cdp.send('Runtime.enable', {}, sessionId)
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/` }, sessionId)

  let ready = false
  for (let i = 0; i < 60; i++) {
    ready = await cdp.eval(sessionId, 'typeof window.__prepareDefaultIconFan === "function"').catch(() => false)
    if (ready) break
    await new Promise(r => setTimeout(r, 150))
  }
  if (!ready) throw new Error('Studio icon capture hook did not initialize')

  await cdp.eval(sessionId, 'window.__prepareDefaultIconFan()')

  mkdirSync('pwa', { recursive: true })
  mkdirSync('public', { recursive: true })
  mkdirSync('android/app/src/main/res/drawable-nodpi', { recursive: true })

  for (const size of [512, 192, 180]) {
    const b64Rgb = await cdp.eval(sessionId, `(() => {
      const dataUrl = window.__captureStudioIcon(${size}, false, 0.78);
      return new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = ${size}; c.height = ${size};
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          const rgba = ctx.getImageData(0, 0, ${size}, ${size}).data;
          const rgb = new Uint8Array(${size} * ${size} * 3);
          for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
            rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2];
          }
          let bin = '';
          const chunk = 0x8000;
          for (let k = 0; k < rgb.length; k += chunk) {
            bin += String.fromCharCode(...rgb.subarray(k, k + chunk));
          }
          resolve(btoa(bin));
        };
        img.src = dataUrl;
      });
    })()`)
    const png = encodeRgbPng(size, size, Buffer.from(b64Rgb, 'base64'))
    const outPath = `pwa/icon-${size}.png`
    writeFileSync(outPath, png)
    console.log(`${outPath}: opaque RGB ${size}x${size}, colorType=2, ${png.length} bytes`)
  }

  copyFileSync('pwa/icon-192.png', 'public/app-icon.png')
  console.log('public/app-icon.png: copied from pwa/icon-192.png')

  // Android adaptive icon foreground: transparent RGBA PNG inside the 66% safe circle.
  const fgDataUrl = await cdp.eval(sessionId, 'window.__captureStudioIcon(432, true, 0.62)')
  const fgBuf = Buffer.from(fgDataUrl.replace(/^data:image\/png;base64,/, ''), 'base64')
  const fgPath = 'android/app/src/main/res/drawable-nodpi/ic_launcher_fan.png'
  writeFileSync(fgPath, fgBuf)
  console.log(`${fgPath}: RGBA 432x432, colorType=${fgBuf.readUInt8(25)}, ${fgBuf.length} bytes`)

  cdp.close()
} finally {
  if (chrome) chrome.kill()
  httpServer.close()
}
