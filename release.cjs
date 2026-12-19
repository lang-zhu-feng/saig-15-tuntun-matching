'use strict'
// 仅复制本题明确列出的文件，不遍历工作区、旧源码或任何账号目录。
const fs=require('node:fs'),path=require('node:path')
const files=[
 '启动.cmd','停止.cmd','复测.cmd','config.cjs','store.cjs','server.cjs','intent.js',
 'package.json','acceptance08.cjs','acceptance09.cjs','release.cjs',
 'README.md','MODELS.md','地图来源.md','派发与统计规则.md','一页说明.md',
 ...['index.html','main.js','ui.js','common.js','match.cjs','map.js','vector.js','style.css'].map(f=>'r3/'+f),
 'dist/LICENSE','dist/leaflet.js','dist/leaflet.css',
 ...Array.from({length:16},(_,i)=>'tiles/'+(13395+(i>>2))+'-'+(6729+i%4)+'.pbf')
]
function release(target){
 if(path.dirname(target)!==__dirname||fs.existsSync(target))throw Error('请选择本题下尚不存在的输出目录')
 for(const f of files){
  const src=path.join(__dirname,f)
  if(!fs.lstatSync(src).isFile()||path.relative(__dirname,fs.realpathSync(src)).startsWith('..'))throw Error('请检查工程文件 '+f)
 }
 fs.mkdirSync(target)
 for(const f of files){
  const dest=path.join(target,f)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.copyFileSync(path.join(__dirname,f),dest,fs.constants.COPYFILE_EXCL)
 }
 return target
}
module.exports={release,files}
if(require.main===module)console.log(release(path.join(__dirname,'独立工程09-'+Date.now())))
