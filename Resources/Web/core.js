export const titles={day:'Schedule',news:'Top stories',mail:'Email Inbox',weather:'Weather',brief:'Overview',markets:'Stock'}
export const defaults={theme:'peak',motion:'smooth',opaque:false,showWeather:true,showChat:true,seconds:true,order:['news','day','mail']}
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function link(value) {
  try {
    const url=new URL(value)
    if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)return esc(url.href)
  }catch{}
  return '#'
}
export function dayKey(value=Date.now()){
  const d=new Date(value)
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
}
export function moveDay(key,delta){
  const d=new Date(key+'T12:00')
  d.setDate(d.getDate()+delta)
  return dayKey(d)
}
const pad=n=>String(n).padStart(2,'0')
export const clock=ms=>{const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())}
const weekday=new Intl.DateTimeFormat('en-GB',{weekday:'short'})
export function dashboardDate(ms){
  const date=new Date(ms)
  return weekday.format(date)+' '+date.getDate()
}
export const liveClock=ms=>clock(ms)+':'+pad(new Date(ms).getSeconds())
export const fullDate=ms=>new Date(ms).toLocaleDateString('en-GB',{weekday:'long',month:'long',day:'numeric'})
export const shortDate=ms=>new Date(ms).toLocaleDateString('en-GB',{day:'numeric',month:'short'})
export const localStamp=ms=>dayKey(ms)+'T'+clock(ms)
export const elapsed=ms=>{const minutes=Math.floor((Date.now()-ms)/60000);return minutes<=0?'Just now':minutes<60?minutes+' min ago':minutes<1440?Math.floor(minutes/60)+' hr ago':shortDate(ms)}
export const duration=ms=>{const minutes=Math.round(ms/60000);return [Math.floor(minutes/60)?Math.floor(minutes/60)+' hr':'',minutes%60?minutes%60+' min':''].filter(Boolean).join(' ')||'<1 min'}
export function eventRange(start,end,allDay=false) {
  const a=new Date(allDay?start+'T00:00':start)
  const b=new Date(allDay?moveDay(end,1)+'T00:00':end)
  if(!Number.isFinite(+a)||!Number.isFinite(+b)||+b<=+a)throw Error('Choose an end after the start.')
  if(!allDay&&(localStamp(a)!==start||localStamp(b)!==end))throw Error('That local time does not exist because the clocks change. Choose another time.')
  return {start:+a,end:+b,allDay}
}
export const dayTitle=key=>key===dayKey()?'Today':key===moveDay(dayKey(),1)?'Tomorrow':fullDate(key+'T12:00')
export function upcoming(events,now=Date.now()) {
  const live=events.filter(e=>e.end>now)
  return live.filter(e=>!e.allDay).concat(live.filter(e=>e.allDay))
}
export function forecastKind(code,night=false) {
  if(code>=95)return 'Thunderstorms'
  if(code>=85||code>=71&&code<=77)return 'Snow'
  if(code>=80)return 'Showers'
  if(code>=61)return 'Rain'
  if(code>=51)return 'Drizzle'
  if(code>=45)return 'Fog'
  if(code>=3)return 'Overcast'
  if(code>0)return 'Partly cloudy'
  return night?'Clear':'Sunny'
}
export function forecastSlots(data,now=Date.now(),limit=5){
  if(!data?.hourly?.time)return []
  return data.hourly.time.map((seconds,i)=>({
    label:new Date(seconds*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:data.timezone}),
    ms:seconds*1000,temp:data.hourly.temperature_2m?.[i],rain:data.hourly.precipitation_probability?.[i],code:data.hourly.weather_code?.[i],night:data.hourly.is_day?.[i]===0
  })).filter(row=>row.ms>now).slice(0,limit)
}
export function todayOnly(stories){
  return stories.filter(item=>dayKey(item.time)===dayKey())
}
export const sender=value=>String(value).replace(/\s+<[^>]*>\s*$/,'').replace(/^["']|["']$/g,'')||value||'Unknown sender'
export function rowsFor(accounts,boxes,selected){
  const rows=accounts.filter(a=>!selected||a.id===selected).flatMap(a=>(boxes.get(a.id)?.rows||[]).map(m=>({...m,account:a.id,provider:a.provider})))
  return [...new Map(rows.map(r=>[JSON.stringify([r.account,r.id]),r])).values()].sort((a,b)=>b.time-a.time)
}
export const nativeBridge=typeof window!=='undefined'&&window.location.protocol==='file:'&&window.webkit?.messageHandlers?.themisto
let suspended=false, bridgeGeneration=0
export async function api(action,data={}){
  if(!nativeBridge)throw Error('Open Themisto from Finder.')
  if(suspended)throw new DOMException('Dashboard locked','AbortError')
  const generation=bridgeGeneration
  try{return await nativeBridge.postMessage({action,data})}
  finally{
    if(generation!==bridgeGeneration)throw new DOMException('Dashboard locked','AbortError')
  }
}

export function toolTime(ms,hundredths=false){
  const total=Math.max(0,hundredths?Math.floor(ms/1000):Math.ceil(ms/1000))
  const h=Math.floor(total/3600),m=Math.floor(total/60)%60
  return (h?pad(h)+':':'')+pad(m)+':'+pad(total%60)+(hundredths?'.'+pad(Math.floor(ms/10)%100):'')
}

// Add new widgets once when upgrading, preserving previous visibility choices.
export function carouselPrefs(raw={}){
  const prefs={...defaults,...raw}
  const order=[...new Set((Array.isArray(prefs.order)?prefs.order:[]).filter(k=>Object.hasOwn(titles,k)))]
  if(!order.length)order.push(...defaults.order)
  const centre=order.includes(raw.centre)?raw.centre:order[1]||order[0]
  if(!raw.carouselVersion&&!order.includes('weather'))order.push('weather')
  if(raw.carouselVersion!==3&&!order.includes('markets'))order.push('markets')
  const watch=raw.financeVersion===1&&Array.isArray(raw.watch)?raw.watch:[]
  return {...prefs,order,centre,watch,financeVersion:1,financeConsent:raw.financeVersion===1&&raw.financeConsent===true,carouselVersion:3}
}
export function windowCards({order,centre},focus,from){
  let cycle=order
  if((focus==='weather'||focus==='day')&&!order.includes(focus)){
    cycle=order.slice()
    cycle.splice(order.indexOf(order.includes(from)?from:centre)+1,0,focus)
  }
  const key=cycle.includes(focus)?focus:centre
  const i=cycle.indexOf(key),n=cycle.length
  const at=offset=>cycle[(i+offset+n)%n]
  return [n>=5?at(-2):null,n>=3?at(-1):null,key,n>=2?at(1):null,n>=4?at(2):null]
}
