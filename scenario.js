// Versioned scenario format. No runtime dependencies, eval or ambient randomness.
(function(root){
  'use strict'
  const insist=(ok,message)=>{if(!ok)throw Error(message)}
  const record=(obj,keys,label)=>{
    insist(obj && typeof obj==='object' && !Array.isArray(obj),'Expected '+label+' object')
    for(const key of Object.keys(obj))insist(keys.includes(key),'Unknown '+label+' field '+key)
  }
  const num=(value,min,max,key,integer=false)=>{
    insist(Number.isFinite(value)&&value>=min&&value<=max&&(!integer||Number.isInteger(value)),
      key+' must be '+(integer?'an integer ':'')+'between '+min+' and '+max)
  }
  const list=(items,max,label)=>{
    insist(Array.isArray(items)&&items.length>0&&items.length<=max,label+' requires 1–'+max+' entries')
  }
  function named(items,key){
    const names=new Set()
    for(const item of items){
      const name=item?.[key]
      insist(typeof name==='string'&&/^[a-zA-Z][a-zA-Z0-9_ -]{0,31}$/.test(name)&&
        name.trim()===name&&!names.has(name),'Invalid or duplicate '+key+' in list')
      names.add(name)
    }
    return names
  }
  const purchase={cost:[0,1e9],multiplier:[0.1,10]}
  const fields={
    market:{duration:[1,31536000],limit:[1,100,true]},
    upgrade:{...purchase,powerBonus:[0,1e6]},prestige:purchase,
    choice:{cost:[0,1e9],appeal:[0,5]},
    progression:{levels:[1,100,true],base:[1,1e9],growth:[1,3],multiplier:[1,3]},
    offline:{duration:[0,31536000],cap:[0,31536000],efficiency:[0,1]},
    combat:{health:[1,1e6],power:[0.01,1e6],enemyHealth:[1,1e6],enemyPower:[0.01,1e6],
      critical:[0,1],interval:[0.01,600],reward:[0,1e9]},
    loot:{pulls:[1,500,true],pity:[0,500,true]}
  }
  function compile(s){
    record(s,['version','title','players','seed','start','currencies','profiles','nodes','checks'],'scenario')
    insist(s.version===1,'Expected scenario version 1')
    insist(typeof s.title==='string'&&s.title.trim()&&s.title.length<=80,'Use a title up to 80 characters')
    num(s.players,1,10000,'players',true)
    num(s.seed,0,4294967295,'seed',true)
    list(s.currencies,8,'Currencies')
    list(s.profiles,12,'Profiles')
    list(s.nodes,64,'Nodes')
    list(s.checks,64,'Checks')
    const currencies=named(s.currencies,'name')
    named(s.profiles,'name')
    const ids=named(s.nodes,'id')
    const currency=o=>insist(currencies.has(o.currency),'Select a valid currency for '+(o.id||o.name))
    for(const c of s.currencies){
      record(c,['name','rate','initial'],'currency')
      num(c.rate,0,1e6,'rate')
      num(c.initial,0,1e9,'initial')
    }
    for(const p of s.profiles){
      record(p,['name','weight','activity','skill','patience','preference','variation','policy'],'profile')
      if('variation' in p)num(p.variation,0,.9,'activity variation')
      if('policy' in p)insist(['cheapest','payback','save','greedy'].includes(p.policy),'Unknown policy')
      if('preference' in p)num(p.preference,0,1,'preference')
      num(p.weight,0.001,1e6,'profile weight')
      num(p.activity,0.01,5,'activity')
      num(p.skill,0.01,5,'skill')
      num(p.patience,0,31536000,'patience')
    }
    let work=0
    const nodes=new Map()
    for(const n of s.nodes){
      insist(typeof n.type==='string'&&Object.hasOwn(fields,n.type),'Unknown node type at '+n.id)
      const spec=fields[n.type]
      const allowed=['id','type','next','x','y',...Object.keys(spec)]
      if(['choice','combat'].includes(n.type))allowed.push('fail')
      if(n.type==='market'){
        allowed.push('buildings')
        list(n.buildings,16,'Buildings')
        named(n.buildings,'name')
        for(const b of n.buildings){
          record(b,['name','cost','income','cap','growth'],'building')
          num(b.cost,1,1e9,'cost')
          num(b.income,.01,1e6,'income')
          num(b.cap,1,100,'cap',true)
          num(b.growth,1,3,'growth')
          insist(Number.isSafeInteger(Math.ceil(b.cost*b.growth**(Math.min(b.cap,n.limit)-1))),'Building price exceeds numeric precision')
        }
        work+=n.limit*n.buildings.length
      }
      if(n.type==='loot')allowed.push('items')
      if(n.type!=='loot'&&n.type!=='offline'){currency(n);allowed.push('currency')}
      record(n,allowed,n.id)
      for(const [key,[min,max,int]] of Object.entries(spec)){
        if(key==='powerBonus'&&!Object.hasOwn(n,key))continue
        num(n[key],min,max,n.id+'.'+key,int)
      }
      for(const key of ['x','y'])if(key in n)num(n[key],0,20000,key)
      for(const key of ['next','fail'])if(key in n)insist(ids.has(n[key]),'Broken '+key+' link from '+n.id)
      if(n.type==='progression'){
        insist(Number.isSafeInteger(Math.ceil(n.base*n.growth**(n.levels-1))),'Final level cost exceeds numeric precision')
        work+=n.levels
      }
      if(n.type==='loot'){
        list(n.items,32,'Loot table')
        named(n.items,'name')
        for(const item of n.items){
          record(item,['name','weight','value','currency'],'drop')
          num(item.weight,0,1e6,'item weight')
          num(item.value,0,1e9,'item value')
          currency(item)
        }
        insist(n.items.some(i=>i.weight>0),'Loot needs a positive weight')
        work+=n.pulls*n.items.length
      }
      if(n.type==='combat'){
        const rounds=Math.min(Math.ceil(n.health/n.enemyPower),Math.ceil(n.enemyHealth/(n.power*Math.min(...s.profiles.map(p=>p.skill)))))
        insist(rounds<=500,'Reduce '+n.id+' to 500 rounds or fewer')
        work+=rounds
      }
      work++
      nodes.set(n.id,n)
    }
    // A conservative project-wide bound, even across alternate routes and resets.
    const totalBonus=s.nodes.reduce((sum,n)=>sum+(n.type==='upgrade'?n.powerBonus??0:0),0)
    for(const n of s.nodes)if(n.type==='combat')
      insist(n.power+totalBonus<=fields.combat.power[1],n.id+' power plus all upgrade powerBonus values must not exceed '+fields.combat.power[1])
    insist(work*s.players<=5000000,'Simulation exceeds 5 million operations. Reduce players or pulls.')
    const visited=new Set(),active=new Set()
    function visit(id){
      if(!id)return
      insist(!active.has(id),'Cycle at '+id+'. Use distinct nodes for each prestige run.')
      if(visited.has(id))return
      active.add(id)
      const n=nodes.get(id)
      visit(n.next)
      visit(n.fail)
      active.delete(id)
      visited.add(id)
    }
    insist(ids.has(s.start),'Select a valid start node')
    visit(s.start)
    insist(ids.size===visited.size,'Unreachable node '+[...ids].find(id=>!visited.has(id)))
    for(const c of s.checks){
      record(c,['node','metric','min','max','item'],'check')
      const local='node' in c
      if(local)insist(ids.has(c.node),'Missing test node')
      insist(['p50','p90',...(local?['success','reach','hit']:['completion'])].includes(c.metric),'Invalid metric '+c.metric)
      if(c.metric==='hit')insist(nodes.get(c.node).items?.some(i=>i.name===c.item),'Select a loot item for hit')
      else insist(!('item' in c),'Only hit checks take an item')
      const high=['p50','p90'].includes(c.metric)?1e12:1
      insist('min' in c||'max' in c,'Set a test bound')
      if('min' in c)num(c.min,0,high,'minimum')
      if('max' in c)num(c.max,c.min??0,high,'maximum')
    }
    return {s,nodes,work:work*s.players}
  }

  // Random streams depend on player and stable node names, never branch order.
  function stream(seed,id,key){
    let state=seed^Math.imul(id,0x85ebca6b)
    for(let i=0;i<key.length;i++)state=Math.imul(state^key.charCodeAt(i),16777619)
    return ()=>{
      state=(state+0x6D2B79F5)|0
      let t=Math.imul(state^(state>>>15),1|state)
      t^=t+Math.imul(t^(t>>>7),61|t)
      return ((t^(t>>>14))>>>0)/4294967296
    }
  }
  function weighted(items,r){
    let k=r*items.reduce((a,b)=>a+b.weight,0)
    for(let i=0;i<items.length;i++)if((k-=items[i].weight)<0)return i
    return items.findLastIndex(i=>i.weight>0)
  }
  function play({s,nodes},id,detailed){
    const profile=s.profiles[weighted(s.profiles,stream(s.seed,id,'#profile')())]
    const activity=profile.activity*(1+(profile.variation??0)*(2*stream(s.seed,id,'#activity')()-1))
    const wallet={},rates={},ledger={},events=[]
    for(const {name,initial,rate} of s.currencies){
      wallet[name]=initial
      rates[name]=rate*activity
      ledger[name]={earned:0,spent:0,reset:0}
    }
    function add(name,value){
      wallet[name]+=value
      ledger[name].earned+=value
      insist(wallet[name]<=Number.MAX_SAFE_INTEGER,'Wallet exceeded numeric precision')
    }
    function accrue(seconds){
      for(const {name} of s.currencies)add(name,rates[name]*seconds)
    }
    let elapsed=0,outcome='finished',cursor=s.start,prestige=1,powerBonus=0
    while(cursor){
      const n=nodes.get(cursor),rng=stream(s.seed,id,cursor)
      const e={id:cursor,seconds:0,success:true}
      cursor=n.next
      const k=n.currency
      if(n.type==='market'){
        e.units=n.buildings.map(()=>0)
        e.policy=profile.policy??'payback'
        if(detailed)e.purchases=[]
        for(let step=0;step<n.limit;step++){
          let best=null
          for(const [i,b] of n.buildings.entries()){
            if(e.units[i]>=b.cap)continue
            const cost=Math.ceil(b.cost*b.growth**e.units[i])
            const wait=cost<=wallet[k]?0:(cost-wallet[k])/rates[k]
            const remaining=n.duration-e.seconds-wait
            if(remaining<=0||wait>profile.patience)continue
            const gain=b.income*activity*prestige
            const score={cheapest:-cost,payback:gain/cost,save:gain,greedy:remaining*gain-cost}[e.policy]
            if(e.policy==='greedy'&&score<=0)continue
            if(!best||score>best.score)best={i,cost,wait,gain,score}
          }
          if(!best)break
          const {i,cost,wait,gain}=best
          accrue(wait)
          e.seconds+=wait
          wallet[k]=Math.max(0,wallet[k]-cost)
          ledger[k].spent+=cost
          rates[k]+=gain
          e.units[i]++
          if(detailed)e.purchases.push({name:n.buildings[i].name,at:e.seconds,cost,owned:e.units[i],rate:rates[k]})
        }
        accrue(n.duration-e.seconds)
        e.seconds=n.duration
      }else if(n.type==='offline'){
        e.seconds=n.duration
        accrue(Math.min(n.duration,n.cap)*n.efficiency)
      }else if(n.type==='choice'){
        const affordable=wallet[k]>=n.cost
        e.chance=Math.min(1,(profile.preference??0.5)*n.appeal)
        e.success=affordable&&rng()<e.chance
        e.reason=e.success?'accepted':affordable?'declined':'unaffordable'
        if(e.success){
          wallet[k]-=n.cost
          ledger[k].spent+=n.cost
        }else cursor=n.fail
      }else if(['upgrade','prestige','progression'].includes(n.type)){
        if(n.levels&&detailed)e.levels=[]
        for(let i=0;i<(n.levels??1);i++){
          const cost=n.levels?Math.ceil(n.base*n.growth**i):n.cost
          const missing=Math.max(0,cost-wallet[k])
          const blocked=missing>0&&!rates[k]
          const wait=missing&&!blocked?missing/rates[k]:0
          const seconds=Math.min(wait,profile.patience)
          e.seconds+=seconds
          accrue(seconds)
          if(blocked||wait>profile.patience){
            outcome=blocked?'blocked':'abandoned'
            e.success=false
          }else{
            wallet[k]=Math.max(0,wallet[k]-cost)
            ledger[k].spent+=cost
            if(n.type==='prestige'){
              prestige*=n.multiplier
              powerBonus=0
              for(const c of s.currencies){
                ledger[c.name].reset+=wallet[c.name]-c.initial
                wallet[c.name]=c.initial
                rates[c.name]=c.rate*activity*prestige
              }
            }else{
              rates[k]*=n.multiplier
              if(n.type==='upgrade')powerBonus+=n.powerBonus??0
            }
          }
          insist(Number.isFinite(rates[k]),'Rate exceeds numeric precision')
          if(e.levels)e.levels.push({level:i+1,cost,seconds,success:e.success,rate:rates[k]})
          if(!e.success)break
        }
      }else if(n.type==='combat'){
        let hp=n.health,enemy=n.enemyHealth,hits=0
        e.rounds=0
        if(detailed)e.timeline=[]
        do{
          e.rounds++
          const critical=rng()<n.critical
          hits+=critical?2:1
          enemy=n.enemyHealth-hits*((n.power+powerBonus)*profile.skill)
          if(enemy>0)hp=n.health-e.rounds*n.enemyPower
          if(detailed)e.timeline.push({round:e.rounds,critical,health:Math.max(0,hp),enemy:Math.max(0,enemy)})
        }while(enemy>0&&hp>0&&e.rounds<500)
        e.seconds=e.rounds*n.interval
        e.success=enemy<=0
        if(e.success)add(k,n.reward)
        else if(n.fail)cursor=n.fail
        else outcome='defeated'
      }else{
        e.drops=n.items.map(()=>0)
        let misses=0
        for(let pull=0;pull<n.pulls;pull++){
          const last=n.items.length-1
          const index=n.pity&&misses+1>=n.pity?last:weighted(n.items,rng())
          misses=index===last?0:misses+1
          e.drops[index]++
          const item=n.items[index]
          add(item.currency,item.value)
        }
      }
      elapsed+=e.seconds
      if(detailed)Object.assign(e,{elapsed,wallet:{...wallet},rates:{...rates}})
      events.push(e)
      if(outcome!=='finished')break
    }
    return {id,profile:profile.name,activity,outcome,elapsed,wallet,ledger,events}
  }
  function inspect(s,id){
    const plan=compile(s)
    num(id,1,s.players,'player ID',true)
    return play(plan,id,true)
  }
  function nodeOfType(plan,id,type){
    const n=plan.nodes.get(id)
    if(n?.type===type)return n
    const ids=[...plan.nodes].filter(([,node])=>node.type===type).map(([key])=>key)
    throw Error('Expected a '+type+' node'+(ids.length?'. Available: '+ids.join(', '):'. This project has no '+type+' nodes'))
  }
  function percentiles(values){
    if(!values.length)return null
    values.sort((a,b)=>a-b)
    const at=p=>values[Math.ceil(values.length*p)-1]
    return {p10:at(.1),p50:at(.5),p90:at(.9)}
  }
  // Probability mass by streak length. For each item, discard paths on its
  // first hit to measure the probability of seeing it during this visit.
  function loot(s,id){
    const n=nodeOfType(compile(s),id,'loot')
    const total=n.items.reduce((sum,item)=>sum+item.weight,0)
    const last=n.items.length-1
    const target=n.items[last].weight/total
    const size=n.pity||1
    function walk(excluded){
      const states=new Float64Array(size)
      states[0]=1
      const base=excluded<0?0:n.items[excluded].weight/total
      let hits=0,forced=0
      const cumulative=[]
      for(let pull=0;pull<n.pulls;pull++){
        let reset=0
        // Descending order allows a single rolling state vector.
        for(let i=size-1;i>=0;i--){
          const mass=states[i]
          const force=i+1===n.pity
          if(force)forced+=mass
          const p=force?1:target
          if(excluded===last)hits+=mass*p
          else reset+=mass*p
          const other=force||excluded===last?0:base
          hits+=mass*other
          const miss=mass*Math.max(0,1-p-other)
          if(n.pity&&i+1<size)states[i+1]=miss
          if(!n.pity)reset+=miss
        }
        states[0]=reset
        const guaranteed=excluded===last&&n.pity>0&&pull+1>=n.pity
        cumulative.push(guaranteed?1:Math.min(1,hits))
      }
      return {forced,cumulative}
    }
    const {forced}=walk(-1)
    const expectedCurrency=Object.fromEntries(s.currencies.map(c=>[c.name,0]))
    let curve
    const items=n.items.map((item,i)=>{
      const base=item.weight/total
      const expected=(n.pulls-forced)*base+(i===last?forced:0)
      expectedCurrency[item.currency]+=item.value*expected
      const {cumulative}=walk(i)
      if(i===last)curve=cumulative
      return {name:item.name,base,expected,atLeastOne:cumulative.at(-1)}
    })
    const at=q=>curve.findIndex(v=>v>=q)+1||null
    return {id,pulls:n.pulls,pity:n.pity,target:n.items[last].name,items,forced,
      expectedCurrency,first:{p50:at(0.5),p90:at(0.9),curve}}
  }
  // Track paths that have not yet ended by number of critical hits so far.
  // Each turn adds its survival probability to the expected duration.
  function matchup(n,p){
    const curve=[],damage=n.power*p.skill
    let active=[1],win=0,meanSeconds=0
    for(let round=1;round<=500;round++){
      const next=new Float64Array(round+1)
      for(let crits=0;crits<active.length;crits++){
        const mass=active[crits]
        if(!mass)continue
        meanSeconds+=n.interval*mass
        for(let add=0;add<=1;add++){
          const chance=mass*(add?n.critical:1-n.critical)
          if((round+crits+add)*damage>=n.enemyHealth)win+=chance
          else next[crits+add]+=chance
        }
      }
      curve.push(Math.min(1,win))
      if(round*n.enemyPower>=n.health||!next.some(v=>v>0))break
      active=next
    }
    win=curve.at(-1)
    const quantile=q=>win?(curve.findIndex(value=>value>=q*win)+1)*n.interval:null
    return {name:p.name,win,meanSeconds,p50WinSeconds:quantile(.5),p90WinSeconds:quantile(.9),curve}
  }
  function combat(s,id,builds=[]){
    const n=nodeOfType(compile(s),id,'combat')
    insist(Array.isArray(builds)&&builds.length<=16,'Provide up to 16 builds')
    named(builds,'name')
    const total=s.profiles.reduce((v,p)=>v+p.weight,0)
    function summarize(spec){
      const profiles=s.profiles.map(p=>matchup(spec,p))
      const avg=k=>profiles.reduce((v,row,i)=>v+row[k]*s.profiles[i].weight,0)/total
      return {win:Math.min(1,avg('win')),meanSeconds:avg('meanSeconds'),profiles}
    }
    return {id,...summarize(n),builds:builds.map(build=>{
      record(build,['name','health','power','critical','interval'],'build')
      const {name,...stats}=build
      const spec={...n,...stats}
      // The project was already validated above. A standalone build is
      // independent of route upgrades, including when validating its power.
      compile({...s,nodes:s.nodes.map(row=>row.id===id?spec:
        row.type==='upgrade'?{...row,powerBonus:0}:row)})
      return {name,...summarize(spec)}
    })}
  }
  function evaluate(plan,includeDistribution=false){
    const {s}=plan
    const stats=new Map(s.nodes.map(n=>[n.id,{times:[],units:n.buildings?.map(()=>0),wins:0,drops:n.items?.map(()=>0)??null,hits:n.items?.map(()=>0)??null}]))
    const profiles=new Map(s.profiles.map(p=>[p.name,{name:p.name,players:0,finished:0,times:[]}]))
    const ledger={},times=[],outcomes={finished:0,blocked:0,abandoned:0,defeated:0}
    for(const c of s.currencies)ledger[c.name]={initial:c.initial,earned:0,spent:0,reset:0,end:0}
    for(let i=1;i<=s.players;i++){
      const t=play(plan,i,false)
      const p=profiles.get(t.profile)
      p.players++
      outcomes[t.outcome]++
      if(t.outcome==='finished'){times.push(t.elapsed);p.finished++;p.times.push(t.elapsed)}
      for(const e of t.events){
        const a=stats.get(e.id)
        a.times.push(e.seconds)
        if(e.success)a.wins++
        if(e.units)e.units.forEach((v,j)=>{a.units[j]+=v})
        if(e.drops)e.drops.forEach((v,j)=>{a.drops[j]+=v;if(v)a.hits[j]++})
      }
      for(const {name} of s.currencies){
        for(const key of ['earned','spent','reset'])ledger[name][key]+=t.ledger[name][key]
        ledger[name].end+=t.wallet[name]
      }
    }
    for(const row of Object.values(ledger))for(const key of ['earned','spent','reset','end'])row[key]/=s.players
    const nodes=Array.from(stats,([id,a])=>({id,visits:a.times.length,reach:a.times.length/s.players,
      success:a.times.length?a.wins/a.times.length:null,...(a.units?{units:a.units}:{}),drops:a.drops,hits:a.hits,...percentiles(a.times)}))
    const finish=percentiles(times),completion=times.length/s.players
    if(includeDistribution)for(const row of nodes){
      const values=stats.get(row.id).times
      if(!values.length)continue
      const max=Math.max(1,values.at(-1))
      const bins=Array(36).fill(0)
      for(const seconds of values)bins[Math.min(bins.length-1,Math.floor(seconds/max*bins.length))]++
      row.distribution={max,bins}
    }
    const checks=s.checks.map(c=>{
      const row=c.node?nodes.find(n=>n.id===c.node):{completion,...finish}
      const value=c.metric==='hit'&&row.visits
        ?row.hits[plan.nodes.get(c.node).items.findIndex(i=>i.name===c.item)]/row.visits
        :row[c.metric]??null
      return {...c,value,pass:value!==null&&value>=(c.min??0)&&value<=(c.max??Infinity)}
    })
    return {players:s.players,seed:s.seed,completion,finish,outcomes,ledger,nodes,
      profiles:Array.from(profiles.values(),({times,...p})=>({...p,finish:percentiles(times)})),
      checks,pass:checks.every(c=>c.pass)}
  }
  function optimize(s,options){
    const plan=compile(s)
    record(options,['node','field','min','max','steps'],'search')
    const {node,field,min,max,steps}=options
    const target=plan.nodes.get(node)
    insist(target&&Object.hasOwn(fields[target.type],field),'Unknown numeric parameter')
    const [low,high,int]=fields[target.type][field]
    num(min,low,high,'search minimum',int)
    num(max,min,high,'search maximum',int)
    num(steps,2,101,'grid size',true)
    let best=null,work=0
    const results=[]
    for(let i=0;i<steps;i++){
      const raw=i===steps-1?max:min+(max-min)*i/(steps-1)
      const value=int?Math.round(raw):raw
      if(results.at(-1)?.value===value)continue
      const config={...s,nodes:s.nodes.map(n=>n.id===node?{...n,[field]:value}:n)}
      const candidate=compile(config)
      work+=candidate.work
      insist(work<=15000000,'Search exceeds budget. Reduce player count or steps.')
      const report=evaluate(candidate)
      const failed=report.checks.filter(c=>!c.pass)
      const error=failed.reduce((total,c)=>{
        if(c.value===null)return total+1e12
        const bound=c.value<(c.min??0)?c.min:c.max
        return total+Math.abs(c.value-bound)/Math.max(1,bound)
      },0)
      const distance=Math.abs((target[field]??0)-value)
      results.push({value,failures:failed.length,error})
      if(!best||failed.length<best.failures||failed.length===best.failures&&
        (error<best.error||error===best.error&&distance<best.distance))
        best={value,failures:failed.length,error,distance,report,config}
    }
    return {...best,results}
  }
  function findPlayers(s,filter={}){
    const plan=compile(s)
    record(filter,['profile','node','outcome','limit'],'filter')
    const {profile,node,outcome,limit=25}=filter
    if(profile!==undefined)insist(s.profiles.some(p=>p.name===profile),'Unknown profile')
    if(node!==undefined)insist(plan.nodes.has(node),'Unknown route node')
    if(outcome!==undefined)insist(['finished','abandoned','blocked','defeated'].includes(outcome),'Unknown outcome')
    num(limit,1,200,'limit',true)
    const players=[]
    let total=0
    for(let id=1;id<=s.players;id++){
      const t=play(plan,id,false)
      if(profile&&profile!==t.profile||outcome&&outcome!==t.outcome||node&&!t.events.some(e=>e.id===node))continue
      total++
      if(players.length<limit)players.push({id,profile:t.profile,outcome:t.outcome,elapsed:t.elapsed,last:t.events.at(-1).id})
    }
    return {total,players}
  }
  function compare(project,candidate){
    compile(candidate)
    const baseline=evaluate(compile(project))
    insist(project.seed===candidate.seed&&project.players===candidate.players,'Use identical seeds and player counts')
    const result=evaluate(compile({...candidate,checks:project.checks}))
    const regressions=baseline.checks.flatMap((c,i)=>c.pass&&!result.checks[i].pass?[result.checks[i]]:[])
    return {baseline,candidate:result,completionChange:result.completion-baseline.completion,
      regressions,pass:regressions.length===0}
  }
  function duration(value,exact=false){
    if(value==null)return '—'
    const seconds=exact?value:Math.round(value*10)/10
    return seconds>=60?Math.floor(seconds/60)+'m '+Number((seconds%60).toPrecision(12))+'s':seconds+'s'
  }
  function failures(report){
    const checks=report.checks??report.levels.map(l=>({node:'Level '+l.level,metric:'p90',value:l.p90,max:report.config.target,pass:l.p90<=report.config.target}))
    return checks.filter(c=>!c.pass).map(c=>{
      const name=c.node||'Project'
      const label={p90:'P90 time',p50:'median time',completion:'completion',success:'success rate',reach:'reach',hit:(c.item||'')+' drop chance'}[c.metric]
      const fmt=['p50','p90'].includes(c.metric)?duration:(v,exact)=>Number((100*v).toFixed(exact?12:2))+'%'
      if(c.value==null)return {check:c,score:Infinity,message:name+' has no samples for '+label+'.'}
      const low=c.value<c.min
      const bound=low?c.min:c.max
      const score=bound===0?Infinity:Math.abs(c.value-bound)/bound
      const precise=fmt(bound)===fmt(c.value)
      return {check:c,score,message:name+' '+label+' is '+fmt(c.value,precise)+', '+(low?'below the minimum of ':'above the limit of ')+fmt(bound,precise)+'.'}
    }).sort((a,b)=>b.score-a.score)
  }
  const api={duration,failures,compile,run:s=>evaluate(compile(s)),distribute:s=>evaluate(compile(s),true),compare,inspect,findPlayers,optimize,loot,combat,fields}
  if(typeof module!=='undefined')module.exports=api
  else root.Scenario=api
})(globalThis)
