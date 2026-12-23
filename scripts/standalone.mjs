// Pack the production build into a single self-contained HTML file runnable via file://
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const read = path => readFileSync('dist' + path, 'utf8')
const dataUrl = (path, mime) => 'data:' + mime + ';base64,' + readFileSync('dist' + path).toString('base64')

let html = read('/index.html')
  .replace(/<script [^>]*src="(\/assets\/[^"]+\.js)"[^>]*><\/script>/,
    (_, path) => '<script type="module">' + read(path).replaceAll('</script', '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]+href="(\/assets\/[^"]+\.css)"[^>]*>/,
    (_, path) => '<style>' + read(path) + '</style>')
  .replaceAll('/seal.svg', dataUrl('/seal.svg', 'image/svg+xml'))
  .replaceAll('/app-icon.png', dataUrl('/app-icon.png', 'image/png'))

if (html.includes('/assets/') || html.includes('/app-icon.png')) {
  throw Error('Unexpected root-relative asset reference left in standalone output. Check scripts/standalone.mjs.')
}

mkdirSync('output', { recursive: true })
writeFileSync('output/lacquer_fan.html', html, 'utf8')
console.log('Created output/lacquer_fan.html')
