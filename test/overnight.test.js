const test=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const sim=require('../scenario')
const baseline=require('../examples/overnight.json')
const corrected=require('../examples/overnight-fixed.json')

test('the offline cap changes the wait after eight hours away, not the time away',()=>{
  const [sleep,oven]=baseline.nodes
  assert.equal(sleep.type,'offline')
  assert.equal(sleep.duration,8*3600)
  assert.equal(sleep.cap,3600)
  assert.equal(sleep.next,oven.id)
  assert.equal(oven.type,'upgrade')
  assert.deepEqual(corrected,{...baseline,nodes:[{...sleep,cap:sleep.duration},oven]})
  for(const [project,wait,earned,pass] of [
    [baseline,10800,14400,false],
    [corrected,0,28800,true]
  ]){
    const report=sim.run(project)
    assert.equal(report.completion,1)
    assert.deepEqual(report.nodes.map(n=>[n.id,n.p90]),[['sleep',28800],['oven',wait]])
    assert.equal(report.finish.p90,28800+wait)
    assert.equal(report.ledger.Coins.earned,earned)
    assert.deepEqual(report.checks.map(c=>c.pass),[true,pass])
    assert.equal(report.pass,pass)
  }
})

test('overnight check exits 1 with the short cap and 0 with the full cap',()=>{
  for(const [file,status,message] of [
    ['overnight.json',1,/FAIL oven P90 time/],
    ['overnight-fixed.json',0,/All checks passed/]
  ]){
    const result=spawnSync(process.execPath,['cli.js','check','examples/'+file],{
      cwd:path.join(__dirname,'..'),encoding:'utf8'
    })
    assert.equal(result.status,status,result.stderr)
    assert.match(result.stdout,message)
  }
})
