// Only valid changes enter history. Nothing here depends on browser state.
(function(root){
  'use strict'
  const sim=typeof module!=='undefined'?require('./scenario'):root.Scenario
  const find=(s,id)=>{
    const n=s.nodes.find(row=>row.id===id)
    if(!n)throw Error('Unknown node '+id)
    return n
  }
  function layout(s,compact=false){
    const result=Object.create(null)
    const depths=new Map()
    const order=[]
    function visit(id){
      if(!id||depths.has(id))return
      depths.set(id,0)
      const n=find(s,id)
      visit(n.fail)
      visit(n.next)
      order.push(n)
    }
    visit(s.start)
    const rows=[]
    for(const n of order.reverse()){
      const d=depths.get(n.id)
      for(const to of [n.next,n.fail])if(to)depths.set(to,Math.max(depths.get(to),d+1))
      const row=rows[d]||0
      result[n.id]={x:n.x??32+222*d,y:n.y??64+148*row}
      rows[d]=row+1
    }
    if(rows.every(count=>count===1)&&s.nodes.length>=5){
      const columns=compact?2:Math.min(6,Math.ceil(s.nodes.length/Math.ceil(s.nodes.length/4)))
      for(const n of s.nodes){
        const depth=depths.get(n.id)
        const row=Math.floor(depth/columns)
        const col=row%2?columns-1-depth%columns:depth%columns
        result[n.id]={x:n.x??(compact?18+214*col:32+236*col),y:n.y??(compact?14+124*row:30+156*row)}
      }
    }
    return result
  }
  function template(type,currency){
    switch(type){
      case 'upgrade':return {currency,cost:50,multiplier:1.2,powerBonus:0}
      case 'market':return {currency,duration:120,limit:20,buildings:[{name:'Miner',cost:10,income:1,growth:1.2,cap:15},{name:'Factory',cost:80,income:10,growth:1.5,cap:5}]}
      case 'progression':return {currency,base:20,levels:5,growth:1.5,multiplier:1.2}
      case 'choice':return {currency,cost:0,appeal:1}
      case 'prestige':return {currency,cost:200,multiplier:2}
      case 'offline':return {duration:300,cap:120,efficiency:0.5}
      case 'combat':return {health:30,power:10,enemyHealth:50,enemyPower:6,critical:.15,interval:1,currency,reward:50}
      case 'loot':return {pulls:5,pity:10,items:[{name:'Common',value:10,weight:95,currency},{name:'Rare',value:100,weight:5,currency}]}
      default:throw Error('Unknown type')
    }
  }
  function downloadName(title,fallback,suffix=''){
    const slug=String(title||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
    return slug?slug+suffix:fallback
  }
  function link(row,port,to){
    if(port!=='next'&&!(port==='fail'&&['combat','choice'].includes(row.type)))throw Error('Invalid output')
    if(to)row[port]=to
    else delete row[port]
  }
  function create(initial){
    sim.compile(initial)
    let current=structuredClone(initial)
    const undo=[],redo=[]
    function change(edit){
      const draft=structuredClone(current)
      edit(draft)
      sim.compile(draft)
      undo.push(current)
      if(undo.length>80)undo.shift()
      redo.length=0
      current=draft
    }
    return {
      get project(){return structuredClone(current)},
      get canUndo(){return !!undo.length},
      get canRedo(){return !!redo.length},
      change,
      undo(){if(undo.length){redo.push(current);current=undo.pop()}},
      redo(){if(redo.length){undo.push(current);current=redo.pop()}},
      move(id,x,y){change(s=>Object.assign(find(s,id),{x,y}))},
      connect(id,port,to){change(s=>link(find(s,id),port,to))},
      insert(id,type,port='next'){
        let fresh
        change(s=>{
          let i=1
          do{fresh=type+i++}while(s.nodes.some(n=>n.id===fresh))
          const row={id:fresh,type,...template(type,s.currencies[0].name)}
          const from=id?find(s,id):null
          const next=from?from[port]:s.start
          if(next)row.next=next
          if(from)link(from,port,fresh)
          else s.start=fresh
          s.nodes.splice(from?s.nodes.indexOf(from)+1:0,0,row)
        })
        return fresh
      },
      remove(id){
        change(s=>{
          const row=find(s,id)
          if(s.checks.some(c=>c.node===id))throw Error('Remove the checks on this node first')
          if(row.fail&&row.fail!==row.next)throw Error('Disconnect the alternate route first')
          if(s.start===id)s.start=row.next
          s.nodes=s.nodes.filter(n=>n.id!==id)
          for(const n of s.nodes)for(const port of ['next','fail'])if(n[port]===id)link(n,port,row.next)
        })
      },
      rename(id,value){
        change(s=>{
          find(s,id).id=value
          if(s.start===id)s.start=value
          for(const n of s.nodes)for(const port of ['next','fail'])if(n[port]===id)n[port]=value
          for(const c of s.checks)if(c.node===id)c.node=value
        })
      }
    }
  }
  // Map a keydown-like event to a history action, or null to leave it alone.
  // `blocked` covers typing in a field, an open dialog, and the Quarry page.
  function historyShortcut(event,blocked=false){
    if(blocked||event.altKey||!(event.ctrlKey||event.metaKey))return null
    const key=String(event.key||'').toLowerCase()
    if(key==='z')return event.shiftKey?'redo':'undo'
    if(key==='y')return 'redo'
    return null
  }
  const api={create,layout,template,historyShortcut,downloadName}
  if(typeof module!=='undefined')module.exports=api
  else root.GraphEditor=api
})(globalThis)
