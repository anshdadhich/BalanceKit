// Scenario workspace. Keep the Quarry view mounted so switching costs no edits.
;(function(){
  'use strict'
  const sim=Scenario
  const el=id=>document.getElementById(id)
  const on=(id,fn)=>{el(id).onclick=fn}
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const num=x=>x==null?'—':Number(x.toPrecision(5)).toLocaleString('en',{maximumSignificantDigits:5})
  const pct=x=>x==null?'—':num(100*x)+'%'
  const sec=sim.duration
  const help=el('percentileHelp')
  const p90='<button type="button" class="percentile" aria-describedby="percentileHelp">P90</button>'
  const hideHelp=()=>{help.hidden=true}
  function showHelp(e){
    if(!e.target.matches('.percentile'))return
    const box=e.target.getBoundingClientRect()
    help.hidden=false
    help.style.left=Math.max(8,Math.min(innerWidth-help.offsetWidth-8,box.left))+'px'
    help.style.top=(box.top>help.offsetHeight+10?box.top-help.offsetHeight-6:box.bottom+6)+'px'
  }
  for(const ev of ['focusin','pointerover','click'])document.addEventListener(ev,showHelp)
  for(const ev of ['focusout','pointerout'])document.addEventListener(ev,e=>{if(e.target.matches('.percentile'))hideHelp()})
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideHelp()})
  document.addEventListener('scroll',hideHelp,true)
  function banner(){
    hideHelp()
    const worst=report&&sim.failures(report)[0]
    const title=el('headline')
    title.className=worst?'bad':report?'good':''
    title.innerHTML=worst?esc(worst.message).replace(' P90 time',' '+p90+' time'):report?'All checks passed.':'Run the scenario to refresh checks.'
    el('fix').hidden=!worst
    if(worst)on('fix',()=>{
      const slowest=report.nodes.reduce((a,b)=>(a.p90??-1)>=(b.p90??-1)?a:b)
      const id=worst.check.node??(worst.check.metric==='completion'
        ?report.nodes.find(row=>row.visits&&row.success<1)?.id:null)??slowest.id
      view='tune'
      choose(id)
      el('param').focus()
      el('results').scrollIntoView({block:'nearest'})
    })
  }
  const select=(options,value)=>options.map(k=>'<option'+(k===value?' selected':'')+'>'+esc(k)+'</option>').join('')
  const verdict=ok=>'<span class="verdict '+(ok?'good':'bad')+'">'+icon(ok?'check':'fail')+(ok?'Pass':'Fail')+'</span>'
  const jump=id=>'<button class="jump" data-jump="'+esc(id)+'">'+esc(id)+'</button>'
  const numeric=(id,label,value)=>'<label>'+esc(label)+'<input type="number" step="any" id="'+id+'" value="'+value+'"></label>'
  let history=GraphEditor.create(samples.harbor),s=history.project,selected='ferry'
  let view='checks',report=null,zoom=1,player=1,lastSaved=JSON.stringify(s)
  const node=()=>s.nodes.find(n=>n.id===selected)
  const info=()=>report?.nodes.find(n=>n.id===selected)
  const dirty=()=>lastSaved!==JSON.stringify(s)
  const msg=(text,error=false)=>{
    el('notice').textContent=text
    el('notice').className=error?'bad':''
  }
  const summarize=()=>msg(report?num(report.players)+' players   /   '+pct(report.completion)+' finished   /   Median '+sec(report.finish?.p50)+'   /   '+report.checks.filter(c=>!c.pass).length+' failed checks':'Edited · Run scenario to refresh results')
  function save(value,name,extension='.json'){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}))
    a.download=name+extension
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  function run(){
    el('delta').textContent=''
    report=null
    try{report=sim.distribute(s);summarize()}catch(e){msg(e.message,true)}
    redraw()
  }
  function mutate(fn,layoutOnly=false,keepFields=false){
    try{
      fn()
      s=history.project
      if(!node())selected=s.start
      if(!layoutOnly){report=null;el('delta').textContent=''}
      summarize()
      redraw(keepFields)
      return true
    }catch(e){msg(e.message,true);inspector();return false}
  }
  function open(input){
    const model=GraphEditor.create(input)
    if(dirty()&&!confirm('Replace unsaved scenario changes? Save JSON first to keep them.'))return
    history=model
    s=model.project
    lastSaved=JSON.stringify(s)
    selected=s.start
    view='checks'
    player=1
    autoFit=true
    zoom=1
    el('close').click()
    switchMode(true)
    run()
    reveal()
  }
  function switchMode(studio){
    el('classic').hidden=studio
    el('studio').hidden=!studio
    el('classicMode').setAttribute('aria-pressed',String(!studio))
    el('studioMode').setAttribute('aria-pressed',String(studio))
    if(studio)redraw()
    else window.dispatchEvent(new Event('resize'))
  }
  on('classicMode',()=>{location.hash='quarry';switchMode(false)})
  on('studioMode',()=>{location.hash='studio';switchMode(true);reveal()})
  window.addEventListener('hashchange',()=>switchMode(location.hash!=='#quarry'))
  const about=el('about').onclick
  const quarryAgents=el('agents').onclick
  on('agents',()=>{
    quarryAgents()
    if(!el('studio').hidden)el('prompt').value='Use BalanceKit run_scenario with the following project object. Explain failed checks, inspect a relevant player with find_players and replay_scenario, then suggest a change using tune_scenario. Verify it with compare_scenarios against the original checks. Leave my files unchanged. Project JSON: '+JSON.stringify(s)
  })
  on('about',()=>el('studio').hidden?about():dialog('Scenario editor','<p>Choose a node to inspect it. Drag to move it. Use the route menus to reconnect nodes. A dashed line follows a defeat.</p><p><strong>Keyboard shortcuts</strong><br>Ctrl+Z: undo<br>Ctrl+Y or Ctrl+Shift+Z: redo<br>Alt + arrow keys: move the focused node<br>For undo and redo, use Cmd instead of Ctrl on a Mac.</p><p>Insert an event after any node. Project data lets you edit currencies, player profiles and checks together. Run the scenario after changing a value.</p><p>Results use a seeded model. Times for the full run include only finishers. Node times include every visitor. Save JSON before closing.</p>'))
  on('openProject',()=>{
    const builtIn=[
      ['openHarbor','Tideglass Harbor','A failing release with a branching fight, a loot cache and prestige. Compare it with the fixed version.'],
      ['openMill','River Mill','A small passing project with two currencies, an offline break and a rebuild.'],
      ['openSummit','Summit Trail','Optional routes: players decide whether to spend tickets on the ridge before the summit.'],
      ['openFoundry','Foundry','Competing purchases: four buying strategies spend gold in the same market.'],
      ['openGacha','Lumen Gacha Banner','Saving gems for banner pulls with a pity guarantee.'],
      ['openRoguelite','Ember Crypt','A roguelite run with fights, a risky shrine and a boss that can end the run.']
    ]
    dialog('Open a scenario','<p>Choose a built-in project or a saved scenario file.</p><ul class="scenarioList">'+builtIn.map(([id,name,info])=>'<li><button id="'+id+'" aria-describedby="'+id+'Info">'+name+'</button><span id="'+id+'Info">'+info+'</span></li>').join('')+'</ul><button id="fromDisk">Import JSON</button>')
    on('openFoundry',()=>open(samples.foundry))
    on('openSummit',()=>open(samples.summit))
    on('openHarbor',()=>open(samples.harbor))
    on('openMill',()=>open(samples.mill))
    on('openGacha',()=>open(samples.gacha))
    on('openRoguelite',()=>open(samples.roguelite))
    on('fromDisk',()=>el('scenarioFile').click())
  })
  el('scenarioFile').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    try{
      if(file.size>1048576)throw Error('Choose a scenario smaller than 1 MiB')
      open(JSON.parse(await file.text()))
    }catch(error){warning(error)}
    finally{e.target.value=''}
  }
  on('saveProject',()=>{save(s,GraphEditor.downloadName(s.title,'scenario'));lastSaved=JSON.stringify(s);msg('Scenario JSON exported')})
  on('engineExport',()=>{
    save(BalanceExchange.encode(s),GraphEditor.downloadName(s.title,'project'),'.balancekit')
    msg('Runtime data exported for Unity, Godot and Roblox. Save JSON separately to keep your editable project.')
  })
  on('reportSave',()=>{if(report)save({scenario:s,report},GraphEditor.downloadName(s.title,'results','-results'))})
  on('runProject',run)
  on('undo',()=>mutate(()=>history.undo()))
  on('redo',()=>mutate(()=>history.redo()))
  document.addEventListener('keydown',e=>{
    const typing=e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')
    const blocked=!!typing||el('studio').hidden||document.querySelector('dialog')?.open
    const action=GraphEditor.historyShortcut(e,blocked)
    if(!action||(action==='undo'&&!history.canUndo)||(action==='redo'&&!history.canRedo))return
    e.preventDefault()
    mutate(()=>history[action]())
  })
  on('arrange',()=>{mutate(()=>history.change(d=>d.nodes.forEach(n=>{delete n.x;delete n.y})),true);fit()})
  function editData(title,data,apply){
    dialog(title,'<p>Edit JSON. Changes apply together after validation.</p><textarea aria-label="JSON data" id="dataEditor" spellcheck="false" rows="16"></textarea><p role="alert" id="issue" class="bad"></p><button id="applyData" class="primary">Apply changes</button>')
    el('dataEditor').value=JSON.stringify(data,null,2)
    on('applyData',()=>{
      try{
        const value=JSON.parse(el('dataEditor').value)
        if(mutate(()=>history.change(d=>apply(d,value))))el('close').click()
        else el('issue').textContent=el('notice').textContent
      }catch(e){el('issue').textContent=e.message}
    })
  }
  on('settings',()=>editData('Project data',s,(d,v)=>{
    for(const k of Object.keys(d))delete d[k]
    if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Expected a scenario object')
    for(const [key,value] of Object.entries(v)){
      if(!Object.hasOwn(s,key))throw Error('Unknown field '+key)
      d[key]=value
    }
  }))
  function insert(id,port){
    dialog('Insert node','<p>Insert '+(id?'after '+esc(id):'before the start')+'. Existing routes continue through the new node.</p>'+
      Object.keys(sim.fields).map(type=>'<button data-insert="'+type+'">'+type+'</button>').join(''))
    for(const b of el('body').querySelectorAll('[data-insert]'))b.onclick=()=>{
      el('close').click()
      if(mutate(()=>{selected=history.insert(id,b.dataset.insert,port)}))reveal()
    }
  }
  on('insertFirst',()=>insert(null))
  function distribution(){
    const row=info()
    if(!row?.distribution)return '<p class="nochart">'+(report?'No players reached this node':'Run scenario to refresh timing')+'</p>'
    const {bins,max}=row.distribution
    const peak=Math.max(...bins)
    const bound=report.checks.find(c=>c.node===row.id&&c.metric==='p90'&&c.max!=null)?.max
    const edge=bound==null?Infinity:bound/max*252
    const bars=bins.map((count,i)=>{
      const h=count?Math.max(2,count/peak*55):0
      return '<rect x="'+(i*7)+'" y="'+(64-h)+'" width="5.5" height="'+h+'" fill="'+(i*7>=edge?'var(--red)':'var(--blue)')+'"><title>'+sec(max*i/bins.length)+' – '+sec(max*(i+1)/bins.length)+' · '+count+' visits</title></rect>'
    }).join('')
    return '<section class="hist"><div class="line"><h3>Time at node</h3><small>'+num(row.visits)+' visits</small></div>'+
      '<svg viewBox="0 0 252 68" role="img" aria-label="Time distribution, maximum '+sec(max)+'">'+
      '<path stroke="var(--line)" d="M0 64H252M0 36H252M0 8H252"/>'+bars+
      (edge<=252?'<path d="M'+edge+' 0V66" stroke="var(--bad)" stroke-width="1.5" stroke-dasharray="3 2"/>':'')+'</svg>'+
      '<div class="line"><small>0 s</small>'+(bound==null?'':'<small class="bad">Limit '+sec(bound)+'</small>')+'<small>'+sec(max)+'</small></div>'+
      '<div class="line stats"><span>Median <b>'+sec(row.p50)+'</b></span><span>'+p90+' <b class="'+(row.p90>bound?'bad':'')+'">'+sec(row.p90)+'</b></span></div></section>'
  }
  let pendingChart
  function inspector(){
    pendingChart?.disconnect()
    const n=node(),branch=['choice','combat'].includes(n.type)
    const names=s.nodes.filter(row=>row!==n).map(row=>row.id)
    const route=(key,label)=>'<label>'+label+'<select id="port-'+key+'"><option value="">'+(key==='fail'&&n.type==='combat'?'Defeat':'Finish')+'</option>'+select(names,n[key])+'</select></label>'
    const fieldLabels={duration:'Duration (s)',cap:'Offline cap (s)',interval:'Turn (s)',critical:'Critical chance',enemyHealth:'Enemy health',enemyPower:'Enemy power',powerBonus:'Power bonus'}
    const f=Object.keys(sim.fields[n.type])
    el('inspector').innerHTML='<div class="line inspectorTitle"><h2>Inspector</h2><span class="kind">'+icon(n.type)+n.type+'</span></div><label>Name<input id="nodeId" maxlength="32"></label>'+
      (n.currency?'<label>Currency<select id="nodeCurrency">'+select(s.currencies.map(c=>c.name),n.currency)+'</select></label>':'')+
      f.map(k=>numeric('edit-'+k,fieldLabels[k]||k[0].toUpperCase()+k.slice(1),n[k]??0)).join('')+
      (n.buildings?'<button id="editBuildings">Edit '+n.buildings.length+' buildings</button>':'')+
      (n.items?'<button id="editDrops">Edit '+n.items.length+' drops</button>':'')+
      distribution()+'<h3>Routes</h3>'+route('next',n.type==='combat'?'Win':branch?'Accept':'Next')+(branch?route('fail',n.type==='combat'?'Lose':'Skip'):'')+
      '<div class="tools"><button id="insert">Insert after</button>'+(branch?'<button id="onLoss">Insert alternate</button>':'')+
      '<button id="remove">Remove</button></div><h3>Simulation</h3>'+numeric('simPlayers','Players',s.players)+numeric('simSeed','Seed',s.seed)+
      '<button id="editChecks">Edit checks</button>'
    el('nodeId').value=n.id
    decorate('insert','plus')
    decorate('remove','remove')
    el('nodeId').onchange=e=>mutate(()=>{history.rename(n.id,e.target.value);selected=e.target.value})
    const edit=(key,v)=>mutate(()=>history.change(d=>{d.nodes.find(a=>a.id===n.id)[key]=v}),false,true)
    if(n.currency)el('nodeCurrency').onchange=e=>edit('currency',e.target.value)
    for(const key of f)el('edit-'+key).onchange=e=>edit(key,e.target.valueAsNumber)
    for(const key of ['next','fail'])if(el('port-'+key))el('port-'+key).onchange=e=>mutate(()=>history.connect(n.id,key,e.target.value))
    for(const [id,key] of [['simPlayers','players'],['simSeed','seed']])el(id).onchange=e=>mutate(()=>history.change(d=>{d[key]=e.target.valueAsNumber}),false,true)
    on('insert',()=>insert(n.id,'next'))
    if(branch)on('onLoss',()=>insert(n.id,'fail'))
    on('remove',()=>{if(mutate(()=>history.remove(n.id)))reveal()})
    on('editChecks',()=>editData('Balance checks',s.checks,(d,v)=>{d.checks=v}))
    if(n.buildings)on('editBuildings',()=>editData('Buildings',n.buildings,(d,v)=>{d.nodes.find(row=>row.id===n.id).buildings=v}))
    if(n.items)on('editDrops',()=>editData('Loot table',n.items,(d,v)=>{d.nodes.find(row=>row.id===n.id).items=v}))
  }
  const viewport=el('viewport'),world=el('world')
  let positions,width,height,autoFit=true
  function drawLinks(){
    const lines=[]
    for(const n of s.nodes){
      const from=positions[n.id]
      for(const key of ['next','fail']){
        if(!n[key])continue
        const to=positions[n[key]]
        const alt=key==='fail',vertical=Math.abs(from.y-to.y)>=110
        const sign=vertical?Math.sign(to.y-from.y):Math.sign(to.x-from.x)||1
        const x=from.x+(vertical?89:89+89*sign)
        const y=from.y+(vertical?48+48*sign:48)
        const tx=to.x+(vertical?89:89-89*sign)+(vertical&&alt?-40:0)
        const ty=to.y+(vertical?48-48*sign:48)
        const dx=vertical?0:(tx-x)*.57,dy=vertical?(ty-y)*.64:0
        const path='M'+x+' '+y+' C'+(x+dx)+' '+(y+dy)+' '+(tx-dx)+' '+(ty-dy)+' '+(tx-(vertical?0:5*sign))+' '+(ty-(vertical?5*sign:0))
        const ink=alt?'var(--branch)':'var(--wire)'
        lines.push('<g><path d="'+path+'" stroke="'+ink+'" '+(alt?'stroke-dasharray="5 4"':'')+' marker-end="url(#tip)"/><circle cx="'+x+'" cy="'+y+'" r="3.5" stroke="'+ink+'" fill="var(--surface)"/></g>')
      }
    }
    el('edges').innerHTML='<defs><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path fill="var(--wire)" d="M0 0L10 5L0 10Z"/></marker></defs><g fill="none" stroke-width="2">'+lines.join('')+'</g>'
  }
  function reveal(){
    const pos=positions[selected]
    if(!pos)return
    viewport.scrollLeft=(pos.x+89)*zoom-viewport.clientWidth/2
    viewport.scrollTop=(pos.y+48)*zoom-viewport.clientHeight/2
  }
  function choose(id,center=true){
    selected=id
    for(const b of world.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.node===id))
    inspector()
    showResults()
    if(center)reveal()
  }
  function checkRow(c){
    const time=['p50','p90'].includes(c.metric)
    const format=time?sec:pct
    const target=[c.min!=null?'≥ '+format(c.min):'',c.max!=null?'≤ '+format(c.max):''].filter(Boolean).join(' · ')
    const metric={p50:'Median time',p90:p90+' time',success:'Success rate',completion:'Completion',reach:'Reach',hit:'Hit rate'}[c.metric]
    const bound=c.max??c.min
    const max=time?Math.max(1,c.value,bound)*1.12:1
    const gauge=c.value==null||c.min!=null&&c.max!=null?'':'<span class="gauge '+(c.pass?'':'missed')+'" aria-hidden="true" style="--mark:'+bound/max*100+'%"><i style="width:'+c.value/max*100+'%"></i></span>'
    return [c.node?jump(c.node):'Project',metric+(c.item?' · '+esc(c.item):''),target,
      '<div class="checkData"><span>'+format(c.value)+'</span>'+gauge+'</div>',verdict(c.pass)]
  }
  function scale(value){
    zoom=Math.min(2,Math.max(.0001,value))
    el('scaleValue').textContent=Math.round(zoom*100)+'%'
    world.style.transform='scale('+zoom+')'
    el('extent').style.width=Math.ceil(width*zoom)+'px'
    el('extent').style.height=Math.ceil(height*zoom)+'px'
  }
  function fit(){autoFit=true;scale(Math.min(1.2,viewport.clientWidth/width,viewport.clientHeight/height));reveal()}
  new ResizeObserver(()=>{if(viewport.clientWidth&&autoFit)fit()}).observe(viewport)
  on('zoom',fit)
  on('zoomOut',()=>{autoFit=false;scale(zoom/1.2);reveal()})
  on('zoomIn',()=>{autoFit=false;scale(zoom*1.2);reveal()})
  const narrow=matchMedia('(max-width: 580px)')
  narrow.addEventListener('change',()=>{if(!el('studio').hidden)graphView()})
  let compact=false
  function move(id,x,y){
    if(!compact)return history.move(id,x,y)
    history.change(d=>d.nodes.forEach(n=>Object.assign(n,n.id===id?{x,y}:positions[n.id])))
  }
  function graphView(){
    compact=narrow.matches&&s.nodes.every(n=>n.x==null&&n.y==null)
    positions=GraphEditor.layout(s,compact)
    width=Math.max(...Object.values(positions).map(p=>p.x))+210
    height=Math.max(...Object.values(positions).map(p=>p.y))+126
    world.style.width=width+'px'
    world.style.height=height+'px'
    world.innerHTML='<svg id="edges" aria-hidden="true" width="100%" height="100%"></svg>'
    if(autoFit&&viewport.clientWidth)fit()
    else scale(zoom)
    drawLinks()
    for(const [i,n] of s.nodes.entries()){
      const b=document.createElement('button'),pos=positions[n.id]
      b.className='flowNode'
      b.dataset.node=n.id
      b.setAttribute('aria-pressed',String(n.id===selected))
      const fail=report?.checks.some(c=>c.node===n.id&&!c.pass)
      const summary={market:n.buildings?.length+' buildings',combat:n.enemyHealth+' HP',upgrade:n.cost+' '+n.currency,prestige:'Reset × '+n.multiplier,offline:sec(n.duration),loot:n.pulls+' draws',choice:n.cost+' '+n.currency,progression:n.levels+' levels'}[n.type]
      b.innerHTML='<span class="nodeHead">'+icon(n.type)+n.type+'<span class="spacer"></span>'+(fail?'<span class="bad" aria-label="Failed">'+icon('alert')+'</span>':'<small>'+String(i+1).padStart(2,'0')+'</small>')+'</span><strong>'+esc(n.id)+'</strong><small>'+esc(summary)+'</small>'
      b.dataset.kind=n.type
      b.title=n.id+' · '+summary
      const place=()=>{b.style.left=pos.x+'px';b.style.top=pos.y+'px'}
      place()
      let start=null
      b.onclick=()=>choose(n.id,false)
      b.onpointerdown=e=>{
        if(e.button!==0)return
        start={x:e.clientX,y:e.clientY,px:pos.x,py:pos.y}
        b.setPointerCapture(e.pointerId)
      }
      b.onpointermove=e=>{
        if(!start)return
        const dx=(e.clientX-start.x)/zoom,dy=(e.clientY-start.y)/zoom
        if(Math.abs(dx)+Math.abs(dy)<4&&!start.drag)return
        start.drag=true
        pos.x=Math.round(Math.min(20000,Math.max(0,start.px+dx)))
        pos.y=Math.round(Math.min(20000,Math.max(0,start.py+dy)))
        place();drawLinks()
      }
      b.onpointercancel=()=>{start=null;graphView()}
      b.onpointerup=()=>{
        if(start?.drag){selected=n.id;mutate(()=>move(n.id,pos.x,pos.y),true)}
        start=null
      }
      b.onkeydown=e=>{
        if(!e.altKey||!e.key.startsWith('Arrow'))return
        e.preventDefault()
        const bounded=v=>Math.max(0,Math.min(20000,v))
        mutate(()=>move(n.id,bounded(pos.x+({ArrowLeft:-12,ArrowRight:12}[e.key]||0)),bounded(pos.y+({ArrowUp:-12,ArrowDown:12}[e.key]||0))),true)
        world.querySelectorAll('button')[i].focus()
      }
      world.append(b)
    }
  }
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{view=b.dataset.view;showResults()}
  const output=el('results')
  function findReplay(){
    function filter(label,key,list){
      return '<label>'+label+' <select id="'+key+'"><option value="">Any</option>'+select(list)+'</select></label>'
    }
    dialog('Find a player','<div class="tools">'+filter('Outcome','outcome',['abandoned','defeated','finished','blocked'])+
      filter('Profile','profile',s.profiles.map(p=>p.name))+filter('Visited','visited',s.nodes.map(n=>n.id))+
      '<button id="query">Find</button></div><div id="matches"></div>')
    on('query',()=>{
      const options={}
      for(const [id,k] of [['outcome','outcome'],['profile','profile'],['visited','node']])if(el(id).value)options[k]=el(id).value
      const {players,total}=sim.findPlayers(s,options)
      el('matches').innerHTML='<p>Showing '+players.length+' of '+total+' matches</p>'+
        table(['Player','Profile','Result','Last node'],players.map(p=>['<button data-player="'+p.id+'">#'+p.id+'</button>',esc(p.profile),p.outcome,esc(p.last)]))
      for(const b of el('matches').querySelectorAll('button'))b.onclick=()=>{player=+b.dataset.player;el('close').click();showResults()}
    })
  }
  function traceDetails(trace){
    return trace.events.map(e=>{
      let body=''
      if(e.purchases)body=table(['Time',e.policy,'Cost','Owned','Rate'],e.purchases.map(p=>[sec(p.at),esc(p.name),num(p.cost),p.owned,num(p.rate)]))
      if(e.levels)body=table(['Level','Cost','Wait','Rate','Reached'],e.levels.map(l=>[l.level,num(l.cost),sec(l.seconds),num(l.rate),verdict(l.success)]))
      if(e.timeline)body=table(['Turn','Critical','Health','Opponent'],e.timeline.map(t=>[t.round,t.critical?'Yes':'No',num(t.health),num(t.enemy)]))
      if(e.drops)body=table(['Item','Quantity'],s.nodes.find(n=>n.id===e.id).items.map((item,i)=>[esc(item.name),e.drops[i]]))
      return body?'<details><summary>'+esc(e.id)+' details</summary>'+body+'</details>':''
    }).join('')
  }
  function showResults(){
    for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view))
    el('reportSave').disabled=!report
    if(!report){
      output.innerHTML='<p>Run the scenario to inspect this revision.</p>'
      return
    }
    const n=node(),row=info()
    if(view==='checks')output.innerHTML=table(['Scope','Metric','Target','Observed','Status'],report.checks.map(checkRow))
    if(view==='economy')output.innerHTML='<p>Mean balance per player, including unfinished runs</p>'+table(['Currency','Start','Earned','Spent','Reset','End'],Object.entries(report.ledger).map(([key,val])=>[esc(key),...Object.values(val).map(num)]))
    if(view==='players'){
      player=Math.min(player,s.players)
      const trace=sim.inspect(s,player)
      output.innerHTML='<div class="tools">'+numeric('traceId','Player ',player)+'<span>'+esc(trace.profile)+' · '+trace.outcome+' · '+sec(trace.elapsed)+'</span><button id="findPlayer">Find player</button></div>'+
        table(['Node','Result','Time','Elapsed','Balances'],trace.events.map(e=>[jump(e.id),e.reason||(e.success?'Complete':'Failed'),sec(e.seconds),sec(e.elapsed),Object.entries(e.wallet).map(([k,v])=>num(v)+' '+esc(k)).join(' / ')]))+
        traceDetails(trace)+'<details><summary>All profiles</summary>'+table(['Profile','Players','Finished','Median'],report.profiles.map(p=>[esc(p.name),p.players,p.finished,sec(p.finish?.p50)]))+'</details>'
      on('findPlayer',findReplay)
      el('traceId').onchange=e=>{player=Math.max(1,Math.floor(+e.target.value)||1);showResults()}
    }
    if(view==='detail'){
      output.innerHTML='<p>'+esc(n.id)+' · '+row.visits+' visits · '+pct(row.success)+' success · P90 '+sec(row.p90)+'</p>'
      if(n.buildings){
        output.innerHTML+=table(['Building','Total purchased','Mean owned'],n.buildings.map((b,i)=>[esc(b.name),row.units[i],row.visits?num(row.units[i]/row.visits):'—']))
      }else if(n.type==='loot'){
        const r=sim.loot(s,n.id)
        output.innerHTML+=table(['Item','Base','Any hit','Observed','Mean drops'],r.items.map((v,i)=>[esc(v.name),pct(v.base),pct(v.atLeastOne),pct(row.visits?row.hits[i]/row.visits:null),num(v.expected)]))
      }else if(n.type==='combat'){
        const r=sim.combat(s,n.id)
        output.innerHTML+='<p>Base-stat matchup (excludes purchased power bonuses).</p>'+table(['Profile','Win chance','Mean time','P90 win'],r.profiles.map(v=>[esc(v.name),pct(v.win),sec(v.meanSeconds),sec(v.p90WinSeconds)]))
      }else output.innerHTML+=table(['Node','Reach','P50','P90'],report.nodes.map(v=>[jump(v.id),pct(v.reach),sec(v.p50),sec(v.p90)]))
    }
    if(view==='tune')tune(n)
    for(const b of output.querySelectorAll('[data-jump]')){
      b.setAttribute('aria-current',String(selected===b.dataset.jump))
      b.onclick=()=>choose(b.dataset.jump)
    }
  }
  function tune(n){
    const fields=Object.keys(sim.fields[n.type])
    output.innerHTML='<div class="tools"><label>'+esc(n.id)+' <select id="param">'+select(fields)+'</select></label>'+numeric('minVal','Min ',0)+numeric('maxVal','Max ',1)+numeric('steps','Steps ',11)+'<button id="search">Search</button></div><div id="proposal"></div>'
    const limits=()=>{
      const k=el('param').value,[lo,hi,int]=sim.fields[n.type][k]
      const current=n[k]??0
      el('minVal').value=Math.max(lo,int?Math.floor(current/2):current/2)
      el('maxVal').value=Math.min(hi,Math.max(current,1))
    }
    el('param').onchange=limits
    limits()
    on('search',()=>{
      const field=el('param').value
      const proposal=el('proposal')
      try{
        const r=sim.optimize(s,{node:n.id,field,min:el('minVal').valueAsNumber,max:el('maxVal').valueAsNumber,steps:el('steps').valueAsNumber})
        proposal.innerHTML='<p>'+field+' '+num(n[field]??0)+' → '+num(r.value)+' · '+r.failures+' failed checks · '+r.results.length+' candidates</p><button id="accept">Apply candidate</button>'
        on('accept',()=>{
          const old=info()
          const heights=Array.from(document.querySelectorAll('.hist rect'),bar=>bar.getAttribute('height'))
          if(!mutate(()=>history.change(d=>Object.assign(d,r.config))))return
          view='checks'
          run()
          const metric=['duration','cap','interval'].includes(field)?sec:num
          el('delta').textContent=n.id+' '+field+' '+metric(n[field]??0)+' → '+metric(r.value)+' · P90 '+sec(old.p90)+' → '+sec(info().p90)
          el('checkBanner').focus()
          if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
            const chart=document.querySelector('.hist')
            if(!chart)return
            const animate=()=>chart.querySelectorAll('rect').forEach((bar,i)=>{
              const h=Number(heights[i]??0)
              bar.animate([{height:h+'px',y:64-h+'px'},{height:bar.getAttribute('height')+'px',y:bar.getAttribute('y')+'px'}],{duration:480,easing:'ease-out'})
            })
            const bounds=chart.getBoundingClientRect()
            if(bounds.top<innerHeight&&bounds.bottom>0)animate()
            else{
              pendingChart=new IntersectionObserver(([entry],observer)=>{
                if(!entry.isIntersecting)return
                observer.disconnect()
                if(!matchMedia('(prefers-reduced-motion: reduce)').matches)animate()
              })
              pendingChart.observe(chart)
            }
          }
        })
      }catch(e){proposal.textContent=e.message}
    })
    output.querySelector('.tools').oninput=()=>{el('proposal').textContent=''}
  }
  function redraw(keepFields=false){
    const active=document.activeElement
    const focusId=el('inspector').contains(active)?active.id:null
    banner()
    el('nodeCount').textContent=s.nodes.length+' nodes'
    el('projectName').textContent=s.title
    el('undo').disabled=!history.canUndo
    el('redo').disabled=!history.canRedo
    if(keepFields){
      const chart=el('inspector').querySelector('.hist,.nochart')
      if(chart)chart.outerHTML=distribution()
    }else inspector()
    graphView()
    showResults()
    if(focusId)el(focusId)?.focus({preventScroll:true})
  }
  window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=true}})
  run()
  switchMode(location.hash!=='#quarry')
  reveal()
})()
