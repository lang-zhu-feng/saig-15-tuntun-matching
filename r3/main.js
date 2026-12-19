'use strict'
const $=s=>document.querySelector(s),root=$('#root')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(a,s,p={},alt='')=>'<button class="'+alt+'" data-a="'+a+'" data-p="'+esc(JSON.stringify(p))+'">'+esc(s)+'</button>'
const inp=(k,l,v='',type='text')=>'<label>'+esc(l)+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'"></label>'
const sel=(k,l,opts,v)=>'<label>'+esc(l)+'<select name="'+k+'">'+opts.map((s,i)=>'<option value="'+i+'" '+(i===Number(v)?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
const chk=(k,l,v=false)=>'<label class="check"><input name="'+k+'" type="checkbox" '+(v?'checked':'')+'>'+esc(l)+'</label>'
const row=(...xs)=>'<div class="row">'+xs.join('')+'</div>',panel=(s,...xs)=>'<section><h2>'+esc(s)+'</h2>'+xs.join('')+'</section>'
const tag=s=>'<em>'+esc(s)+'</em>',block=(...xs)=>'<article>'+xs.join('')+'</article>',note=s=>'<p>'+esc(s)+'</p>',bold=s=>'<strong>'+esc(s)+'</strong>'
const grid=(l,r)=>'<div class="grid"><div>'+l+'</div><div>'+r+'</div></div>'
const fold=(s,b)=>'<details><summary>'+esc(s)+'</summary>'+b+'</details>'
const time=t=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false})
let state,local={},busy=false,token=sessionStorage.shunlu8||'',ready=false,offline=false
const actions={},pendingKey='sl-pending-8',formKey=()=> 'sl-draft-8-'+state.u
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
let toast
const notify=s=>{
 if(!s)delete $('#notice').dataset.errors
 clearTimeout(toast)
 $('#notice').textContent=s
 if(/^「|^已同步|^已开启接单|^已暂停接收|^账号已创建|^第 \d+ 轮已投递|^已保存/.test(s))toast=setTimeout(()=>{$('#notice').textContent=''},4500)
}
const tip=s=>'<p class="next">'+esc(s)+'</p>'
const due=t=>'<time data-until="'+t+'"></time>'
const visible=()=>document.visibilityState==='visible'
function countdown(){
 for(const x of root.querySelectorAll('time[data-until]')){
  const s=Math.ceil((Number(x.dataset.until)-Date.now())/1000)
  x.textContent=s>0?(s>=60?Math.floor(s/60)+' 分 ':'')+s%60+' 秒':'已到时'
  if(s<=0)for(const b of x.closest('article,section')?.querySelectorAll('[data-a=answer]')||[])b.disabled=true
 }
 if(preview&&Date.now()>=preview.expires)invalidate('预览已过期，尚未发送。请重新匹配。')
}
setInterval(countdown,500)
async function call(op,p={}){
 const controller=new AbortController(),alarm=setTimeout(()=>controller.abort(),9000)
 let result
 try{
  const r=await fetch('/api',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json','X-Sandbox':token},body:JSON.stringify({op,mid:randomId(),...p})})
  result=await r.json()
  if(offline){offline=false;notify('连接已恢复，已重新核对进度。')}
 }catch{
  offline=true
  throw Error('连接中断。请保留此页，恢复后点同步核对结果。')
 }finally{clearTimeout(alarm)}
 if(result.error)throw Object.assign(Error(result.error),{fields:result.fields})
 return result
}
// 先查已提交消息的回执。若响应丢失，只核对结果，不自动再次发出。
async function recover(){
 const pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null')
 if(!pending||pending.u!==state.u)return
 const {result}=await call('receipt',{mid:pending.mid})
 if(result){
  local.page='progress';local.just=result.id;delete local.draft;delete local.expand
  notify('已核实原提交，投递 '+result.count+' 人，无需重试。')
 }else notify('未查到原提交的回执。请核对进度后重新匹配。')
 sessionStorage.removeItem(pendingKey);remember()
}
function remember(){
 if(!state)return
 const safe={...local}
 if(safe.draft&&campus.errors('create',safe.draft).title)safe.draft={...safe.draft,title:''}
 sessionStorage.setItem(formKey(),JSON.stringify(safe))
}
function clearSession(){
 unmountMap();token='';state=null;ready=false;local={};preview=null;serial++
 sessionStorage.removeItem('shunlu8')
}
function nav(){
 const {u,users,orders,unread}=state
 const inbound=orders.filter(o=>!o.mine&&o.state==='待回复').length
 const outbound=orders.filter(o=>o.mine&&['等待回复','可以扩大'].includes(o.state)).length
 const tabs=[['compose','发求助'],['progress','我的求助',outbound],['inbox','收件箱',inbound],['prefs','接单设置']]
 $('#me').innerHTML=row(tag(users[u]),btn('sync','同步',{},'soft'),btn('logout','退出',{},'plain'))
 $('#nav').innerHTML=[...tabs,['news','消息',unread]].map(([page,name,n])=>btn('tab',name+(n?' · '+n:''),{page},page===local.page?'active':'')).join('')
 $('#nav .active')?.setAttribute('aria-current','page')
 document.title=(unread?'('+unread+') ':'')+users[u]+' · 顺路帮'
}
let watcher
function render(){
 const focused=document.activeElement
 const restore=focused?.matches('button[data-a]')?[focused.dataset.a,focused.dataset.p]:null
 const open=[...root.querySelectorAll('details[open]')].map(x=>x.querySelector('summary').textContent)
 watcher?.disconnect();unmountMap()
 nav()
 root.innerHTML=screenView(state)
 for(const d of root.querySelectorAll('details'))if(open.includes(d.querySelector('summary').textContent))d.open=true
 afterRender()
 if(restore)Array.from(document.querySelectorAll('button[data-a]')).find(x=>x.dataset.a===restore[0]&&x.dataset.p===restore[1])?.focus({preventScroll:true})
 countdown()
 if(state.u){
  watcher=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting&&visible()&&e.target.isConnected){
    const {id,round}=e.target.dataset
    watcher.unobserve(e.target)
    call('opened',{id,round:Number(round)}).catch(()=>{if(e.target.isConnected)watcher.observe(e.target)})
   }
  })
  for(const card of root.querySelectorAll('[data-unopened]'))watcher.observe(card)
 }
 ready=true
}
async function load(force=false){
 if(!ready){
  const version=await fetch('/build')
  if(!version.ok||await version.text()!=='tuntun15-09'){
   $('#me').textContent='等待更新';$('#nav').innerHTML=''
   root.innerHTML=panel('本机服务需要重启',note('请在本题目录依次运行「停止.cmd」「启动.cmd」，再刷新本页。'))
   ready=true;return
  }
 }
 if(!token){
  $('#me').textContent='武汉 · 珞珈山';$('#nav').innerHTML=''
  document.title='顺路帮 · 同学互助'
  root.innerHTML=entrance()
  ready=true;return
 }
 const next=await call('state')
 next.profile.expired=!!next.profile.availableUntil&&next.profile.availableUntil<=Date.now()
 const old=state
 state=next
 if(old&&next.messages[0]?.seq!==old.messages[0]?.seq&&next.messages.length&&local.page==='progress'&&!force)notify('新消息 · '+next.messages[0].body)
 if(!old)local={...JSON.parse(sessionStorage.getItem(formKey())||'{}'),...local}
 local.page??=next.orders.some(o=>!o.mine&&o.state==='待回复')?'inbox':next.orders.some(o=>o.mine&&['等待回复','可以扩大'].includes(o.state))?'progress':next.profile.site!==null?'inbox':'compose'
 if(sessionStorage.getItem(pendingKey)){await recover();force=true}
 if(!force&&JSON.stringify(old)===JSON.stringify(next))return
 if(!force&&['compose','prefs'].includes(local.page)){
   nav()
   if(old.messages[0]?.seq!==next.messages[0]?.seq&&next.messages.length)notify('新消息 · '+next.messages[0].body+'，请到消息页查看。')
   if(local.page==='compose'&&old.trial?.count!==next.trial?.count)render()
   return
 }
 if(!force&&local.page==='progress'&&local.expand&&preview){
   const o=next.orders.find(o=>o.id===local.expand)
   if(o?.state==='可以扩大'&&o.round+1===preview.round){nav();return}
 }
 render()
}
root.oninput=e=>{
 const x=e.target
 if(!x.name)return
 if(state)onEdit(x)
 updateErrors(x)
}
root.addEventListener('keydown',e=>{if(e.key==='Enter'&&['account','password','confirm'].includes(e.target.name))$('[data-a=auth]').click()})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]')
 if(!b)return
 if(busy){if(window.polling){await window.polling;if(b.isConnected)b.click()}return}
 busy=true
 const a=b.dataset.a,p=JSON.parse(b.dataset.p)
 try{
  notify('')
  if(a==='mode'){
    const account=field('account').value
    root.innerHTML=entrance(p.mode,account,field('start')?.value||p.start)
    field('account').focus()
    return
  }else if(a==='auth'){
   const data=authData()
   if(showErrors(campus.errors(p.op,data)))return
   const session=await call(p.op,data)
   sessionStorage.shunlu8=token=session.token
   if(p.op==='register'){
     notify(session.start==='prefs'?'账号已创建。请设置公共点和接单范围，保存后开始收件。':'账号已创建。填写事项并选择公共点，即可查看人选。')
     local.page=session.start
   }
   history.replaceState(null,'',location.pathname)
  }else if(a==='logout'){
    await call('logout');watcher?.disconnect();clearSession()
  }else if(a!=='sync'){
    if(await actions[a](p,b)===false)return
    remember()
  }
  await load(true)
  if(a==='sync'){notify($('#rank-preview')?'已同步，请重新核对待发名单。':'已同步最新进度。');return}
  window.scrollTo(0,0)
  if(a==='tab'&&p.page==='inbox'&&p.id){
    const card=[...root.querySelectorAll('article[data-id]')].find(el=>el.dataset.id===p.id)
    if(card){card.scrollIntoView({block:'center'});card.tabIndex=-1;card.focus({preventScroll:true})}
  }
  if(local.expand)$('#expand')?.scrollIntoView({block:'start'})
 }catch(err){
  if(err.fields){showErrors(err.fields);return}
  notify(err.message)
  if(!offline&&['answer','create','next','expand'].includes(a))await load(true).catch(()=>{})
 }finally{busy=false}
})
async function refresh(){
 if(busy)return
 busy=true
 try{if(token||!ready)await load(!ready)}
 catch(e){
  if(e.message.includes('重新登录')){clearSession();await load();notify('会话已结束，请重新登录。')}
  else notify('连接中断，请检查本机服务。恢复后自动同步。')
 }finally{busy=false}
}
window.addEventListener('load',()=>{
 refresh()
 setInterval(()=>{if((token||!ready)&&!busy)window.polling=refresh().finally(()=>window.polling=null)},1600)
})
document.addEventListener('visibilitychange',()=>{if(visible()){countdown();refresh();for(const x of root.querySelectorAll('[data-unopened]')){watcher?.unobserve(x);watcher?.observe(x)}}})
