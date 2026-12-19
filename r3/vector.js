// OpenMapTiles MVT subset. Geometry remains in tile units until rendering.
function decodeTile(bytes){
 function read(buf,packed=false){
  let i=0
  const out=[]
  function num(){
   let n=0,m=1
   while(i<buf.length){
    const b=buf[i++]
    n+=(b&127)*m
    if(b<128)return n
    m*=128
   }
   throw Error('tile')
  }
  while(i<buf.length){
   if(packed){out.push(num());continue}
   const key=num(),wire=key%8
   let v
   if(!wire)v=num()
   else{
    const len=wire===2?num():wire===1?8:wire===5?4:0
    if(!len||i+len>buf.length)throw Error('tile')
    v=buf.subarray(i,i+=len)
   }
   ;(out[key>>3]??=[]).push(v)
  }
  return out
 }
 function paths(data){
  const a=read(data,true),result=[]
  let i=0,x=0,y=0,p
  const delta=n=>(n>>>1)^-(n&1)
  while(i<a.length){
   const command=a[i++],op=command%8
   if(op===7)continue
   if(op!==1&&op!==2)throw Error('geometry')
   for(let n=command>>3;n>0;n--){
    if(op===1){p=[];result.push(p)}
    x+=delta(a[i++]);y+=delta(a[i++])
    p.push([x,y])
   }
  }
  return result
 }
 const utf=a=>new TextDecoder().decode(a)
 const data={}
 for(const layer of read(bytes)[3]){
  const l=read(layer),name=utf(l[1][0])
  if(!['water','landcover','landuse','park','building','transportation','transportation_name','poi','waterway','water_name','place'].includes(name))continue
  const keys=(l[3]||[]).map(utf)
  const values=(l[4]||[]).map(b=>{const f=read(b);return f[1]?utf(f[1][0]):null})
  data[name]=(l[2]||[]).map(b=>{
   const f=read(b),tags=read(f[2]?.[0]||[],true),props={}
   for(let i=0;i<tags.length;i+=2)props[keys[tags[i]]]=values[tags[i+1]]
   return {type:f[3][0],name:props['name:zh']||props.name,kind:props.class,sub:props.subclass,paths:paths(f[4][0])}
  })
 }
 return data
}
if(typeof module!=='undefined')module.exports=decodeTile
