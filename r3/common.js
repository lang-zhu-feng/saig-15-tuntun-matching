'use strict'
const campus=(()=>{
 const points=[
  ['武汉大学图书馆',30.537578,114.357226],
  ['桂园一食堂',30.540858,114.353691],
  ['珞珈广场',30.537097,114.355418],
  ['武汉大学校门',30.535692,114.352698],
  ['万林艺术博物馆',30.539024,114.357585],
  ['宋卿体育馆',30.540595,114.356196],
  ['梅园食堂',30.537929,114.359050],
  ['工学部图书馆',30.546069,114.356014],
  ['信息学部图书馆',30.531428,114.355702],
  ['凌波门',30.545589,114.365053],
  ['湖滨食堂',30.543875,114.364618],
  ['枫园食堂',30.539333,114.366227],
  ['珞东门',30.535526,114.368411],
  ['世纪广场',30.544526,114.354774],
  ['街道口站 D 出口',30.529533,114.346958],
  ['茶港门',30.541634,114.349013]
 ].map(([name,lat,lng],id)=>({id,name,lat,lng}))
 const meters=(a,b)=>{
  const r=Math.PI/180
  const h=Math.sin((a.lat-b.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((a.lng-b.lng)*r/2)**2
  return Math.round(12742000*Math.asin(Math.sqrt(Math.min(1,h))))
 }
 const radii=[300,600,1200,2400],kinds=['带饭','取件','借书','搬运']
 const traits=['热食','饮品','快递','易碎品','教材','文学','大件','轻物']
 const integer=(v,min,max)=>['string','number'].includes(typeof v)&&/^(0|[1-9]\d*)$/.test(String(v))&&+v>=min&&+v<=max
 function errors(op,p){
  const e={}
  if(['register','login'].includes(op)){
   if(typeof p.account!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]{3,19}$/.test(p.account)||/\d{7}/.test(p.account))e.account='使用 4–20 位字母、数字或下划线，字母开头，不含连续 7 位数字。'
   if(typeof p.password!=='string'||!/^\S{8,64}$/u.test(p.password)||!/[A-Za-z]/.test(p.password)||!/[0-9]/.test(p.password))e.password='请输入 8–64 位密码，包含字母和数字，不含空格。'
   if(op==='register'){
    if(!p.confirm||p.confirm!==p.password)e.confirm='请再次输入相同密码。'
    if(!['compose','prefs'].includes(p.start))e.start='请选择首次进入的功能。'
   }
   return e
  }
  if(!integer(p.site,0,points.length-1))e.site='请从地图或列表选择一个公共点。'
  if(op==='prefs'){
   if(!integer(p.prefer,0,3))e.prefer='请选择优先类别。'
   if(!integer(p.free,1,240))e.free='请填 1–240 的整数分钟。'
   if(!radii.some(r=>String(r)===String(p.radius)&&integer(p.radius,1,2400)))e.radius='请选择可接单半径。'
   if(!Array.isArray(p.tags)||!p.tags.every(x=>traits.includes(x)))e.tags='请从提供的标签中选择。'
   if(typeof p.off!=='boolean')e.off='请确认是否暂停接收。'
  }else{
   if(typeof p.title!=='string'||!p.title.trim()||p.title.trim().length>60)e.title='请填写 1–60 字的事项。'
   else if(/(?:\d[\s-]*){7}|@|https?:|\d{1,3}\.\d{4}|电话|学号|微信|宿舍号|身份证|手机号|真实姓名/i.test(p.title))e.title='请去掉联系方式、身份资料、坐标或外部链接。'
   if(!integer(p.kind,0,3))e.kind='请选带饭、取件、借书或搬运。'
   if(!integer(p.mins,1,240))e.mins='时限请填 1–240 的整数分钟。'
   if(!['number','string'].includes(typeof p.points)||!/^\d{1,2}(\.\d{1,2})?$/.test(p.points)||+p.points>50)e.points='请输入 0–50 虚拟积分，最多两位小数。'
  }
  return e
 }
 return {points,meters,radii,kinds,traits,errors}
})()
if(typeof module!=='undefined')module.exports=campus
