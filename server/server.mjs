/**
 * 珞地星启 · 服务器（零依赖）
 *
 * 只用一个文件：node 直接跑，不需要 npm install，不需要联网装包。
 * 作用有三件：
 *   1. 把 dist 里的网页发给学生（打开网址就能用，不用发文件）
 *   2. 存账号（密码用 scrypt 加盐散列，明文不落地）
 *   3. 存进度、存信箱留言，管理员能拉全体账号
 *
 * 启动：
 *   node server/server.mjs --port 3000
 * 首次启动会在 server/data/ 下建 users.json（放账号和进度）。
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import os from 'node:os'
import readline from 'node:readline'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/** 打包成 exe 后 import.meta.url 不可用，退回当前目录（exe 模式下路径都由环境变量给） */
const HERE = (() => {
  try {
    return path.dirname(fileURLToPath(import.meta.url))
  } catch {
    return process.cwd()
  }
})()
const args = process.argv.slice(2)
const argOf = (k, d) => {
  const i = args.indexOf(k)
  return i >= 0 && args[i + 1] ? args[i + 1] : d
}
const PORT = Number(process.env.PORT || argOf('--port', '3000'))
const HOST = process.env.HOST || argOf('--host', '0.0.0.0')
const DATA_DIR = path.resolve(argOf('--data', process.env.LJSQ_DATA || path.join(HERE, 'data')))
/** 打包成 exe 时用：端口被占用就往后找，网页文件在内存里不在磁盘上 */
const FIND_PORT = process.env.LJSQ_FIND_PORT === '1'
const AUTO_OPEN = args.includes('--open') || process.env.LJSQ_OPEN === '1'
const STATIC_DIR = path.resolve(argOf('--static', path.join(HERE, '..', 'dist')))
const USERS_FILE = path.join(DATA_DIR, 'users.json')
/** 履历里的截图（奖状、证书）存在这里，文件名带上账号 id，别人的 id 拿不到 */
const PHOTO_DIR = path.join(DATA_DIR, 'photos')
const SESSION_FILE = path.join(DATA_DIR, 'sessions.json')
const SESSION_DAYS = 30
/** 桌面版（打包成 exe）：数据就在这台电脑上，前端要把话说明白 */
const DESKTOP = process.env.LJSQ_DESKTOP === '1'
/**
 * 管理员账号：只由服务器主人用 `--init-admin 名字` 建出来（会提示输密码）。
 * 注册接口永远只产出普通账号，所以别人先注册、或者抢先注册这个名字，都拿不到管理员。
 * `--first-admin` 是旧参数，等价于 `--init-admin`。
 */
const INIT_ADMIN = String(
  argOf('--init-admin', argOf('--first-admin', process.env.LJSQ_ADMIN || ''))
).trim()
const ADMIN_PASS = String(argOf('--admin-pass', process.env.LJSQ_ADMIN_PASS || ''))

fs.mkdirSync(DATA_DIR, { recursive: true })

/* ── 存储 ───────────────────────────────────────────── */

function loadJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

/** 先写临时文件再改名，断电不会写坏 */
function saveJSON(file, obj) {
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 1))
  fs.renameSync(tmp, file)
}

const db = loadJSON(USERS_FILE, { v: 1, users: [], notes: [] })
if (!Array.isArray(db.users)) db.users = []
if (!Array.isArray(db.notes)) db.notes = []
const saveDb = () => saveJSON(USERS_FILE, db)

const sessions = new Map(Object.entries(loadJSON(SESSION_FILE, {})))
const saveSessions = () => {
  const now = Date.now()
  const out = {}
  for (const [k, v] of sessions) if (v.exp > now) out[k] = v
  saveJSON(SESSION_FILE, out)
}

/* ── 密码 ───────────────────────────────────────────── */

function hashPassword(pass) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(pass, salt, 32).toString('hex')
  return `scrypt$${salt}$${hash}`
}

function verifyPassword(pass, stored) {
  const [kind, salt, hash] = String(stored || '').split('$')
  if (kind !== 'scrypt' || !salt || !hash) return false
  const got = crypto.scryptSync(pass, salt, 32)
  const want = Buffer.from(hash, 'hex')
  return got.length === want.length && crypto.timingSafeEqual(got, want)
}

const newId = () => `u-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`

/** 截图文件名：账号 id + 图片 id，别人知道图片 id 也拼不出路径 */
const photoPath = (uid, photoId) => path.join(PHOTO_DIR, `${uid}__${photoId}.jpg`)
const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  role: u.role,
  disabled: !!u.disabled,
  createdAt: u.createdAt,
  updatedAt: u.updatedAt,
})

/* ── HTTP 小工具 ────────────────────────────────────── */

function send(res, code, body, headers = {}) {
  const data = typeof body === 'string' ? body : JSON.stringify(body)
  res.writeHead(code, {
    'Content-Type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  res.end(data)
}

function readBody(req, limit = 1 << 20) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) {
        reject(new Error('body too large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('bad json'))
      }
    })
    req.on('error', reject)
  })
}

function cookies(req) {
  const out = {}
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

function setCookie(res, value, maxAge) {
  const secure = /^https$/i.test(req0Protocol) ? '; Secure' : ''
  const c = `ljsq_sid=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
  const prev = res.getHeader('Set-Cookie')
  const list = prev ? (Array.isArray(prev) ? prev : [prev]) : []
  res.setHeader('Set-Cookie', [...list, c])
}

let req0Protocol = ''

function userOf(req) {
  const token = cookies(req).ljsq_sid
  if (!token) return null
  const s = sessions.get(token)
  if (!s || s.exp < Date.now()) return null
  const u = db.users.find((x) => x.id === s.uid)
  if (!u || u.disabled) return null
  return u
}

/* ── 限流：登录、注册各 15 次 / 5 分钟 / IP ─────────── */
const hits = new Map()
function tooMany(req, key, max = 15, windowMs = 5 * 60 * 1000) {
  const ip = req.socket.remoteAddress || '?'
  const k = `${key}:${ip}`
  const now = Date.now()
  const rec = hits.get(k)
  if (!rec || rec.reset < now) {
    hits.set(k, { n: 1, reset: now + windowMs })
    return false
  }
  rec.n += 1
  return rec.n > max
}

/* ── API ───────────────────────────────────────────── */

const NAME_MAX = 12
const cleanName = (s) => String(s ?? '').trim().replace(/\s+/g, ' ')

async function handleApi(req, res, url) {
  const p = url.pathname
  const m = req.method
  req0Protocol = String(req.headers['x-forwarded-proto'] || '')

  /* 跨站请求挡一下：带 Origin 时必须是自己的站点 */
  if (m !== 'GET' && req.headers.origin) {
    const allow = String(req.headers.host || '')
      .toLowerCase()
    const got = String(req.headers.origin).replace(/^https?:\/\//, '').toLowerCase()
    if (got !== allow) return send(res, 403, { error: '来源不对' })
  }

  /* 网页用它判断「这次打开有没有连上服务器」 */
  if (p === '/api/health' && m === 'GET') {
    return send(res, 200, {
      ok: true,
      app: '珞地星启',
      users: db.users.length,
      hasAdmin: db.users.some((u) => u.role === 'admin'),
      desktop: DESKTOP,
    })
  }

  /* 注册 */
  if (p === '/api/register' && m === 'POST') {
    if (tooMany(req, 'register')) return send(res, 429, { error: '试太多次了，过几分钟再来' })
    const body = await readBody(req).catch(() => null)
    if (!body) return send(res, 400, { error: '请求格式不对' })
    const name = cleanName(body.name)
    const pass = String(body.pass ?? '')
    if (!name) return send(res, 400, { error: '账号姓名不能为空' })
    if (name.length > NAME_MAX) return send(res, 400, { error: '账号姓名最多 12 个字' })
    if (pass.length < 4) return send(res, 400, { error: '密码至少 4 位' })
    if (db.users.some((u) => u.name === name)) return send(res, 409, { error: '这个名字已经有人用了' })
    const now = Date.now()
    const user = {
      id: newId(),
      name,
      // 注册永远只产出普通账号。管理员只能由服务器主人在启动时用 --init-admin 建，
      // 所以谁先在页面上注册、或者抢注这个名字，都当不成管理员。
      role: 'user',
      hash: hashPassword(pass),
      disabled: false,
      createdAt: now,
      updatedAt: now,
      progress: null,
      progressAt: 0,
    }
    db.users.push(user)
    saveDb()
    const token = crypto.randomBytes(24).toString('hex')
    sessions.set(token, { uid: user.id, exp: now + SESSION_DAYS * 864e5 })
    saveSessions()
    setCookie(res, token, SESSION_DAYS * 86400)
    return send(res, 200, { user: publicUser(user) })
  }

  /* 登录 */
  if (p === '/api/login' && m === 'POST') {
    if (tooMany(req, 'login')) return send(res, 429, { error: '试太多次了，过几分钟再来' })
    const body = await readBody(req).catch(() => null)
    if (!body) return send(res, 400, { error: '请求格式不对' })
    const name = cleanName(body.name)
    const pass = String(body.pass ?? '')
    const user = db.users.find((u) => u.name === name)
    if (!user || !verifyPassword(pass, user.hash)) return send(res, 401, { error: '账号或密码不对' })
    if (user.disabled) return send(res, 403, { error: '这个账号已停用，找管理员' })
    const token = crypto.randomBytes(24).toString('hex')
    sessions.set(token, { uid: user.id, exp: Date.now() + SESSION_DAYS * 864e5 })
    saveSessions()
    setCookie(res, token, SESSION_DAYS * 86400)
    return send(res, 200, { user: publicUser(user) })
  }

  /* 退出 */
  if (p === '/api/logout' && m === 'POST') {
    const token = cookies(req).ljsq_sid
    if (token) {
      sessions.delete(token)
      saveSessions()
    }
    setCookie(res, '', 0)
    return send(res, 200, { ok: true })
  }

  /* 当前用户 */
  if (p === '/api/me' && m === 'GET') {
    const u = userOf(req)
    if (!u) return send(res, 401, { error: '没登录' })
    return send(res, 200, { user: publicUser(u) })
  }

  /* 下面的都要登录 */
  const me = userOf(req)
  if (!me) return send(res, 401, { error: '没登录' })

  /* 改自己的密码 */
  if (p === '/api/password' && m === 'POST') {
    const body = await readBody(req).catch(() => null)
    if (!body) return send(res, 400, { error: '请求格式不对' })
    if (!verifyPassword(String(body.old ?? ''), me.hash))
      return send(res, 403, { error: '原密码不对' })
    const next = String(body.new ?? '')
    if (next.length < 4) return send(res, 400, { error: '新密码至少 4 位' })
    me.hash = hashPassword(next)
    me.updatedAt = Date.now()
    saveDb()
    return send(res, 200, { ok: true })
  }

  /* 进度：存 / 取 */
  if (p === '/api/progress' && m === 'GET') {
    return send(res, 200, { progress: me.progress, updatedAt: me.progressAt || 0 })
  }
  if (p === '/api/progress' && m === 'PUT') {
    const body = await readBody(req, 2 << 20).catch(() => null)
    if (!body || typeof body.progress !== 'object')
      return send(res, 400, { error: '请求格式不对' })
    me.progress = body.progress
    me.progressAt = Date.now()
    me.updatedAt = me.progressAt
    saveDb()
    return send(res, 200, { ok: true, updatedAt: me.progressAt })
  }

  /* 履历截图：传一张 */
  if (p === '/api/records/photo' && m === 'POST') {
    const body = await readBody(req, 12 << 20).catch(() => null)
    if (!body) return send(res, 413, { error: '截图太大了，压小一点再传' })
    const id = String(body.id ?? '')
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) return send(res, 400, { error: '图片编号不对' })
    const data = String(body.data ?? '')
    const m2 = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(data)
    if (!m2) return send(res, 400, { error: '只收 JPG / PNG / WebP 图片' })
    const buf = Buffer.from(m2[2], 'base64')
    if (buf.length > 8 << 20) return send(res, 413, { error: '截图太大了，压小一点再传' })
    fs.mkdirSync(PHOTO_DIR, { recursive: true })
    fs.writeFileSync(photoPath(me.id, id), buf)
    return send(res, 200, { ok: true, id })
  }

  /* 履历截图：取一张、删一张 */
  if (p.startsWith('/api/records/photo/')) {
    const id = decodeURIComponent(p.slice('/api/records/photo/'.length))
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) return send(res, 400, { error: '图片编号不对' })
    const file = photoPath(me.id, id)
    if (m === 'GET') {
      if (!fs.existsSync(file)) return send(res, 404, { error: '没有这张图' })
      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, max-age=604800',
        'Accept-Ranges': 'none',
      })
      return fs.createReadStream(file).pipe(res)
    }
    if (m === 'DELETE') {
      try {
        fs.unlinkSync(file)
      } catch {
        /* 已经没有这张图了 */
      }
      return send(res, 200, { ok: true })
    }
  }

  /* 信箱：学生寄，管理员收 */
  if (p === '/api/notes' && m === 'POST') {
    const body = await readBody(req).catch(() => null)
    if (!body) return send(res, 400, { error: '请求格式不对' })
    const text = String(body.text ?? '').trim()
    if (!text) return send(res, 400, { error: '留言不能为空' })
    const note = {
      id: `n-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      kind: String(body.kind ?? ''),
      text,
      contact: String(body.contact ?? ''),
      fromId: me.id,
      from: me.name,
      createdAt: Date.now(),
    }
    db.notes.unshift(note)
    db.notes = db.notes.slice(0, 2000)
    saveDb()
    return send(res, 200, { note })
  }
  if (p === '/api/notes' && m === 'GET') {
    if (me.role !== 'admin') return send(res, 403, { error: '只有管理员能看' })
    return send(res, 200, { notes: db.notes })
  }
  if (p === '/api/notes/mine' && m === 'GET') {
    return send(res, 200, { notes: db.notes.filter((n) => n.fromId === me.id) })
  }
  if (p.startsWith('/api/notes/') && m === 'DELETE') {
    const id = p.slice('/api/notes/'.length)
    const i = db.notes.findIndex((n) => n.id === id)
    if (i < 0) return send(res, 200, { ok: true })
    if (me.role !== 'admin' && db.notes[i].fromId !== me.id)
      return send(res, 403, { error: '只能删自己写的' })
    db.notes.splice(i, 1)
    saveDb()
    return send(res, 200, { ok: true })
  }

  /* 管理账号：只有管理员 */
  if (p.startsWith('/api/admin/')) {
    if (me.role !== 'admin') return send(res, 403, { error: '只有管理员能管账号' })

    if (p === '/api/admin/users' && m === 'GET') {
      return send(res, 200, {
        users: db.users.map((u) => ({
          ...publicUser(u),
          progressAt: u.progressAt || 0,
          done: Array.isArray(u.progress?.doneSteps) ? u.progress.doneSteps.length : 0,
          hasIdentity: !!u.progress?.identity,
        })),
      })
    }

    const m2 = p.match(/^\/api\/admin\/users\/([^/]+)(?:\/(password|role|disabled))?$/)
    if (m2) {
      const u = db.users.find((x) => x.id === m2[1])
      if (!u) return send(res, 404, { error: '没有这个账号' })
      const action = m2[2]

      if (!action && m === 'DELETE') {
        if (u.id === me.id) return send(res, 400, { error: '不能删自己' })
        if (u.role === 'admin' && db.users.filter((x) => x.role === 'admin').length <= 1)
          return send(res, 400, { error: '至少要留一个管理员' })
        db.users = db.users.filter((x) => x.id !== u.id)
        saveDb()
        return send(res, 200, { ok: true })
      }

      if (action === 'password' && m === 'POST') {
        const body = await readBody(req).catch(() => null)
        const next = String(body?.pass ?? '')
        if (next.length < 4) return send(res, 400, { error: '密码至少 4 位' })
        u.hash = hashPassword(next)
        u.updatedAt = Date.now()
        saveDb()
        return send(res, 200, { ok: true })
      }

      if (action === 'role' && m === 'POST') {
        const body = await readBody(req).catch(() => null)
        const role = body?.role === 'admin' ? 'admin' : 'user'
        if (role === 'admin' && u.role !== 'admin' && db.users.some((x) => x.role === 'admin'))
          return send(res, 400, { error: '管理员只能有一个' })
        if (role === 'user' && u.role === 'admin' && db.users.filter((x) => x.role === 'admin').length <= 1)
          return send(res, 400, { error: '至少要留一个管理员' })
        u.role = role
        u.updatedAt = Date.now()
        saveDb()
        return send(res, 200, { ok: true })
      }

      if (action === 'disabled' && m === 'POST') {
        const body = await readBody(req).catch(() => null)
        if (u.id === me.id) return send(res, 400, { error: '不能停用自己' })
        u.disabled = !!body?.disabled
        u.updatedAt = Date.now()
        saveDb()
        return send(res, 200, { ok: true })
      }
    }
    return send(res, 404, { error: '没有这个接口' })
  }

  return send(res, 404, { error: '没有这个接口' })
}

/* ── 静态文件 ───────────────────────────────────────── */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.zip': 'application/zip',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
}

/**
 * 打包成 exe 时，网页文件全在 exe 里（内存里的 Map），不读磁盘。
 * 由 desktop/main.mjs 在启动服务器之前塞进来。
 */
let EMBEDDED_FILES = null
export function useEmbeddedFiles(map) {
  EMBEDDED_FILES = map
}
const embeddedFiles = () => EMBEDDED_FILES || globalThis.__LJSQ_FILES || null

function serveEmbedded(req, res, url, M) {
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
  if (rel === '' || rel.endsWith('/')) rel += 'index.html'
  const hit = M.get(rel)
  if (hit) return sendBuffer(hit, res, rel)
  if (path.extname(rel)) return send(res, 404, 'not found')
  const index = M.get('index.html')
  if (!index) return send(res, 404, '还没有打包：先在 app 里跑 npm run build')
  return sendBuffer(index, res, 'index.html')
}

function sendBuffer(buf, res, rel) {
  const ext = path.extname(rel).toLowerCase()
  const isAsset = rel.startsWith('assets/')
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Content-Length': buf.length,
    'Accept-Ranges': 'none',
  })
  res.end(buf)
}

function serveStatic(req, res, url) {
  const M = embeddedFiles()
  if (M) return serveEmbedded(req, res, url, M)
  let rel = decodeURIComponent(url.pathname)
  if (rel.endsWith('/')) rel += 'index.html'
  const file = path.resolve(STATIC_DIR, '.' + rel)
  if (!file.startsWith(STATIC_DIR)) return send(res, 403, 'forbidden')

  fs.stat(file, (err, st) => {
    if (!err && st.isFile()) return sendFile(file, res)
    if (err && path.extname(file)) return send(res, 404, 'not found')
    // 前端是单页，其他路径都给 index.html
    const index = path.join(STATIC_DIR, 'index.html')
    fs.stat(index, (e2) => {
      if (e2) return send(res, 404, '还没有打包：先在 app 里跑 npm run build')
      sendFile(index, res)
    })
  })
}

function sendFile(file, res) {
  const ext = path.extname(file).toLowerCase()
  const isAsset = file.includes(`${path.sep}assets${path.sep}`)
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Accept-Ranges': 'none',
  })
  fs.createReadStream(file).pipe(res)
}

/* ── 启动 ───────────────────────────────────────────── */

const server = http.createServer(async (req, res) => {
  req0Protocol = String(req.headers['x-forwarded-proto'] || '')
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url)
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return send(res, 405, 'method not allowed')
    return serveStatic(req, res, url)
  } catch (e) {
    console.error('[error]', e)
    if (!res.headersSent) send(res, 500, { error: '服务器出错了' })
  }
})

/* ── 管理员账号：只由服务器主人用 --init-admin 建，注册接口产不出来 ── */

function promptLine(text, hide) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    if (hide) rl._writeToOutput = () => {}
    rl.question(text, (ans) => {
      rl.close()
      if (hide) process.stdout.write('\n')
      resolve(ans)
    })
  })
}

async function ensureAdmin(name) {
  let pass = ADMIN_PASS
  if (!pass) {
    if (!process.stdin.isTTY) {
      console.error('没给密码：加 --admin-pass 你的密码，或者直接在命令行里运行以便手动输入')
      process.exit(1)
    }
    process.stdout.write(`给管理员「${name}」设置密码：`)
    pass = await promptLine('', true)
    process.stdout.write('再输一次：')
    const again = await promptLine('', true)
    if (pass !== again) {
      console.error('两次输入不一样，管理员没有改动')
      process.exit(1)
    }
  }
  if (pass.length < 4) {
    console.error('密码至少 4 位')
    process.exit(1)
  }
  const now = Date.now()
  let u = db.users.find((x) => x.name === name)
  if (u) {
    u.hash = hashPassword(pass)
    u.role = 'admin'
    u.disabled = false
    u.updatedAt = now
  } else {
    u = {
      id: newId(),
      name,
      role: 'admin',
      hash: hashPassword(pass),
      disabled: false,
      createdAt: now,
      updatedAt: now,
      progress: null,
      progressAt: 0,
    }
    db.users.push(u)
  }
  saveDb()
  console.log(`管理员账号已就位：「${name}」。全系统只有这一个管理员，注册只能得到普通账号。`)
}

/** 设了 --init-admin 就先建管理员再开监听；不用顶层 await，桌面版要打成 cjs */
const boot = () => {
  if (!INIT_ADMIN) return startListening()
  ensureAdmin(INIT_ADMIN)
    .then(startListening)
    .catch((e) => {
      console.error('[管理员设置失败]', e?.message || e)
      process.exit(1)
    })
}

let listenPort = PORT

/** 局域网地址：手机连同一个 Wi-Fi 时用这几个（虚拟网卡排在后面，不刷屏） */
function lanAddresses() {
  const real = []
  const virtual = []
  const isVirtual = /VMware|VirtualBox|vEthernet|Hyper-V|TAP|Tailscale|ZeroTier|Loopback/i
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family !== 'IPv4' || n.internal) continue
      const hit = { name, address: n.address }
      if (isVirtual.test(name)) virtual.push(hit)
      else real.push(hit)
    }
  }
  return real.length > 0 ? real : virtual
}

function onReady() {
  console.log(`珞地星启服务器已启动：http://127.0.0.1:${listenPort}`)
  if (HOST === '0.0.0.0') {
    for (const { name, address } of lanAddresses()) {
      console.log(`  手机连同一个 Wi-Fi，打开：http://${address}:${listenPort}（${name}）`)
    }
  }
  console.log(embeddedFiles() ? '  网页目录：已打包在本程序里' : `  网页目录：${STATIC_DIR}`)
  console.log(`  数据目录：${DATA_DIR}`)
  const admins = db.users.filter((u) => u.role === 'admin').map((u) => u.name)
  if (admins.length) {
    console.log(`  已有账号 ${db.users.length} 个，管理员：${admins.join('、')}`)
  } else {
    console.log(`  已有账号 ${db.users.length} 个；还没有管理员账号`)
    console.log(
      DESKTOP
        ? '  本机版不用管理员：账号与进度都在这一台电脑上'
        : '  要设管理员：先停掉服务器，再运行 node server/server.mjs --init-admin 你的名字'
    )
  }

  // 双击启动脚本 / exe 时顺手把浏览器打开
  if (AUTO_OPEN) {
    const url = `http://127.0.0.1:${listenPort}`
    const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open'
    const argv = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
    spawn(cmd, argv, { detached: true, stdio: 'ignore' }).unref()
  }
}

function startListening() {
  server.once('error', (e) => {
    if (FIND_PORT && e.code === 'EADDRINUSE' && listenPort < PORT + 30) {
      listenPort++
      startListening()
      return
    }
    console.error(`[启动失败] ${e.message}`)
    process.exit(1)
  })
  server.listen(listenPort, HOST, onReady)
}

boot()
