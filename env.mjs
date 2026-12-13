// 项目根 .env 加载器（无第三方依赖）。.env 已在 .gitignore 中，密钥不进仓库。
// 用法：把 .env.example 复制为 .env 并填入 DEEPSEEK_API_KEY，然后 node launch.mjs 即可。
// 已存在的真实环境变量优先，.env 不会覆盖它们（便于 CI/容器注入）。
import {readFileSync, existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const path = fileURLToPath(new URL('./.env', import.meta.url))

if (existsSync(path)) {
  let loaded = 0
  for (const raw of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq < 1) continue
    const key = line.slice(0, eq).trim()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue
    let value = line.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
    if (key in process.env) continue // 真实环境变量优先
    process.env[key] = value
    loaded++
  }
  // 只报数量，绝不打印值
  if (loaded) console.log(`已从 .env 载入 ${loaded} 项配置`)
}
