import './env.mjs' // 必须最先：加载项目根 .env（已 gitignore），之后模块才能读到 DEEPSEEK_API_KEY
import {localOptions} from './school-api.mjs'
import {app} from './server.mjs'
import {spawn} from 'node:child_process'
// BIND 优先（平台部署），其次 QIYU_PUBLIC（兼容旧的公网开关），默认仅本机。
const bind=process.env.BIND||(process.env.QIYU_PUBLIC?'0.0.0.0':'127.0.0.1')
const server=app({...localOptions(),bind})
let port=Number(process.env.PORT)||7317
const open=()=>server.listen(port,bind)
server.on('error',e=>{
 if(e.code==='EADDRINUSE'&&port<7330){port++;return open()}
 console.error('无法启动本机服务',e.code);process.exitCode=1
})
server.on('listening',()=>{
 const url='http://127.0.0.1:'+port
 console.log('栖遇 · 本地演示 '+url+'\n请保留此窗口。按 Ctrl+C 结束，关闭后虚构数据恢复初始状态。')
 if(process.platform==='win32'&&!process.argv.includes('--no-open')){
  spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('请用浏览器打开上面的网址。')).unref()
 }
})
open()
