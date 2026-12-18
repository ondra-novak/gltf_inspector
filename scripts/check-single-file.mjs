import { readFileSync, readdirSync } from 'node:fs'

const files = readdirSync('dist')
if (files.length !== 1 || files[0] !== 'index.html') {
  console.error('dist must contain only index.html, found:', files)
  process.exit(1)
}
const html = readFileSync('dist/index.html', 'utf8')
const bad = [/<script[^>]*\ssrc=/i, /<link[^>]*rel=["']?stylesheet/i, /<link[^>]*modulepreload/i]
for (const re of bad) {
  if (re.test(html)) { console.error('External resource found:', re); process.exit(1) }
}
console.log('dist/index.html is self-contained')
