const test=require('node:test')
const assert=require('node:assert/strict')
const sim=require('../scenario')
const {encode}=require('../exchange')
const editor=require('../editor')
const example=require('../examples/combat-upgrade.json')
const fixture=()=>structuredClone(example)
const fight=s=>sim.run(s).nodes.find(n=>n.id==='fight')

test('purchased power bonus turns a losing encounter into a win',()=>{
  const s=fixture()
  assert.equal(fight(s).success,1)
  assert.equal(sim.run(s).completion,1)
  const event=sim.inspect(s,1).events[1]
  assert.deepEqual(event.timeline,[
    {round:1,critical:false,health:4,enemy:4},
    {round:2,critical:false,health:4,enemy:0}
  ])
  assert.equal(sim.inspect(s,1).wallet.Coins,20)
  delete s.nodes[0].powerBonus
  assert.equal(fight(s).success,0)
  assert.equal(sim.run(s).completion,0)
  assert.equal(sim.inspect(s,1).outcome,'defeated')
  const absent=sim.run(s)
  s.nodes[0].powerBonus=0
  assert.deepEqual(sim.run(s),absent)
})

test('power bonuses accumulate per player, and prestige resets them',()=>{
  const s=fixture()
  s.nodes[0].powerBonus=0.5
  s.nodes[0].next='second'
  s.nodes.splice(1,0,{...s.nodes[0],id:'second',cost:0,next:'fight'})
  assert.equal(fight(s).success,1)
  s.nodes[1].next='reset'
  s.nodes.splice(2,0,{id:'reset',type:'prestige',currency:'Coins',cost:0,multiplier:2,next:'fight'})
  assert.equal(fight(s).success,0)
  s.nodes[2].next='third'
  s.nodes.splice(3,0,{...s.nodes[0],id:'third',cost:0,powerBonus:1,next:'fight'})
  assert.equal(fight(s).success,1)
})

test('an unaffordable upgrade cannot grant power or reach combat',()=>{
  const s=fixture()
  s.currencies[0].initial=0
  assert.equal(fight(s).visits,0)
  const replay=sim.inspect(s,1)
  assert.equal(replay.outcome,'blocked')
  assert.equal(replay.events[0].success,false)
})

test('bonus applies before skill and critical multiplier',()=>{
  const s=fixture()
  s.profiles[0].skill=0.5
  s.nodes[1].critical=1
  assert.equal(fight(s).success,1)
  assert.equal(sim.inspect(s,1).events[1].timeline[0].enemy,4)
})

test('validation rejects malformed bonuses and project-wide power above the limit',()=>{
  const s=fixture()
  for(const value of [-1,1000001,null,NaN,'1',undefined]){
    s.nodes[0].powerBonus=value
    assert.throws(()=>sim.compile(s),/forge.powerBonus/)
  }
  s.nodes[0].powerBonus=999996
  assert.doesNotThrow(()=>sim.compile(s))
  s.nodes[0].powerBonus=999997
  assert.throws(()=>sim.compile(s),/fight power plus all upgrade powerBonus values must not exceed 1000000/)
  s.nodes[0].powerBonus=999996
  // An upgrade after combat still contributes to the project-wide bound.
  s.nodes[1].next='later'
  s.nodes.push({...s.nodes[0],id:'later',cost:0,powerBonus:1})
  delete s.nodes[2].next
  assert.throws(()=>sim.compile(s),/fight power plus all upgrade powerBonus/)
  s.nodes[2].type='prestige'
  assert.throws(()=>sim.compile(s),/Unknown later field powerBonus/)
})

test('standalone matchup uses base stats and explicit build overrides',()=>{
  const s=fixture()
  const result=sim.combat(s,'fight',[{name:'Boosted',power:5},{name:'Maximum',power:1000000}])
  assert.equal(result.win,0)
  assert.equal(result.builds[0].win,1)
  assert.equal(result.builds[1].win,1)
  assert.equal(s.nodes[1].power,4)
})

test('editor edits optional bonuses, retains history, and validates bounds',()=>{
  const s=fixture()
  delete s.nodes[0].powerBonus
  const history=editor.create(s)
  history.change(d=>{d.nodes[0].powerBonus=1})
  assert.equal(fight(history.project).success,1)
  history.undo()
  assert.deepEqual(history.project,s)
  history.redo()
  assert.throws(()=>history.change(d=>{d.nodes[0].powerBonus=-1}),/forge.powerBonus/)
  assert.equal(history.project.nodes[0].powerBonus,1)
  assert.equal(encode(history.project).nodes[0].powerBonus,1)
})

test('optimizer treats an absent bonus as zero',()=>{
  const s=fixture()
  delete s.nodes[0].powerBonus
  const result=sim.optimize(s,{node:'forge',field:'powerBonus',min:0,max:2,steps:3})
  assert.equal(result.value,1)
  assert.equal(result.distance,1)
  assert.equal(result.report.pass,true)
})
