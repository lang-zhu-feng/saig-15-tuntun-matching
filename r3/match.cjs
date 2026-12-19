module.exports=({db,run,rows,tables,get,put,all,check,uid,validate,campus})=>{
 const crypto=require('node:crypto')
 tables('profiles tasks rounds invitations trials')
 db.exec(`create table if not exists proofs(ticket text primary key, owner text, digest text, expires integer);
 create table if not exists messages(seq integer primary key,who integer,task text,round integer,at integer,body text,seen integer);
 create index if not exists inbox on messages(who,seq);`)
 db.exec("create unique index if not exists recipient on invitations(json_extract(body,'$.id'),json_extract(body,'$.u'));create unique index if not exists slot on invitations(json_extract(body,'$.id'),json_extract(body,'$.round'),json_extract(body,'$.slot'));create trigger if not exists cap before insert on invitations when json_extract(new.body,'$.slot') not between 1 and 3 begin select raise(abort,'outside capacity'); end;")

 const {points,meters,radii,kinds,traits}=campus
 const sites=points.map(p=>p.name)
 const {parse}=require('../intent.js')(sites)
 const invites=id=>rows("select body from invitations where json_extract(body,'$.id')=? order by rowid",id).map(r=>JSON.parse(r.body))
 const notify=(o,u,t,msg)=>{if(!o.batch)run('insert into messages(who,task,round,at,body) values(?,?,?,?,?)',u,o.id,o.round,t,msg)}
 const terminal=['已接受','无人可接','已截止']
 function trial(u){
   const group=all('trials').find(x=>x.owner===u)
   if(!group)return null
   const items=all('tasks').filter(o=>o.trial===group.id)
   return {...group,count:items.length,done:items.length===10&&items.every(o=>terminal.includes(o.state))}
 }

 function scoreReply(u,reply){
   const p=get('profiles',u)
   p.answers=(p.answers||0)+Number(reply)
   p.requests=(p.requests||0)+1
   p.credit=Math.round((4+p.answers)/(5+p.requests)*100)
   put('profiles',u,p)
 }
 function rank(o,t){
   const used=new Set(o.id?invites(o.id).map(i=>i.u):[])
   const excluded={'已问过':0,'服务范围外':0,'时间不够':0,'本轮范围外':0}
   const candidates=[]
   for(const r of all('profiles')){
     if(r.u===o.owner||r.off||r.site===null||r.availableUntil<=t)continue
     if(used.has(r.u)){excluded['已问过']++;continue}
     const distance=meters(points[o.site],points[r.site])
     if(distance>r.radius||distance>radii.at(-1)){excluded['服务范围外']++;continue}
     const trip=Math.ceil(distance/75)+5
     const free=Math.ceil((r.availableUntil-t)/60000)
     const slack=Math.floor((Math.min(o.due,r.availableUntil)-t)/60000)-trip
     if(slack<0){excluded['时间不够']++;continue}
     const hits=o.tags.filter(v=>r.tags.includes(v)),same=r.prefer===o.kind
     const willingness=o.tags.length?(same?14:2)+11*hits.length/o.tags.length:(same?25:8)
     const parts=[30*Math.max(0,1-distance/2400),25*Math.min(1,slack/30),willingness,0.2*r.credit].map(v=>Math.round(v*100)/100)
     // Only the service-point ID and its version are needed for the private snapshot.
     candidates.push({u:r.u,distance,trip,slack,parts,hits,same,score:Math.round(parts.reduce((a,b)=>a+b)*100)/100,
       r:{name:r.name,free,prefer:r.prefer,credit:r.credit},service:r.site,version:r.rev})
   }
   const start=o.radius?Math.min(radii.indexOf(o.radius)+1,radii.length-1):0
   const radius=radii.slice(start).find(v=>candidates.some(c=>c.distance<=v))||radii.at(-1)
   const list=candidates.filter(c=>c.distance<=radius)
   excluded['本轮范围外']=candidates.length-list.length
   list.sort((a,b)=>b.score-a.score||a.u-b.u)
   return {list,excluded,radius}
 }
 const publicMatch=({service,version,...c})=>c
 function send(o,t,ranking=rank(o,t)){
   check(!invites(o.id).some(i=>i.state==='待回复')&&!o.winner,'本轮仍有待回复的邀请')
   const {list,excluded}=ranking
   o.excluded=excluded
   if(!list.length||t>=o.due){
     o.state=t>=o.due?'已截止':'无人可接'
     o.ended=t
     notify(o,o.owner,t,o.state+'，已结束')
     return put('tasks',o.id,o)
   }
   o.radius=ranking.radius
   o.round++
   o.until=Math.min(o.due,t+60000)
   o.state='等待回复'
   put('rounds',o.id+'-'+o.round,{id:o.id,round:o.round,site:o.site,radius:o.radius,list:list.slice(0,3),excluded,time:t,until:o.until})
   list.slice(0,3).forEach((c,i)=>{
     put('invitations',o.id+'-'+c.u,{id:o.id,u:c.u,slot:i+1,state:'待回复',round:o.round,sent:t,until:o.until})
     notify(o,c.u,t,get('profiles',o.owner).name+' 邀请你帮忙')
   })
   notify(o,o.owner,t,'已投递给 '+list.slice(0,3).map(c=>c.r.name).join('、'))
   put('tasks',o.id,o)
 }
 function finishRound(o,t,reason){
   const {list,excluded}=rank(o,t)
   o.excluded=excluded
   o.state=t>=o.due?'已截止':list.length?'可以扩大':'无人可接'
   if(o.state!=='可以扩大')o.ended=t
   notify(o,o.owner,t,reason+'，'+(o.state==='可以扩大'?'可预览下一组':o.state))
   put('tasks',o.id,o)
 }
 function answer(o,u,t,answer,mode){
   const i=get('invitations',o.id+'-'+u)
   check(o.state==='等待回复'&&!o.winner&&i?.state==='待回复'&&i.round===o.round&&t<Math.min(o.until,o.due),'邀请已结束或不属于你，请同步收件箱')
   scoreReply(u,true)
   i.state=answer;i.mode=mode;i.at=t
   if(!o.batch)i.opened??=t
   put('invitations',o.id+'-'+u,i)
   notify(o,o.owner,t,get('profiles',u).name+answer)
   notify(o,u,t,'你'+answer)
   if(answer==='已接受'){
     o.winner=u;o.state='已接受';o.ended=t
     for(const x of invites(o.id))if(x.state==='待回复'){
       x.state='已撤回';x.at=t;put('invitations',o.id+'-'+x.u,x)
       notify(o,x.u,t,'其他同学已接，邀请已撤回')
     }
   }else if(!invites(o.id).some(x=>x.state==='待回复')){
     return finishRound(o,t,'本轮全部婉拒')
   }
   put('tasks',o.id,o)
 }
 function expire(o,t){
   for(const x of invites(o.id))if(x.state==='待回复'){
     scoreReply(x.u,false)
     x.state='超时';x.at=t;put('invitations',o.id+'-'+x.u,x)
     notify(o,x.u,t,'回复时间已过，邀请已结束')
   }
   finishRound(o,t,'本轮超时')
 }
 function tick(t){
   run('delete from proofs where expires<=?',t)
   const active=rows("select body from tasks where json_extract(body,'$.state') in ('等待回复','可以扩大')")
   for(const row of active){
     const o=JSON.parse(row.body)
     if(o.state==='等待回复'&&Math.min(o.until,o.due)<=t)expire(o,t)
     else if(o.state==='可以扩大'&&t>=o.due)finishRound(o,t,'求助已到期')
   }
 }
 function prepare(p,t,u){
   validate('create',p)
   const title=p.title.trim(),h=parse(title)
   return {owner:u,title,tags:h.tags,site:+p.site,kind:+p.kind,mins:+p.mins,points:+p.points,due:t+p.mins*60000,round:0}
 }
 // 首轮的绝对截止从确认时计算。扩围沿用原截止，剩余分钟改变可能影响排名。
 function plan(p,t,expand,u){
   let o
   if(expand){
     o=get('tasks',p.id)
     check(o&&o.owner===u&&o.state==='可以扩大'&&o.round===p.round&&t<o.due,'不可扩围，请核对轮次、答复与截止时间')
   }else{
     o=prepare(p,t,u)
     const group=trial(u)
     if(group&&group.count<10){o.trial=group.id;o.position=group.count+1}
   }
   const ranking=rank(o,t),list=ranking.list.slice(0,3)
   const fixed={...o,due:expand?o.due:null}
   const digest=crypto.createHash('sha256').update(JSON.stringify([fixed,ranking.radius,list,ranking.excluded,ranking.list.length])).digest('hex')
   return {o,ranking,list,digest}
 }
 function previewRank(u,p,t,owner){
   const {o,ranking,list,digest}=plan(p,t,p.id!==undefined,u)
   const ticket=crypto.randomUUID(),expires=Math.min(t+90000,o.id?o.due:Infinity)
   run('delete from proofs where owner=?',owner)
   run('insert into proofs values(?,?,?,?)',ticket,owner,digest,expires)
   return {ticket,expires,round:o.round+1,tags:o.tags,excluded:ranking.excluded,count:ranking.list.length,radius:ranking.radius,site:o.site,list:list.map(publicMatch)}
 }
 function dispatch(p,t,owner,u){
   check(p.agree===true&&typeof p.ticket==='string'&&Array.isArray(p.people),'请预览名单并勾选确认，尚未发送')
   const proof=rows('select * from proofs where ticket=? and owner=?',p.ticket,owner)[0]
   check(proof&&proof.expires>t,'预览已失效，请刷新名单后重新核对')
   const {o,ranking,list,digest}=plan(p,t,p.op==='next',u)
   check(proof.digest===digest&&JSON.stringify(p.people)===JSON.stringify(list.map(c=>c.u)),'条件或名单已更新，请重新预览并确认')
   check(list.length>0||p.zero===true,'暂无人选，请修改条件或单独确认登记未接')
   run('delete from proofs where ticket=?',p.ticket)
   if(!o.id){o.id=uid();o.created=t}
   send(o,t,ranking)
   return {id:o.id,round:o.round,count:list.length}
 }
 function act(u,p,t,owner){
   if(p.op==='read'){
     check(Number.isInteger(p.seq))
     run('update messages set seen=? where who=? and seq<=? and seen is null',t,u,p.seq)
     return
   }
   if(p.op==='opened'){
     const i=get('invitations',p.id+'-'+u)
     check(u&&i&&i.round===p.round&&!get('tasks',p.id).batch)
     if(!i.opened){i.opened=t;put('invitations',p.id+'-'+u,i)}
     return
   }
   if(p.op==='prefs'){
     validate('prefs',p)
     const r=get('profiles',u)
     Object.assign(r,{site:+p.site,radius:+p.radius,free:+p.free,prefer:+p.prefer,off:p.off,
       availableUntil:p.off?t:t+p.free*60000,tags:[...new Set(p.tags)],rev:r.rev+1})
     put('profiles',u,r)
     return
   }
   if(p.op==='answer'){
     const o=get('tasks',p.id)
     check(o&&o.owner!==u&&o.round===p.round&&['已接受','已拒绝'].includes(p.answer),'邀请轮次或身份不符，请同步收件箱')
     answer(o,u,t,p.answer,'本人')
     return
   }
   if(p.op==='trial'){
     const last=trial(u)
     check(!last||last.done,'请先完成当前组的十条求助')
     const id=uid()
     return put('trials',id,{id,created:t,owner:u})
   }
   check(['create','next'].includes(p.op))
   return dispatch(p,t,owner,u)
 }
 function view(u){
   const profile=get('profiles',u),users={[u]:profile.name}
   const orders=[]
   for(const o of all('tasks')){
     if(o.owner===u){
       const rounds=[]
       for(let n=o.round;n>0;n--){
         const r=get('rounds',o.id+'-'+n)
         const list=r.list.map(publicMatch)
         for(const c of list)users[c.u]=c.r.name
         rounds.push({...r,list})
       }
       orders.push({...o,mine:true,invites:invites(o.id),rounds})
     }else{
       const i=get('invitations',o.id+'-'+u)
       if(!i)continue
       const history=get('rounds',o.id+'-'+i.round)
       const match=publicMatch(history.list.find(c=>c.u===u))
       orders.push({id:o.id,mine:false,from:get('profiles',o.owner).name,title:o.title,kind:o.kind,site:o.site,mins:o.mins,points:o.points,due:o.due,tags:o.tags,
         state:i.state,round:i.round,until:i.until,radius:history.radius,invites:[i],match,rounds:[]})
     }
   }
   const messages=rows('select seq,task,round,at,body,seen from messages where who=? order by seq desc limit 40',u)
   const unread=rows('select count(*) n from messages where who=? and seen is null',u)[0].n
   return {sites,kinds,traits,profile,users,orders,messages,unread,trial:trial(u)}
 }
 return {act,view,tick,previewRank}
}
