const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const s=require('../examples/harbor.json')
const sim=require('../scenario')
const candidate=structuredClone(s)
candidate.nodes[4].cost=700
test('scenario MCP tools agree with native runs and reject invalid data',()=>{
  const requests=[
    ['get_example',{name:'harbor'}],
    ['run_scenario',{project:s}],
    ['find_players',{project:s,filter:{node:'reef',limit:2}}],
    ['replay_scenario',{project:s,id:1}],
    ['analyze_loot',{project:s,node:'cache'}],
    ['compare_builds',{project:s,node:'reef'}],
    ['tune_scenario',{project:s,node:'ferry',field:'cost',min:600,max:1150,steps:12}],
    ['compare_scenarios',{project:s,candidate}],
    ['get_example',{name:'constructor'}],
    ['run_scenario',{project:null}],
    ['compare_scenarios',{project:s,candidate:{...candidate,seed:0}}],
    ['run_scenario',{}],
    ['compare_scenarios',{project:candidate,candidate:{...s,checks:[s.checks[0]]}}]
  ]
  const input=requests.map(([name,args],id)=>JSON.stringify({jsonrpc:'2.0',method:'tools/call',id,params:{name,arguments:args}})).join('\n')+'\n'
  const proc=spawnSync(process.execPath,['mcp.js'],{cwd:require('node:path').join(__dirname,'..'),input,encoding:'utf8'})
  assert.equal(proc.status,0,proc.stderr)
  const rows=proc.stdout.trim().split('\n').map(s=>JSON.parse(s))
  const value=i=>JSON.parse(rows[i].result.content[0].text)
  assert.deepEqual(value(0),s)
  assert.deepEqual(value(1),sim.run(s))
  assert.equal(value(2).players.length,2)
  assert.deepEqual(value(3),sim.inspect(s,1))
  assert.deepEqual(value(4),sim.loot(s,'cache'))
  assert.deepEqual(value(5),sim.combat(s,'reef'))
  assert.deepEqual(value(6).config,candidate)
  assert.equal(value(7).candidate.pass,true)
  for(const idx of [8,9,10])assert.equal(rows[idx].result.isError,true)
  assert.equal(rows[11].error.code,-32602)
  assert.equal(value(12).regressions.length,2)
})
test('get_example offers every built-in example, and each one runs',()=>{
  const names=['foundry','gacha','harbor','mill','roguelite','summit','tutorial']
  const requests=[{method:'tools/list'},{method:'tools/call',params:{name:'get_example',arguments:{name:'nope'}}}]
  for(const name of names)requests.push({method:'tools/call',params:{name:'get_example',arguments:{name}}})
  const input=requests.map((r,id)=>JSON.stringify({jsonrpc:'2.0',id,...r})).join('\n')+'\n'
  const proc=spawnSync(process.execPath,['mcp.js'],{cwd:require('node:path').join(__dirname,'..'),input,encoding:'utf8'})
  assert.equal(proc.status,0,proc.stderr)
  const rows=proc.stdout.trim().split('\n').map(s=>JSON.parse(s))
  const tool=rows[0].result.tools.find(t=>t.name==='get_example')
  assert.deepEqual(tool.inputSchema.properties.name.enum,names)
  for(const name of names){
    assert.match(tool.description,new RegExp('\\b'+name+'\\b'))
    assert.match(rows[1].result.content[0].text,new RegExp('\\b'+name+'\\b'))
  }
  assert.equal(rows[1].result.isError,true)
  const projects=names.map((name,i)=>JSON.parse(rows[i+2].result.content[0].text))
  projects.forEach((project,i)=>assert.deepEqual(project,require('../examples/'+names[i]+'.json')))
  // Run each loaded example the way an agent would: through run_scenario
  const runs=spawnSync(process.execPath,['mcp.js'],{cwd:require('node:path').join(__dirname,'..'),encoding:'utf8',
    input:projects.map((project,id)=>JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:'run_scenario',arguments:{project}}})).join('\n')+'\n'})
  assert.equal(runs.status,0,runs.stderr)
  runs.stdout.trim().split('\n').map(s=>JSON.parse(s)).forEach((row,i)=>{
    assert.notEqual(row.result.isError,true,names[i])
    assert.deepEqual(JSON.parse(row.result.content[0].text),sim.run(projects[i]),names[i])
  })
})
