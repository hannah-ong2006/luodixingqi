/**
 * 珞地星启 · 桌面版入口
 *
 * 打包成 exe 之后，这个文件就是程序本体：网页（dist）已经塞进 exe 里，
 * 启动时解开到内存，再把服务器拉起来，然后自动打开浏览器。
 * 数据（账号、进度、留言）存在 %APPDATA%\珞地星启\data。
 */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const zlib = require('node:zlib')

const ASSET = 'dist.tar.gz'

/* ── 1. 取出打包在 exe 里的网页 ─────────────────── */

function readAsset() {
  let sea = null
  try {
    sea = require('node:sea')
  } catch (e) {
    console.error('[sea] 拿不到 node:sea：', e.message)
  }
  if (sea && sea.isSea()) {
    try {
      return Buffer.from(sea.getAsset(ASSET))
    } catch (e) {
      console.error('网页包取不出来：', e.message)
    }
  }
  const dev = path.join(__dirname, ASSET)
  if (fs.existsSync(dev)) return fs.readFileSync(dev)
  return null
}

/** 解 tar：只认普通文件 */
function untar(buf) {
  const files = new Map()
  const str = (b, from, to) => b.toString('utf8', from, to).replace(/\0[\s\S]*$/, '').trim()
  let off = 0
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512)
    if (header.every((x) => x === 0)) break
    const name = str(header, 0, 100)
    const size = parseInt(str(header, 124, 136) || '0', 8) || 0
    const type = String.fromCharCode(header[156] || 48)
    const prefix = str(header, 345, 500)
    const full = (prefix ? `${prefix}/${name}` : name).replace(/^\.\//, '').replace(/\/$/, '')
    off += 512
    if ((type === '0' || type === '\0' || type === '7') && full) {
      files.set(full, buf.subarray(off, off + size))
    }
    off += Math.ceil(size / 512) * 512
  }
  return files
}

const packed = readAsset()
if (!packed) {
  console.error('找不到打包好的网页（dist.tar.gz），这个程序不完整。')
  process.exit(1)
}

let files
try {
  files = untar(zlib.gunzipSync(packed))
} catch (e) {
  console.error('网页包解不开：', e.message)
  process.exit(1)
}

/* ── 2. 数据放哪 ─────────────────────────────────── */

const appDir = path.join(
  process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
  '珞地星启',
)
fs.mkdirSync(appDir, { recursive: true })

process.env.LJSQ_DATA = process.env.LJSQ_DATA || path.join(appDir, 'data')
process.env.LJSQ_DESKTOP = '1'
process.env.LJSQ_FIND_PORT = '1'
if (process.env.LJSQ_OPEN === undefined) process.env.LJSQ_OPEN = '1'
process.env.PORT = process.env.PORT || '3000'
/* 默认对外监听，手机连同一个 Wi-Fi 就能开；只想给本机用就设 HOST=127.0.0.1 */
process.env.HOST = process.env.HOST || '0.0.0.0'

/* 服务器在 require 时就启动，所以先把网页塞进全局，它一上来就能用 */
globalThis.__LJSQ_FILES = files

process.title = '珞地星启'
console.log('')
console.log('  珞地星启 · 地球与空间科学技术学院')
console.log(`  已载入网页 ${files.size} 个文件，正在启动……`)
console.log('  浏览器会自动打开；用完关掉这个黑色窗口就是退出。')
console.log('')

require('../server/server.mjs')
