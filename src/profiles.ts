/**
 * 本机多档案：每份档案是一个自己的账号 + 密码 + 进度。
 * 只存在这台设备的浏览器里（localStorage），不上传任何地方。
 * 密码做的是「防止别人随手点开」这一层，不是真加密——本地文件谁都能看到。
 */
import type { Identity, Lesson, PathId, RecCourse, RecDeduct, RecItem } from './types'

const KEY = 'ljsq-profiles-v1'

export interface ProfileData {
  identity: Identity | null
  stage: string | null
  path: PathId | null
  doneSteps: string[]
  decisions: Record<string, string>
  codex: string[]
  taken: string[]
  timetable: Lesson[]
  /** 成长经历：做过的事、拿过的奖、活动 */
  records?: RecItem[]
  /** 综测算 F2 的课程成绩 */
  courses?: RecCourse[]
  /** 综测算 F1 的减分记录 */
  deducts?: RecDeduct[]
  startedAt: number
}

export type Role = 'admin' | 'user'

export interface Profile {
  id: string
  name: string
  /** 口令的散列，不存明文 */
  hash: string
  /** 管理员能收信、管别的账号；普通账号只能寄信 */
  role: Role
  createdAt: number
  updatedAt: number
  data: ProfileData
}

/**
 * 管理员不是内置账号：本机第一个建好的账号就是管理员，之后建的账号都是普通账号。
 * 密码一律由使用者自己设，代码里没有任何默认口令，也没有能白进的后门。
 */
export const ADMIN_LABEL = '管理员'

/** 很小的散列，够本地校验用 */
export function hashPass(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

export function readProfiles(): Profile[] {
  let list: Profile[] = []
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Profile[]
      if (Array.isArray(parsed)) list = parsed
    }
  } catch {
    list = []
  }
  // 本机的账号一律是普通账号：管理员只在服务器那边有一个。
  // 以前在这台电脑上建过的管理员，读到的时候改回普通账号。
  let dirty = false
  const normalized = list.map((p) => {
    if (p.role === 'user') return p
    dirty = true
    return { ...p, role: 'user' as Role }
  })
  if (dirty) writeProfiles(normalized)
  return normalized
}

export function writeProfiles(list: Profile[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* 存不下就算了，不影响这一局 */
  }
}

export function newProfile(name: string, pass: string, role: Role = 'user'): Profile {
  const now = Date.now()
  return {
    id: `u-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || '新生',
    hash: hashPass(pass),
    role,
    createdAt: now,
    updatedAt: now,
    data: {
      identity: null,
      stage: null,
      path: null,
      doneSteps: [],
      decisions: {},
      codex: [],
      taken: [],
      timetable: [],
      records: [],
      courses: [],
      deducts: [],
      startedAt: now,
    },
  }
}

/** 把当前进度写回某份档案 */
export function saveToProfile(id: string, data: ProfileData) {
  const list = readProfiles()
  const i = list.findIndex((p) => p.id === id)
  if (i < 0) return
  // 账号名建好就不动：登录要用它，跟着角色名一起变会让人登不进来
  list[i] = { ...list[i], data, updatedAt: Date.now() }
  writeProfiles(list)
}

/** 删账号。至少留一个管理员，不然没人能再管账号 */
export function removeProfile(id: string): boolean {
  const list = readProfiles()
  const target = list.find((p) => p.id === id)
  if (!target) return false
  if (target.role === 'admin' && list.filter((p) => p.role === 'admin').length <= 1) return false
  writeProfiles(list.filter((p) => p.id !== id))
  return true
}

/** 管理员改别人的密码 */
export function setProfilePass(id: string, pass: string) {
  const list = readProfiles()
  const i = list.findIndex((p) => p.id === id)
  if (i < 0) return
  list[i] = { ...list[i], hash: hashPass(pass), updatedAt: Date.now() }
  writeProfiles(list)
}

/** 档案完成度：走完的站 / 全部站 */
export function progressText(stepCount: number, done: number) {
  return `${done} / ${stepCount} 站`
}
