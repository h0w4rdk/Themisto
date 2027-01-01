import {api,esc,link,defaults,titles,liveClock,dashboardDate,toolTime,windowCards,carouselPrefs,dayKey,moveDay,clock,fullDate,shortDate,elapsed,duration,localStamp,eventRange,dayTitle,upcoming,forecastKind,forecastSlots,todayOnly,sender,rowsFor} from './core.js'
import {backdrop,thumbnail} from './scene.js'
const $=(q,node=document)=>node.querySelector(q)
const $$=(q,node=document)=>Array.from(node.querySelectorAll(q))
const root=$('.nd'),grid=$('.nd-layout'),dialog=$('dialog')
const chat=$('#composer').content.firstElementChild.cloneNode(true)
const launcher=$('.nd-launch',chat),draft=$('input',chat),thread=$('.nd-thread',chat),bubbles=$('.nd-bubbles',chat)
const state={
  ready:false,prefs:{...defaults},status:{},agenda:{calendars:[]},events:[],conflicts:[],news:null,weather:null,
  accounts:[],boxes:new Map(),selected:'',errors:{},pending:new Set(),history:[],sending:false,chatError:'',
  day:dayKey(),focus:null,compact:innerWidth<=660,reading:null,screen:'',lastSync:0
}
const paths={
 markets:'M3 3v18h18M5 16l5-6 4 3 7-9',
 player:'M9 18V5l12-2v13M9 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M21 16a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
 play:'M6 4v16L20 12Z',pause:'M8 5v14M16 5v14',
 previous:'M5 5v14M19 5 7 12l12 7Z',skip:'M19 5v14M5 5l12 7-12 7Z',
 repeat:'M16 2l4 4-4 4M20 6H8a5 5 0 0 0-5 5m5 11-4-4 4-4m-4 4h12a5 5 0 0 0 5-5',
 timer:'M9 2h6m-3 0v4m6 1 2-2M12 10v4l3 1M4 14a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
 focus:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
 display:'M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2M12 17v4m-5 0h10',
 volume:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
 sun:'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 day:'M4 5h16v16H4z M4 10h16M8 3v4m8-4v4 M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
 mail:'M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3 M3 7l9 6 9-6',
 news:'M5 6V3h16v15c0 1.7-1.3 3-3 3H5c-1.7 0-3-1.3-3-3V8h3v9M9 7h8M9 11h8M9 15h5',
 settings:'M3 7h7m4 0h7M3 17h13m4 0h1M10 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M16 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 brief:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z',
 weather:'M8 19a4 4 0 0 1 0-8 6 6 0 0 1 11 2 3 3 0 1 1 0 6Z M12 7A4 4 0 0 0 5 10M3 4l1 1M8 2v1M2 9h1',
 bookmark:'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z',
 enlarge:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 northEast:'M5 19 19 5M6 5h13v13',
 refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
 right:'M4 12h16m-7-7 7 7-7 7',next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',
 plus:'M12 4v16M4 12h16',x:'M5 5l14 14M5 19 19 5',
 external:'M14 4h6v6M20 4 9 15m2-10H5v14h14v-6',
 arrange:'M2 6h5v12H2zM10 3h5v18h-5zM18 6h4v12h-4z',
 alerts:'M5 17h14c-2-2-2-3-2-8a5 5 0 0 0-10 0c0 5 0 6-2 8ZM10 20q2 3 4 0M12 2v2',
 location:'M3 10 21 3l-7 18-2-9Z',
 chat:'M5 18 3 21l1-6a9 8 0 1 1 4 4M8 10h8m-8 4h5',
 unlocked:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8-1M12 14v3',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 palette:'M12 3a9 9 0 1 0 0 18c4 0-1-6 4-6h2a3 3 0 0 0 3-3 9 9 0 0 0-9-9ZM7 12h.1M10 8h.1m4 0h.1m3 3h.1',
 check:'M4 12l5 5L20 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2'
}
const icon=key=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]||paths.next}"/></svg>`
const btn=(action,text,kind='pill',glyph='',value='',extra='')=>`<button type="button" class="${kind}" data-do="${action}" data-value="${esc(value)}" ${extra}>${glyph?icon(glyph):''}${esc(text)}</button>`
const circle=(action,title,glyph,value='',kind='round')=>btn(action,'',kind,glyph,value,`aria-label="${esc(title)}" title="${esc(title)}"`)
const tile=(action,title,caption,glyph,value='')=>`<button type="button" class="tile" data-do="${action}" data-value="${esc(value)}">${glyph?icon(glyph):''}<span class="wrap"><strong>${esc(title)}</strong>${caption?`<small>${esc(caption)}</small>`:''}</span>${icon('next')}</button>`
const toggle=(action,label,on,value='')=>`<label class="toggle">${esc(label)}<input type="checkbox" switch role="switch" data-change="${action}" data-value="${esc(value)}" ${on?'checked':''}></label>`
const actions=(...elements)=>`<div class="actions">${elements.join('')}</div>`
const empty=(glyph,title,copy,buttons='')=>`<div class="room"><div class="empty">${icon(glyph)}<strong>${esc(title)}</strong><p class="copy">${esc(copy)}</p>${buttons?actions(buttons):''}</div></div>`
const field=(label,name,value,type='text',extra='')=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`
const opt=(value,text,sel)=>`<option value="${esc(value)}" ${sel?'selected':''}>${esc(text)}</option>`
const jump=(url,label)=>`<a href="${link(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`
const temp=v=>Number.isFinite(v)?Math.round(v)+'°':'–'
const mac=(app,label)=>btn('mac',label,'pill','external',app)
const subtitle=(title,caption)=>`<div><h3>${esc(title)}</h3><p class="hint">${esc(caption)}</p></div>`
const checkedCount=()=>state.agenda.calendars.filter(c=>c.selected).length
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const quiet=()=>state.prefs.motion==='reduced'||reduce.matches||state.status.reduced
const shown=()=>windowCards(state.prefs,state.focus,state.visitFrom)
let toastTimer,refreshVersion=0,agendaVersion=0,screenVersion=0,settingsWrite=Promise.resolve()
const commonError='Please try again.'
function notice(message) {
  const el=$('#toast')
  el.textContent=message;el.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>el.hidden=true,4400)
}
function problem(e){
  if(suspended||e.name==='AbortError')return
  const message=e.message||commonError
  if(dialog.open){$('#formMessage').textContent=message;dialog.scrollTo(0,0)}else notice(message)
}
const run=fn=>Promise.resolve().then(fn).catch(problem)
const transition=(node,offset=7,ms=185)=>{if(!quiet()&&node)node.animate([{opacity:.15,transform:`translateY(${offset}px)`},{opacity:1,transform:'none'}],{duration:ms,easing:'cubic-bezier(.2,.74,.23,1)'})}
function modal(screen,title,html,back='',focus=''){
  cancelLevels()
  if(!['edit','delete'].includes(screen)){editing=null;pendingChange=null}
  state.screen=screen;screenVersion++
  dialog.classList.toggle("isQuick",screen==="quick")
  dialog.innerHTML=`<div class="dialogTop"><div class="line">${back?circle(back,'Back','prev'):''}<h2 id="dialogTitle">${esc(title)}</h2></div>${circle('close','Close','x')}</div><div id="formMessage" role="alert"></div><div class="dialogBody">${html}</div>`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTo(0,0)
  transition($('.dialogBody'))
  if(nativeSwitches)for(const animation of $('.dialogBody').getAnimations())animation.finished.then(queueSwitches,queueSwitches)
  $(focus||'.dialogTop button:last-child',dialog)?.focus({preventScroll:true})
}
function dismissDialog(){
  if(state.screen==='welcome')run(()=>finishWelcome(false))
  else closeDialog()
}
function closeDialog(){
  cancelLevels()
  screenVersion++;state.screen='';state.reading=null
  editing=null;pendingChange=null
  dialog.close();dialog.replaceChildren()
}
dialog.addEventListener('cancel',event=>{event.preventDefault();dismissDialog()})
dialog.addEventListener('click',event=>{
  if(event.target===dialog&&!['edit','delete'].includes(state.screen)){
    const {left,top,right,bottom}=dialog.getBoundingClientRect()
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)dismissDialog()
  }
})
function savePrefs(patch){
  state.prefs={...state.prefs,...patch}
  const copy=state.prefs
  appearance()
  settingsWrite=settingsWrite.then(async()=>{
    const {revision}=await api('settings',copy)
    state.status.settingsRevision=revision
  })
  const saved=settingsWrite
  settingsWrite=saved.catch(()=>notice('Couldn’t save these settings. Reconnect to Themisto.'))
  return saved
}
let artworkKey=""
function appearance(){
  const lockButton=$('[data-do=quick-lock]')
  if(lockButton){
    lockButton.title=state.status.secure.enabled?'Lock dashboard':'Set up Secure Lock'
    lockButton.setAttribute('aria-label',lockButton.title)
  }
  const w=state.weather?.current,h=new Date().getHours()
  const night=w?w.is_day===0:h<7||h>=19
  const mode=night?'night':w&&w.weather_code>=51?'rain':'sun'
  root.toggleAttribute('data-reduce',!!quiet())
  root.toggleAttribute('data-opaque',!!(state.prefs.opaque||state.status.opaque))
  try{backdrop(state.prefs.theme,mode,quiet())}catch{root.style.backgroundColor='var(--nd-fill)'}
  const key=state.prefs.theme+mode+quiet()+matchMedia('(prefers-color-scheme:dark)').matches
  if(key!==artworkKey&&!suspended){
    // Only the decorative artwork ever crosses into the lock cover.
    const canvas=$('.nd-art')
    artworkKey=key
    api('wallpaper',{image:canvas.toDataURL('image/png').split(',')[1],reduce:!!quiet()}).catch(()=>{artworkKey=''})
  }
  if(quiet())root.getAnimations({subtree:true}).forEach(a=>a.finish())
}
function sky(code,night=false) {
    const moon='<path d="M28 29A16 16 0 0 1 13 7A15.5 15.5 0 1 0 31 29Z" fill="#ffe5a3"/><path d="m27 6 1.5 4.5L33 12l-4.5 1.4L27 18l-1.5-4.6L21 12l4.5-1.5Z" fill="#fff4cf"/>';
    const sun='<circle cx="19" cy="19" r="10" fill="#ffb632"/><path d="M19 2v3m0 28v3M2 19h3m28 0h3M7 7l2 2m20 20 2 2M7 31l2-2M29 9l2-2" stroke="#ffa923" stroke-width="3" stroke-linecap="round"/>';
    const rain='<path d="M9 25A7 7 0 0 1 9 11 10 10 0 0 1 28 12 6.5 6.5 0 0 1 29 25Z" stroke="#86aec9" stroke-width="1.5" fill="#ddecff"/><path d="m12 29-2 4m10-4-2 6m10-6-2 4" stroke="#469ffa" stroke-width="2.7" stroke-linecap="round"/>';
  const cloud='<path d="M8 30a7 7 0 0 1-1-14 11 11 0 0 1 21-1 7 7 0 1 1 1 15Z" fill="#e3f2ff" stroke="#93b6ce" stroke-width="1.5"/>'
  const kind=forecastKind(code,night)
  const sign=code===0?(night?moon:sun):code<3?`<g transform="translate(0 -1) scale(.77)">${night?moon:sun}</g>${cloud}`:code<=48?cloud:kind==='Snow'?cloud+'<path stroke="#9dc7eb" stroke-width="3" stroke-linecap="round" d="M12 34h.1m7 1h.1m7-1h.1"/>':rain
  return `<svg viewBox="0 0 38 38" role="img" aria-label="${kind}">${sign}</svg>`
}
const current=()=>state.weather?.current
function degree(){
  const w=current()
  return w?`<span class="nd-degree"><span class="nd-icon">${sky(w.weather_code,!w.is_day)}</span>${temp(w.temperature_2m)}</span><span>${esc(state.weather.name)}${state.weather.stale?' · Saved':''}</span>`:''
}
function updateTopWeather(){
  const button=$('#topWeather'),w=current()
  button.hidden=!state.prefs.showWeather
  button.dataset.do=w||state.status.weather?'show-weather':'location'
  const label=w?`${state.weather.name} · ${forecastKind(w.weather_code,!w.is_day)} · ${temp(w.temperature_2m)}${state.weather.stale?' · Saved':''}`:
    state.status.weather?'Show Weather':'Set weather location'
  if(button.title===label)return
  button.title=label
  button.setAttribute('aria-label',w?'Show Weather for '+label:label)
  button.innerHTML=w?sky(w.weather_code,!w.is_day)+temp(w.temperature_2m)+(state.weather.stale?'<span class="cachedWeather">Saved</span>':''):
    icon('weather')+(state.status.weather?'Forecast':'Set city')
}
function scheduleWeek(){
  const monday=moveDay(state.day,-((new Date(state.day+'T12:00').getDay()+6)%7))
  return '<div class="scheduleWeek" role="group" aria-label="Week">'+Array.from({length:7},(_,i)=>{
    const key=moveDay(monday,i),date=new Date(key+'T12:00')
    return `<button data-do="pick-day" data-value="${key}" aria-label="${fullDate(date)}" aria-pressed="${key===state.day}"
      ${key===dayKey()?'aria-current="date"':''} ${key<'1900-01-02'||key>'2199-12-30'?'disabled':''}>
      <span>${date.toLocaleDateString('en-GB',{weekday:'short'})}</span><b>${date.getDate()}</b></button>`
  }).join('')+'</div>'
}
function eventRow(e){
  const cal=state.agenda.calendars.find(c=>c.id===e.calendar)
  const clash=state.conflicts.includes(e.version),now=e.start<=Date.now()&&e.end>Date.now()
  return `<button class="nd-event ${clash?'clash':''}" data-do="event" data-value="${esc(e.version)}" style="--calendar:${/^#[0-9a-f]{6}$/i.test(cal?.colour)?cal.colour:'var(--nd-work)'}"><time>${e.allDay?'All day':clock(e.start)}</time><div><strong>${esc(e.title)}</strong><small>${clash?'Clash · ':now&&!e.allDay?'Now · ':''}${esc(cal?.name)}${!e.allDay?' · '+duration(e.end-e.start):''}</small></div></button>`
}
function dayPanel(main){
  const now=Date.now()
  const list=state.day===dayKey()?upcoming(state.events):state.events
  const next=list.find(e=>e.start>now&&!e.allDay)
  const nextLabel=next&&state.day===dayKey()?'Next in '+duration(next.start-now):''
  const heading=`<div class="nd-agenda"><h3><button type="button" class="calendarTitle" data-do="date">${esc(dayTitle(state.day))}${icon('next')}</button></h3>${main&&nextLabel?`<small>${nextLabel}</small>`:''}</div>`
  let content
  if(!state.agenda.enabled||!checkedCount()){
    content=empty('day',state.agenda.enabled?'Choose your calendars':'Your day at a glance',state.agenda.enabled?'Select the calendars you want to see.':'Bring events from Apple Calendar into your day.',btn('calendars',state.agenda.enabled?'Choose calendars':'Connect Calendar','pill primary'))
  }else if(state.errors.day)content=empty('day','Calendar unavailable',state.errors.day,btn('refresh','Retry'))
  else if(!list.length)content=empty('day',state.day===dayKey()&&state.events.length?'Free for the rest of today':'No events planned',state.day===dayKey()?'Your schedule is clear.':'Nothing scheduled for this day.')
  else content=`<div class="room"><div class="nd-events">${list.slice(0,main?4:2).map(eventRow).join('')}</div></div>`
  const rail=main&&checkedCount()?`<div class="rail">${btn('date','View day','bare','day')}${btn('new','Add event','pill','plus')}</div>`:''
  return heading+(main?scheduleWeek():'')+content+rail
}
const newsDisclosure='Choose which feeds to contact before fetching headlines. Selected publishers or Google News receive your IP address. Alerts are separate.'
function newsPanel(main){
  if(!state.status.newsEnabled)return empty('news','News is off',newsDisclosure,btn('enable-news','Enable News','pill primary'))
  const items=todayOnly(state.news?.stories||[])
  if(!items.length) return empty('news',state.pending.has('news')?'Finding the lead stories…':'No new headlines yet',state.errors.news||'Checking your selected sources.',btn('sources','News sources'))
  const stories=items.slice(0,3).map((s,i)=>`<div><button class="nd-story" data-do="story" data-value="${esc(s.id)}"><small>${esc(s.source)} · ${elapsed(s.time)}</small><strong>${esc(s.title)}</strong>${main&&s.count>1?`<p>Covered by ${s.count} publishers</p>`:''}</button></div>`)
  return `<div class="room"><div class="nd-items">${stories.join('')}</div></div>${main?`<div class="rail">${btn('sources','Sources','bare')}${btn('all-news','All stories','pill','news')}</div>`:''}`
}
const rows=()=>rowsFor(state.accounts,state.boxes,state.selected)
const accountName=id=>state.accounts.find(a=>a.id===id)?.provider||'Mail'
function accountOptions(){
  return actions(...[{name:'All',id:''},...state.accounts].map(a=>btn('filter',a.provider||a.name,'pill','',a.id,`aria-pressed="${a.id===state.selected}"`)))
}
function messageRow(m){
  return `<div><button class="nd-message ${m.unread?'unread':''}" data-do="message" data-value="${esc(JSON.stringify([m.account,m.id]))}"><div><div><strong>${m.unread?'<span class="sr">Unread</span>':''}${esc(sender(m.from))}</strong><time>${dayKey(m.time)===dayKey()?clock(m.time):shortDate(m.time)}</time></div><span>${esc(m.title)}</span><small>${esc(m.provider)}</small></div></button></div>`
}
function mailPanel(main){
  if(!state.status.mail) return empty('mail','Gmail and iCloud','Read both inboxes here through Apple Mail.',btn('mail-settings','Connect Mail','pill primary'))
  const list=rows(), error=state.errors.mail||state.accounts.filter(a=>!state.selected||a.id===state.selected).map(a=>state.boxes.get(a.id)?.error).find(Boolean)
  const body=list.length?`<div class="room"><div class="nd-items">${list.slice(0,main?4:3).map(messageRow).join('')}</div></div>`:empty('mail',state.pending.has('mail')?'Checking Mail…':error?'Mail unavailable':'Inbox clear',error||'No messages to show.',error?btn('mail-settings','Check Mail'):'')
  return (main?accountOptions():'')+body+(error&&list.length?btn('mail-settings','One inbox unavailable','bare'):'')+(main?`<div class="rail">${mac('compose','Compose')}${btn('all-mail','All messages','pill','mail')}</div>`:'')
}
const readingValue=(v,unit)=>Number.isFinite(v)?Math.round(v)+unit:'–'
function forecastRows(count=7){
  const d=state.weather?.daily
  if(!d?.time)return ''
  const lows=d.temperature_2m_min||[],highs=d.temperature_2m_max||[]
  const min=Math.min(...lows.filter(Number.isFinite)),max=Math.max(...highs.filter(Number.isFinite))
  return d.time.slice(0,count).map((v,i)=>{
    const label=i?new Date((v+43200)*1000).toLocaleDateString('en-GB',{weekday:'short',timeZone:state.weather.timezone}):'Today'
    const lo=lows[i],hi=highs[i],span=Math.max(1,max-min)
    const bar=Number.isFinite(lo)&&Number.isFinite(hi)?`<i style="left:${100*(lo-min)/span}%;width:${100*(hi-lo)/span}%"></i>`:''
    return `<div class="forecastDay"><strong>${label}</strong>${d.weather_code?.[i]!=null?sky(d.weather_code[i]):'<span>–</span>'}<span>${readingValue(d.precipitation_probability_max?.[i],'%')}</span><span class="wxBand">${temp(lo)}<em>${bar}</em>${temp(hi)}</span></div>`
  }).join('')
}
function weatherHours(){
  const rows=forecastSlots(state.weather,Date.now(),24)
  return rows.length?`<div class="wxHours" tabindex="0" role="region" aria-label="Hourly forecast with rain probability">${rows.map(r=>`<div><small>${r.label}</small>${r.code==null?'':sky(r.code,r.night)}<b>${temp(r.temp)}</b><small>${readingValue(r.rain,'%')}</small></div>`).join('')}</div>`:''
}
function wxStats(items){
  return `<div class="wxStats">${items.map(([title,value])=>`<div><small>${title}</small><strong>${value}</strong></div>`).join('')}</div>`
}
function weatherDetails(d){
  const local=v=>Number.isFinite(v)?new Date(v*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:d.timezone}):'–'
  const vis=d.current.visibility
  return wxStats([['Peak UV',readingValue(d.daily?.uv_index_max?.[0],'')],['Visibility',Number.isFinite(vis)?(vis/1000).toFixed(1)+' km':'–'],['Sunrise',local(d.daily?.sunrise?.[0])],['Sunset',local(d.daily?.sunset?.[0])]])
}
function weatherPanel(main){
  const w=current()
  if(!w)return empty('weather','Your forecast',state.errors.weather||'Use this Mac’s location or search for a city.',btn('location','Set location'))
  const summary=`<div class="line wxNow"><div class="nd-weather">${degree()}</div><span>${forecastKind(w.weather_code,!w.is_day)}</span></div>`
  if(!main)return `<div class="room">${summary}${forecastRows(2)}${btn('show-weather','Show Weather','pill')}</div>`
  return `<div class="wxBody">${summary}
    ${wxStats([['Feels like',temp(w.apparent_temperature)],['Wind',readingValue(w.wind_speed_10m,' mph')],['Humidity',readingValue(w.relative_humidity_2m,'%')]])}
    ${weatherHours()}
    <div class="line"><strong>Seven days</strong><small>Rain · Low / High °C</small></div>
    <div>${forecastRows()}</div>
    <div class="line"><small>${jump('https://open-meteo.com/','Open-Meteo')}</small>${btn('forecast','More details','pill','next')}</div></div>`
}
function briefPanel(inWidget=true){
  const items=upcoming(state.events), h=new Date().getHours()
  const label=h<12?'morning':h<18?'afternoon':'evening'
  const w=current(), chance=forecastSlots(state.weather)[0]?.rain
  const next=items.find(e=>!e.allDay)
  return `<div class="room"><div class="readout">Good ${label}.</div><div class="summary">${checkedCount()?`${items.length} ${items.length===1?'event':'events'} remaining ${state.day===dayKey()?'today':esc(dayTitle(state.day))}.`:'Choose calendars for a personal briefing.'} ${next?`${esc(next.title)} ${next.start<=Date.now()?'is under way.':'starts at '+clock(next.start)+'.'}`:''}</div>${state.conflicts.length?btn('date','Review calendar clash','bare','alerts'):''}<p class="copy">${w?forecastKind(w.weather_code,!w.is_day)+', '+temp(w.temperature_2m)+'. '+(chance!=null?chance+'% chance of precipitation next hour.':''):'Choose a location for weather.'}</p>${inWidget?btn('overview','Full overview','pill','brief'):''}</div>`
}

const renderers={news:newsPanel,day:dayPanel,mail:mailPanel,weather:weatherPanel,brief:()=>briefPanel(true)}
const panels=new Map()
const cached=new Map()
let switching=0, animations=[], moving=false
function article(key){
  if(panels.has(key))return panels.get(key)
  const node=document.createElement('article')
  node.dataset.panel=key;node.setAttribute('aria-label',titles[key])
  panels.set(key,node)
  return node
}
function draw(key,index){
  const node=article(key),main=index===2
  node.dataset.col=String(index)
  const title=icon(key)+titles[key]
  const header=key==='day'&&main?'':`<header><h3>${main?title:`<button class="focusCard" data-do="centre-widget" data-value="${key}" aria-label="Centre ${titles[key]}">${title}</button>`}</h3></header>`
  const markup=header+renderers[key](main)
  if(markup!==cached.get(key)){
    const prior=node.contains(document.activeElement)?document.activeElement:null
    const restore=prior?.dataset.do, val=prior?.dataset.value
    cached.set(key,markup)
    node.innerHTML=markup

    if(restore)$$('[data-do]',node).find(b=>b.dataset.do===restore&&b.dataset.value===val)?.focus({preventScroll:true})
  }
}
function render(override=false){
  if(suspended||!state.ready||moving&&!override)return
  appearance()
  updateTopWeather()
  const order=shown(),reading=state.compact?[order[2],order[1],order[3],order[0],order[4]]:order
  if(!state.prefs.showChat)setChat(false,false)
  chat.hidden=!state.prefs.showChat
  const focused=document.activeElement
  for(const node of [...grid.children])if(!order.includes(node.dataset.panel))node.remove()
  grid.dataset.count=order.filter(Boolean).length
  order.forEach((key,i)=>{if(key)draw(key,i)})
  reading.filter(Boolean).forEach((key,i)=>{const node=article(key);if(grid.children[i]!==node)grid.insertBefore(node,grid.children[i]||null)})
  if(grid.contains(focused)&&document.activeElement!==focused)focused.focus({preventScroll:true})
  updateClock()
  renderers.markets.sync?.()
}
function updateClock(){
  const now=Date.now(),value=liveClock(now)
  const time=$('#localTime'),today=$('#today')
  if(today.dataset.date!==dayKey(now)){
    today.dataset.date=dayKey(now)
    today.textContent=dashboardDate(now)
    today.title='Centre today’s schedule · '+fullDate(now)
    today.setAttribute('aria-label',today.title)
  }
  if(time.firstElementChild.textContent!==value.slice(0,5))time.firstElementChild.textContent=value.slice(0,5)
  time.lastElementChild.hidden=!state.prefs.seconds
  time.lastElementChild.textContent=state.prefs.seconds?value.slice(5):''
}
function cancelMotion(){
  resetDrag()
  switching++
  for(const animation of animations)animation.cancel()
  animations=[];moving=false
}
function play(node,keyframes,ms,easing){
  const animation=node.animate(keyframes,{duration:ms,easing,fill:'both'})
  animations.push(animation)
  return animation.finished.catch(()=>{})
}
// A jump changes the visible window only. Settings owns the saved cycle.
async function rotate(direction,target){
  if(suspended||dialog.open||!state.ready)return
  const ticket=switching
  const pending=renderers.markets.freeze()
  if(pending)await pending
  if(suspended||dialog.open||(ticket!==switching&&!moving))return
  const before=shown()
  target=target||before[2+direction]||before[3]
  if(!target||before[2]===target){resetDrag();renderers.markets.sync();return}
  const bounds=key=>article(key).getBoundingClientRect()
  // Sample presentation geometry before cancelling an interrupted animation.
  const oldPort=$('.financePort',grid)?.getBoundingClientRect()
  const interrupted=moving
  const old=new Map(before.filter(Boolean).map(key=>[key,{
    rect:bounds(key),opacity:Number(getComputedStyle(article(key)).opacity)
  }]))
  cancelMotion()
  const stamp=switching
  state.visitFrom=state.prefs.order.includes(target)?null:
    state.prefs.order.includes(before[2])?before[2]:state.visitFrom
  state.focus=target===state.prefs.centre?null:target
  render()
  grid.focus({preventScroll:true})
  $('#live').textContent=titles[target]+' in centre'
  if(state.compact)article(target).scrollIntoView({block:'nearest',behavior:'instant'})
  if(quiet())return
  moving=true
  renderers.markets.attach()
  const duration=interrupted?270:380,easing='cubic-bezier(.23,.72,.23,1)'
  const batch=shown().filter(Boolean).map(key=>{
    const {rect:a,opacity=1}=old.get(key)||{},b=bounds(key)
    const enter={transform:`translateX(${direction*35}%) scale(.92)`,opacity:0}
    const end={transform:'none',opacity:1}
    let frames=[enter,end]
    if(a&&a.width&&a.height&&b.width&&b.height){
      const dx=a.left-b.left+(a.width-b.width)/2,dy=a.top-b.top+(a.height-b.height)/2
      const from=`translate(${dx}px,${dy}px) scale(${a.width/b.width},${a.height/b.height})`
      frames=Math.abs(before.indexOf(key)-shown().indexOf(key))>2?
        [{transform:from,opacity},{transform:from,opacity:0,offset:.25},{...enter,offset:.26},end]:
        [{transform:from,opacity},end]
    }
    return play(article(key),frames,duration,easing)
  })
  // Account for the different toolbars in the focused and side layouts.
  const port=$('.financeStill',grid)?.parentElement
  if(port&&oldPort?.width&&oldPort.height){
    const start=port.getBoundingClientRect()
    if(start.width&&start.height){
      const dx=(oldPort.left-start.left+(oldPort.width-start.width)/2)*port.offsetWidth/start.width
      const dy=(oldPort.top-start.top+(oldPort.height-start.height)/2)*port.offsetHeight/start.height
      const transform=`translate(${dx}px,${dy}px) scale(${oldPort.width/start.width},${oldPort.height/start.height})`
      batch.push(play(port,[{transform},{transform:'none'}],duration,easing))
    }
  }
  await Promise.all(batch)
  if(stamp===switching)settle()
}
function centreToday(){
  const today=dayKey()
  // Set the day before drawing the incoming card, even if Calendar is still loading.
  const refresh=state.day===today?null:changeDay(today,false)
  if(shown()[2]!=='day')return Promise.all([refresh,commands['centre-widget']('day')])
  grid.focus({preventScroll:true})
  if(state.compact)article('day').scrollIntoView({block:'nearest',behavior:'instant'})
  return refresh
}
function settle(){
  cancelMotion();render()
}
function arrange(order,centre=state.prefs.centre){
  cancelMotion();state.focus=null
  savePrefs({order,centre:order.includes(centre)?centre:order[0]});render();transition(grid,6)
}
let drag=null,blockClick=false,wheelDistance=0,wheelTimer,lastStep=-Infinity,lastDirection=0
function resetDrag(){
  if(drag?.active)renderers.markets.sync()
  drag=null
  grid.removeAttribute('data-drag')
  grid.style.removeProperty('--pull')
}
grid.addEventListener('dragstart',e=>e.preventDefault())
grid.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||suspended||dialog.open||e.target.closest('a,input,select,textarea,.wxHours'))return
  blockClick=false
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,active:false}
})
grid.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.active){
    if(Math.max(Math.abs(dx),Math.abs(dy))<8)return
    if(Math.abs(dx)<Math.abs(dy)*1.3)return resetDrag()
    if(e.isTrusted)grid.setPointerCapture(e.pointerId)
    drag.active=true;blockClick=true
    if(!quiet()){
      const gesture=drag
      Promise.resolve(renderers.markets.freeze()).then(()=>{
        if(drag!==gesture||moving||suspended)return
        renderers.markets.attach()
        grid.style.setProperty('--pull',gesture.pull)
      })
    }
    grid.setAttribute('data-drag','')
  }
  drag.pull=Math.tanh(dx/180)*90+'px'
  if(grid.style.getPropertyValue('--pull'))grid.style.setProperty('--pull',drag.pull)
})
grid.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.abs(dx)>=Math.min(58,grid.clientWidth*.12)&&Math.abs(dx)>Math.abs(dy)*1.3){
    blockClick=true
    run(()=>rotate(-Math.sign(dx)))
  }else resetDrag()
})
grid.addEventListener('lostpointercapture',resetDrag)
grid.addEventListener('pointercancel',resetDrag)
window.addEventListener('blur',resetDrag)
grid.addEventListener('click',e=>{
  if(blockClick&&e.detail){e.preventDefault();e.stopPropagation();blockClick=false}
},true)
grid.addEventListener('wheel',e=>{
  if(e.target.closest(".wxHours")||e.ctrlKey||dialog.open||suspended||Math.abs(e.deltaX)<=Math.abs(e.deltaY)*1.35)return
  e.preventDefault()
  clearTimeout(wheelTimer)
  wheelTimer=setTimeout(()=>{lastDirection=wheelDistance=0},150)
  const delta=e.deltaX*(e.deltaMode===1?16:e.deltaMode===2?grid.clientWidth:1)
  const direction=Math.sign(delta),now=performance.now()
  if(Math.sign(wheelDistance)!==direction)wheelDistance=0
  // Ignore the low-energy tail of a swipe, but allow a deliberate reversal.
  if(direction===lastDirection&&(now-lastStep<145||Math.abs(delta)<4))return
  wheelDistance+=delta
  if(Math.abs(wheelDistance)>=(direction===lastDirection?110:44)){
    lastStep=now
    lastDirection=direction
    wheelDistance=0
    run(()=>rotate(direction))
  }
},{passive:false})
grid.addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea,.wxHours')||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault()
  grid.focus({preventScroll:true})
  run(()=>rotate(e.key==='ArrowRight'?1:-1))
})
window.addEventListener('resize',()=>{
  const compact=innerWidth<=660
  if(compact!==state.compact||moving){state.compact=compact;settle()}
})
reduce.addEventListener('change',settle)
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',appearance)
function displayChat(){
  const data=state.history.map(m=>`<div class="nd-question">${esc(m.question)}</div><div class="nd-answer">${esc(m.answer)}</div>`).join('')
  bubbles.innerHTML=data+(state.sending?'<p>Waiting for ChatGPT…</p>':state.chatError?`<p class="caution">${esc(state.chatError)}</p>`:data?'':'<p class="copy">Ask a question or open ChatGPT. Sending here uses the Themisto Chat shortcut and up to four previous exchanges from this window.</p>')
  bubbles.scrollTop=bubbles.scrollHeight
  $('[data-do="chat-new"]',chat).disabled=state.sending
  $('.nd-send',chat).disabled=state.sending
  updateExternal()
}
function updateExternal(){
  $('[data-do="external"]',chat).textContent=draft.value.trim()?'Copy and open ChatGPT':'Open ChatGPT'
}
draft.addEventListener('input',updateExternal)
function setChat(open,animate=true){
  if(open&&!state.prefs.showChat)return
  const changed=thread.hidden===open
  thread.hidden=!open
  launcher.hidden=open
  launcher.setAttribute('aria-expanded',String(open))
  if(open)displayChat()
  if(!animate)return
  const panel=open?thread:launcher
  if(changed&&!quiet())panel.animate([{opacity:0,transform:'scale(.82)'},{opacity:1,transform:'scale(1)'}],{duration:230,easing:'cubic-bezier(.2,.85,.25,1)'})
  ;(open?draft:launcher).focus({preventScroll:true})
}
async function sendChat(){
  const text=draft.value.trim()
  if(state.sending||!state.prefs.showChat)return
  if(!text){setChat(true);return}
  state.sending=true;state.chatError='';setChat(true)
  try{
    const response=await api('chat',{text,history:state.history.slice(-4).map(m=>({question:m.question,answer:m.answer.slice(0,5000)}))})
    state.history.push({question:text,answer:response.answer})
    if(draft.value.trim()===text)draft.value=''
    if(thread.hidden&&state.prefs.showChat)notice('ChatGPT replied. Open chat to read the answer.')
  }catch(e){state.chatError=e.name==='AbortError'?'The shortcut may have run before locking. Check before sending again.':e.message}
  finally{state.sending=false;displayChat()}
}
async function openChatGPT(){
  const text=draft.value
  const copy=text.trim()?navigator.clipboard?.writeText(text):null
  window.open('https://chatgpt.com/','_blank','noopener,noreferrer')
  if(text.trim()){
    try{if(!copy)throw Error();await copy;notice('Draft copied. Paste it into ChatGPT when ready.')}
    catch{draft.focus();draft.select();notice('Select Copy to use the draft in ChatGPT.')}
  }
}
function settings(){
  modal('settings','Settings',`<div class="list">
    ${tile('welcome','Quick setup','Appearance, clock and notifications','settings')}
    ${tile('app-options','App and clock',placementName(state.status.placement)+' · '+(state.prefs.seconds?'Seconds on':'Seconds off'),'display')}
    ${tile('playback-options','Media playback',state.status.players?.map(playerName).join(' · ')||'Off · Music and Spotify','player')}
    ${tile('layout','Widgets and motion',state.prefs.order.map(k=>titles[k]).join(' · '),'arrange')}
    ${tile('stock-settings','Stock','Page zoom and side shortcuts','markets')}
    ${tile('theme','Background',({peak:'Nature',silk:'Silk',contour:'Contour'})[state.prefs.theme],'palette')}
    ${tile('calendars','Apple Calendar',checkedCount()?checkedCount()+' selected':'Select your calendars','day')}
    ${tile('location','Weather',state.weather?.name||'Use your location or choose a city','weather')}
    ${tile('mail-settings','Apple Mail',state.status.mail?state.accounts.map(a=>a.provider).join(' · ')||'Connected':'Gmail and iCloud','mail')}
    ${tile('chat-settings','ChatGPT',state.prefs.showChat?'Button visible · Shortcut and separate window':'Button hidden','chat')}
    ${tile('sources','News',state.status.newsEnabled?'Sources and connection settings':'Off · Enable News','news')}
    ${tile('security','Secure Lock',state.status.secure.enabled?'On · Manage automatic locking':'Off · Protect the dashboard','lock')}
    ${tile('alerts','Notifications and login',state.status.paused?'Alerts paused':'Background updates','alerts')}
  </div>${actions(state.status.secure.enabled?btn('lock','Lock Now','pill','lock'):'',btn('privacy','About Themisto','bare'))}`)
}
function editCycle(change,key){
  const order=state.prefs.order.slice(),i=order.indexOf(key)
  if(i<0&&Object.hasOwn(titles,key))order.push(key)
  else if(change==='hide'&&order.length>1)order.splice(i,1)
  else if(change==='up'&&i>0)order.splice(i-1,0,...order.splice(i,1))
  else if(change==='down'&&i>=0&&i<order.length-1)order.splice(i+1,0,...order.splice(i,1))
  arrange(order)
  showLayout()
  const row=$('[data-row="'+key+'"]',dialog)
  ;(row?.querySelector('[data-do="'+change+'"]:not(:disabled)')||row?.querySelector('button:not(:disabled)'))?.focus()
}
function showLayout(){
  const {order,centre}=state.prefs
  const extra=Object.keys(titles).filter(k=>!order.includes(k))
  const move=(k,action,label,disabled)=>btn(action,label,'pill','',k,
    `aria-label="${label} ${titles[k]}" ${disabled?'disabled':''}`)
  modal('layout','Widgets and motion',`<p class="hint">Swipe, drag or use arrow keys to cycle. Escape returns to your starting widget. Hidden services stay connected.</p>
  <label>Starting widget<select data-change="centre">${order.map(k=>opt(k,titles[k],k===centre)).join('')}</select></label>
  <div class="stack">${order.map((k,i)=>`<div class="cycleRow" data-row="${k}"><strong>${titles[k]}</strong><div>${move(k,'up','Up',!i)}${move(k,'down','Down',i===order.length-1)}${move(k,'hide','Hide',order.length===1)}</div></div>`).join('')}
  ${extra.map(k=>`<div class="cycleRow" data-row="${k}">${titles[k]}${move(k,'include','Show',false)}</div>`).join('')}</div>
  <div class="group">
  ${toggle('showWeather','Weather beside clock',state.prefs.showWeather)}
  ${toggle('motion','Reduce motion',state.prefs.motion==='reduced')}
  ${toggle('opaque','Increase opacity',state.prefs.opaque)}
  <p class="hint">Themisto also follows your Mac’s accessibility settings.</p></div>
  ${actions(btn('close','Done','pill primary'),btn('reset-layout','Reset layout'))}`,'settings')
}
function themes(){
  modal('theme','Background',`<div class="gallery">${Object.entries({peak:'Nature',silk:'Silk',contour:'Contour'}).map(([id,name])=>`<button type="button" class="themeChoice" aria-pressed="${id===state.prefs.theme}" data-do="pick-theme" data-value="${id}"><span class="swatch"><canvas aria-hidden="true" width="256" height="144"></canvas></span>${name}</button>`).join('')}</div>
  <p class="hint">Light, darkness and rain reflect the time and local conditions. Your widget order stays the same.</p>${actions(btn('close','Done','pill primary'))}`,'settings')
  $$('.themeChoice').forEach(b=>thumbnail(b.dataset.value,$('canvas',b)))
}
function alerts(){
  const {alerts:items,login,paused}=state.status
  modal('alerts','Notifications and login',`<p class="hint">Themisto checks enabled alerts while your Mac is awake, even with the dashboard closed. Notification previews omit personal details.</p>
  <div class="group">${[['timer','Timer completion'],['agenda','Calendar clashes'],['rain','Rain likely in the next hour'],['news','Major developing stories']].map(([k,t])=>k==='news'&&!state.status.newsEnabled?btn('sources','News alerts require News · Review','bare'):toggle('alert',t,items.includes(k),k)).join('')}
  ${toggle('pause','Pause all alerts',paused)}</div>
  <div class="group">${toggle('login','Start Themisto when I log in',login==='on')}
  ${login==='on'?'<p class="hint">Themisto starts without opening the dashboard.</p>':actions(mac('login',login==='approval'?'Approve in Login Items':'Open Login Items'))}</div>
  ${actions(btn('close','Done','pill primary'))}`,'settings')
}
function security(){
  const config=state.status.secure
  const triggers=[['close','Closing the window'],['sleep','Mac sleep'],['user','Switching user accounts'],['focus','Switching apps'],['idle','Inactivity']]
  modal('security','Secure Lock',`<p class="hint">Use Mac authentication to protect the dashboard. This does not encrypt data or stop alerts. Each new launch starts locked when enabled.</p>
    ${toggle('secure','Secure Lock',config.enabled,'enabled')}
    ${config.enabled?`<h3>Lock automatically</h3><div class="group">${triggers.map(([key,title])=>toggle('secure',title,config[key],key)).join('')}
    ${config.idle?`<label>Lock after<select data-change="secure" data-value="minutes">${[1,5,15,30].map(n=>opt(n,n===1?'1 minute':n+' minutes',n===config.minutes)).join('')}</select></label>`:''}</div>
    <p class="hint">Locking keeps unsaved drafts in memory. Closing the window or quitting clears them.</p>${actions(btn('lock','Lock Now','pill','lock'))}`:''}`,'settings')
}
function clearPanels(...keys){
  cancelMotion()
  for(const key of keys){
    cached.delete(key)
    panels.get(key)?.replaceChildren()
  }
}
let newsVersion=0,calendarChange=0
function clearNews(){
  newsVersion++
  state.news=null
  state.pending.delete('news')
  delete state.errors.news
  clearPanels('news')
  if(['story','all-news','sources'].includes(state.screen))closeDialog()
}
function updateProviderCount(){
  const form=$('#providers')
  if(!form)return
  const selected=$$('[name=provider]:checked',form)
  const google=selected.filter(input=>input.dataset.search==='true').length
  const total=$$('[name=provider]',form).length
  $('#providerCount',form).textContent=`${selected.length} of ${total} selected · ${google} via Google News`
  $('button[type=submit]',form).disabled=!selected.length||!!form.dataset.busy
}
function selectProviders(value){
  for(const input of $$('#providers [name=provider]'))input.checked=value
  updateProviderCount()
}
function chooseProviders(){
  const {providers,newsEnabled}=state.status
  const categories=[...new Set(providers.map(p=>p.category))]
  const rows=categories.map(category=>{
    const options=providers.filter(p=>p.category===category).map(p=>`<label class="toggle"><span>${esc(p.name)}<small>${p.search?'Via Google News':'Direct feed'}</small></span><input name="provider" data-search="${!!p.search}" type="checkbox" switch role="switch" value="${esc(p.name)}" ${newsEnabled&&p.selected?'checked':''}></label>`).join('')
    return `<fieldset><legend>${esc(category)}</legend>${options}</fieldset>`
  }).join('')
  modal('providers','Choose news providers',`<p class="hint">${newsEnabled?'Your saved choices apply until you save changes.':'No feeds will be contacted until you save.'} Choose one or more sources. Selected services receive your IP address.</p>
    <form id="providers" class="stack">
    <div class="line"><output class="hint" id="providerCount" aria-live="polite"></output>
    ${actions(btn('select-providers','Select all','bare'),btn('clear-providers','Clear all','bare'))}</div>
    <div class="providerList">${rows}</div>
    ${actions('<button type="submit" class="pill primary">Save and fetch</button>',btn('close','Cancel'),newsEnabled?btn('disable-news','Turn off News','bare'):'')}</form>`,'sources')
  updateProviderCount()
}
async function setNews(providers){
  refreshVersion++
  const ticket=++newsVersion
  const status=await api('news/consent',{providers})
  if(ticket!==newsVersion)return
  refreshVersion++
  state.status=status
  clearNews()
  if(state.screen==='providers')closeDialog()
  render(true)
  if(status.newsEnabled){
    showSources()
    await loadService('news')
    if(state.screen==='sources')showSources()
  }
}
function showSources(){
  if(!state.status.newsEnabled)return modal('sources','News is off',`<p>${newsDisclosure}</p>${actions(btn('enable-news','Enable News','pill primary'))}`,'settings')
  const data=state.news
  modal('sources','News sources',`<p class="hint">Today’s coverage uses the Mac’s local date. Themisto ranks recent lead stories and groups similar reports. Feeds refresh about every 15 minutes while in use.</p>
   <div class="stack">${data?.sources?.map(s=>`<div class="line"><span>${esc(s.name)}${s.search?' *':''}</span><small>${!s.updated?'Unavailable':Date.now()-s.updated>1200000?'Saved · '+elapsed(s.updated):s.fresh?'Updated '+clock(s.updated):'No reports today'}</small></div>`).join('')||'Checking sources…'}</div>
   <p class="hint">* Publisher-specific searches through Google News. Links open the original story or its Google News redirect. Coverage and publication times vary.</p>${actions(btn('providers','Choose providers'),btn('refresh-news','Refresh','pill','refresh'),btn('all-news','All stories'),btn('disable-news','Turn off News','bare'))}`,'settings')
}
function allNews(){
  if(!state.status.newsEnabled)return showSources()
  const list=todayOnly(state.news?.stories||[])
  const past=(state.news?.stories||[]).filter(s=>dayKey(s.time)!==dayKey())
  const cards=items=>items.map(s=>tile('story',s.title,s.source+' · '+elapsed(s.time),'',s.id)).join('')
  modal('all-news','Top stories',`<div class="list">${cards(list)||'Waiting for today’s reports.'}</div>${past.length?`<h3>Earlier · ${shortDate(past[0].time)}</h3><div class="list">${cards(past)}</div>`:''}${actions(btn('sources','News sources'))}`)
}
function showStory(id){
  const s=state.news?.stories.find(item=>item.id===id)
  if(!s)return allNews()
  const links=s.links.map(l=>`<a class="tile" href="${link(l.url)}" target="_blank" rel="noopener noreferrer"><span class="wrap">${esc(l.source)}</span>${icon('external')}</a>`).join('')
  modal('story','Top stories',`<p class="readout wrap">${esc(s.title)}</p><p class="hint">${esc(s.source)} · ${shortDate(s.time)} at ${clock(s.time)}</p><div class="list">${links}</div><p class="hint">Read the full report on the publisher’s site. Some publishers require a subscription.</p>`,'all-news')
}
function overview(){
  modal('overview','Daily overview',briefPanel(false)+actions(btn('date','Schedule','pill','day'),btn('forecast','Weather','pill','weather'),btn('all-news',state.status.newsEnabled?'News':'News off','pill','news'),btn(state.status.mail?'all-mail':'mail-settings','Email Inbox','pill','mail')))
}
function privacy(){
  modal('privacy','About Themisto',`${subtitle('Local to this Mac','Open Dashboard brings up the Mac window. Themisto remembers your settings and selected calendars.')}
  ${subtitle('Private data','Message bodies and chats stay in memory. Only a question you send and recent turns from this chat go to the shortcut. The separate window only receives text you paste yourself.')}
  ${subtitle('Mac controls','Connected players provide track titles and artists while the dashboard is in use. Focus and some displays use your own Shortcuts. Check their actions first.')}
  ${subtitle('Online services','Saved news feeds contact selected publishers or Google News. Open-Meteo receives a city search or rounded coordinates when weather is enabled.')}
  <p class="hint">After consent, Google Finance receives searches, opened listings and your IP address. Your watchlist stays on this Mac.</p>
  <p class="hint">Themisto v${esc(state.status.version || "preview")} · Build ${esc(state.status.build)} · MIT · ${jump('https://open-meteo.com/','Weather by Open-Meteo')} · ${jump('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}</p>`,'settings')
}

// Calendar selection, navigation and a guarded event editor.
function calendars(){
  const {enabled,calendars:list}=state.agenda
  if(!enabled)return modal('calendars','Apple Calendar',`<p>Allow Themisto to show and edit events using Apple Calendar on this Mac.</p><p class="hint">macOS requires Full Access to read events. You’ll choose which calendars to display before Themisto loads your schedule.</p>${actions(btn('calendar-connect','Allow calendar access','pill primary'),mac('calendar','Open Calendar'))}`,'settings')
  modal('calendars','Choose calendars',`<p class="hint">Only selected calendars contribute to your schedule, daily overview and clash alerts. Disconnecting forgets the selection.</p>
    <form id="choose" class="stack"><div class="group">${list.map(c=>`<label class="toggle"><span class="wrap"><i class="dot" style="background:${esc(c.colour)}"></i>${esc(c.name)}<small>${esc(c.source)}${c.writable?'':' · Read only'}</small></span><input type="checkbox" switch role="switch" name="cal" value="${esc(c.id)}" ${c.selected?'checked':''}></label>`).join('')||'No calendars were found. Check Apple Calendar.'}</div>
    ${actions('<button class="pill primary" type="submit">Save selection</button>',btn('calendar-disconnect','Disconnect','bare'))}</form>`,'settings')
}
function clearCalendar(){
  agendaVersion++
  state.agenda={enabled:false,calendars:[]}
  state.events=[];state.conflicts=[]
  editing=null;pendingChange=null
  delete state.errors.day
  clearPanels('day','brief')
  if(['edit','delete','date','overview','event','calendars','need-calendar'].includes(state.screen))closeDialog()
}
async function updateCalendars(route,params){
  const ticket=++calendarChange
  refreshVersion++;agendaVersion++
  if(route==='disconnect'){clearCalendar();render(true)}
  const agenda=await api('calendar/'+route,params)
  if(ticket!==calendarChange)return
  refreshVersion++
  const inPicker=state.screen==='calendars'
  clearCalendar()
  state.agenda=agenda;state.status.calendar=agenda.enabled;state.status.revision=agenda.revision
  render(true)
  if(route==='connect'&&inPicker)calendars()
  if(route==='choose')await refreshAgenda()
  if(route!=='connect')notice(route==='choose'?'Calendar selection saved.':'Calendar disconnected.')
}
function dateView(){
  const date=state.day
  modal('date','Schedule',`<div class="line">${circle('go-day','Previous day','prev','-1')}<input aria-label="Date" type="date" id="chosenDay" value="${esc(date)}" style="width:auto;max-width:62%" min="1900-01-02" max="2199-12-30">${circle('go-day','Next day','next','1')}</div>
    <div class="line"><h3>${esc(dayTitle(date))}</h3>${btn('go-day','Today','pill','','0')}</div>
    ${state.conflicts.length?'<p class="note">Some events overlap. Look for the clash labels below.</p>':''}
    <div id="dayRows">${!checkedCount()?'Select a calendar to show events.':state.errors.day?esc(state.errors.day):state.events.map(eventRow).join('')||'No events scheduled.'}</div>
    ${actions(btn('new','Add event','pill primary','plus'),btn('calendars','Calendars'),mac('calendar','Open Calendar'))}`)
}
async function changeDay(key,open=true){
  if(!key||key<'1900-01-02'||key>'2199-12-30')return
  state.day=key;state.events=[];state.conflicts=[]
  const stamp=screenVersion
  await refreshAgenda()
  if(open&&stamp===screenVersion&&state.day===key)dateView()
}
let editing=null,pendingChange=null
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone
function startEdit(e){
  const writable=state.agenda.calendars.filter(c=>c.selected&&c.writable)
  if(!e&&!writable.length){
    return modal('need-calendar','Add event',`<p>Choose a writable calendar before adding an event.</p>${actions(btn('calendars','Choose calendars','pill primary'))}`,'date')
  }
  const now=Date.now(),start=state.day===dayKey()?Math.ceil((now+60000)/1800000)*1800000:+new Date(state.day+'T09:00')
  editing=e||{title:'',location:'',notes:'',calendar:writable[0].id,start,end:start+3600000,writable:true}
  pendingChange=null
  drawEditor()
}
function drawEditor(){
  const e=editing,model=pendingChange||e,readOnly=!e.writable
  const options=state.agenda.calendars.filter(c=>c.id===e.calendar||c.selected&&c.writable&&!e.repeat)
  const type=model.allDay?'date':'datetime-local'
  const start=model.allDay?dayKey(model.start):localStamp(model.start)
  const end=model.allDay?moveDay(dayKey(model.end),-1):localStamp(model.end)
  const text=e.guests?'This event has participants. Apple Calendar may notify them of changes.':''
  if(readOnly)return modal('event',e.title,`<p>Read only · ${esc(options[0]?.name)}</p>
    <p>${esc(start.replace('T',' '))} – ${esc(end.replace('T',' '))} · ${esc(zone())}</p>
    <p class="preserved">${esc(e.location)}</p><p class="preserved">${esc(e.notes)}</p>${actions(mac('calendar','Open Calendar'))}`,'date')
  modal('edit',e.id?'Edit event':'Add event',`<form class="stack" id="editEvent" autocomplete="off">
    ${field('Title','title',model.title,'text','required maxlength="1024" autocomplete="off"')}
    <label>Calendar<select name="calendar">${options.map(c=>opt(c.id,c.name+' · '+c.source,model.calendar===c.id)).join('')}</select></label>
    ${toggle('allDay','All day',model.allDay)}
    <div class="split">${field('Starts','start',start,type,'required')}${field('Ends','end',end,type,'required')}</div>
    <p class="hint" id="duration">${esc(zone())} · ${duration(model.end-model.start)}</p>
    ${e.id?(e.repeat?`<label>Apply changes to<select name="scope">${opt('single','This occurrence',model.scope!=='future')}${e.detached?'':opt('future','This and future occurrences',model.scope==='future')}</select></label>`:''):`<label>Repeat<select name="frequency">${['Never','Daily','Weekly','Monthly','Yearly'].map(t=>opt(t.toLowerCase(),t,false)).join('')}</select></label>`}
    ${field('Location','location',model.location)}
    <label>Notes<textarea name="notes" rows="3">${esc(model.notes)}</textarea></label>
    ${text?`<p class="note">${text}</p>`:''}
    <div id="conflict"></div><div class="line">${e.id?btn('remove','Delete event','pill danger'):btn('close','Cancel')}
      <button class="pill primary" type="submit">${e.id?'Save changes':'Add event'}</button></div></form>`,'date',e.id?'':'[name=title]')
  showDuration()
}
function rangeFromEditor(form){
  return eventRange(form.elements.start.value,form.elements.end.value,$('[data-change="allDay"]',form).checked)
}
function showDuration(){
  const f=$('#editEvent')
  if(!f)return
  try{
    const r=rangeFromEditor(f)
    const days=r.allDay?Math.round((r.end-r.start)/86400000):0
    $('#duration').textContent=zone()+' · '+(r.allDay?days+' day'+(days===1?'':'s')+' · end date included':duration(r.end-r.start))+(editing.zone&&editing.zone!=='Floating'&&editing.zone!==zone()?' · Original zone '+editing.zone:'')
  }catch(e){$('#duration').textContent=e.message}
}
function eventPayload(form){
  const values=Object.fromEntries(new FormData(form))
  return {...values,...rangeFromEditor(form),id:editing.id||'',original:editing.start,version:editing.version||''}
}
function confirmRemoval(){
  const form=$('#editEvent')
  try{pendingChange=eventPayload(form)}catch{pendingChange=null}
  const scope=form.elements.scope?.value||'single'
  modal('delete','Delete event?',`<p class="preserved">${esc(editing.title)} · ${esc(fullDate(editing.start))}${editing.allDay?'':' at '+clock(editing.start)}</p>
    <p class="note">${scope==='future'?'This deletes this occurrence and every future occurrence.':editing.repeat?'Only this occurrence will be deleted.':'This removes the event from Apple Calendar.'}${editing.guests?' Participants may be notified.':''}</p>
    ${actions(btn('cancel-delete','Cancel'),btn('delete','Delete from Calendar','pill danger','',scope))}`)
}
async function saveEvent(payload,deleting=false){
  const currentEditor=editing
  const answer=await api(deleting?'calendar/delete':'calendar/save',payload)
  if(editing!==currentEditor)return
  if(answer.conflict){
    if(deleting)drawEditor()
    await refreshAgenda()
    if(editing!==currentEditor)return
    const latest=state.events.find(e=>e.id===currentEditor.id&&e.start===currentEditor.start)||state.events.find(e=>e.id===currentEditor.id)
    if(!$('#conflict'))return
    $('#conflict').innerHTML=`<p class="note">Calendar changed elsewhere. Your draft is still above. ${latest?'Latest version · '+esc(latest.title)+' at '+clock(latest.start):'The original event may have moved or been deleted.'}</p>${actions(latest?btn('event','Load latest','pill','',latest.version):'',btn('date','View day'))}`
    $('#conflict').scrollIntoView({block:'nearest'})
    return
  }
  if(!deleting)state.day=dayKey(payload.start)
  if(editing===currentEditor)closeDialog()
  editing=null;pendingChange=null
  await refreshAgenda();notice(deleting?'Event deleted.':'Saved to Apple Calendar.')
}
function locationSettings(){
  modal('location','Weather location',`<p class="hint">Themisto uses approximate coordinates for the Open-Meteo forecast. Location updates about hourly when in use. A manual city stays selected until you change it.</p>
    ${state.status.weather?`<p class="note">${esc(state.weather?.name||'Weather enabled')}${state.weather?.updated?' · Updated '+clock(state.weather.updated):''}</p>`:''}
    ${actions(btn('device','Use my location','pill primary','location'))}
    <form class="stack group" id="citySearch">${field('Or search by city','query','','search','autocomplete="off" minlength="2" maxlength="80" placeholder="Manchester" required')}<div class="actions"><button class="pill" type="submit">Search</button></div></form>
    <div id="results" class="list"></div>
    ${actions(state.status.weather?btn('off-weather','Remove location','bare'):'',current()?btn('forecast','View forecast'):'')}
    <p class="hint">${jump('https://open-meteo.com/','Weather by Open-Meteo')} · ${jump('https://www.geonames.org/','City data by GeoNames')}</p>`,'settings')
}
let placeVersion=0
async function usePlace(id){
  const request=++placeVersion
  $('#formMessage').textContent=id==='device'?'Checking your location…':'Updating the forecast…'
  let data
  try{data=await api('weather/place',{id})}
  catch(error){
    if(request!==placeVersion||suspended||error.name==='AbortError')return
    // A city can be saved before its first forecast fails. Keep removal available.
    const status=await api('status')
    if(request!==placeVersion)return
    state.status.weather=status.weather
    state.status.device=status.device
    state.weather=null
    render()
    if(state.screen==='location')locationSettings()
    throw error
  }
  if(request!==placeVersion)return
  state.weather=id==='off'?null:data
  state.status.weather=id!=='off';state.status.device=id==='device'
  delete state.errors.weather
  render()
  if(state.screen==='location'){if(current())forecast();else closeDialog()}
}
function forecast(){
  if(!current())return locationSettings()
  const d=state.weather,w=current(),rain=forecastSlots(d)[0]?.rain
  modal('forecast',d.name,`<div class="line"><div class="nd-weather">${degree()}</div><div>${forecastKind(w.weather_code,!w.is_day)}<small>Feels like ${temp(w.apparent_temperature)} · ${readingValue(w.wind_speed_10m,' mph')}</small></div></div>
    ${d.stale||Date.now()-d.updated>3600000?'<p class="note">Showing a saved forecast. Refresh to check current conditions.</p>':''}
    ${weatherDetails(d)}<div>${weatherHours()}<p class="hint">${rain!=null?rain+'% chance of precipitation in the next hour. ':''}Local forecast time · ${esc(d.timezone)}</p></div>
    <div><div class="line"><h3>Seven days</h3><small>Rain · Low / High °C</small></div>${forecastRows()}</div>
    ${actions(btn('location','Change location','pill','location'),btn('refresh-weather','Refresh','pill','refresh'))}
    <p class="hint">Updated ${clock(d.updated)} · ${jump('https://open-meteo.com/','Open-Meteo')} · ${jump('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}</p>`)
}
function mailSettings(){
  const on=state.status.mail
  const status=state.accounts.map(a=>`<div class="line"><strong>${esc(a.provider)}</strong><small>${esc(state.boxes.get(a.id)?.error||a.name)}</small></div>`).join('')
  modal('mail-settings','Apple Mail',`<p>Themisto uses your Gmail and iCloud accounts in Mail. It reads the full text when you open a message. Replies and attachments stay in Mail.</p>
  <p class="hint">Open Mail, then choose ${on?'Refresh accounts':'Connect Mail'} and allow Automation when prompted. You can change access in System Settings › Privacy &amp; Security.</p>
  ${status?`<div class="stack">${status}</div>`:''}
  ${state.errors.mail?`<p class="note">${esc(state.errors.mail)}</p>`:''}
  ${actions(btn('mail-connect',on?'Refresh accounts':'Connect Mail','pill primary'),mac('mail','Open Mail'))}
  ${on?actions(btn('all-mail','Email Inbox'),btn('mail-disconnect','Disconnect','bare')):''}`,'settings')
}
function allMail(){
  if(!state.status.mail)return mailSettings()
  const list=rows()
  modal('all-mail','Email Inbox',`${accountOptions()}<div class="line">${mac('compose','Compose')}${btn('refresh-mail','Refresh','pill','refresh')}</div>
    <div class="list">${list.map(m=>tile('message',m.title,(m.unread?'Unread · ':'')+sender(m.from)+' · '+m.provider+' · '+shortDate(m.time)+' '+clock(m.time),'',JSON.stringify([m.account,m.id]))).join('')||esc(state.errors.mail||'No messages to show.')}</div>
    ${actions(...state.accounts.filter(a=>(!state.selected||state.selected===a.id)&&state.boxes.get(a.id)?.more).map(a=>btn('more-mail','More from '+a.provider,'pill','',a.id)),btn('mail-settings','Accounts','bare'))}`)
}
async function message(value){
  const [account,id]=JSON.parse(value),m=rows().find(r=>r.id===id&&r.account===account)
  if(!m)return allMail()
  state.reading={account,id}
  modal('message',accountName(account),`<h3 class="wrap">${esc(m.title)}</h3>
    <p class="meta">${esc(m.from)}<br>${fullDate(m.time)} · ${clock(m.time)}</p>
    ${actions(btn('open-message','Open in Mail','pill primary','external'),mac('compose','Compose'))}
    <p class="hint">Reply or view attachments in Mail.</p><div class="preserved" id="body">Loading message…</div>`,'all-mail')
  const stamp=screenVersion
  try{
    const data=await api('mail/read',{account,id})
    if(stamp===screenVersion)$('#body').textContent=data.body
  }catch(e){if(stamp===screenVersion)$('#body').textContent=e.message}
}
function chatSettings(){
  modal('chat-settings','ChatGPT',`${toggle('showChat','Show ChatGPT button',state.prefs.showChat)}
    ${subtitle('In the dashboard','Set up a shortcut named Themisto Chat. Themisto passes your question and up to four recent exchanges from this window. Your mail, calendar and location are never attached.')}
    <ol class="stack"><li>Open Shortcuts, create <strong>Themisto Chat</strong> and accept Text as Shortcut Input.</li><li>Add <strong>Use Model</strong>. Select Extension Model (ChatGPT) and set the prompt to the Shortcut Input variable. Turn Follow Up off.</li><li>Return the model response with <strong>Stop and Output</strong>. Choose plain text if offered.</li></ol>
    ${actions(mac('shortcuts','Open Shortcuts'),btn('check-chat','Check shortcut'))}
    <p id="shortcutStatus" class="hint">${jump('https://support.apple.com/guide/shortcuts-mac/use-apple-intelligence-in-shortcuts-mchl91750563/mac','Apple’s setup guide')}</p>
    ${subtitle('Separate window','Open regular ChatGPT for a new or existing conversation. With a draft, only your unsent text is copied. Paste and send it yourself. The two histories are separate.')}
    ${actions(btn('external',draft.value.trim()?'Copy and open ChatGPT':'Open ChatGPT','pill primary','external'),state.prefs.showChat?btn('enter-chat','In dashboard'):'')}
    <p class="hint">If pop-ups are blocked, ${jump('https://chatgpt.com/','open ChatGPT directly')}.</p>`,'settings')
}


async function refreshAgenda(){
  const stamp=++agendaVersion
  if(!state.agenda.enabled||!checkedCount()){state.events=[];state.conflicts=[];render();return}
  try{
    const result=await api('calendar/day',{date:+new Date(state.day+'T12:00')})
    if(stamp!==agendaVersion)return
    state.events=result.events;state.conflicts=result.collisions;state.status.revision=result.revision
    delete state.errors.day
  }catch(e){if(stamp===agendaVersion)state.errors.day=e.message}
  render()
}
async function loadBox(a,force=false,more=false){
  const id=a.id, before=state.boxes.get(id), offset=more?before?.offset||0:0
  try{
    const info=await api('mail/list',{account:id,offset,force})
    if(!state.accounts.includes(a))return
    state.boxes.set(id,{rows:[...(more?before.rows:[]),...info.rows],more:info.more,offset:offset+15})
  }catch(e){
    if(state.accounts.includes(a))state.boxes.set(id,{...before,error:e.message})
  }
  render()
}
async function loadService(key,force=false,explicit=false){
  if(suspended||state.pending.has(key)||key==='news'&&!state.status.newsEnabled)return
  const ticket=newsVersion,generation=bridgeGeneration
  const currentJob=()=>generation===bridgeGeneration&&(key!=='news'||ticket===newsVersion)
  state.pending.add(key);delete state.errors[key];render()
  try{
    if(key==='mail'){
      if(!explicit&&!state.status.mail)return
      const {accounts}=await api('mail/accounts',{explicit})
      state.accounts=accounts
      if(!accounts.some(a=>a.id===state.selected))state.selected=''
      if(explicit){state.status.mail=true;state.boxes.clear()}
      await Promise.all(accounts.map(a=>loadBox(a,force)))
    }else if(key==='weather'){
      if(state.status.weather){
        const place=placeVersion
        const result=await api('weather',{force})
        if(place===placeVersion&&state.status.weather)state.weather=result
      }
    }else if(key==='news'){
      const value=await api('news',{force})
      if(currentJob()&&state.status.newsEnabled)state.news=value
    }
  }catch(e){if(currentJob())state.errors[key]=e.message}
  finally{if(currentJob()){state.pending.delete(key);render()}}
}
function applySetup(config){
  const allowed=config.agenda.calendars.filter(c=>c.selected).map(c=>c.id)
  const previous=state.agenda.calendars.filter(c=>c.selected).map(c=>c.id)
  if(state.agenda.enabled&&!config.agenda.enabled||previous.some(id=>!allowed.includes(id)))clearCalendar()
  if(!config.status.newsEnabled&&(state.status.newsEnabled||state.news))clearNews()
  state.status=config.status;state.agenda=config.agenda;state.prefs=carouselPrefs(config.prefs)
  if(!state.status.mail){state.accounts=[];state.boxes.clear()}
  if(!state.status.weather)state.weather=null
  if(state.focus&&!shown().includes(state.focus))state.focus=null
  state.lastSync=Date.now()
}
async function refresh(force=false){
  const stamp=++refreshVersion
  const config=await api('setup')
  if(stamp!==refreshVersion)return
  applySetup(config)
  render()
  await Promise.all([refreshAgenda(),...['news','weather','mail'].map(k=>loadService(k,force))])
  if(force)notice(Object.keys(state.errors).length?'Updated available services. Check Settings for details.':'Dashboard refreshed.')
}
async function change(name,el){
  const value=el.dataset.value,on=el.checked
  switch(name){
    case 'secure':{
      el.disabled=true
      try{
        state.status=await api('secure',{key:value,value:value==='minutes'?Number(el.value):on})
      }finally{
        if(state.screen==='security')security()
        appearance()
      }
      break
    }
    case 'stock-zoom':await savePrefs({[value]:Number(el.value)});render();break
    case 'stock-slot':await setStockSlot(Number(value),el.value);break
    case 'seconds':savePrefs({seconds:on});updateClock();break
    case 'placement':
      el.disabled=true
      try{state.status=await api('placement',{choice:el.value})}
      finally{el.value=state.status.placement||'menu';el.disabled=false}
      break
    case 'player':await choosePlayer(value,on,el);break
    case 'centre':arrange(state.prefs.order,el.value);break
    case 'showChat':
      savePrefs({showChat:on});render();chatSettings()
      $('[data-change=showChat]',dialog)?.focus({preventScroll:true})
      break
    case 'showWeather':savePrefs({showWeather:on});render();break
    case 'motion':savePrefs({motion:on?'reduced':'smooth'});settle();break
    case 'opaque':savePrefs({opaque:on});break
    case 'pause':state.status=await api('pause',{paused:on});render();break
    case 'login':state.status=await api('login',{enable:on});alerts();break
    case 'alert':{
      const items=new Set(state.status.alerts);on?items.add(value):items.delete(value)
      state.status=await api('alerts',{alerts:[...items],enabling:on});break
    }
    case 'allDay':{
      const {start,end}=$('#editEvent').elements
      const a=start.value.slice(0,10),b=end.value.slice(0,10)
      start.type=end.type=on?'date':'datetime-local'
      start.value=a+(on?'':'T09:00');end.value=b+(on?'':'T10:00')
      showDuration();break
    }
  }
}
const commands={
  welcome,'skip-setup':()=>finishWelcome(false),'apply-setup':()=>finishWelcome(true),
  'welcome-theme':key=>$$('.themeChoice',dialog).forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.value===key))),
  'app-options':appOptions,'playback-options':playbackOptions,quick:openQuick,'dismiss-timer':dismissTimer,
  'tool-tab':openQuick,'time-action':timeAction,'focus-action':focusAction,
  'adjust-level':adjustLevel,'media-action':mediaAction,'retry-player':()=>pollPlayer(true),
  settings,layout:showLayout,theme:themes,alerts,sources:showSources,story:showStory,'all-news':allNews,overview,privacy,
  location:locationSettings,forecast,calendars,date:dateView,'mail-settings':mailSettings,'all-mail':allMail,
  'chat-settings':chatSettings,close:dismissDialog,refresh:()=>refresh(true),
  'pick-theme':theme=>{savePrefs({theme});$$('.themeChoice').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===theme)))},
  ...Object.fromEntries(['up','down','hide','include'].map(action=>[action,k=>editCycle(action,k)])),
  'centre-widget':key=>rotate(shown().indexOf(key)<2?-1:1,key),
  'show-weather':()=>shown()[2]==='weather'?forecast():rotate(1,'weather'),
  'reset-layout':()=>{arrange(carouselPrefs().order,'day');showLayout()},
  'calendar-connect':()=>updateCalendars('connect',{}),'calendar-disconnect':()=>updateCalendars('disconnect',{}),
  today:centreToday,
  'pick-day':key=>changeDay(key,false),
  'go-day':n=>changeDay(+n?moveDay(state.day,+n):dayKey()),
  new:()=>startEdit(null),event:version=>{const e=state.events.find(item=>item.version===version);if(e)startEdit(e);else dateView()},
  remove:confirmRemoval,'cancel-delete':drawEditor,delete:scope=>saveEvent({id:editing.id,original:editing.start,version:editing.version,scope,confirmed:true},true),
  device:()=>usePlace('device'),'off-weather':()=>usePlace('off'),place:usePlace,
  'refresh-weather':async()=>{await loadService('weather',true);if(state.screen==='forecast')forecast()},
  'refresh-news':async()=>{await loadService('news',true);if(state.screen==='sources')showSources()},
  'mail-connect':async()=>{
    $('#formMessage').textContent='Waiting for Apple Mail…'
    await loadService('mail',true,true)
    if(state.screen==='mail-settings')mailSettings()
  },
  'mail-disconnect':async()=>{
    await api('mail/disconnect');state.status.mail=false;state.accounts=[];state.selected='';state.boxes.clear();state.reading=null
    closeDialog();render()
  },
  filter:id=>{state.selected=id;render();if(state.screen==='all-mail')allMail()},
  message,'open-message':()=>api('mail/open',state.reading),
  'more-mail':async id=>{
    await loadBox(state.accounts.find(a=>a.id===id),false,true)
    if(state.screen==='all-mail'){const top=dialog.scrollTop;allMail();dialog.scrollTop=top}
  },
  'refresh-mail':async()=>{await loadService('mail',true);if(state.screen==='all-mail')allMail()},
  'chat-toggle':()=>setChat(thread.hidden),'chat-close':()=>setChat(false),
  'enter-chat':()=>{closeDialog();setChat(true)},
  'chat-new':()=>{state.history=[];state.chatError='';displayChat();draft.focus()},
  'check-chat':async()=>{
    const output=$('#shortcutStatus')
    const {ready}=await api('chat/check')
    output.textContent=ready?'Themisto Chat found. Send a question to test its response.':'Themisto Chat was not found. Check the name and Shortcuts access.'
  },
  'quick-lock':()=>state.status.secure.enabled?api('lock'):security(),
  external:openChatGPT,mac:app=>api('open',{app}),lock:()=>api('lock'),security,
  'select-providers':()=>selectProviders(true),'clear-providers':()=>selectProviders(false),
  'enable-news':chooseProviders,providers:chooseProviders,'disable-news':()=>setNews([])
}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-do]')
  if(!el){
    const side=event.target.closest('article[data-panel]:not([data-col="2"])')
    if(side&&!event.target.closest('button,a,input,select,textarea'))run(()=>commands['centre-widget'](side.dataset.panel))
    return
  }
  if(el.disabled)return
  const key=el.dataset.do
  if(!Object.hasOwn(commands,key))return
  const busy=['enable-news','disable-news','calendar-connect','delete','mail-connect','place','device','off-weather','check-chat','refresh','more-mail','refresh-mail'].includes(key)
  if(busy)el.disabled=true
  if(dialog.open)$('#formMessage').textContent=''
  run(async()=>{try{await commands[key](el.dataset.value)}finally{if(busy)el.disabled=false}})
})
document.addEventListener('change',e=>{
  const el=e.target
  if(el.name==='provider')return updateProviderCount()
  if(el.id==='chosenDay')return run(()=>changeDay(el.value))
  if(el.dataset.change)run(async()=>{
    try{await change(el.dataset.change,el)}catch(error){el.checked=!el.checked;throw error}
  })
})
document.addEventListener('input',e=>{if(e.target.closest('#editEvent'))showDuration()})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target
  if(form.id==='question')return run(sendChat)
  if(form.dataset.busy)return
  form.dataset.busy='1'
  const buttons=$$('button',form);buttons.forEach(b=>b.disabled=true)
  $('#formMessage').textContent=''
  run(async()=>{
    try{
      const data=new FormData(form)
      if(form.id==='providers'){
        const names=data.getAll('provider')
        if(!names.length)throw Error('Choose at least one provider or leave News off.')
        await setNews(names)
      }
      if(form.id==='choose')await updateCalendars('choose',{ids:data.getAll('cal')})
      if(form.id==='editEvent')await saveEvent(eventPayload(form))
      if(form.id==='citySearch'){
        const result=$('#results');result.textContent='Looking up cities…'
        const {cities}=await api('weather/search',{query:data.get('query')})
        result.innerHTML=cities.map(c=>tile('place',c.name,'','location',c.id)).join('')||'No cities found. Try a nearby town.'
      }
    }finally{
      delete form.dataset.busy
      buttons.forEach(b=>b.disabled=false)
      if(form.id==='providers')updateProviderCount()
    }
  })
})
document.addEventListener('keydown',event=>{
  if(event.isComposing||dialog.open||!state.ready)return
  if(event.key==='Escape'){
    if(!thread.hidden)setChat(false)
    else if(state.focus)run(()=>rotate(-1,state.prefs.centre))
  }
})
// Called only by the native window. Keep form controls alive in this view.
window.themistoPause=()=>{
  suspended=true
  suspendTools()
  renderers.markets?.pause?.()
  placeVersion++;bridgeGeneration++;agendaVersion++;calendarChange++;refreshVersion++;screenVersion++;newsVersion++
  state.pending.clear()
  cancelMotion()
}
window.themistoResume=async()=>{
  if(!state.ready)return false
  suspended=false
  const generation=bridgeGeneration
  const config=await api('setup')
  if(generation!==bridgeGeneration)return false
  // Keep unsaved choices only if the underlying permissions and sources still match.
  const providerState=status=>status.providers.map(p=>[p.name,!!p.search,!!p.selected])
  const calendarState=agenda=>agenda.calendars.map(c=>[c.id,c.name,c.source,c.writable,c.selected])
  const changedProviders=state.screen==='providers'&&(state.status.newsEnabled!==config.status.newsEnabled||
    JSON.stringify(providerState(state.status))!==JSON.stringify(providerState(config.status)))
  const changedCalendars=state.screen==='calendars'&&(state.agenda.enabled!==config.agenda.enabled||
    JSON.stringify(calendarState(state.agenda))!==JSON.stringify(calendarState(config.agenda)))
  if(changedProviders||changedCalendars||['message','all-mail','mail-settings','event','date','overview','forecast','location','story','all-news','sources','alerts','settings'].includes(state.screen))closeDialog()
  state.accounts=[];state.boxes.clear();state.reading=null
  state.events=[];state.conflicts=[];state.weather=null;state.news=null
  clearPanels('mail','day','brief','weather','news')
  applySetup(config)
  syncClocks(config.clocks)
  await refreshAgenda()
  if(generation!==bridgeGeneration)return false
  if(state.errors.day&&editing){
    clearCalendar()
    notice('Calendar access could not be verified. Reopen Calendar settings.')
  }
  if(editing?.id&&state.screen==='edit'&&!state.events.some(e=>e.version===editing.version)){
    $('#conflict').textContent='Calendar changed while locked. Review your draft before saving.'
  }
  if(state.screen==='providers')updateProviderCount()
  if(state.screen==='security')security()
  state.lastSync=Date.now()
  render(true)
  return true
}
window.themistoContinue=()=>{
  if(!quiet())$('[data-do=quick-lock] svg')?.animate([
    {transform:'scale(.72) rotate(-16deg)'},{transform:'scale(1.18) rotate(6deg)'},{transform:'none'}
  ],{duration:370,easing:'ease-out'})
  resumeTools()
  renderers.markets.sync?.()
  for(const key of ['weather','news','mail'])run(()=>loadService(key,key==='mail'))
}
document.addEventListener('click',e=>{
  if(e.isTrusted&&!suspended&&e.detail===0)run(()=>api('activity'))
})
let lastDay=dayKey(),lastMinute=clock(Date.now()),offline=false,checking=false
async function tick(){
  if(suspended||!state.ready||checking)return
  checking=true
  try{
    const stamp=refreshVersion
    const status=await api('status')
    if(document.hidden||stamp!==refreshVersion)return
    if(offline){offline=false;notice('Themisto reconnected.')}
    const previous=state.status
    if(lastDay!==dayKey()){
      if(state.day===lastDay)state.day=dayKey()
      lastDay=dayKey()
      await refresh()
    }else if(status.revision!==previous.revision||status.settingsRevision!==previous.settingsRevision||
      status.newsEnabled!==previous.newsEnabled||status.calendar!==previous.calendar||status.weather!==previous.weather||status.mail!==previous.mail||
      status.mailRunning!==previous.mailRunning||Date.now()-state.lastSync>=120000){
      await refresh()
    }else{
      state.status=status
      if(lastMinute!==clock(Date.now())||previous.paused!==status.paused)render()
    }
    lastMinute=clock(Date.now())
  }catch{
    if(suspended)return
    if(!offline)notice('Connection lost. Reopen Themisto.')
    offline=true
  }finally{checking=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
window.addEventListener('pageshow',e=>{if(e.persisted)tick()})
async function boot(){
  try{
    const setup=await api('setup')
    state.ready=true;state.status=setup.status;state.prefs=carouselPrefs(setup.prefs);state.agenda=setup.agenda
    $('#controls').innerHTML=circle('refresh','Refresh dashboard','refresh')+circle('settings','Settings','settings')+circle('quick-lock','Lock dashboard','unlocked')
    grid.after(chat)
    setupTools(setup)
    installStocks()
    $('.mast').hidden=grid.hidden=false
    render();state.lastSync=Date.now()
    window.themistoStartup.ready()
    if(!setup.status.setupDone)welcome()
    run(refreshAgenda)
    for(const key of ['weather','news','mail'])run(()=>loadService(key))
    setInterval(tick,10000)
    setInterval(()=>{
      if(suspended||document.hidden||!state.ready)return
      updateClock()
      const value=clock(Date.now())
      if(lastMinute!==value&&state.ready&&!document.hidden){lastMinute=value;render()}
    },1000)
  }catch(e){
    state.ready=false
    $('.mast').hidden=grid.hidden=true
    window.themistoStartup.fail(e.message||'Themisto could not open the dashboard. Please try again.')
  }
}
boot()
