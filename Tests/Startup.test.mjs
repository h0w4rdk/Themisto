import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = name => readFileSync(new URL('../Resources/' + name, import.meta.url), 'utf8')
const html = source('Web/index.html')
const start = source('Web/start.js')

function launch(protocol, bridge) {
  const els = {}
  const scripts = []
  const timers = new Set()
  let reloads = 0
  const location = {protocol, reload() { reloads++ }}
  const window = {location, webkit: {messageHandlers: {themisto:bridge}}}
  const document = {
    querySelector(selector) {
      const tag = html.split('<').find(t => t.split('>')[0].includes('id="' + selector.slice(1) + '"'))
      assert.ok(tag, 'Missing ' + selector)
      return els[selector] ??= {
        hidden: tag.split('>')[0].includes(' hidden'),
        addEventListener(name, callback) { this[name] = callback }
      }
    },
    head: {append(script) { scripts.push(script) }},
    createElement(tag) { assert.equal(tag,'script'); return {} }
  }
  vm.runInNewContext(start, {
    location, window, document,
    setTimeout(fn,ms) { assert.ok(ms > 0 && ms <= 12000); timers.add(fn); return fn },
    clearTimeout(fn) { timers.delete(fn) }
  })
  return {window, scripts, timers, el:document.querySelector, reloads:() => reloads}
}

test('Standalone files and network pages stay inert', async () => {
  for (const [protocol,bridge] of [['file:',null],['http:',{}],['https:',{}]]) {
    const page=launch(protocol,bridge)
    assert.equal(page.scripts.length,0)
    assert.equal(page.timers.size,0)
    const call=vm.runInNewContext(source('Web/core.js').replace(/^export /gm,'')+'\napi',{window:page.window})
    await assert.rejects(call('setup'),/Finder/)
  }
  assert.doesNotMatch(source('Info.plist'),/CFBundleURLTypes/)
  assert.match(html,/connect-src 'none'/)
})

test('The native window starts a classic script and connects without tab storage or fetch', async () => {
  const bridge = {postMessage: async ({action,data}) => action + ':' + data.test}
  const {window,scripts,timers,el} = launch('file:', bridge)
  assert.equal(scripts.length,1)
  assert.equal(scripts[0].src,'./themisto.js')
  assert.equal(scripts[0].type,undefined)
  const call = vm.runInNewContext(source('Web/core.js').replace(/^export /gm,'')+'\napi', {window})
  assert.equal(await call('setup',{test:123}), 'setup:123')
  window.themistoStartup.ready()
  assert.equal(timers.size,0)
  assert.equal(el('#startup').hidden,true)
})

test('Bundle failure shows retry',()=>{
  const {scripts,timers,el}=launch('file:',{})
  scripts[0].onerror()
  assert.equal(timers.size,0)
  assert.equal(el('#tryAgain').hidden,false)
  assert.match(el('#startupText').textContent,/couldn’t load/)
})

test('A stalled setup offers a retry in the app', () => {
  for (const protocol of ['file:']) {
    const {timers,el,reloads} = launch(protocol,{})
    assert.equal(timers.size,1)
    for (const expire of timers) expire()
    assert.equal(el('#tryAgain').hidden,false)
    assert.match(el('#startupText').textContent,/too long/)
    el('#tryAgain').click()
    assert.equal(reloads(),1)
  }
})
