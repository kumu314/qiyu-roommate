// 公网演示入口：供电云平台（Render/Railway/Fly.io 等）使用。
// 与本机 launch.mjs 的区别：强制开启公网模式（放宽 Host 校验、监听 0.0.0.0），并读取平台注入的 PORT。
// 安全提醒：本项目是虚构数据的演示原型，管理口令默认随机；上公网务必设置 QIYU_ADMIN_CODES。
import './env.mjs'
import {app} from './server.mjs'
import {localOptions} from './school-api.mjs'

process.env.QIYU_PUBLIC = '1'
const port = Number(process.env.PORT) || 7317
const server = app(localOptions())
server.on('error', err => { console.error('启动失败', err.code); process.exitCode = 1 })
server.listen(port, '0.0.0.0', () => console.log(`栖遇 · 公网演示已监听 0.0.0.0:${port}`))
