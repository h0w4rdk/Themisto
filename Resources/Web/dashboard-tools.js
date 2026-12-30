// Native services are requested only through the dashboard's restricted bridge.
const placementName=value=>({menu:'Menu bar',dock:'Dock',both:'Dock and menu bar'})[value]||'Menu bar'
const playerName=key=>key==='music'?'Apple Music':'Spotify'
function appOptions(){
  const place=state.status.placement||'menu'
  modal('app-options','App and clock',`<label>Show Themisto in<select data-change="placement">
    ${['menu','dock','both'].map(v=>opt(v,placementName(v),place===v)).join('')}</select></label>
    <p class="hint">Reopen the dashboard from the Dock icon or the menu bar star.</p>
    <div class="group">${toggle('seconds','Show seconds',state.prefs.seconds)}</div>`,'settings')
}

// On recent Macs, use native NSSwitch controls. Preserve the labelled WebKit
// switch as the form field and fallback when clipped, scrolling or unavailable.
let nativeSwitches=false,switchesShown=false,switchFrame=0,switchRequest=0
function queueSwitches(){
  if(!nativeSwitches||switchFrame||suspended)return
  switchFrame=requestAnimationFrame(()=>{
    switchFrame=0
    run(syncSwitches)
  })
}
async function syncSwitches(){
  const screen=screenVersion,request=++switchRequest
  if(!dialog.open&&!switchesShown)return
  const inputs=dialog.open?$$('input[switch]',dialog):[]
  const rows=[]
  for(const [id,input] of inputs.entries()){
    const b=input.getBoundingClientRect()
    const x=b.left+b.width/2,y=b.top+b.height/2
    if(b.width&&b.height&&[b.top+1,b.bottom-1].every(py=>document.elementFromPoint(x,py)===input)){
      rows.push({id,x,y,checked:input.checked,disabled:input.disabled})
    }
  }
  const dark=root.dataset.sky==='night'||matchMedia('(prefers-color-scheme:dark)').matches
  switchesShown=!!rows.length
  const result=await api('switches',{screen,rows,dark})
  if(request!==switchRequest||screen!==screenVersion)return
  const visible=new Set(rows.map(r=>r.id))
  inputs.forEach((input,i)=>input.classList.toggle('nativeSwitch',result.native&&visible.has(i)))
}
window.themistoSwitch=(screen,id,checked)=>{
  if(suspended||!dialog.open||screen!==screenVersion)return
  const input=$$('input[switch]',dialog)[id]
  if(input&&!input.disabled&&input.checked!==checked)input.click()
  queueSwitches()
}
function installSwitches(){
  if(!('switch' in document.createElement('input')))root.classList.add('switchFallback')
  if(!nativeSwitches)return
  new MutationObserver(queueSwitches).observe(dialog,{subtree:true,childList:true,attributes:true,attributeFilter:['open','disabled','hidden']})
  new ResizeObserver(queueSwitches).observe(dialog)
  dialog.addEventListener('change',queueSwitches)
  dialog.addEventListener('toggle',queueSwitches)
  dialog.addEventListener('scroll',queueSwitches,true)
  dialog.addEventListener('click',()=>requestAnimationFrame(queueSwitches))
  window.addEventListener('resize',queueSwitches)
}

let clocks={},clockAnchor=0,lastTab='timer',clockBusy=false
let timerValues=['00','05','00'],levels={},adjusting=false
function syncClocks(snapshot){
  clocks=snapshot||{}
  clockAnchor=performance.now()
  paintClocks()
}
function toolReading(key){
  const item=clocks[key]||{}
  const delta=item.running?Math.max(0,performance.now()-clockAnchor):0
  return Math.max(0,(item.ms||0)+(key==='timer'?-delta:delta))
}
function paintClocks(){
  if(suspended||!state.ready)return
  const remaining=toolReading('timer'),badge=$('#timerBadge')
  badge.hidden=!remaining
  if(remaining&&badge.textContent!==toolTime(remaining))badge.textContent=toolTime(remaining)
  $('#timerEnd').hidden=!clocks.timer?.finished
  const watch=$('#stopwatchBadge')
  watch.hidden=!clocks.stopwatch?.running
  if(!watch.hidden){
    const label=toolTime(Math.floor(toolReading('stopwatch')/1000)*1000)
    if(watch.textContent!==label)watch.textContent=label
  }
  if(state.screen!=='quick')return
  const output=$('#toolDisplay')
  if(output)output.textContent=toolTime(toolReading(lastTab),lastTab==='stopwatch')
}
async function clockSync(){
  if(suspended||clockBusy||!state.ready)return
  clockBusy=true
  try{
    const finished=clocks.timer?.finished
    syncClocks(await api('clocks',{operation:'read'}))
    if(!finished&&clocks.timer?.finished){
      if(state.screen==='quick'&&lastTab==='timer')openQuick('timer')
    }
  }finally{clockBusy=false}
}
async function dismissTimer(){
  if(clockBusy||!clocks.timer?.finished)return
  clockBusy=true
  try{
    syncClocks(await api('clocks',{key:'timer',operation:'reset'}))
    $('.quick-launch').focus({preventScroll:true})
  }finally{clockBusy=false}
}
function clockPanel(key){
  const item=clocks[key]||{},started=item.running||item.ms>0
  const editing=key==='timer'&&!started
  const face=editing?`<div class="timerInput">${['Hours','Minutes','Seconds'].map((name,i)=>`<label>${name}<input aria-label="${name}" type="number" min="0" max="${i?59:23}" step="1" required inputmode="numeric" value="${esc(timerValues[i])}"></label>`).join('')}</div>`:
    `<div id="toolDisplay" role="timer">${toolTime(toolReading(key),key==='stopwatch')}</div>`
  return `${face}${item.finished?'<p role="status" class="finished">Time’s up!</p>':''}
    <div class="timeActions">${btn('time-action','Reset','pill','','reset')}
    ${btn('time-action',item.running?'Pause':started?'Resume':'Start','pill primary',item.running?'pause':'play',item.running?'pause':'start')}</div>`
}
async function timeAction(operation){
  if(clockBusy)return
  let seconds=0
  if(operation==='start'&&$('.timerInput')){
    const fields=$$('.timerInput input')
    if(fields.some(f=>!f.reportValidity()))return
    seconds=fields.reduce((n,f)=>60*n+f.valueAsNumber,0)
    if(seconds<1)throw Error('Set at least one second.')
  }
  clockBusy=true
  try{
    const key=lastTab
    syncClocks(await api('clocks',{key,operation,seconds}))
    if(state.screen==='quick'&&lastTab===key)openQuick(key)
  }finally{clockBusy=false}
}
function focusPanel(){
  return `<p class="hint">Use your Focus shortcuts to switch your chosen Mac Focus on or off.</p>
    ${actions(btn('focus-action','Turn on','pill primary','focus','on'),btn('focus-action','Turn off','pill','','off'))}
    <details><summary>Set up Focus</summary><p class="hint">In Shortcuts, create <b>Themisto Focus On</b> with Set Focus for your chosen mode until turned off. Create <b>Themisto Focus Off</b> to turn that same mode off. Review both actions before running.</p>${mac('shortcuts','Open Shortcuts')}</details>`
}
async function focusAction(value){
  if(adjusting)return
  adjusting=true
  try{
    await api('focus',{on:value==='on'})
    if(state.screen==='quick'&&lastTab==='focus')$('#toolResult').textContent='Focus shortcut completed.'
  }finally{adjusting=false}
}
// Only poll the visible panel. Never echo a device read back as an input.
let levelEpoch=0,readingLevels=false,writingLevels=false,levelFrame=0
const pendingLevels=new Map()
const levelsOpen=()=>!suspended&&!document.hidden&&state.screen==='quick'&&lastTab==='levels'&&dialog.open
function cancelLevels(){
  levelEpoch++
  pendingLevels.clear()
  cancelAnimationFrame(levelFrame)
  levelFrame=0
}
function levelPanel(){
  return ['brightness','volume'].map(key=>{
    const audio=key==='volume',label=audio?'Volume':'Built-in brightness'
    const current=levels[key],missing=!Number.isFinite(current)
    if(missing&&audio)return '<p class="hint">Volume control unavailable on this audio device.</p>'
    if(missing&&!levels.builtIn)return '<p class="hint">No active built-in display.</p>'
    return `<div class="level"><label for="${key}">${icon(audio?'volume':'sun')}${label}<output>${missing?'Choose a level':current+'%'}</output></label>
      <div class="line"><input id="${key}" type="range" min="${audio?0:5}" max="100" value="${current??50}" aria-label="${label}">
      ${missing?btn('adjust-level','Run shortcut','pill','',key,'disabled'):''}</div>
      ${missing?`<p class="hint">Direct control unavailable. Create <b>Themisto Brightness</b> in Shortcuts. Use Get Numbers from Shortcut Input, then Set Brightness to that number (0.05–1). Review its actions before running.</p>${mac('shortcuts','Open Shortcuts')}`:''}</div>`
  }).join('')
}
async function refreshLevels(){
  if(!levelsOpen()||readingLevels||writingLevels||pendingLevels.size||adjusting)return
  const epoch=levelEpoch,screen=screenVersion
  readingLevels=true
  try{
    const next=await api('levels')
    if(epoch!==levelEpoch||screen!==screenVersion||!levelsOpen()||$('.level input:active'))return
    const replace=!$('.level')||levels.builtIn!==next.builtIn||levels.output!==next.output||
      ['brightness','volume'].some(k=>Number.isFinite(levels[k])!==Number.isFinite(next[k]))
    levels=next
    if(replace){
      $('#toolBody').innerHTML=levelPanel()
      queueSwitches()
    }else for(const key of ['brightness','volume']){
      if(!Number.isFinite(next[key]))continue
      const input=$('#'+key)
      if(input.valueAsNumber!==next[key])input.value=next[key]
      const output=$('output',input.closest('.level'))
      if(output.textContent!==next[key]+'%')output.textContent=next[key]+'%'
    }
  }catch(error){
    if(screen===screenVersion&&levelsOpen())$('#toolResult').textContent=error.message
  }finally{readingLevels=false}
}
async function flushLevels(){
  cancelAnimationFrame(levelFrame)
  levelFrame=0
  if(writingLevels)return
  writingLevels=true
  try{
    while(pendingLevels.size){
      const [key,request]=pendingLevels.entries().next().value
      pendingLevels.delete(key)
      if(request.screen!==screenVersion||!levelsOpen())continue
      try{await api(key,{level:request.value,output:request.output})}
      catch(error){
        if(request.screen===screenVersion&&levelsOpen()){
          pendingLevels.clear()
          $('#toolResult').textContent=error.message
        }
      }
    }
  }finally{writingLevels=false}
}
async function adjustLevel(key){
  if(adjusting||key!=='brightness'||!levelsOpen()||!levels.builtIn||Number.isFinite(levels.brightness))return
  adjusting=true
  const screen=screenVersion
  try{
    await api(key,{level:$('#brightness').valueAsNumber,useShortcut:true})
    if(screen===screenVersion)$('#toolResult').textContent='Brightness shortcut completed.'
  }finally{adjusting=false}
}
function openQuick(tab){
  lastTab=tab||lastTab
  const tabs={timer:'Timer',stopwatch:'Stopwatch',focus:'Focus',levels:'Display & sound'}
  const body=lastTab==='focus'?focusPanel():lastTab==='levels'?'<p class="hint" id="readingLevels">Checking this Mac…</p>':clockPanel(lastTab)
  modal('quick','Quick tools',`<div class="toolTabs">${Object.entries(tabs).map(([key,name])=>btn('tool-tab',name,'',key==='levels'?'display':key==='stopwatch'?'clock':key,key,`aria-pressed="${lastTab===key}"`)).join('')}</div>
    <div id="toolBody">${body}</div><p id="toolResult" role="status"></p>`)
  if(lastTab==='levels')run(refreshLevels)
}
function quickInput(event){
  const el=event.target
  if(el.closest('.timerInput'))timerValues=$$('.timerInput input').map(f=>f.value)
  if(el.matches('.level input')){
    const row=el.closest('.level')
    $('output',row).textContent=el.value+'%'
    const shortcut=$('button',row)
    levelEpoch++
    if(shortcut)shortcut.disabled=false
    else if(levelsOpen()){
      pendingLevels.set(el.id,{screen:screenVersion,value:el.valueAsNumber,output:levels.output})
      if(!levelFrame)levelFrame=requestAnimationFrame(flushLevels)
    }
    $('#toolResult').textContent=''
  }
}

let mediaEpoch=0,nowPlaying=null,mediaBusy=false,playerError='',unavailable='',pausedAt=0
function playbackOptions(){
  modal('playback-options','Media playback',`<p class="hint">Show controls when a selected app starts playing. macOS may ask for Automation access. Track titles and artists stay in memory.</p>
    <div class="group">${['music','spotify'].map(key=>toggle('player',playerName(key),state.status.players?.includes(key),key)).join('')}</div>
    <p id="playerStatus" role="status" class="hint"></p>${btn('retry-player','Check players','pill','refresh')}`,'settings')
  playerStatus()
}
function playerStatus(){
  const out=$('#playerStatus')
  if(out)out.textContent=playerError||unavailable||(nowPlaying?playerName(nowPlaying.player)+(nowPlaying.playing?' is playing.':' is paused.'):state.status.players?.length?'Waiting for playback.':'No players connected.')
}
async function choosePlayer(player,on,el){
  const controls=$$('[data-change=player]')
  controls.forEach(e=>e.disabled=true)
  clearPlayback()
  try{state.status=await api('playerConsent',{player,on})}
  finally{controls.forEach(e=>e.disabled=false)}
  playerStatus()
  await pollPlayer()
}
function clearPlayback(){
  mediaEpoch++;nowPlaying=null;pausedAt=0;playerError='';unavailable=''
  const bar=$('#playback')
  bar.hidden=true;bar.replaceChildren()
}
function drawPlayback(row){
  const bar=$('#playback')
  if(!row.player){nowPlaying=null;pausedAt=0;bar.hidden=true;bar.replaceChildren();return}
  if(row.playing)pausedAt=0
  else if(!pausedAt)pausedAt=Date.now()
  const same=JSON.stringify(row)===JSON.stringify(nowPlaying)
  nowPlaying=row
  if(pausedAt&&Date.now()-pausedAt>60000&&!bar.contains(document.activeElement)){bar.hidden=true;bar.replaceChildren();return}
  if(same&&!bar.hidden)return
  const entering=bar.hidden,active=document.activeElement
  const focus=bar.contains(active)?active.dataset.value:null
  const control=(op,label,glyph,extra='')=>btn('media-action','','transport',glyph,op,`title="${label}" aria-label="${label}" ${extra}`)
  const repeat=row.repeat||'off'
  bar.innerHTML=`<div class="trackName">${icon('player')}<div><strong>${esc(row.title||playerName(row.player))}</strong><small>${esc(row.artist||playerName(row.player))}</small></div></div>
    <div class="transportRow">${control('previous','Previous track','previous')}
    ${row.playing?control('pause','Pause','pause'):control('play','Play','play')}
    ${control('next','Next track','skip')}
    ${control('repeat','Repeat '+(repeat==='one'?'one':repeat==='all'?'all':'off'),'repeat',`aria-pressed="${repeat!=='off'}" data-one="${repeat==='one'}"`)}</div>`
  bar.hidden=false
  if(focus)$('[data-value="'+(focus==='play'||focus==='pause'?(row.playing?'pause':'play'):focus)+'"]',bar)?.focus({preventScroll:true})
  if(entering&&!quiet())bar.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],{duration:260,easing:'ease-out'})
}
async function pollPlayer(manual=false,operation='read'){
  if(manual)playerError=''
  if(suspended||!state.ready||document.hidden||!state.status.players?.length||playerError)return
  if(mediaBusy){if(manual)notice('Checking playback. Try again in a moment.');return}
  const ticket=mediaEpoch
  mediaBusy=true
  try{
    const row=await api('playback',{operation,player:nowPlaying?.player||'',retry:manual&&operation==='read'})
    if(ticket!==mediaEpoch)return
    const message=row.unavailable?.length?row.unavailable.map(playerName).join(', ')+' unavailable. Review Automation access and choose Check players.':''
    if(message&&message!==unavailable&&!$('#playerStatus'))notice(message)
    unavailable=message
    drawPlayback(row)
  }catch(e){
    if(ticket!==mediaEpoch)return
    drawPlayback({})
    playerError=e.message
    if(!$('#playerStatus'))notice('Playback unavailable. Check Settings → Media playback.')
  }finally{mediaBusy=false;playerStatus()}
}
function mediaAction(operation){return pollPlayer(true,operation)}
function suspendTools(){
  cancelLevels()
  if(switchFrame)cancelAnimationFrame(switchFrame)
  switchFrame=0
  clearPlayback()
  switchRequest++
  $$('.nativeSwitch').forEach(input=>input.classList.remove('nativeSwitch'))
  $$('.toolBadges > *').forEach(item=>item.hidden=true)
}
function resumeTools(){
  queueSwitches()
  run(()=>pollPlayer())
  run(clockSync)
}
function setupTools(setup){
  nativeSwitches=!!setup.nativeSwitches
  installSwitches()
  $('.quick-launch').hidden=false
  dialog.addEventListener('input',quickInput)
  dialog.addEventListener('change',e=>{if(e.target.matches('.level input'))run(flushLevels)})
  setInterval(()=>{if(levelsOpen())run(refreshLevels)},400)
  syncClocks(setup.clocks)
  setInterval(()=>{
    if(suspended||document.hidden)return
    if(clocks.timer?.running||clocks.stopwatch?.running){
      paintClocks()
      if(!toolReading('timer')&&clocks.timer?.running)run(clockSync)
    }
  },80)
  setInterval(()=>{if(clocks.timer?.running||clocks.stopwatch?.running)run(clockSync)},10000)
  setInterval(()=>run(()=>pollPlayer()),4000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeTools()})
  run(()=>pollPlayer())
}
