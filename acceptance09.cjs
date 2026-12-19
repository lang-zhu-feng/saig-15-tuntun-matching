'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {once}=require('node:events'),{spawn}=require('node:child_process')
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite')
const {chromium}=require('playwright')
const {files,release}=require('./release.cjs')
const stamp=new Date().toISOString().replace(/\D/g,'')
const out=path.join(__dirname,'验证截图','09-'+stamp)
const app=release(path.join(__dirname,'.check09-'+stamp))
const dbdir=fs.mkdtempSync(path.join(__dirname,'.data09-'))
fs.mkdirSync(out,{recursive:true})
const port=29115,base='http://127.0.0.1:'+port
const report={start:new Date(),node:process.version,port,files:files.length,cases:[],errors:[]}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const credentials=Array.from({length:5},(_,i)=>({account:'campus_'+String.fromCharCode(97+i),password:crypto.randomBytes(13).toString('hex')+'X4'}))
let proc,browser,db
async function start(){
 proc=spawn(process.execPath,['server.cjs'],{cwd:app,env:{...process.env,TUNTUN_DATA:dbdir,TUNTUN_PORT:String(port),NODE_PATH:''},stdio:['ignore','pipe','inherit'],windowsHide:true})
 await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('服务启动失败')})])
 assert.equal(await (await fetch(base+'/build')).text(),'tuntun15-09')
 assert.equal(await (await fetch(base+'/health')).text(),'tuntun15-ready')
}
async function stop(){
 if(proc?.exitCode===null&&proc.signalCode===null){const ended=once(proc,'exit');proc.kill();await ended}
}
async function api(token,op,p={}){
 const r=await fetch(base+'/api',{method:'POST',headers:{origin:base,'content-type':'application/json','x-sandbox':token},body:JSON.stringify({...p,op,mid:crypto.randomUUID()})})
 const x=await r.json()
 if(x.error)throw Error(x.error)
 return x
}
const field=(p,k)=>p.locator('[name="'+k+'"]')
const btn=(p,a)=>p.locator('[data-a="'+a+'"]')
async function click(p,a,n=0){
 await p.waitForFunction(()=>!busy)
 await btn(p,a).nth(n).click()
 await p.waitForFunction(()=>!busy)
}
async function page(width,scheme){
 const p=await browser.newPage({viewport:{width,height:width===1280?720:800},colorScheme:scheme,hasTouch:width<500})
 p.setDefaultTimeout(8500)
 p.on('pageerror',e=>report.errors.push(e.name))
 await p.route('**/*',r=>{
  if(r.request().url().startsWith(base+'/'))return r.continue()
  report.errors.push('非本机请求');return r.abort()
 })
 await p.goto(base);await p.waitForSelector('#auth')
 return p
}
async function login(p,i,create=false){
 if(!create)await click(p,'mode',1)
 const c=credentials[i]
 await field(p,'account').fill(c.account);await field(p,'password').fill(c.password)
 if(create){
  await field(p,'confirm').fill(c.password)
  if(i)await field(p,'start').selectOption('prefs')
 }
 await field(p,'password').press('Enter');await p.waitForSelector('.guide')
}
async function checkPage(p,file,nav=true){
 await p.waitForFunction(()=>!busy)
 const a=await p.evaluate(()=>{
  const style=getComputedStyle(document.documentElement)
  const bad=[...document.querySelectorAll('button,input,select,summary')].filter(el=>{
    const r=(el.closest('label.check')||el).getBoundingClientRect()
    return r.width&&(r.left< -1||r.right>innerWidth+1||r.height<43)
  }).map(el=>el.name||el.dataset.a||el.nodeName)
  return {width:document.documentElement.scrollWidth-innerWidth,mode:style.colorScheme,
   matches:matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light',bad,
   nav:document.querySelectorAll('nav button').length,internal:/演示|演练|扮演|共享账号/.test(document.body.innerText)}
 })
 if(file)await p.evaluate(()=>window.scrollTo(0,0))
 if(file)await p.screenshot({path:path.join(out,file+'.png'),fullPage:true})
 assert.equal(a.width,0,file);assert.deepEqual(a.bad,[],file);assert.equal(a.internal,false)
 assert.equal(a.mode,a.matches);if(nav)assert.equal(a.nav,5)
}
const read=(t)=>db.prepare('select body from '+t+' order by rowid').all().map(r=>JSON.parse(r.body))
async function run(){
 await start()
 db=new DatabaseSync(path.join(dbdir,'community.sqlite'),{readOnly:true})
 browser=await chromium.launch({channel:'msedge'});report.edge=browser.version()
 assert.equal(read('tasks').length,0)
 for(const f of ['/server.cjs','/community.sqlite','/index.html','/accounts.cjs'])assert(!(await fetch(base+f)).ok)
 await assert.rejects(api('','state'))
 const a=await page(320,'dark'),b=await page(390,'light')
 await click(a,'auth')
 assert.equal(await a.locator('.error').count(),3);assert.equal(await a.evaluate(()=>document.activeElement.name),'account')
 await checkPage(a,'01-空注册',false)
 await field(a,'account').fill(credentials[0].account);assert.equal(await a.locator('.error').count(),2)
 await login(a,0,true);await login(b,1,true)
 await field(b,'free').fill('0');await click(b,'prefs')
 assert.equal(await b.locator('.error').count(),2)
 await field(b,'site').selectOption('2');await field(b,'free').fill('90');await field(b,'tag1').check()
 await checkPage(b,'02-服务设置')
 await click(b,'prefs');assert.equal(read('profiles')[1].site,2)
 const t=await b.evaluate(()=>token)
 await click(b,'logout');await assert.rejects(api(t,'state'));await login(b,1)
 assert.equal(await b.evaluate(()=>state.profile.site),2)
 for(const [i,site] of [[2,0],[3,4],[4,9]]){
  const c=credentials[i]
  const u=await api('','register',{...c,confirm:c.password,start:'prefs'})
  await api(u.token,'prefs',{site,free:90,radius:1200,prefer:0,tags:['热食'],off:false})
 }
 await field(a,'points').fill('51');await click(a,'review')
 assert.equal(await a.locator('.error').count(),4)
 await checkPage(a,'03-求助纠错')
 await field(a,'points').fill('3');await field(a,'title').fill('捎一杯咖啡')
 await a.reload();await a.waitForSelector('#compose')
 assert.equal(await field(a,'title').inputValue(),'捎一杯咖啡')
 const owner=await a.evaluate(()=>token)
 for(const width of [320,390,1280])for(const scheme of ['light','dark']){
  const key=width+'-'+scheme
  for(const p of [a,b]){
   await p.setViewportSize({width,height:width===1280?720:800});await p.emulateMedia({colorScheme:scheme})
  }
  await click(a,'tab',0)
  await field(a,'title').fill('带一份热干面');await field(a,'site').selectOption('0')
  await a.waitForFunction(()=>preview?.list[0]?.u===3)
  await field(a,'agree').check()
  await field(a,'title').fill('捎一杯咖啡')
  await a.waitForFunction(()=>preview?.list[0]?.u===2)
  assert.equal(await field(a,'agree').isChecked(),false);assert(await btn(a,'create').isDisabled())
  await a.waitForSelector('canvas[data-loaded=yes]');await wait(270)
  await checkPage(a,key+'-匹配')
  const n=read('invitations').length
  assert.equal(n,3*report.cases.length)
  await btn(a,'review').focus();await a.keyboard.press('Enter')
  await a.waitForFunction(()=>document.activeElement.id==='rank-preview')
  await a.keyboard.press('Tab');assert.equal(await a.evaluate(()=>document.activeElement.tagName),'SUMMARY')
  await a.keyboard.press('Tab');assert.equal(await a.evaluate(()=>document.activeElement.name),'agree')
  await a.keyboard.press('Space');await a.keyboard.press('Tab')
  assert.equal(await a.evaluate(()=>document.activeElement.dataset.a),'create')
  await a.keyboard.press('Enter');await a.waitForSelector('.focus')
  const id=await a.evaluate(()=>local.just)
  const inv=read('invitations').filter(i=>i.id===id)
  assert.equal(new Set(inv.map(i=>i.u)).size,3)
  await assert.rejects(api(owner,'answer',{id,round:1,answer:'已接受'}))
  const card=b.locator('article[data-id="'+id+'"]')
  await card.waitFor();assert.equal(await b.locator('article[data-id]').first().getAttribute('data-id'),id)
  await checkPage(b,report.cases.length<2||width===1280?key+'-实收':null)
  const accept=card.locator('[data-a=answer]').first()
  if(width<500)await accept.tap()
  else await accept.click()
  await a.waitForFunction(id=>state.orders.find(x=>x.id===id)?.winner===2,id)
  await a.reload();await a.waitForSelector('.focus')
  assert.match(await a.innerText('.focus'),/已接受，停止派发/)
  await checkPage(a,key+'-接单后刷新')
  const result=read('invitations').filter(i=>i.id===id)
  assert.equal(result.filter(i=>i.state==='已撤回').length,2)
  assert.equal(result.filter(i=>i.state==='已接受').length,1)
  report.cases.push({width,scheme,id,received:inv.length,winner:2,withdrawn:2,overflow:0})
  console.log(key,'OK')
 }
 await stop();await start()
 await a.reload();await a.waitForSelector('.focus')
 assert.equal(await a.evaluate(()=>state.orders.length),6)
 assert.equal((await api(owner,'state')).orders.filter(o=>o.winner===2).length,6)
 await click(a,'logout');await assert.rejects(api(owner,'state'));await login(a,0)
 await click(a,'tab',1);assert.equal(await a.evaluate(()=>state.orders.length),6)
 await click(a,'tab',4);await click(a,'read')
 assert.equal(await a.evaluate(()=>state.unread),0)
 assert.equal(db.prepare('pragma integrity_check').get().integrity_check,'ok')
 report.storage={tasks:read('tasks').length,invitations:read('invitations').length,rounds:read('rounds').length,integrity:'ok'}
 assert.deepEqual(report.errors,[])
 report.passed=true
}
run().catch(e=>{console.error(e.message,e.stack?.split('\n').filter(t=>t.includes('at ')).slice(-3));process.exitCode=1;report.errors.push(e.name)}).finally(async()=>{
 await browser?.close();db?.close();await stop()
 report.end=new Date();fs.writeFileSync(path.join(out,'实测.json'),JSON.stringify(report,null,2))
 console.log(out,report.passed?'PASS':'FAIL')
 for(const file of files)fs.unlinkSync(path.join(app,file))
 for(const dir of ['dist','tiles','r3'])fs.rmdirSync(path.join(app,dir))
 fs.rmdirSync(app)
 for(const f of ['community.sqlite','community.sqlite-shm','community.sqlite-wal']){
  const file=path.join(dbdir,f);if(fs.existsSync(file))fs.unlinkSync(file)
 }
 if(!fs.readdirSync(dbdir).length)fs.rmdirSync(dbdir)
})
