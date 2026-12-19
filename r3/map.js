'use strict'
const tileCache=new Map()
function getTile(x,y){
 const key=x+'-'+y
 if(!tileCache.has(key))tileCache.set(key,fetch('/tiles/'+key+'.pbf').then(async r=>{
   if(!r.ok)throw Error('map')
   return decodeTile(new Uint8Array(await r.arrayBuffer()))
 }).catch(e=>{tileCache.delete(key);throw e}))
 return tileCache.get(key)
}
function drawTile(canvas,d,coords,factor){
 const ctx=canvas.getContext('2d')
 const scale=factor/16
 const dx=-(coords.x%factor)*256,dy=-(coords.y%factor)*256
 ctx.scale(2,2)
 ctx.fillStyle='#f6f4eb';ctx.fillRect(0,0,256,256)
 function paint(feature,color,width=0){
   if(!color)return
   ctx.beginPath()
   for(const line of feature.paths){
     for(let i=0;i<line.length;i++){
       const x=dx+line[i][0]*scale,y=dy+line[i][1]*scale
       if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)
     }
   }
   if(width){ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
   else {ctx.fillStyle=color;ctx.fill('evenodd')}
 }
 for(const f of d.landuse||[])paint(f,({residential:'#efece5',retail:'#f7e9dc',university:'#f5f2e4',school:'#f6ecd8',pitch:'#c6e5cd',grass:'#d7edd8',forest:'#cee4cd'})[f.kind])
 for(const key of ['park','landcover','water','building']){
  if(key==='building'&&coords.z<15)continue
  for(const f of d[key]||[])if(f.type===3)paint(f,({park:'#d3eacf',landcover:'#c9e3c4',water:'#aed8ee',building:'#dfdcd2'})[key])
 }
 for(const f of d.waterway||[])paint(f,'#a5cfe3',2)
 for(const edge of [true,false])for(const f of d.transportation||[]){
  const major=['motorway','trunk','primary','secondary','tertiary'].includes(f.kind)
  const path=['path','track','service'].includes(f.kind)
  if(path&&factor===1)continue
  const w=(major?3:path?.7:1.8)*Math.sqrt(factor)
  paint(f,edge?'#dcd7ca':major?'#ffdfa0':'#fff',w+(edge?1:0))
 }
 const used=[]
 for(const f of [...(d.water_name||[]),...(d.transportation_name||[])]){
  if(!f.name||f.name.length>11||!/[㐀-鿿]/.test(f.name))continue
  const line=f.paths[0],a=line[0],b=line.at(-1)
  if(line.length>1&&Math.hypot(a[0]-b[0],a[1]-b[1])*scale<70)continue
  const x=(a[0]+b[0])/2*scale+dx,y=(a[1]+b[1])/2*scale+dy
  if(x<30||x>226||y<12||y>244||used.some(q=>Math.hypot(q.x-x,q.y-y)<73))continue
  used.push({x,y})
  ctx.textAlign='center';ctx.font='11px Microsoft YaHei';ctx.lineWidth=3;ctx.strokeStyle='#fff'
  ctx.strokeText(f.name,x,y);ctx.fillStyle='#687578';ctx.fillText(f.name,x,y)
 }
}
function baseLayer(){
 const Basemap=L.GridLayer.extend({
  createTile(coords,done){
   const c=document.createElement('canvas');c.width=c.height=512
   const f=2**(coords.z-14)
   const x=Math.floor(coords.x/f),y=Math.floor(coords.y/f)
   getTile(x,y).then(data=>{drawTile(c,data,coords,f);c.dataset.loaded='yes';done(null,c)}).catch(()=>done(Error('map'),c))
   return c
  }
 })
 return new Basemap({tileSize:256,noWrap:true,keepBuffer:1,bounds:[[30.512,114.333],[30.560,114.388]]})
}
let mapControl
function unmountMap(){
 if(mapControl){mapControl.observer?.disconnect();mapControl.map?.remove();mapControl=null}
}
function mapBox(site,radius=0,label='选公共点',editable=true){
 return '<div class="geo" data-site="'+esc(site??'')+'" data-radius="'+radius+'" data-caption="'+esc(label)+'" data-editable="'+Number(editable)+'">'+
 '<div class="mapShell"><div id="map" aria-label="武汉大学周边公共点地图"></div><b id="mapInfo">'+esc(label)+'</b></div>'+
 '<div class="source">OpenFreeMap · © OpenMapTiles · © OpenStreetMap 贡献者 · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">ODbL</a></div>'+
 '<div id="mapFail" role="status"></div>'+
 (editable?'<div class="locrow">'+btn('locate','◎ 参考当前位置',{},'soft')+'<small>定位只在此设备使用</small></div><div id="locationHint" role="status"></div>':'')+'</div>'
}
function nearest(pos){
 return campus.points.map(p=>({p,d:campus.meters(p,pos)})).sort((a,b)=>a.d-b.d)[0]
}
function chooseSite(id){
 const input=field('site')
 if(!input||!campus.points[id])return
 input.value=String(id)
 input.dispatchEvent(new Event('input',{bubbles:true}))
}
function mapRange(site,radius,label,fit=true){
 const holder=$('.geo')
 if(holder){
  holder.dataset.site=site??''
  holder.dataset.radius=radius
  holder.dataset.caption=label
 }
 const control=mapControl
 if(!control)return
 const selected=site===''||site==null?null:campus.points[Number(site)]
 const caption=selected?label+(radius?' · '+radius+' 米':'')+' · '+selected.name:'武汉大学周边 · 选择公共点'
 $('#mapInfo').textContent=caption
 const {map,layer,editable}=control
 if(!map)return
 layer.clearLayers()
 if(selected&&radius){
   const circle=L.circle(selected,{radius,color:'#007566',weight:2,fillOpacity:.1,dashArray:'6 4'}).addTo(layer)
   if(fit)map.fitBounds(circle.getBounds(),{padding:[10,10],maxZoom:17,animate:false})
 }else if(selected&&fit)map.setView(selected,16,{animate:false})
 for(const p of campus.points){
   const active=selected?.id===p.id
   if(!editable&&!active)continue
   const icon=L.divIcon({className:'map-pin'+(active?' chosen':''),html:'<span>'+String(p.id+1)+'</span>',iconSize:active?[33,33]:[25,25]})
   const m=L.marker(p,{title:p.name,alt:p.name,icon,keyboard:editable,interactive:editable,draggable:editable&&active,zIndexOffset:active?800:0}).addTo(layer)
   m.bindTooltip(p.name,{permanent:!!active,direction:'top',offset:[0,-12]})
   if(editable){
    m.on('click',()=>chooseSite(p.id))
    m.on('dragstart',()=>{
     if($('#rank-preview')){
       serial++;preview=null;clearTimeout(timer);lead()
       $('#rank-preview').innerHTML=note('选点正在移动，请松开后重新核对。')
       $('#confirm').innerHTML=''
     }
    })
    m.on('dragend',()=>pick(m.getLatLng()))
   }
 }
}
function pick(pos){
 const {p,d}=nearest(pos)
 if(d>500){
  $('#locationHint').textContent='附近 500 米无公共点。请点编号或从列表选择，原选择未变。'
  mapRange(field('site').value,+(field('radius')?.value||0),'原选择')
  if($('#compose'))refreshRank()
  return
 }
 chooseSite(p.id)
}
function mountMap(){
 const el=$('.geo')
 if(!el)return
 const {site,radius,caption,editable}=el.dataset
 mapControl={editable:editable==='1'}
 const failed=()=>{if(el.isConnected)$('#mapFail').innerHTML='底图加载失败。'+(editable==='1'?'可继续用公共点列表选点。':'请按公共点名称核对。')+btn('retryMap','重载地图',{},'plain')}
 try{
   const map=L.map('map',{minZoom:14,maxZoom:18,attributionControl:false,zoomControl:false,scrollWheelZoom:true,maxBounds:[[30.512,114.333],[30.56,114.388]],maxBoundsViscosity:1}).setView([30.5383,114.357],15)
   mapControl.map=map
   mapControl.layer=L.layerGroup().addTo(map)
   L.control.zoom({position:'bottomright',zoomInTitle:'放大',zoomOutTitle:'缩小'}).addTo(map)
   L.control.scale({imperial:false,maxWidth:80}).addTo(map)
   baseLayer().on('tileerror',failed).addTo(map)
   if(editable==='1')map.on('click',e=>pick(e.latlng))
   mapControl.observer=new ResizeObserver(()=>map.invalidateSize({pan:false}))
   mapControl.observer.observe(el)
 }catch{failed()}
 mapRange(site,+radius,caption)
}
actions.retryMap=()=>{
 const el=$('.geo')
 unmountMap();$('#mapFail').textContent=''
 if(field('site'))el.dataset.site=field('site').value
 mountMap()
 if(preview)mapRange(preview.site,preview.radius,'第 '+preview.round+' 轮预览')
 return false
}
actions.locate=()=>{
 const hint=$('#locationHint')
 if(!window.isSecureContext){hint.textContent='浏览器限制局域网 HTTP 定位。请改用 HTTPS 或本机地址，也可手动选公共点。';return false}
 if(!navigator.geolocation){hint.textContent='此浏览器没有定位功能，请手动选择公共点。';return false}
 hint.textContent='正在查找附近公共点，未更改选择…'
 navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!hint.isConnected)return
   const {p,d}=nearest({lat:coords.latitude,lng:coords.longitude})
   if(!Number.isFinite(d)||d>800){hint.textContent='当前位置超出武汉大学周边服务范围，请从列表选择可到达的公共点。';return}
   if(coords.accuracy>500){hint.textContent='定位误差较大，请改为手动选择公共点。';return}
   hint.innerHTML='附近公共点 '+btn('usePoint','选用'+p.name,{id:p.id},'soft')
 },err=>{
   if(hint.isConnected)hint.textContent=({1:'未获定位授权，可在浏览器中允许后重试。',2:'设备无法提供位置，请检查系统定位。',3:'定位超时，请稍后重试。'}[err.code]||'暂时无法定位。')+'也可手动选择公共点。'
 },{maximumAge:0,timeout:8000,enableHighAccuracy:false})
 return false
}
actions.usePoint=({id})=>{chooseSite(id);return false}
