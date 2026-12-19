'use strict'
const path=require('node:path'),os=require('node:os')
const port=Number(process.env.TUNTUN_PORT||8615)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('TUNTUN_PORT must be 1–65535')
const root=path.resolve(process.env.TUNTUN_DATA||path.join(process.env.LOCALAPPDATA||os.homedir(),'Tuntun15'))
module.exports={host:'127.0.0.1',port,root,build:'tuntun15-09'}
