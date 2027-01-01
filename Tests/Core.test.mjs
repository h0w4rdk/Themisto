import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {checkEntry} from '../Tools/check-source.mjs'
import {defaults,carouselPrefs,windowCards,esc,link,clock,liveClock,dashboardDate,toolTime,eventRange,forecastKind,forecastSlots,dayKey,moveDay,upcoming,sender,rowsFor,todayOnly} from '../Resources/Web/core.js'
const order=defaults.order
test('All 60 legacy layouts preserve the starting cards and include Weather once',()=>{
  const keys=[...order,'weather','brief']
  for(const a of keys)for(const b of keys)for(const c of keys){
    if(new Set([a,b,c]).size!==3)continue
    const p=carouselPrefs({order:[a,b,c]})
    assert.deepEqual(windowCards(p).slice(1,4),[a,b,c])
    assert.equal(p.order.filter(k=>k==='weather').length,1)
    assert.deepEqual(carouselPrefs(p),p)
  }
})
test('Rotating either direction wraps once and never duplicates cards',()=>{
  for(let n=1;n<=6;n++){
    const order=['day','weather','news','brief','mail','markets'].slice(0,n)
    const prefs=carouselPrefs({order,centre:'day',carouselVersion:3})
    for(const side of [1,3]){
      let view=windowCards(prefs)
      const seen=new Set()
      for(let i=0;i<n;i++){
        seen.add(view[2])
        assert.equal(new Set(view.filter(Boolean)).size,Math.min(n,5))
        view=windowCards(prefs,view[side]||view[3])
      }
      assert.equal(seen.size,n)
      assert.deepEqual(view,windowCards(prefs))
    }
  }
})
test('Temporary weather visit survives refresh but leaves saved order alone',()=>{
  const p=carouselPrefs(carouselPrefs({order,carouselVersion:3}))
  assert.deepEqual(windowCards(p,'weather').slice(1,4),['day','weather','mail'])
  assert.deepEqual(windowCards(p,'mail').slice(1,4),['day','mail','news'])
  assert.deepEqual(p.order,order)
  assert.deepEqual(windowCards(p).slice(1,4),order)
})
test('Only the live dashboard clock includes seconds',()=>{
  const instant=new Date(2026,3,8,9,7,3)
  assert.equal(liveClock(instant),'09:07:03')
  assert.equal(clock(instant),'09:07')
})
test('Invalid IDs, duplicates and missing centre recover deterministically',()=>{
  const p=carouselPrefs({order:['mail','mail','invalid'],centre:'day',carouselVersion:3})
  assert.deepEqual(windowCards(p),[null,null,'mail',null,null])
})
test('Extended hourly view accepts missing optional data',()=>{
  const data={timezone:'Etc/UTC',hourly:{time:Array.from({length:32},(_,i)=>3600*i)}}
  assert.equal(forecastSlots(data,0,24).length,24)
  assert.equal(forecastSlots(data,0).length,5)
  assert.equal(forecastSlots(data,0)[0].rain,undefined)
})
test('Local dates, leap days and daylight saving',()=>{
  assert.equal(moveDay('2024-02-28',1),'2024-02-29')
  assert.equal(clock(new Date(2026,2,21,9,59)),'09:59')
  for(const [key,hours] of [['2026-03-29',23],['2026-10-25',25],['2026-05-01',24]]){
    const {start,end}=eventRange(key,key,true)
    assert.equal(end-start,hours*3600000)
    assert.equal(dayKey(end),moveDay(key,1))
  }
  assert.throws(()=>eventRange('2026-03-29T01:30','2026-03-29T03:30'))
  assert.throws(()=>eventRange('2026-05-25T12:00','2026-05-25T11:00'))
})
test('Agenda promotes ongoing events and omits finished appointments',()=>{
  const items=[{end:500,allDay:true},{end:50},{end:100},{end:220}]
  assert.deepEqual(upcoming(items,100),[items[3],items[0]])
})
test('Remote titles are escaped and only web links leave the dashboard',()=>{
  assert.equal(esc('<b>&"'),'&lt;b&gt;&amp;&quot;')
  assert.equal(link('javascript:alert(1)'),'#');assert.equal(link('file:///tmp'),'#')
  assert.equal(link('https://example.com/'),'https://example.com/')
})
test('Today is local and excludes prior-day reports',()=>{
  const item={time:Date.now()}
  assert.deepEqual(todayOnly([item,{time:+new Date(moveDay(dayKey(),-1)+'T23:59')}]),[item])
})
test('Message identity is scoped to account, newest first',()=>{
  const boxes=new Map([['a',{rows:[{id:'1',time:10},{id:'1',time:10}]}],['b',{rows:[{id:'1',time:30}]}]])
  const accounts=[{id:'a',provider:'Gmail'},{id:'b',provider:'iCloud'}]
  assert.deepEqual(rowsFor(accounts,boxes,'').map(m=>m.account),['b','a'])
  assert.equal(rowsFor(accounts,boxes,'a').length,1)
  assert.equal(sender('"Maya" <example@example.org>'),'Maya')
})
test('Hourly forecast crosses midnight in the forecast time zone',()=>{
  const time=[23,24,25].map(h=>h*3600)
  const data={timezone:'UTC',hourly:{time,temperature_2m:[-2,-3,-4],precipitation_probability:[20,40,50]}}
  const slots=forecastSlots(data,23*3600000)
  assert.deepEqual(slots.map(s=>s.label),['00:00','01:00'])
  assert.equal(forecastKind(61),'Rain');assert.equal(forecastKind(85),'Snow')
})
test('Mail worker reads headers without reading bodies or altering unread status',()=>{
  let bodyReads=0
  const a={name:()=>'Gmail',id:()=>'acct',enabled:()=>true,serverName:()=>'gmail.com',emailAddresses:()=>[]}
  const m={id:()=>9,dateReceived:()=>new Date(),sender:()=>'Sample',subject:()=>'Notes',readStatus:()=>false,mailbox:()=>({account:()=>a}),content:()=>{bodyReads++;return 'Complete text'}}
  const messages=Object.assign([m],{byId:()=>m})
  a.mailboxes={byName:()=>({exists:()=>true,messages})}
  const mail={running:()=>true,accounts:Object.assign(()=>[a],{byId:()=>a})}
  const scope={Application:()=>mail}
  vm.runInNewContext(readFileSync('Resources/Mail.js','utf8'),scope)
  assert.equal(JSON.parse(scope.run(['accounts'])).accounts[0].provider,'Gmail')
  assert.equal(JSON.parse(scope.run(['list','acct','0'])).rows[0].unread,true)
  assert.equal(bodyReads,0)
  assert.equal(JSON.parse(scope.run(['read','acct','9'])).body,'Complete text')
  assert.equal(bodyReads,1)
})

test('Timers round up and stopwatch includes hundredths',()=>{
  assert.equal(toolTime(1001),'00:02')
  assert.equal(toolTime(3600000),'01:00:00')
  assert.equal(toolTime(23456,true),'00:23.45')
  assert.equal(toolTime(0),'00:00')
})
test('Player scripting uses fixed transports and contains untrusted metadata',()=>{
  const code=readFileSync('Sources/MediaPlayers.swift','utf8').split('#"""')[1].split('"""#')[0]
  for(const id of ['com.apple.Music','com.spotify.client']){
    let state='playing',track=0
    const player={running:()=>true,playerState:()=>state,currentTrack:{name:()=>'<img onerror="alert(1)">',artist:()=>'A & B'},
      play:()=>state='playing',pause:()=>state='paused',nextTrack:()=>track++,previousTrack:()=>track--,repeatingEnabled:()=>true}
    let mode='off',repeating=false
    Object.defineProperties(player,{
      songRepeat:{get:()=>()=>mode,set:v=>mode=v},repeating:{get:()=>()=>repeating,set:v=>repeating=v}
    })
    const scope={Application:key=>{assert.equal(key,id);return player}}
    vm.runInNewContext(code,scope)
    const call=action=>JSON.parse(scope.run([id,action]))
    assert.equal(call('read').title,'<img onerror="alert(1)">')
    assert.equal(call('pause').playing,false)
    assert.equal(call('play').playing,true)
    call('next');assert.equal(track,1)
    call('previous');assert.equal(track,0)
    assert.equal(call('repeat').repeat,'all')
    assert.equal(call('repeat').repeat,id==='com.apple.Music'?'one':'off')
    player.running=()=>false
    assert.deepEqual(call('read'),{})
  }
})

test('Source preparation rejects local files, secrets, symlinks and simulator content',()=>{
  assert.equal(checkEntry('Resources/Web/app.js','100644','export const x=1'),undefined)
  for(const path of ['.env.local','local.key','Demo.app/Contents/Info.plist','backup.sqlite','a/test.zip','.themisto-bundle-id']){
    assert.ok(checkEntry(path,'100644',''))
  }
  assert.ok(checkEntry('link','120000',''))
  for(const marker of ['ghp_'+'0'.repeat(36),'/'+'Users'+'/sample/file','create'+'Sample(']){
    assert.ok(checkEntry('Resources/example','100644',marker))
  }
})

test('App icon uses the dashboard star and cross on the original gradient',()=>{
  const source=readFileSync('Resources/Web/index.html','utf8').split('id="brand"')[1].split('</svg>')[0]
  const icon=readFileSync('Resources/Web/themisto.svg','utf8')
  const paths=svg=>Array.from(svg.matchAll(/<path d="([^"]+)"/g),m=>m[1])
  assert.equal(paths(source).length,2)
  assert.deepEqual(paths(icon),paths(source))
  assert.match(icon,/fill="url\(#g\)"/)
})

test('Five default cards, with a one-time upgrade and local watchlist choices',()=>{
  assert.deepEqual(windowCards(carouselPrefs()),['markets','news','day','mail','weather'])
  assert.deepEqual(carouselPrefs({watch:['OLD']}).watch,[])
  assert.deepEqual(carouselPrefs({stockEnabled:true,watch:['BARC']}).watch,[])
  assert.deepEqual(carouselPrefs({financeVersion:1,watch:['F:NYSE']}).watch,['F:NYSE'])
  const migrated=carouselPrefs({order:['day'],carouselVersion:2})
  assert.deepEqual(migrated.order,['day','markets'])
  const changed=carouselPrefs({...migrated,order:['day'],watch:[]})
  assert.deepEqual(changed.order,['day'])
  assert.deepEqual(changed.watch,[])
})

test('Header shows the local weekday and unpadded day through midnight',()=>{
  assert.equal(dashboardDate(new Date(2026,11,31,23,59)), 'Thu 31')
  assert.equal(dashboardDate(new Date(2027,0,1,0,0)), 'Fri 1')
})
test('Header Weather can temporarily follow any widget, even with Schedule hidden',()=>{
  const p=carouselPrefs({order:['news','markets','mail'],centre:'mail',carouselVersion:3})
  assert.deepEqual(windowCards(p,'weather','markets').slice(1,4),['markets','weather','mail'])
  assert.deepEqual(windowCards(p,'markets').filter(Boolean),['news','markets','mail'])
  const solo={order:['markets'],centre:'markets'}
  assert.deepEqual(windowCards(solo,'weather','markets'),[null,null,'weather','markets',null])
  assert.deepEqual(windowCards(solo),[null,null,'markets',null,null])
})

test('Date centres Schedule for one visit without changing the saved carousel',()=>{
  const prefs={order:['brief','news','markets'],centre:'brief'}
  assert.deepEqual(windowCards(prefs,'day','news').slice(1,4),['news','day','markets'])
  assert.deepEqual(windowCards(prefs,'news').filter(Boolean),['brief','news','markets'])
  assert.deepEqual(prefs.order,['brief','news','markets'])
  assert.deepEqual(windowCards({order:['mail'],centre:'mail'},'day'),[null,null,'day','mail',null])
})
