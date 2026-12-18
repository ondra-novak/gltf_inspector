// Smoke test: open dist/index.html from file:// in headless Chrome and drive the UI through CDP.
// Usage: node scripts/smoke.mjs [screenshot.png]
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const shot = process.argv[2]
const dist = resolve('dist/index.html')
const gltf = resolve('samples/triangle.gltf')
const bin = resolve('samples/triangle.bin')
const port = 9300 + Math.floor(Math.random() * 500)
const chrome = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'smoke-'))}`, '--no-sandbox', '--window-size=1300,800', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let ws, id = 0
const pending = new Map()
const problems = []

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      const page = list.find((t) => t.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {}
    await sleep(200)
  }
  throw new Error('Chrome did not start')
}
const send = (method, params = {}) => new Promise((res, rej) => {
  const n = ++id
  pending.set(n, { res, rej })
  ws.send(JSON.stringify({ id: n, method, params }))
})
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error('eval failed: ' + expr + '\n' + JSON.stringify(r.exceptionDetails.exception?.description))
  return r.result.value
}
async function waitFor(expr, label) {
  for (let i = 0; i < 50; i++) { if (await ev(expr)) return; await sleep(100) }
  throw new Error('Timed out waiting for: ' + label + ' | h2=' + (await ev("document.querySelector('.detail h2')?.textContent")))
}
async function setFile(which, file) {
  const doc = await send('DOM.getDocument')
  const { nodeIds } = await send('DOM.querySelectorAll', { nodeId: doc.root.nodeId, selector: 'input[type=file]' })
  await send('DOM.setFileInputFiles', { files: [file], nodeId: which === 'last' ? nodeIds[nodeIds.length - 1] : nodeIds[0] })
}
const clickText = (sel, text) => ev(`(() => { const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.includes(${JSON.stringify(text)})); if(!e) return false; e.click(); return true })()`)
const text = () => ev('document.body.innerText')
const check = (cond, msg) => { if (!cond) throw new Error('CHECK FAILED: ' + msg); console.log('ok  -', msg) }

try {
  ws = new WebSocket(await connect())
  await new Promise((r) => (ws.onopen = r))
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result) }
    else if (d.method === 'Runtime.exceptionThrown') problems.push('exception: ' + JSON.stringify(d.params.exceptionDetails.exception?.description))
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') problems.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' '))
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') problems.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url ?? ''))
  }
  await send('Runtime.enable'); await send('Log.enable'); await send('DOM.enable'); await send('Page.enable')
  await send('Page.navigate', { url: pathToFileURL(dist).href })
  await waitFor(`!!document.querySelector('input[type=file]')`, 'app mounted from file://')
  check(true, 'app mounts from file://')

  await setFile('first', gltf)
  await waitFor(`document.body.innerText.includes('Scene 0')`, 'scene tree')
  let t = await text()
  check(t.includes('Armature') && t.includes('Orphan nodes') && t.includes('Lonely'), 'tree shows hierarchy and orphan node')
  await clickText('.row', 'Armature')
  await waitFor(`document.body.innerText.includes('blender_id')`, 'metadata shown')
  check((await text()).includes('Armature.001'), 'node extras visible in detail')

  // expand Armature, open the child, follow the mesh link, check Used by
  await clickText('.tw', '▸')
  await waitFor(`document.body.innerText.includes('Triangle (1)')`, 'child visible after expand')
  await clickText('.row', 'Triangle')
  await clickText('a.ref', 'meshes[0]')
  await waitFor(`document.querySelector('.detail h2')?.textContent.startsWith('meshes[0]')`, 'navigated to mesh via link')
  t = await text()
  check(/used by/i.test(t) && t.includes('nodes[1]'), 'mesh shows Used by nodes[1]')
  await clickText('.detail .nav button', '◀')
  await waitFor(`document.querySelector('.detail h2')?.textContent.startsWith('nodes[1]')`, 'back works')
  check(true, 'back button returns to node')

  // accessor data needs BIN
  await clickText('.tabs button', 'accessors')
  await clickText('.row', 'VEC3')
  await clickText('.ap button', 'Show data')
  await waitFor(`document.body.innerText.includes('must be loaded')`, 'BIN prompt')
  check(true, 'accessor data asks for the BIN file')
  await setFile('last', bin)
  await waitFor(`document.querySelector('.at table')`, 'table after BIN')
  t = await ev(`document.querySelector('.at table').innerText`)
  check(t.includes('1') && /0\s+0\s+0/.test(t.replace(/\t/g, ' ')), 'accessor table shows decoded rows')

  // search
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}))`)
  await waitFor(`!!document.querySelector('.pal input')`, 'palette opens on Ctrl+K')
  await ev(`(() => { const i=document.querySelector('.pal input'); i.value='armature'; i.dispatchEvent(new Event('input')) })()`)
  await waitFor(`document.querySelectorAll('.pal li:not(.none)').length > 0`, 'search results')
  await ev(`document.querySelector('.pal input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))`)
  await waitFor(`document.querySelector('.detail h2')?.textContent.startsWith('nodes[0]')`, 'search jumps to node')
  check(true, 'search finds and opens Armature')

  if (shot) { const { data } = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(shot, Buffer.from(data, 'base64')); console.log('screenshot ->', shot) }
  check(problems.length === 0, 'no console errors / exceptions' + (problems.length ? ': ' + problems.join(' | ') : ''))
  console.log('SMOKE PASSED')
} catch (e) {
  console.error(String(e.message ?? e)); if (problems.length) console.error('problems:', problems)
  process.exitCode = 1
} finally {
  try { ws?.close() } catch {}
  chrome.kill()
}
