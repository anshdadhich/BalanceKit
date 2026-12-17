const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const root=path.resolve(__dirname,'..')
const cli=path.join(root,'cli.js')
const run=(args,cwd)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',cwd})

test('example prints a built-in scenario as JSON',()=>{
  const r=run(['example','harbor'])
  assert.equal(r.status,0,r.stderr)
  assert.deepEqual(JSON.parse(r.stdout),require('../examples/harbor.json'))
})

test('example with no name lists the scenario examples only',()=>{
  const r=run(['example'])
  assert.equal(r.status,0,r.stderr)
  const names=r.stdout.trim().split('\n')
  for(const name of ['harbor','mill','gacha','roguelite','foundry','summit'])assert.ok(names.includes(name),name)
  for(const notExample of ['builds','quarry','tuned'])assert.ok(!names.includes(notExample),notExample)
})

test('example output is a file check can read',t=>{
  const printed=run(['example','mill'])
  assert.equal(printed.status,0,printed.stderr)
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const file=path.join(tmp,'mill.json')
  fs.writeFileSync(file,printed.stdout)
  const checked=run(['check',file])
  assert.equal(checked.status,0,checked.stderr)
  assert.match(checked.stdout,/All checks passed\./)
})

test('example rejects an unknown name and exits 2',()=>{
  const r=run(['example','nope'])
  assert.equal(r.status,2)
  assert.match(r.stderr,/Unknown example "nope"/)
  assert.match(r.stderr,/harbor/)
})

test('help lists every supported command on its own line',()=>{
  const r=run(['--help'])
  assert.equal(r.status,0,r.stderr)
  const lines=r.stdout.split('\n')
  for(const name of ['run','check','compare','optimize','inspect','loot','combat','find','export','mcp','example','--json','--version']){
    assert.ok(lines.some(line=>line.startsWith('  '+name+' ')),name)
  }
})

test('help explains exit codes 0, 1 and 2',()=>{
  const r=run(['--help'])
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/Exit codes:/)
  for(const code of ['0','1','2'])assert.match(r.stdout,new RegExp('^  '+code+'  ','m'),code)
  assert.match(r.stdout,/--seeds <count>/)
})

test('example never reads outside examples/',()=>{
  for(const name of ['../package','..%2fpackage','/etc/passwd','harbor.json']){
    const r=run(['example',name])
    assert.equal(r.status,2,name)
    assert.match(r.stderr,/Available examples:/,name)
  }
})

test('check names the invalid JSON file exactly as typed',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  fs.writeFileSync(path.join(tmp,'broken.json'),'{')
  const r=run(['check','./broken.json'],tmp)
  let parserMessage
  try{JSON.parse('{')}catch(e){parserMessage=e.message}
  assert.equal(r.status,2)
  assert.equal(r.stderr.trim(),'./broken.json: '+parserMessage)
})

test('check names the missing file and exits 2',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const r=run(['check','nope.json'],tmp)
  assert.equal(r.status,2)
  assert.equal(r.stderr.trim(),"Can't find nope.json")
})

test('compare names the second file when its JSON is broken',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  fs.copyFileSync(path.join(root,'examples','mill.json'),path.join(tmp,'baseline.json'))
  fs.writeFileSync(path.join(tmp,'broken candidate.json'),'{')
  const r=run(['compare','baseline.json','broken candidate.json'],tmp)
  assert.equal(r.status,2)
  assert.match(r.stderr,/^broken candidate\.json: .+/)
})

test('optimize prints the node, field, value and whether all checks pass',()=>{
  const r=run(['optimize','examples/harbor.json','ferry','cost','600','1150','12'])
  assert.equal(r.status,0,r.stderr)
  assert.deepEqual(r.stdout.trim().split('\n'),['ferry cost: 700','All checks passed.'])
  const quarry=run(['optimize','examples/quarry.json'])
  assert.equal(quarry.status,0,quarry.stderr)
  assert.deepEqual(quarry.stdout.trim().split('\n'),['Surcharge: 6 -> 2.15','All checks passed.'])
})

test('optimize with no passing value names the closest value and the failing checks',()=>{
  const r=run(['optimize','examples/harbor.json','ferry','cost','1100','1150','3'])
  assert.equal(r.status,1,r.stderr)
  assert.match(r.stdout,/^ferry cost: no value passed$/m)
  assert.match(r.stdout,/^Closest value: 1100$/m)
  assert.match(r.stdout,/^FAIL ferry P90 time is .+, above the limit of 2m 30s\.$/m)
  assert.match(r.stdout,/^FAIL Project P90 time is .+, above the limit of /m)
})

test('optimize --json prints the full report and keeps the exit code',()=>{
  for(const [status,...args] of [[0,'ferry','cost','600','1150','12'],[1,'ferry','cost','1100','1150','3']]){
    const r=run(['optimize','examples/harbor.json',...args,'--json'])
    assert.equal(r.status,status,r.stderr)
    const result=JSON.parse(r.stdout)
    for(const key of ['value','failures','error','report','config','results'])assert.ok(key in result,key)
  }
})

test('check --seeds reports every seed for scenario and Quarry files',()=>{
  for(const name of ['harbor-fixed','tuned']){
    const file='examples/'+name+'.json'
    const r=run(['check',file,'--seeds','20'])
    assert.equal(r.status,0,r.stderr)
    assert.match(r.stdout,/20\/20 seeds passed/)
    const json=run(['check',file,'--seeds','20','--json'])
    assert.equal(json.status,0,json.stderr)
    assert.deepEqual(JSON.parse(json.stdout),{
      startSeed:42,total:20,passed:20,failedSeeds:[],pass:true
    })
  }
})

test('check --seeds catches a change that passes only some seeds',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const project=require('../examples/harbor-fixed.json')
  project.nodes.find(n=>n.id==='ferry').cost=720
  const file=path.join(tmp,'thin.json')
  fs.writeFileSync(file,JSON.stringify(project))
  const single=run(['check',file])
  assert.equal(single.status,0,single.stderr)
  assert.match(single.stdout,/All checks passed/)
  const r=run(['check',file,'--seeds','20'])
  assert.equal(r.status,1,r.stderr)
  assert.match(r.stdout,/14\/20 seeds passed/)
  assert.match(r.stdout,/Failed seeds: 44, 46, 49, 52, 54, 55/)
  const json=run(['--json','check',file,'--seeds','20'])
  assert.equal(json.status,1,json.stderr)
  assert.deepEqual(JSON.parse(json.stdout),{
    startSeed:42,total:20,passed:14,failedSeeds:[44,46,49,52,54,55],pass:false
  })
})

test('check --seeds validates the count and rejects ambiguous arguments',()=>{
  const file='examples/harbor-fixed.json'
  for(const args of [[],['1'],['201'],['0'],['-2'],['2.5'],['NaN'],[''],['2e1'],['2','--seeds','3'],['2','extra']]){
    const r=run(['check',file,'--seeds',...args])
    assert.equal(r.status,2,JSON.stringify(args)+': '+r.stdout)
    assert.match(r.stderr,/--seeds/)
    assert.equal(r.stdout,'')
  }
})

test('check --seeds accepts the boundaries and wraps 32-bit seeds',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const file=path.join(tmp,'tutorial.json')
  const project={...require('../examples/tutorial-fixed.json'),seed:4294967295}
  fs.writeFileSync(file,JSON.stringify(project))
  for(const total of [2,200]){
    const r=run(['check',file,'--seeds',String(total),'--json'])
    assert.equal(r.status,0,r.stderr)
    assert.deepEqual(JSON.parse(r.stdout),{startSeed:4294967295,total,passed:total,failedSeeds:[],pass:true})
  }
  fs.writeFileSync(file,JSON.stringify({...require('../examples/tutorial.json'),seed:4294967295}))
  const failed=run(['check',file,'--seeds','2','--json'])
  assert.equal(failed.status,1,failed.stderr)
  assert.deepEqual(JSON.parse(failed.stdout),{
    startSeed:4294967295,total:2,passed:0,failedSeeds:[4294967295,0],pass:false
  })
})

test('check --seeds uses the default Quarry seed and does not hide invalid input',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const file=path.join(tmp,'quarry.json')
  const config={...require('../examples/tuned.json')}
  delete config.seed
  fs.writeFileSync(file,JSON.stringify(config))
  const r=run(['--json','check',file,'--seeds','2'])
  assert.equal(r.status,0,r.stderr)
  assert.equal(JSON.parse(r.stdout).startSeed,42)
  for(const invalid of [null,[],{...config,seed:-1}]){
    fs.writeFileSync(file,JSON.stringify(invalid))
    const bad=run(['check',file,'--seeds','2'])
    assert.equal(bad.status,2,bad.stdout)
    assert.equal(bad.stdout,'')
  }
})
