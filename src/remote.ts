/**
 * 服务器接口。
 *
 * 页面是从我们自己的服务器打开时（同源 /api 通），账号、进度、留言都放服务器，
 * 学生在哪台电脑登录都能接着用。
 * 直接打开打包好的网页（没有服务器）时，这里探测失败，程序退回纯本地模式，
 * 功能一样，只是数据只在当前这台浏览器里。
 *
 * 地址不写死：永远用同源的 /api，服务器放在哪都由它自己带出去。
 */
import type { NoteItem, NoteKind } from './types'
import type { ProfileData, Role } from './profiles'

export interface RemoteUser {
  id: string
  name: string
  role: Role
  disabled?: boolean
}

export interface RemoteAccount {
  id: string
  name: string
  role: Role
  disabled: boolean
  createdAt: number
  updatedAt: number
  progressAt: number
  done: number
  hasIdentity: boolean
}

interface RawNote {
  id: string
  kind: string
  text: string
  contact?: string
  from?: string
  fromId?: string
  createdAt: number
}

const API = '/api'

let on = false
let adminYet = false
let desktopApp = false

/** 这次打开网页有没有连上服务器 */
export const remoteOn = () => on
/** 服务器上是不是已经有管理员了 */
export const remoteHasAdmin = () => adminYet
/** 连上的是不是桌面版自带的服务（数据只在这台电脑上） */
export const remoteIsDesktop = () => desktopApp

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API + path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...init,
    headers: init.body
      ? { 'Content-Type': 'application/json', ...(init.headers || {}) }
      : init.headers,
  })
  const text = await res.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = { error: text }
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error
    throw new Error(msg || `服务器出错（${res.status}）`)
  }
  return body as T
}

/** 探测有没有后端。顺便记下服务器上有没有管理员 */
export async function detectRemote(): Promise<boolean> {
  try {
    const res = await fetch(`${API}/health`, { credentials: 'same-origin', cache: 'no-store' })
    if (!res.ok) {
      on = false
      return false
    }
    const j = (await res.json()) as { ok?: boolean; hasAdmin?: boolean; desktop?: boolean }
    adminYet = !!j?.hasAdmin
    desktopApp = !!j?.desktop
    on = !!j?.ok
  } catch {
    on = false
  }
  return on
}

async function enter(u: RemoteUser): Promise<ProfileData | null> {
  on = true
  try {
    const { progress } = await call<{ progress: ProfileData | null }>('/progress')
    return progress ?? null
  } catch {
    return null
  }
}

export const remoteApi = {
  async me(): Promise<{ user: RemoteUser; data: ProfileData | null } | null> {
    try {
      const { user } = await call<{ user: RemoteUser }>('/me')
      return { user, data: await enter(user) }
    } catch {
      return null
    }
  },

  async login(name: string, pass: string) {
    const { user } = await call<{ user: RemoteUser }>('/login', {
      method: 'POST',
      body: JSON.stringify({ name, pass }),
    })
    return { user, data: await enter(user) }
  },

  async register(name: string, pass: string) {
    const { user } = await call<{ user: RemoteUser }>('/register', {
      method: 'POST',
      body: JSON.stringify({ name, pass }),
    })
    return { user, data: await enter(user) }
  },

  async logout() {
    try {
      await call('/logout', { method: 'POST' })
    } catch {
      /* 断网也当退出了 */
    }
    on = false
  },

  async changePassword(oldPass: string, newPass: string) {
    await call('/password', {
      method: 'POST',
      body: JSON.stringify({ old: oldPass, new: newPass }),
    })
  },

  /** 自动存进度：失败了不打扰学生，下次改动会再存一遍 */
  async saveProgress(data: ProfileData) {
    await call('/progress', { method: 'PUT', body: JSON.stringify({ progress: data }) })
  },

  /** 关页面时补一脚，尽量别丢最后一下改动 */
  flushProgress(data: ProfileData) {
    try {
      fetch(`${API}/progress`, {
        method: 'PUT',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: data }),
      }).catch(() => {})
    } catch {
      /* 页面已经在关了，发不出去就算了 */
    }
  },

  async sendNote(kind: NoteKind, text: string, contact: string) {
    const { note } = await call<{ note: RawNote }>('/notes', {
      method: 'POST',
      body: JSON.stringify({ kind, text, contact }),
    })
    return toNote(note)
  },

  async myNotes(): Promise<NoteItem[]> {
    const { notes } = await call<{ notes: RawNote[] }>('/notes/mine')
    return notes.map(toNote)
  },

  async allNotes(): Promise<NoteItem[]> {
    const { notes } = await call<{ notes: RawNote[] }>('/notes')
    return notes.map(toNote)
  },

  async deleteNote(id: string) {
    await call(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },

  async accounts(): Promise<RemoteAccount[]> {
    const { users } = await call<{ users: RemoteAccount[] }>('/admin/users')
    return users
  },

  async setUserPassword(id: string, pass: string) {
    await call(`/admin/users/${encodeURIComponent(id)}/password`, {
      method: 'POST',
      body: JSON.stringify({ pass }),
    })
  },

  async setUserRole(id: string, role: Role) {
    await call(`/admin/users/${encodeURIComponent(id)}/role`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    })
  },

  async setUserDisabled(id: string, disabled: boolean) {
    await call(`/admin/users/${encodeURIComponent(id)}/disabled`, {
      method: 'POST',
      body: JSON.stringify({ disabled }),
    })
  },

  async deleteUser(id: string) {
    await call(`/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}

function toNote(n: RawNote): NoteItem {
  return {
    id: n.id,
    kind: (n.kind || '用起来有问题') as NoteKind,
    text: n.text,
    contact: n.contact || undefined,
    from: n.from || undefined,
    fromId: n.fromId || undefined,
    createdAt: n.createdAt || Date.now(),
    sent: true,
  }
}
