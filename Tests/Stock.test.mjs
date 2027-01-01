import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

test('Stock consent, explicit confirmation, shortcut order, lock and disconnect',async()=>{
  const calls=[],commands={},renderers={},state={prefs:{watch:[],order:["markets"]}}
  let listing='',nextFrame
  const dialog={open:false,addEventListener(){}}
  const host={getBoundingClientRect:()=>({top:50,left:100,bottom:430,right:500})}
  const modal=screen=>{dialog.open=true;state.screen=screen}
  const closeDialog=()=>{dialog.open=false;state.screen=''}
  class Observer{observe(){}}
  const context={
    commands,renderers,state,dialog,modal,closeDialog,grid:{},document:{hidden:false},
    thread:{hidden:true},window:{addEventListener(){}},ResizeObserver:Observer,MutationObserver:Observer,
    icon:()=>"",opt:()=>"",btn:(id,label)=>label,circle:()=>'',actions:(...labels)=>labels.join(' '),esc:s=>s,
    shown:()=>[null,null,'markets'],render(){},$:()=>host,$$:()=>[],
    requestAnimationFrame:fn=>{nextFrame=fn;return 1},cancelAnimationFrame(){},
    innerWidth:800,innerHeight:600,setTimeout,clearTimeout,quiet:()=>false,moving:false,drag:null,suspended:false,
    savePrefs:async patch=>Object.assign(state.prefs,patch),
    api:async(_,data)=>{calls.push(data);return {key:listing}}
  }
  runInNewContext(readFileSync('Resources/Web/stock.js','utf8')+'\ninstallStocks()',context)
  const sync=()=>{renderers.markets.sync();nextFrame()}
  await commands['finance-add']()
  assert.equal(state.screen,'finance-consent')
  sync()
  assert.ok(!calls.some(c=>c.operation==='show'))
  await commands['finance-allow']('')
  sync()
  assert.equal(calls.at(-1).operation,'show')
  assert.equal(calls.at(-1).key,'')
  await assert.rejects(commands['finance-save'](),/Select a listing/)
  for(const key of ['T:ONE','T:TWO','BRK.B:ONE','LONGCODE:THREE']){
    listing=key
    await commands['finance-save']()
    assert.equal(state.screen,'finance-confirm')
    assert.ok(!state.prefs.watch.includes(key))
    await commands['finance-confirm'](key)
  }
  assert.equal(state.prefs.watch.length,4)
  listing='OTHER:ONE'
  await commands['finance-save']()
  await commands['finance-confirm'](listing)
  const slots=()=>Array.from(context.stockShortcuts(state.prefs))
  assert.deepEqual(slots(),['T:ONE','T:TWO','BRK.B:ONE','LONGCODE:THREE'])
  await context.setStockSlot(0,'OTHER:ONE')
  assert.deepEqual(slots(),['OTHER:ONE','T:TWO','BRK.B:ONE','LONGCODE:THREE'])
  await context.setStockSlot(1,'OTHER:ONE')
  assert.deepEqual(slots(),['T:TWO','OTHER:ONE','BRK.B:ONE','LONGCODE:THREE'])
  await commands['stock-auto']()
  assert.deepEqual(slots(),['T:ONE','T:TWO','BRK.B:ONE','LONGCODE:THREE'])
  await context.setStockSlot(0,'OTHER:ONE')
  closeDialog()
  assert.equal(slots()[0],'OTHER:ONE')
  state.prefs.stockZoom=65
  state.prefs.expandedZoom=105
  sync()
  assert.equal(calls.at(-1).key,'OTHER:ONE')
  assert.equal(calls.at(-1).zoom,65)
  const markup=renderers.markets(true)
  assert.match(markup,/financeIcons/)
  assert.match(markup,/financeFooter/)
  assert.ok(!markup.includes('www.google.com'))
  for(const phase of ['moving','drag']){
    const before=calls.length
    context[phase]=phase==='drag'?{active:true}:true
    host.getBoundingClientRect=()=>({top:65,left:phase==='drag'?90:110,bottom:275,right:320})
    sync()
    assert.equal(calls.length,before)
    context[phase]=false
  }
  const capture=renderers.markets.freeze()
  assert.equal(renderers.markets.freeze(),capture)
  await capture
  assert.equal(calls.filter(c=>c.operation==='snapshot').length,1)
  renderers.markets.attach()
  assert.equal(calls.at(-1).operation,'hide')
  commands['finance-expand']()
  sync()
  assert.equal(calls.at(-1).zoom,105)
  closeDialog()
  sync()
  const count=calls.length
  renderers.markets.pause()
  sync()
  assert.equal(calls.length,count+1)
  await commands['finance-remove']('OTHER:ONE')
  assert.equal(state.prefs.selectedMarket,'T:ONE')
  await commands['finance-off']()
  sync()
  assert.equal(calls.at(-1).operation,'close')
  assert.equal(state.prefs.financeConsent,false)
})
