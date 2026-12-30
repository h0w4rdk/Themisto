import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {checkEntry} from '../Tools/check-source.mjs'
import {defaults,layout,assign,esc,link,clock,liveClock,toolTime,eventRange,forecastKind,forecastSlots,dayKey,moveDay,upcoming,sender,rowsFor,todayOnly} from '../Resources/Web/core.js'
const order=defaults.order
test('Temporary rotations and reset leave saved order untouched',()=>{
  assert.deepEqual(layout(order,'mail'),['day','mail','news'])
  assert.deepEqual(layout(order,'news'),['mail','news','day'])
  assert.deepEqual(layout(order,null),['news','day','mail'])
  assert.deepEqual(order,['news','day','mail'])
})
test('Three swipes return to the original layout in either direction',()=>{
  for(const start of [order,['brief','weather','mail']]){
    for(const side of [0,2]){
      let view=start
      for(let i=0;i<3;i++)view=layout(start,view[side])
      assert.deepEqual(view,start)
    }
    assert.deepEqual(layout(start,'unknown'),start)
  }
})
test('Only the live dashboard clock includes seconds',()=>{
  const instant=new Date(2026,3,8,9,7,3)
  assert.equal(liveClock(instant),'09:07:03')
  assert.equal(clock(instant),'09:07')
})
test('All moves keep three different widgets',()=>{
  for(const item of [...order,'weather','brief'])for(const index of [0,1,2]){
    const result=assign(order,index,item)
    assert.equal(result[index],item);assert.equal(new Set(result).size,3)
  }
  assert.deepEqual(assign(order,2,'unknown'),order)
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
