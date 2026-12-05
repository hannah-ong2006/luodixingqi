/**
 * 打桌面版 exe：一条命令跑完
 *   node desktop/build.mjs
 *
 * 做的事：
 *   1. 把 dist 打成 dist.tar.gz
 *   2. main.cjs + server.mjs 合成一个 bundle.cjs
 *   3. 调 Node 自带的 SEA 生成注入块
 *   4. 拿 node.exe 复制一份，换图标和文件属性
 *   5. 把注入块打进 exe  → build/珞地星启.exe
 *
 * 依赖：postject、resedit（npm i --no-save postject resedit）
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const APP = path.resolve(HERE, '..')
const BUILD = path.join(APP, 'build')
const DIST = path.join(APP, 'dist')
const NAME = '珞地星启.exe'

const step = (n, msg) => console.log(`\n[${n}/5] ${msg}`)

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist 还没有打包，先在 app 目录跑：npm run build')
  process.exit(1)
}
fs.mkdirSync(BUILD, { recursive: true })

/* 1. 网页打包 */
step(1, '把 dist 打成 dist.tar.gz')
const tarGz = path.join(HERE, 'dist.tar.gz')
fs.rmSync(tarGz, { force: true })
/* 用相对路径调 tar：带盘符的绝对路径会被 GNU tar 当成「远程主机:路径」 */
const t = spawnSync('tar', ['-czf', 'desktop/dist.tar.gz', '-C', 'dist', '.'], {
  cwd: APP,
  encoding: 'utf8',
})
if (t.status !== 0) {
  console.error(t.stdout, t.stderr)
  process.exit(1)
}
console.log('  →', path.relative(APP, tarGz), (fs.statSync(tarGz).size / 1048576).toFixed(0) + ' MB')

/* 2. 合成入口 */
step(2, '打包 main.cjs + server.mjs')
const esbuild = require('esbuild')
await esbuild.build({
  entryPoints: [path.join(HERE, 'main.cjs')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  outfile: path.join(HERE, 'bundle.cjs'),
  external: ['node:sea'],
  logLevel: 'warning',
})

/* 3. SEA 注入块 */
step(3, '生成 SEA 注入块')
const seaCfg = path.join(HERE, 'sea-config.json')
fs.writeFileSync(
  seaCfg,
  JSON.stringify(
    {
      main: path.relative(APP, path.join(HERE, 'bundle.cjs')).replace(/\\/g, '/'),
      output: path.relative(APP, path.join(HERE, 'sea-prep.blob')).replace(/\\/g, '/'),
      disableExperimentalSEAWarning: true,
      useSnapshot: false,
      useCodeCache: false,
      assets: { 'dist.tar.gz': path.relative(APP, tarGz).replace(/\\/g, '/') },
    },
    null,
    2,
  ),
)
const r = spawnSync(process.execPath, ['--experimental-sea-config', seaCfg], { encoding: 'utf8' })
if (r.status !== 0) {
  console.error(r.stdout, r.stderr)
  process.exit(1)
}

/* 4. 换图标、改属性 */
step(4, '换图标和文件属性')
const stamped = path.join(BUILD, 'node-stamped.exe')
fs.copyFileSync(process.execPath, stamped)
const ico = path.join(HERE, 'icon.ico')
if (fs.existsSync(ico)) {
  execFileSync(process.execPath, [path.join(HERE, 'brand.mjs'), stamped, stamped, ico], { stdio: 'inherit' })
} else {
  console.log('  没有 icon.ico，跳过换图标')
}

/* 5. 注入 */
step(5, '把网页和程序打成一个 exe')
const out = path.join(BUILD, NAME)
fs.copyFileSync(stamped, out)
const { inject } = require('postject')
await inject(out, 'NODE_SEA_BLOB', fs.readFileSync(path.join(HERE, 'sea-prep.blob')), {
  sentinelFuse: 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
})

fs.rmSync(stamped, { force: true })
console.log(`\n好了：${out}  ${(fs.statSync(out).size / 1048576).toFixed(0)} MB`)
