// Stage first-run choices in the dialog. Only Apply may request permissions.
let setupBusy=false
function welcome(){
  const {prefs:p,status:s}=state
  const choice=(name,label,entries,current)=>`<label>${label}<select name="${name}">${entries.map(([v,t])=>opt(v,t,v===current)).join('')}</select></label>`
  const check=(key,label,on)=>`<label class="toggle">${label}<input type="checkbox" role="switch" switch name="${key}" ${on?'checked':''}></label>`
  const notifyOptions=[['timer','Timer finished'],['agenda','Calendar clashes'],['rain','Rain in the next hour']]
  if(s.newsEnabled)notifyOptions.push(['news','Major news'])
  modal('welcome',s.setupDone?'Quick setup':'Welcome to Themisto',`
    <div id="welcomeOptions">
      <p class="hint">Choose a background and your starting widget. You can change these later in Settings.</p>
      <div class="gallery">${Object.entries({peak:'Nature',silk:'Silk',contour:'Contour'}).map(([key,name])=>
        `<button class="themeChoice" data-do="welcome-theme" data-value="${key}" aria-pressed="${key===p.theme}"><span class="swatch"><canvas aria-hidden="true" width="256" height="144"></canvas></span>${name}</button>`).join('')}</div>
      <div class="startChoices">
        ${choice('centre','Starting widget',p.order.map(k=>[k,titles[k]]),p.centre)}
        ${choice('placement','Show app in',[['menu','Menu bar'],['dock','Dock'],['both','Both']],s.placement)}
      </div>
      <div class="startChoices">${check('seconds','Show seconds',p.seconds)}${check('motion','Reduce motion',p.motion==='reduced')}</div>
      <div class="startAlerts">
        <h3>${icon('alerts')} Notifications</h3>
        ${notifyOptions.map(([k,t])=>check(k,t,s.alerts.includes(k))).join('')}
        <p class="hint">${s.paused?'Alerts are currently paused. ':''}Calendar and rain alerts need a calendar or location in Settings. Enabling alerts may prompt for Mac permission.</p>
      </div>
      ${check('login','Start at login',s.login==='on')}
      <div class="line">${btn('skip-setup',s.setupDone?'Cancel':'Skip for now','bare')}${btn('apply-setup',s.setupDone?'Save changes':'Open dashboard','pill primary','next')}</div>
    </div>`)
  $$('.themeChoice',dialog).forEach(b=>thumbnail(b.dataset.value,$('canvas',b)))
}
async function finishWelcome(apply){
  if(setupBusy||state.screen!=='welcome')return
  const panel=$('#welcomeOptions',dialog)
  const field=name=>panel.querySelector('[name="'+name+'"]')
  const checked=name=>field(name)?.checked
  const generation=screenVersion
  const warnings=[]
  setupBusy=true
  dialog.querySelectorAll('button,input,select').forEach(el=>el.disabled=true)
  try{
    if(apply){
      const alerts=['timer','agenda','rain','news'].filter(checked)
      const enabling=alerts.some(a=>!state.status.alerts.includes(a))
      const patch={centre:field('centre').value,seconds:checked('seconds'),motion:checked('motion')?'reduced':'smooth',
        theme:$('.themeChoice[aria-pressed=true]',panel).dataset.value}
      const placement=field('placement').value,login=checked('login')
      const update=async(action,args)=>{
        if(suspended||screenVersion!==generation)return
        try{state.status=await api(action,args)}
        catch(error){if(error.name==='AbortError')throw error;warnings.push(error.message)}
      }
      if(placement!==state.status.placement)await update('placement',{choice:placement})
      if(enabling||alerts.length!==state.status.alerts.length)await update('alerts',{alerts,enabling})
      if(login!==(state.status.login==='on')){
        await update('login',{enable:login})
        if(state.status.login==='approval')warnings.push('Approve Themisto in Login Items.')
      }
      if(screenVersion!==generation||suspended)return
      cancelMotion();state.focus=null
      await savePrefs(patch)
      if(screenVersion!==generation||suspended)return
      render()
    }
    if(!state.status.setupDone)state.status=await api('finishSetup')
    if(screenVersion!==generation)return
    if(warnings.length){
      modal('setup-result','Check your settings',`<p>Other preferences were saved.</p>${warnings.map(w=>`<p class="hint">${esc(w)}</p>`).join('')}${actions(btn('close','Done','pill primary'),btn('alerts','Notifications and login'))}`)
    }else closeDialog()
  }finally{
    setupBusy=false
    if(state.screen==='welcome')dialog.querySelectorAll('button,input,select').forEach(el=>el.disabled=false)
  }
}
