'use strict'
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite')
module.exports=function openStore(root){
 fs.mkdirSync(root,{recursive:true})
 const db=new DatabaseSync(path.join(root,'community.sqlite'))
 const run=(q,...a)=>db.prepare(q).run(...a),one=(q,...a)=>db.prepare(q).get(...a),rows=(q,...a)=>db.prepare(q).all(...a)
 db.exec('pragma busy_timeout=5000;pragma journal_mode=WAL;create table if not exists receipts(mid text primary key,who int,digest text,result text);create table if not exists audit(seq integer primary key,at int,who int,op text,mid text);create table if not exists authenticated(hash text primary key,who int,until int);create table if not exists members(id integer primary key autoincrement,account text not null unique,salt text,secret text,start text);pragma user_version=3')
 function tables(names){for(let t of names.split(' '))db.exec('create table if not exists '+t+'(k text primary key,body text not null)')}
 const all=t=>rows('select body from '+t+' order by rowid desc').map(r=>JSON.parse(r.body))
 const get=(t,id)=>JSON.parse(one('select body from '+t+' where k=?',String(id))?.body||'null')
 const put=(t,id,v)=>{run('insert into '+t+' values(?,?) on conflict(k) do update set body=excluded.body',String(id),JSON.stringify(v));return v}
 function transact(fn){db.exec('begin immediate');try{let result=fn();db.exec('commit');return result}catch(e){db.exec('rollback');throw e}}
 return {db,run,one,rows,tables,all,get,put,transact}
}
