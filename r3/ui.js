function entrance(mode='register',account='',start='compose'){
 const create=mode==='register'
 return '<section class="lobby"><div class="poster"><small>武汉大学周边　 /　同学互助</small><h1>有件事，<br>找顺路的同学帮忙</h1><p>在公共点交接，每轮只邀请 1–3 人。<br>先看谁有空、为什么合适，再决定是否发出。</p><div class="flow">选公共点　 →　 核对人选　 →　 收到答复</div></div>'+
 '<div id="auth" class="join" data-op="'+mode+'">'+row(btn('mode','创建账号',{mode:'register'},create?'':'plain'),btn('mode','已有账号登录',{mode:'login'},create?'plain':''))+
 inp('account','登录账号 · 字母开头，4–20 位',account)+
 '<label>密码<input name="password" type="password" autocomplete="'+(create?'new':'current')+'" placeholder="至少 8 位，含字母和数字"></label>'+
 (create?'<label>确认密码<input name="confirm" type="password" autocomplete="new-password"></label><label>我想先<select name="start"><option value="compose">发求助</option><option value="prefs" '+(start==='prefs'?'selected':'')+'>设置接单范围</option></select></label>':'')+
 btn('auth',create?'注册并进入 →':'登录 →',{op:mode})+
 note('系统分配公开编号，登录账号仅自己可见。请勿填写真实姓名、学号或联系方式。')+'</div></section>'
}
const authData=()=>vals($('#auth').dataset.op==='register'?'account password confirm start':'account password')
function clearField(x){
 x.removeAttribute('aria-invalid')
 x.removeAttribute('aria-describedby')
 document.getElementById('err-'+x.name)?.remove()
}
function updateErrors(x){
 clearField(x)
 if(x.name==='password'&&field('confirm')&&field('confirm').value===x.value)clearField(field('confirm'))
 if($('#notice').dataset.errors){
  const left=root.querySelectorAll('.error').length
  if(!left)delete $('#notice').dataset.errors
  notify(left?'请修正标出的 '+left+' 项后再试。':'')
 }
}
function showErrors(fields){
 for(const x of root.querySelectorAll('[aria-invalid]'))clearField(x)
 const keys=Object.keys(fields)
 if(!keys.length)return false
 for(const k of keys){
  const x=field(k)
  if(!x)continue
  x.setAttribute('aria-invalid','true');x.setAttribute('aria-describedby','err-'+k)
  x.insertAdjacentHTML('afterend','<span id="err-'+k+'" class="error">'+esc(fields[k])+'</span>')
 }
 notify('请修正标出的 '+keys.length+' 项后再试。')
 $('#notice').dataset.errors='1'
 const first=root.querySelector('[aria-invalid]')
 first?.focus({preventScroll:true});first?.scrollIntoView({block:'center'})
 return true
}
function selector(name,label,items,value,hint='请选择'){
 return '<label>'+esc(label)+'<select name="'+name+'"><option value="">'+esc(hint)+'</option>'+items.map(([id,text])=>'<option value="'+id+'" '+(String(value)===String(id)?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>'
}
const placeSelect=(id,title)=>selector('site',title,campus.points.map(p=>[p.id,(p.id+1)+' · '+p.name]),id,'点地图编号或从这里选择')
const categories=(name,title,v)=>selector(name,title,campus.kinds.map((x,i)=>[i,x]),v)
const heading=(name,hint)=>'<div class="guide"><div><h1>'+esc(name)+'</h1>'+note(hint)+'</div></div>'
const field=k=>root.querySelector('[name="'+k+'"]')
const vals=names=>Object.fromEntries(names.split(' ').map(k=>[k,field(k).type==='checkbox'?field(k).checked:field(k).value]))
const args=()=>vals('title site kind mins points')
const chips=tags=>tags.map(tag).join('')
const whyExcluded=e=>Object.entries(e||{}).filter(([,v])=>v).map(([k,v])=>k+' '+v+' 人').join(' · ')
const fitText=(c,kinds)=>['直线 '+c.distance+' 米','估时 '+c.trip+' 分钟','余 '+c.slack+' 分钟','信用 '+c.r.credit].join(' · ')
const reason=c=>[c.same?'偏好'+state.kinds[c.r.prefer]+'，类别相符':'偏好'+state.kinds[c.r.prefer]+'，跨类候选',c.hits?.length?'擅长'+c.hits.join('、'):'', '意愿 '+c.parts[2]+' 分'].filter(Boolean).join(' · ')
function rankCard(c,i,full=false){
 return '<div class="candidate"><span class="rank">'+String(i+1).padStart(2,'0')+'</span><div>'+bold(c.r.name)+note(reason(c))+note(fitText(c,state.kinds))+(full?'<small>空闲 '+c.r.free+' 分钟 · 距离 '+c.parts[0]+' ＋ 时间 '+c.parts[1]+' ＋ 意愿 '+c.parts[2]+' ＋ 信用 '+c.parts[3]+'</small>':'')+'</div><b>'+c.score+'<small> 分</small></b></div>'
}

function compose(){
 const d=local.draft||{title:'',site:'',kind:'',mins:35,points:0}
 const n=state.trial?.count
 return heading('发起求助','先核对名单，每轮最多邀请 3 人。全部婉拒或 60 秒无人接单后，可再问下一组。')+
 grid('<section id="compose"><h2>填写求助'+(n<10?' · 第 '+(n+1)+' 条':'')+'</h2>'+
 '<label>需要什么帮助？<input name="title" value="'+esc(d.title)+'" placeholder="简单描述事项，不含个人资料"></label>'+
 '<div id="traits"></div>'+row(categories('kind','类别',d.kind),inp('mins','限时（分钟）',d.mins,'number'),inp('points','虚拟积分',d.points,'number'))+
 placeSelect(d.site,'交接公共点')+'<div id="lead" aria-live="polite"></div>'+btn('review','查看匹配人选')+note('仅限 0–50 虚拟积分。发布时开始计时，扩围不延长总时限。')+'</section>',
 '<section class="mapPanel">'+mapBox(d.site,0,'交接点')+'</section>'+previewBox())
}
function previewBox(){
 return '<section class="preview"><div id="rank-preview" tabindex="-1" aria-live="polite"></div><div id="confirm"></div></section>'
}
let preview=null,timer,serial=0
function lead(html=''){const box=$('#lead');if(box)box.innerHTML=html}
function invalidate(msg){
 lead()
 serial++;clearTimeout(timer);preview=null
 const el=$('#rank-preview')
 if(!el)return
 if(local.page==='progress'){
  const o=state.orders.find(x=>x.id===local.expand)
  if(o)mapRange(o.site,o.radius,'第 '+o.round+' 轮')
 }else if(field('site'))mapRange(field('site').value,0,'交接点',false)
 el.removeAttribute('aria-busy')
 el.innerHTML=tag('未发送')+note(msg)
 $('#confirm').innerHTML=btn('retry','重新匹配')
}

function showTags(){
 const h=intent(state.sites).parse(field('title').value)
 $('#traits').innerHTML=chips(h.tags)+(h.tags.length?'<small>用于匹配接单偏好</small>':'<small>可按类别匹配，具体物品会影响意愿分。</small>')
}
function refreshRank(wait=0){
 lead()
 const el=$('#rank-preview')
 if(!el)return
 preview=null;clearTimeout(timer)
 const stamp=++serial
 const o=local.page==='progress'?state.orders.find(x=>x.id===local.expand):null
 const data=o?{id:o.id,round:o.round}:args()
 if(!o&&Object.keys(campus.errors('create',data)).length){el.removeAttribute('aria-busy');el.innerHTML=note('填好事项、类别和公共点后，自动预览人选。');$('#confirm').innerHTML='';return}
 el.innerHTML=tag('尚未发送')+note('正在根据距离、空闲、意愿和信用匹配…')
 el.setAttribute('aria-busy','true')
 $('#confirm').innerHTML=''
 timer=setTimeout(async()=>{
  try{
   if(!el.isConnected)return
   const x=await call('previewRank',data)
   if(stamp!==serial||!el.isConnected)return
   preview={...x,data,people:x.list.map(c=>c.u)}
   mapRange(x.site,x.radius,'第 '+x.round+' 轮预览')
   const n=x.list.length
   const before=local.baseline
   const same=before&&!o&&['site','mins','points'].every(k=>data[k]===before.data[k])&&before.data.title!==data.title
   const delta=same&&n&&before.tags.join()!==x.tags.join()?'<div class="change">同地点 · '+esc(before.tags.join('、')||'原需求')+' → '+esc(x.tags.join('、')||'新需求')+'　首选 '+esc(before.first)+' → '+esc(x.list[0].r.name)+'</div>':''
   const top=x.list[0]
   lead(n?row(tag('未发送'),bold('首选 '+top.r.name),'<small>共 '+n+' 人</small>')+note(reason(top)+' · 直线 '+top.distance+' 米')+delta:note('暂无人选，可修改条件或等同学开启接单。'))
   el.innerHTML='<div class="row">'+bold('第 '+x.round+' 轮 · '+(n?'拟邀请 '+n+' 人':'暂无合适人选'))+tag('预览 · 未发送')+'</div>'+delta+note(state.sites[x.site]+' · 直线 '+x.radius+' 米内 · 按公共点估算，不代表步行路径')+
    (n?x.list.map((c,i)=>rankCard(c,i)).join(''):tip('范围内暂无可接单的同学。可换公共点、延长时限，或等同学启用接单后再匹配。'))+
    fold('筛选依据 · '+x.count+' 人符合条件',note(whyExcluded(x.excluded)||'没有排除项')+note('距离 30 分 · 时间 25 分 · 意愿 25 分 · 信用 20 分。余量为可用时间扣除估时后的分钟数。信用按及时答复率平滑计算，婉拒也算及时答复。')+x.list.map((c,i)=>rankCard(c,i,true)).join(''))
   $('#confirm').innerHTML=chk('agree',n?'我已核对这 '+n+' 位同学和求助条件':'确认记录未接，结束本单')+
     btn(o?'next':'create',n?'确认邀请 '+n+' 人':'登记未接 · 不发送')+'<small>预览有效至 '+time(x.expires)+' · 发出前再次核对</small>'
   $('#confirm button').disabled=true
   if(!n)$('#confirm').insertAdjacentHTML('afterbegin',btn('retry','重新匹配',{},'soft'))
  }catch(e){if(stamp===serial&&el.isConnected)invalidate(e.message)}
  finally{if(stamp===serial)el.removeAttribute('aria-busy')}
 },wait)
}
function onEdit(x){
 if(x.name==='agree'){
  countdown()
  if(preview)$('#confirm button:not([data-a=retry])').disabled=!x.checked
  return
 }
 if(x.name==='site')$('#locationHint').textContent=''
 if(x.closest('#compose')){
  if(preview?.list.length)local.baseline={data:preview.data,tags:preview.tags,first:preview.list[0].r.name}
  if(x.name==='title'){
    const h=intent(state.sites).parse(x.value)
    if(h.kind>=0){field('kind').value=h.kind;clearField(field('kind'))}
  }
  local.draft=args();showTags()
  mapRange(field('site').value,0,'交接点',x.name==='site')
  refreshRank(220)
 }else if(x.closest('#prefs')){
  local.prefs=preferences()
  if(['site','radius'].includes(x.name))mapRange(field('site').value,+field('radius').value,'接单范围')
 }
 remember()
}
function afterRender(){
 preview=null;serial++;clearTimeout(timer)
 mountMap()
 if($('#compose'))showTags()
 if($('#rank-preview'))refreshRank()
}
actions.review=()=>{
 if(!showErrors(campus.errors('create',args()))){
   if(!preview)refreshRank()
   $('#rank-preview').focus({preventScroll:true});$('.preview').scrollIntoView({block:'start'})
 }
 return false
}
actions.retry=()=>{if($('#compose'))return actions.review();refreshRank();return false}
actions.create=actions.next=async()=>{
 const x=preview
 if(!x||Date.now()>=x.expires||!field('agree')?.checked||(!x.data.id&&JSON.stringify(x.data)!==JSON.stringify(args()))){
   invalidate('预览已变化，尚未发送。请重新核对。');return false
 }
 const mid=randomId()
 sessionStorage.setItem(pendingKey,JSON.stringify({mid,u:state.u}))
 preview=null;serial++
 lead()
 $('#rank-preview').innerHTML=note('正在核对投递结果，请稍候。')
 $('#confirm').innerHTML=''
 try{
  const r=await call(x.data.id?'next':'create',{...x.data,agree:true,ticket:x.ticket,people:x.people,zero:!x.people.length,mid})
  local.just=r.id;local.page='progress';delete local.expand
  if(!x.data.id){delete local.draft;delete local.baseline}
  notify(r.count?'第 '+r.round+' 轮已投递 '+r.count+' 人。':'已登记未接，本次没有投递。')
 }catch(e){if(offline)$('#rank-preview').innerHTML=tip('发送结果待核实，请恢复连接后同步。');throw e}
 finally{if(!offline)sessionStorage.removeItem(pendingKey)}
}
actions.tab=({page,id})=>{local.page=page;delete local.expand;local.just=id}
actions.expand=({id})=>{local.just=id;local.expand=id}
actions.answer=async p=>{
 const title=state.orders.find(o=>o.id===p.id)?.title
 await call('answer',p)
 local.just=p.id
 notify('「'+title+'」'+(p.answer==='已接受'?'已接下，其他待回复邀请已撤回。':'已婉拒，本单不会再问你。'))
}
actions.read=async p=>{await call('read',p);notify('消息已标为已读。')}
actions.trial=async()=>{await call('trial');local.page='compose';notify('已开始记录接下来的十条手动求助。')}
function preferences(){
 return {...vals('prefer free off site radius'),tags:state.traits.filter((s,i)=>field('tag'+i).checked)}
}
actions.prefs=async()=>{
 const data=preferences()
 if(showErrors(campus.errors('prefs',data)))return false
 await call('prefs',data)
 delete local.prefs;local.page='inbox';delete local.just
 notify(data.off?'已暂停接收新邀请。':'已开启接单。新的邀请会出现在收件箱。')
}
actions.copy=({id})=>{
 const o=state.orders.find(x=>x.id===id)
 local.draft={title:o.title,kind:o.kind,site:o.site,points:o.points,mins:o.mins}
 delete local.baseline;delete local.expand;local.page='compose'
}
function meta(o){
 return note([state.sites[o.site],state.kinds[o.kind],...(o.tags||[]),o.mins+' 分钟内',o.points+' 虚拟积分'].join(' · '))+'<small>#'+esc(o.id)+'　求助截止 '+time(o.due)+'</small>'
}
function roundView(o,r){
 const list=o.invites.filter(i=>i.round===r.round).sort((a,b)=>a.slot-b.slot)
 const until=r.until||Math.min(o.due,r.time+60000)
 return '<div class="round">'+row(bold('第 '+r.round+' 轮'),tag('已投递 '+list.length+' 人'))+
 '<small>'+state.sites[r.site]+' · 直线 '+r.radius+' 米内<br>'+time(r.time)+' 发出　'+time(until)+' 回复截止</small>'+
 list.map(i=>{
   const c=r.list.find(c=>c.u===i.u)
   return '<div class="inv">'+row(bold(state.users[i.u]),tag(i.state),'<small>'+(i.opened?'已查看 '+time(i.opened):'暂无查看回执')+(i.at?' · '+time(i.at)+' 结束':'')+'</small>')+
   (c?note(reason(c)+' · '+c.score+' 分'):'')+'</div>'
 }).join('')+fold('查看四项评分和候选排序',note(whyExcluded(r.excluded))+r.list.map((c,i)=>rankCard(c,i,true)).join(''))+'</div>'
}
function progress(o){
 const current=o.rounds.find(r=>r.round===o.round)
 const prior=o.rounds.filter(r=>r!==current)
 const live=o.invites.filter(i=>i.round===o.round)
 const pending=live.filter(i=>i.state==='待回复').length
 const timeout=live.some(i=>i.state==='超时')
 const more=o.state==='可以扩大'
 return grid('<section class="focus">'+tag(o.state)+'<h2>'+esc(o.title)+'</h2>'+meta(o)+
  '<div class="big">'+o.invites.length+' <small>人收到邀请</small></div>'+
  note('累计 '+o.round+' 轮 · '+o.invites.filter(i=>i.opened).length+' 人已查看')+
  (pending?'<div class="clock">本轮剩余 '+due(Math.min(o.until,o.due))+'</div>'+note('还有 '+pending+' 人未回复，全部婉拒或超时后才可预览下一组。'):
   o.winner?bold(state.users[o.winner]+' 已接受，停止派发。')+note('其余待回复邀请已撤回。'):
   more?note((timeout?'本轮已超时。':'本轮全部婉拒。')+'下一轮排除已问过的同学，需重新确认。')+btn('expand','预览第 '+(o.round+1)+' 轮',{id:o.id},'light'):
   note((o.state==='已截止'?'已到求助截止时间。':'没有其他合适人选。')+'本单已结束，可调整时限重新发起。')+note(whyExcluded(o.excluded))+btn('copy','修改后重新预览',{id:o.id},'light'))+'</section>'+
   '<section class="mapPanel">'+mapBox(o.site,current?.radius||0,current?'第 '+o.round+' 轮':'交接点',false)+'</section>'+
   prior.map(r=>'<section class="lab">'+fold('回看第 '+r.round+' 轮',roundView(o,r))+'</section>').join(''),
  (more&&local.expand===o.id?'<div id="expand">'+previewBox()+'</div>':'')+(current?'<section>'+roundView(o,current)+'</section>':panel('无投递记录',note('0 轮，未打扰任何同学。'))))
}
function timeline(manual){
 const o=manual.find(x=>x.id===local.just)||manual.find(x=>['等待回复','可以扩大'].includes(x.state))||manual[0]
 const others=manual.filter(x=>x!==o).sort((a,b)=>Number(['等待回复','可以扩大'].includes(b.state))-Number(['等待回复','可以扩大'].includes(a.state)))
 return heading('我的求助','投递表示邀请已写入对方收件箱，已查看表示邀请卡片在前台显示或对方已答复。')+
 (o?progress(o):panel('尚未发送邀请',btn('tab','去填写求助',{page:'compose'})))+
 (others.length?panel('其他求助',...others.map(o=>row(btn('tab',o.title,{page:'progress',id:o.id},'soft'),tag(o.state),note('第 '+o.round+' 轮 · #'+o.id)))):'')+fold('每十条统计与导出',trials(manual))
}
actions.onMap=({id})=>{
 const o=state.orders.find(o=>!o.mine&&o.id===id)
 if(!o)return false
 local.just=id;remember()
 mapRange(o.site,o.radius,'第 '+o.round+' 轮')
 $('.geo').scrollIntoView({block:'center'})
 return false
}
function inbox(orders){
 const sorted=orders.slice().sort((a,b)=>Number(b.state==='待回复')-Number(a.state==='待回复')||
    Number(b.id===local.just)-Number(a.id===local.just)||(a.state==='待回复'?a.until-b.until:0))
 const selected=sorted[0]
 const cards=sorted.map(o=>{
  const i=o.invites[0],pending=i.state==='待回复'
  return '<article data-id="'+esc(o.id)+'" data-round="'+i.round+'" '+(!i.opened?'data-unopened':'')+'>'+
   row(tag('第 '+i.round+' 轮'),bold(o.title),tag(i.state))+note(o.from+' 发来求助 · 直线范围 '+o.radius+' 米')+meta(o)+btn('onMap','查看交接点',{id:o.id},'plain')+
   (o.match?tip('为什么问我　'+reason(o.match))+note(fitText(o.match,state.kinds)):'')+
   (pending?'<div class="clock">回复还剩 '+due(o.until)+'</div>'+note('请在 '+time(o.until)+' 前决定。仅首位接受者接单。')+
     ['已接受','已拒绝'].map((answer,j)=>btn('answer',j?'婉拒':'我愿意接',{id:o.id,round:i.round,answer},j?'warn':'')).join(''):
    note(({已接受:'你已接下这条求助，派发已停止。',已撤回:'其他同学已接，无需回复。',超时:'回复时间已过，无需操作。',已拒绝:'你已婉拒，本单不会再问你。'})[i.state]))+'</article>'
 })
 const r=state.profile
 return heading(state.users[state.u]+'的收件箱','只有你能回复自己的邀请，接单前请自行核对实际路线和时限。')+
 grid(panel('发给我的邀请',...(cards.length?cards:[note('暂时没有邀请。收到新邀请后，此页会自动更新。')])),
 panel('我的接单设置',tag(r.site===null?'尚未开通':r.off?'已暂停':r.availableUntil<=Date.now()?'空闲时段已结束':'接收中'),
 r.site===null?note('选择服务公共点和半径，保存后才能收到新邀请。'):note(state.sites[r.site]+' · 半径 '+r.radius+' 米 · 偏好'+state.kinds[r.prefer])+(!r.off?note('可接单至 '+time(r.availableUntil)):'')+chips(r.tags),
 '<br>',btn('tab','设置接单范围',{page:'prefs'},'soft'),selected?mapBox(selected.site,selected.radius,'第 '+selected.round+' 轮',false):''))
}
function prefs(){
 const r=local.prefs||state.profile
 return heading('接单设置','仅使用公共服务点。请选你愿意出发的地方，无需提供住址或实时位置。')+
 grid('<section id="prefs">'+placeSelect(r.site,'服务公共点')+
 row(selector('radius','接单半径',campus.radii.map(v=>[v,v+' 米']),r.radius),inp('free','从现在起空闲（分钟）',r.free,'number'))+
 categories('prefer','优先类别',r.prefer)+bold('顺手能做的事')+
 '<div class="traits">'+state.traits.map((v,i)=>chk('tag'+i,v,r.tags.includes(v))).join('')+'</div>'+
 chk('off','暂停接收新邀请',r.site===null?false:r.off)+btn('prefs','保存接单设置')+note('保存后重新计时。到期自动停接，已收到的邀请仍可回复。')+'</section>',
 '<section class="mapPanel">'+mapBox(r.site,+r.radius,'接单范围')+note('只匹配直线距离在半径内且预计有时间完成的求助。地图不显示其他同学的位置。')+'</section>')
}
function news(){
 return heading('我的消息','保留最近 40 条动态，具体结果以收件箱和派发进度为准。')+
 panel(state.unread+' 条未读',state.unread?btn('read','全部标为已读',{seq:state.messages[0].seq},'soft'):'',
 ...state.messages.map(m=>{
  const o=state.orders.find(o=>o.id===m.task)
  return '<div class="inv">'+row(tag(m.seen?'已读':'新消息'),bold(m.body),'<small>'+time(m.at)+' · 第 '+m.round+' 轮</small>')+
   btn('tab',o?.title||m.task,{page:o?.mine?'progress':'inbox',id:m.task},'plain')+'</div>'
 }))
}
function summary(list){
 const n=list.filter(o=>o.winner).length
 const failed=list.filter(o=>['无人可接','已截止'].includes(o.state)).length
 const avg=n===10?list.reduce((s,o)=>s+o.round,0)/10:null
 return {count:list.length,accepted:n,failed,pending:list.length-n-failed,average:avg,verdict:failed?'整组未达标':avg===null?'待完成':avg<=3?'平均不超过 3 轮':'超过 3 轮'}
}
function result(list,key){
 const s=summary(list)
 return '<div class="results">'+row(bold('已接 '+s.accepted+'/10'),tag('失败 '+s.failed),tag('处理中 '+s.pending))+
 note((s.average===null?'全部接单才计算平均轮数':'平均 '+s.average+' 轮')+' · '+s.verdict)+
 btn('export','导出逐轮记录',{key},'soft')+
 list.map((o,i)=>fold((i+1)+'　'+o.title+' · '+o.round+' 轮 · '+(o.winner?state.users[o.winner]:o.state),meta(o)+note('累计邀请 '+o.invites.length+' 人')+
 btn('tab','查看进度',{page:'progress',id:o.id}))).join('')+'</div>'
}
function group(key){
 return state.orders.filter(o=>o.mine&&o.trial===key).reverse()
}
actions.export=({key})=>{
 const orders=group(key)
 const url=URL.createObjectURL(new Blob([JSON.stringify({source:'手动求助',key,summary:summary(orders),orders},null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='求助'+'-'+key+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),3000);return false
}
function trials(manual){
 const t=state.trial
 const past=[...new Set(manual.map(o=>o.trial).filter(k=>k&&k!==t?.id))]
 const recent=manual.slice(0,10)
 return heading('十条统计','开始后依次记录接下来的 10 条手动求助，保留失败和待处理项。')+
 panel(t?'本组 '+t.count+' / 10　#'+t.id:'按组记录求助',
 !t||t.done?btn('trial',t?'开始新一组':'开始记录十条'):t.count<10?btn('tab','填写第 '+(t.count+1)+' 条',{page:'compose'}):tip('已记录十条。请到我的求助处理未结束的求助。'),
 t?result(group(t.id),t.id):note('无候选时可明确登记未接。未确认的预览不计入本组。'))+
 past.map(k=>panel('历史组 #'+k,result(group(k),k))).join('')+
 (recent.length?panel('最近求助 · 含组外记录',note('最近 '+recent.length+' 条中 '+summary(recent).accepted+' 条已接，'+summary(recent).failed+' 条未接，'+summary(recent).pending+' 条处理中。')):'')
}
function screenView({orders}){
 const page=local.page
 return ({compose,progress:timeline,inbox,prefs,news})[page](orders.filter(o=>page==='inbox'?!o.mine:o.mine))
}
