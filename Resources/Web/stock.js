// Only the native browser visits Google.
function installStocks(){
  let visited=false,search=false,failed=false,previous='',frame=0,lastHost=null
  const prefs=()=>state.prefs
  const watch=()=>prefs().watch
  const selected=()=>watch().includes(prefs().selectedMarket)?prefs().selectedMarket:watch()[0]
  const send=(operation,extra={})=>api('finance',{operation,...extra})
  const add=()=>btn('finance-add','Add stock','pill','plus')
  const manage=()=>btn('finance-list','Watchlist')
  const label=key=>key.split(':').join(' · ')
  const choose=key=>btn('finance-pick',label(key),'pill','',key)
  const shortcuts=()=>stockShortcuts(prefs()).map(key=>btn('finance-pick',key.split(':')[0],'pill','',key,
    `title="${esc(label(key))}" aria-label="${esc(label(key))}" aria-pressed="${!search&&key===selected()}"`)).join('')
  const content=expanded=>`<div class="financeTools">
    ${expanded?'':manage()}
    <div class="financeIcons">
      ${circle('finance-retry','Reload Google Finance','refresh')}
      ${circle('finance-save','Save this listing','bookmark')}
      ${expanded?'':circle('finance-expand','Expand','enlarge')}
    </div></div>
    <div class="financePort">${failed?'Page unavailable': 'Opening Google Finance…'}</div>
    <div class="financeFooter">
      ${expanded?'':`<div class="financeShortcuts">${shortcuts()}</div>`}
      <button type="button" class="bare financeExternal" data-do="finance-browser">Open in Browser${icon('northEast')}</button>
    </div>`
  renderers.markets=main=>{
    if(!main){
      const buttons=shortcuts()
      const page=visited&&prefs().financeConsent&&(search||selected())
      if(!page&&!buttons)return empty('markets','Watchlist','',btn('centre-widget','Open Stock','pill','','markets'))
      return `<div class="room financeSide">${page?'<div class="financePort">Google Finance</div>':''}
        <div class="financeShortcuts">${buttons}</div></div>`
    }
    if(!prefs().financeConsent||(!search&&!selected())){
      const buttons=(watch().length||prefs().financeConsent?manage():'')+(watch().length?'':add())
      return empty('markets',watch().length?'Watchlist':'Follow a market',
        'Find a listing in Google Finance.',buttons)
    }
    return `<div class="room financeRoom">${content(false)}</div>`
  }
  function list(){
    const entries=watch().map(key=>`<div class="line">${choose(key)}${circle('finance-remove','Remove '+label(key),'x',key)}</div>`)
    modal('finance-list','Watchlist',entries.join('')+add()+
      (prefs().financeConsent?btn('finance-off','Disconnect Google Finance','bare'):''))
  }
  async function open(key){
    if(!prefs().financeConsent){
      modal('finance-consent','Open Google Finance?',`<p>Google receives your IP address, searches and listings you open. Stock opens your last listing when centred. The page stays connected when you move to other widgets.</p>
        <p class="hint">Disconnect in Watchlist at any time. Google controls price delays and availability.</p>
        ${actions(btn('close','Cancel'),btn('finance-allow','Allow and open','pill primary','',key))}`)
      return
    }
    const reload=failed
    if(dialog.open)closeDialog()
    failed=false;search=!key
    if(key&&key!==prefs().selectedMarket)await savePrefs({selectedMarket:key})
    if(shown()[2]!=='markets')await commands['centre-widget']('markets')
    render()
    if(reload)retry()
  }
  // Reuse one decoded viewport across reversals. Never delay input indefinitely
  // if WebKit cannot capture a loading or background page.
  let still=null,capture=null,epoch=0,cleanup
  function discard(){
    epoch++
    clearTimeout(cleanup)
    still?.remove()
    still=null
    capture=null
  }
  async function snapshot(){
    const {image}=await send('snapshot')
    if(!image)return null
    const img=new Image()
    img.alt=''
    img.className='financeStill'
    img.src='data:image/jpeg;base64,'+image
    await img.decode()
    return img
  }
  renderers.markets.freeze=()=>{
    if(!visited||failed||!prefs().financeConsent||quiet())return
    clearTimeout(cleanup)
    if(still)return
    if(!capture){
      const ticket=epoch
      capture=Promise.race([snapshot().catch(()=>null),new Promise(resolve=>setTimeout(()=>resolve(null),100))])
        .then(img=>{
          if(ticket!==epoch||suspended)return
          capture=null
          still=img
          queue()
        })
    }
    return capture
  }
  renderers.markets.attach=()=>{
    const port=$('.financePort',grid)
    if(port&&still)port.append(still)
    if(visited&&previous!=='hidden'){
      previous='hidden'
      send('hide').catch(()=>{})
    }
  }
  // Match a separate WKWebView to the visible portion of the card or expanded panel.
  function layout(retry=false){
    frame=0
    if(suspended||moving||drag?.active||capture)return
    const focused=shown()[2]==='markets'
    const expanded=dialog.open&&state.screen==='finance-large'
    const host=expanded?$('.financePort',dialog):$('.financePort',grid)
    const key=search?'':selected()
    let data={operation:'close'}
    if(!prefs().financeConsent||!prefs().order.includes('markets'))visited=false
    if(prefs().financeConsent&&(focused||visited)&&key!==undefined&&prefs().order.includes('markets')){
      data.operation='hide'
      if(host&&!document.hidden&&thread.hidden&&(!dialog.open||expanded)&&!failed){
        const r=host.getBoundingClientRect()
        // Let the window clip the page at its edges without changing its viewport.
        const x=Math.round(r.left),y=Math.round(r.top)
        const w=Math.round(r.right-r.left),h=Math.round(r.bottom-r.top)
        if(w>=44&&h>=36){
          const zoom=expanded?prefs().expandedZoom||85:prefs().stockZoom||50
          data={operation:'show',key,x,y,w,h,retry,zoom,side:!focused}
          if(focused)visited=true
        }
      }
    }
    if(still&&data.operation==='show'&&!expanded&&still.parentNode===host){
      data.fade=true
      const ticket=epoch
      clearTimeout(cleanup)
      cleanup=setTimeout(()=>{if(ticket===epoch)discard()},200)
    }else if(still||capture)discard()
    const signature=JSON.stringify(data)
    if(signature!==previous||host!==lastHost){
      previous=signature;lastHost=host
      api('finance',data).catch(()=>{if(!suspended&&data.operation==='show')window.financeFailed()})
    }
  }
  const queue=()=>{if(!frame)frame=requestAnimationFrame(()=>layout())}
  renderers.markets.sync=queue
  // Lock removes the native browser. Force fresh layout after the cover is removed.
  renderers.markets.pause=()=>{
    discard()
    if(frame)cancelAnimationFrame(frame)
    frame=0;previous='';lastHost=null;failed=false;visited=false;search=false
  }
  window.financeFailed=()=>{
    discard()
    failed=true
    for(const node of $$('.financePort'))node.textContent='Google Finance couldn’t load. Retry or open in your browser.'
  }
  function retry(){
    failed=false
    for(const node of $$('.financePort'))node.textContent='Opening Google Finance…'
    layout(true)
  }
  new ResizeObserver(queue).observe(grid)
  new MutationObserver(queue).observe(thread,{attributes:true})
  new MutationObserver(queue).observe(dialog,{attributes:true,childList:true})
  for(const event of ['scroll','resize','visibilitychange','pointerdown','pointerup','pointercancel','animationend'])window.addEventListener(event,queue,true)
  dialog.addEventListener('close',queue)
  Object.assign(commands,{
    'stock-settings':stockSettings,
    'stock-auto':async()=>{await savePrefs({shortcuts:[]});render();stockSettings()},
    'finance-list':list,'finance-add':()=>open(''),'finance-pick':open,
    'finance-allow':async key=>{await savePrefs({financeConsent:true});await open(key)},
    'finance-off':async()=>{search=false;await savePrefs({financeConsent:false});closeDialog();render()},
    'finance-remove':async key=>{
      const next=watch().filter(k=>k!==key)
      search=false;failed=false
      await savePrefs({watch:next,shortcuts:(prefs().shortcuts||[]).map(k=>next.includes(k)?k:''),selectedMarket:next.includes(selected())?selected():next[0]||''})
      render();list()
    },
    'finance-expand':()=>{modal('finance-large','Google Finance',content(true));queue()},
    'finance-retry':retry,'finance-browser':()=>send('external'),
    'finance-save':async()=>{
      const {key}=await send('current')
      if(!key){throw Error('Select a listing in Google Finance first.')}

      modal('finance-confirm','Save listing?',`<p>${esc(label(key))}</p>
        ${actions(btn('close','Cancel'),btn('finance-confirm','Save','pill primary','',key))}`)
    },
    'finance-confirm':async key=>{
      const next=[...new Set([...watch(),key])]

      await savePrefs({watch:next,selectedMarket:key})
      search=false;closeDialog();render()
    }
  })
}

function stockShortcuts({watch,shortcuts=[]}){
  const slots=Array.from({length:Math.min(4,watch.length)},(_,i)=>watch.includes(shortcuts[i])?shortcuts[i]:'')
  const rest=watch.filter(key=>!slots.includes(key))
  return slots.map(key=>key||rest.shift())
}
function stockSettings(focus){
  const p=state.prefs
  const zoom=(name,title,value)=>`<label>${title}<select data-change="stock-zoom" data-value="${name}">
    ${Array.from({length:19},(_,i)=>35+i*5).map(n=>opt(n,n+'%',value===n)).join('')}</select></label>`
  const slots=stockShortcuts(p)
  const choices=slots.map((key,i)=>`<label>Shortcut ${i+1}<select data-change="stock-slot" data-value="${i}">
    ${p.watch.map(k=>opt(k,k.replace(':',' · '),k===key)).join('')}</select></label>`)
  modal('stock-settings','Stock',zoom('stockZoom','Widget zoom',p.stockZoom||50)+
    zoom('expandedZoom','Expanded zoom',p.expandedZoom||85)+
    '<h3>Side shortcuts</h3><p class="hint">The first four saved listings appear automatically. Choose a listing below to change its position. The page stays open beside your other widgets after you visit Stock.</p>'+
    (choices.length?choices.join('')+btn('stock-auto','Restore first added','bare'):'<p>Add listings in Stock to choose shortcuts.</p>'),'settings',focus)
}
async function setStockSlot(i,key){
  const slots=stockShortcuts(state.prefs),other=slots.indexOf(key)
  if(other!==-1)slots[other]=slots[i]
  slots[i]=key
  await savePrefs({shortcuts:slots})
  render()
  stockSettings(`[data-change="stock-slot"][data-value="${i}"]`)
}
