// Build only the installable edition here. The Android host and single-file
// packer both consume the separate, root-relative dist/ build.
import { createHash } from 'node:crypto'
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const dir = 'output/pages/'
const index = dir + 'index.html'
const html = readFileSync(index, 'utf8')
if (!html.includes('/Lacquer-fan/assets/') || !html.includes('</head>')) {
  throw Error('Expected the GitHub Pages build at /Lacquer-fan/. Run npm run build:pages.')
}
writeFileSync(index, html.replace('</head>', `  <link rel="manifest" href="./manifest.webmanifest" />
  <link rel="apple-touch-icon" sizes="180x180" href="./icon-180.png" />
  <meta name="apple-mobile-web-app-title" content="Lacquer Fan" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
</head>`), 'utf8')

for (const file of ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) {
  copyFileSync('pwa/' + file, dir + file)
}

// Derive the list after Vite fingerprints the bundle. Any asset change installs a new cache.
const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => relative(dir, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  .sort()

for (const required of ['index.html', 'seal.svg', 'app-icon.png', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) {
  if (!files.includes(required)) throw Error('Missing required offline file: ' + required)
}
if (!files.some(file => /^assets\/.*\.js$/.test(file)) || !files.some(file => /^assets\/.*\.css$/.test(file))) {
  throw Error('Expected fingerprinted JS and CSS assets in output/pages/assets/.')
}

const worker = readFileSync('pwa/sw.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const file of files) hash.update(file).update(readFileSync(dir + file))
const revision = hash.digest('hex').slice(0, 20)
writeFileSync(dir + 'sw.js',
  `const revision = "${revision}"\nconst files = ${JSON.stringify(files, null, 2)}\n` + worker, 'utf8')
console.log(`Offline edition ${revision} includes ${files.length} files`)
