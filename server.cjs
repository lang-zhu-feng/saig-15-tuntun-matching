'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {host,port,root,build}=require('./config.cjs')
const {db,run,one,rows,tables,all,get,put,transact}=require('./store.cjs')(root)
const json=JSON.stringify
const uid=()=>crypto.randomUUID().slice(0,13),hash=x=>crypto.createHash('sha256').update(x).digest('hex')
function check(ok,msg='当前身份或状态不能执行此操作'){if(!ok)throw Object.assign(new Error(msg),{expected:true})}
const campus=require('./r3/common.js')
function validate(op,p){
 const fields=campus.errors(op,p)
 if(Object.keys(fields).length)invalid(fields)
}
function invalid(fields){throw Object.assign(Error('请修改标出的内容'),{expected:true,fields})}
const app=require('./r3/match.cjs')({db,run,one,rows,tables,all,get,put,uid,check,validate,campus})
const attempts=new Map()
function auth(p,now){
 validate(p.op,p)
 const account=p.account.toLowerCase()
 let member=one('select * from members where account=?',account)
 if(p.op==='register'){
  if(member)invalid({account:'该账号已注册，请换一个账号或直接登录。'})
  const salt=crypto.randomBytes(16).toString('hex')
  const secret=crypto.scryptSync(p.password,salt,64).toString('hex')
  const id=run('insert into members(account,salt,secret,start) values(?,?,?,?)',account,salt,secret,p.start).lastInsertRowid
  member={id,start:p.start}
  put('profiles',id,{u:id,name:'豚豚 '+String(id).padStart(3,'0'),free:45,prefer:0,radius:1200,credit:80,tags:[],site:null,off:true,rev:1})
 }else{
  const failed=(attempts.get(account)||[]).filter(t=>now-t<30000)
  check(failed.length<6,'尝试次数过多，请等 30 秒再登录。')
  const secret=crypto.scryptSync(p.password,member?.salt||'no-member',64)
  if(!member||!crypto.timingSafeEqual(secret,Buffer.from(member.secret,'hex'))){
   attempts.set(account,failed.concat(now))
   invalid({account:'账号或密码不匹配，请核对账号拼写。',password:'请重新输入对应密码，注意大小写。'})
  }
  attempts.delete(account)
 }
 const token=crypto.randomBytes(24).toString('hex')
 run('delete from authenticated where until<=?',now)
 run('insert into authenticated values(?,?,?)',hash(token),member.id,now+28800000)
 return {token,start:member.start}
}
const tick=()=>transact(()=>app.tick?.(Date.now()))
tick();setInterval(()=>{try{tick()}catch(e){console.error(e.code)}},500).unref()
function api(p,token){
 const now=Date.now(); app.tick(now)
 if(['login','register'].includes(p.op))return auth(p,now)
 const a=one('select who from authenticated where hash=? and until>?',hash(token),now)
 check(a,'会话已结束，请重新登录')
 const u=a.who
 if(p.op==='logout'){run('delete from authenticated where hash=?',hash(token));return {}}
 if(p.op==='previewRank')return app.previewRank(u,p,now,hash(token))
 if(p.op==='receipt'){
   const row=one('select result from receipts where who=? and mid=?',u,p.mid)
   return {result:row?JSON.parse(row.result):null}
 }
 if(p.op==='state')return {u,...app.view(u,now)}
 check(typeof p.mid==='string'&&/^[a-zA-Z0-9-]{6,80}$/.test(p.mid)&&/^[a-zA-Z]{2,20}$/.test(p.op),'需要合法消息编号和操作')
 const old=one('select * from receipts where mid=?',p.mid),digest=hash(json(p))
 if(old){check(old.who===u&&old.digest===digest,'消息编号已使用');return JSON.parse(old.result)}
 const v=app.act(u,p,now,hash(token))||{ok:true}
 run('insert into receipts values(?,?,?,?)',p.mid,u,digest,json(v))
 run('insert into audit(at,who,op,mid) values(?,?,?,?)',now,u,p.op,p.mid)
 return v
}
const types={'/intent.js':'intent.js','/':'r3/index.html','/leaflet.js':'dist/leaflet.js','/leaflet.css':'dist/leaflet.css'}
for(const f of ['main.js','ui.js','common.js','map.js','vector.js','style.css'])types['/'+f]='r3/'+f
require('node:http').createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'")
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
   const h=req.headers.host
   check([host+':'+port,'localhost:'+port].includes(h))
   if(req.method==='GET'){
    if(req.url==='/health')return res.end('tuntun15-ready')
    if(req.url==='/build')return res.end(build)
    if(/^\/tiles\/1339[5-8]-(6729|673[0-2])\.pbf$/.test(req.url)){
      const raw=fs.readFileSync(path.join(__dirname,req.url))
      res.setHeader('Content-Type','application/octet-stream')
      res.setHeader('Cache-Control','private, max-age=86400')
      return res.end(raw)
    }
    check(Object.hasOwn(types,req.url))
    const f=types[req.url]
    res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'})[f.split('.')[1]]+'; charset=utf-8')
    return res.end(fs.readFileSync(path.join(__dirname,f)))
   }
   check(req.method==='POST'&&req.url==='/api'&&req.headers.origin==='http://'+h&&req.headers['content-type']==='application/json')
   let raw='';req.setEncoding('utf8');for await(const piece of req){raw+=piece;check(raw.length<=24000)}
   const p=JSON.parse(raw)
   res.end(json(transact(()=>api(p,req.headers['x-sandbox']||''))))
 }catch(e){if(!e.expected)console.error(e.code||e.name);res.writeHead(400);res.end(json({fields:e.fields,error:e.expected?e.message:'格式有误或暂时无法处理'}))}
}).listen(port,host,()=>console.log('http://127.0.0.1:'+port))
