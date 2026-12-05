import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Identity,
  Lesson,
  LifeCat,
  LifeItem,
  NoteItem,
  NoteKind,
  PathId,
  RecCourse,
  RecDeduct,
  RecItem,
  RouteReturn,
  SaveSlot,
  Stats,
  TrackId,
} from './types'
import { EMPTY_STATS } from './types'
import type { Profile, ProfileData, Role } from './profiles'
import type { RemoteUser } from './remote'

export type View =
  | 'boot'
  | 'setup'
  | 'hub'
  | 'track'
  | 'portal'
  | 'pathway'
  | 'codex'
  | 'plan'
  | 'saves'
  | 'lifebook'
  | 'inbox'
  | 'records'

const SAVE_KEY = 'ljsq-saves-v1'

export type CodexTab = 'info' | 'files' | 'path'

interface GameState {
  view: View
  identity: Identity | null
  /** 第一个问题：当前阶段 id */
  stage: string | null
  /** 第二个问题：未来想走哪条路 */
  path: PathId | null
  /** 已完成的步骤 id */
  doneSteps: string[]
  /** 决策点：decisionId -> optionId */
  decisions: Record<string, string>
  /** 读过的信息库条目 */
  codex: string[]
  /** 已经修过/排上的培养方案课程 id */
  taken: string[]
  /** 自己导进来的课表 */
  timetable: Lesson[]
  /** 当前打开的支线 */
  trackId: TrackId | null
  /** 自己挑出来放在主界面的支线；空表示按未来方向推荐 */
  pinned: TrackId[]
  /** 自己的生活清单 */
  life: LifeItem[]
  /** 成长经历：做过的事、拿过的奖、活动 */
  records: RecItem[]
  /** 综测算 F2 用的课程成绩 */
  courses: RecCourse[]
  /** 综测算 F1 用的减分记录 */
  deducts: RecDeduct[]
  /** 信箱里写过的留言 */
  notes: NoteItem[]
  /** 管理员设置的接收地址（后端接口），留空则只存在本机 */
  inboxUrl: string
  /** 资料库上次停在哪一页 */
  codexTab: CodexTab
  /** 文件与模板里上次选的分类 */
  resCat: string
  toast: string | null
  startedAt: number
  /** 当前用的是本机哪份档案 */
  profileId: string | null
  /** 当前账号的角色：管理员收信、管账号；普通账号只寄信 */
  role: Role
  /** 这次是不是连的服务器（服务器在，进度就存服务器） */
  remote: boolean
  /** 当前登录的账号名字，服务器模式下用来显示 */
  acct: { name: string; role: Role } | null
  /** 从站点里点去别的页面时，记下回来要落回哪一站、哪个界面；null 表示不是从站里出去的 */
  routeReturn: RouteReturn | null

  go: (v: View) => void
  /** 离开站点去别的页面前，记下当前位置 */
  stashRoute: (r: RouteReturn) => void
  /** 回到路线、落回原处之后清掉记录 */
  clearRoute: () => void
  loadProfile: (p: Profile) => void
  /** 服务器模式登录成功：账号 + 服务器上的进度 */
  loadRemote: (u: RemoteUser, data: ProfileData | null) => void
  /** 退出到封面，清掉当前账号 */
  signOut: () => void
  setProfileId: (id: string | null) => void
  startNew: () => void
  setStage: (id: string) => void
  setPath: (id: PathId) => void
  setIdentity: (i: Identity) => void
  openTrack: (id: TrackId) => void
  togglePin: (id: TrackId) => void
  addLife: (cat: LifeCat, text: string) => void
  addRecord: (item: RecItem) => void
  updateRecord: (id: string, patch: Partial<RecItem>) => void
  removeRecord: (id: string) => void
  addCourse: (c: RecCourse) => void
  updateCourse: (id: string, patch: Partial<RecCourse>) => void
  removeCourse: (id: string) => void
  setDeduct: (item: string, times: number) => void
  removeDeduct: (id: string) => void
  addNote: (kind: NoteKind, text: string, contact: string) => NoteItem
  markNote: (id: string, sent: boolean, error?: string) => void
  removeNote: (id: string) => void
  setInboxUrl: (u: string) => void
  toggleLife: (id: string) => void
  removeLife: (id: string) => void
  openCodex: (tab: CodexTab, resCat?: string) => void
  setCodexTab: (tab: CodexTab) => void
  setResCat: (c: string) => void
  toggleStep: (id: string) => void
  decide: (decisionId: string, optionId: string) => void
  clearDecisions: () => void
  readCodex: (id: string) => void
  toggleTaken: (id: string) => void
  setTimetable: (l: Lesson[]) => void
  addLesson: (l: Lesson) => void
  removeLesson: (id: string) => void
  say: (t: string) => void
  clearToast: () => void
  reset: () => void
  hydrateFrom: (s: SaveSlot) => void
  snapshot: (name: string) => SaveSlot
}

const FRESH = {
  view: 'setup' as View,
  identity: null,
  stage: null,
  path: null,
  doneSteps: [],
  decisions: {},
  codex: [],
  taken: [],
  timetable: [],
  trackId: null,
  pinned: [] as TrackId[],
  life: [] as LifeItem[],
  records: [] as RecItem[],
  courses: [] as RecCourse[],
  deducts: [] as RecDeduct[],
  notes: [] as NoteItem[],
  inboxUrl: '',
  codexTab: 'info' as CodexTab,
  resCat: '全部',
  toast: null,
  startedAt: 0,
  profileId: null,
  role: 'user' as Role,
  remote: false,
  acct: null,
  routeReturn: null,
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...FRESH,
      view: 'boot',
      startedAt: Date.now(),

      go: (v) => set({ view: v }),

      stashRoute: (r) => set({ routeReturn: r }),
      clearRoute: () => set({ routeReturn: null }),

      /** 打开某份档案：身份、进度、课表整套换过去 */
      loadProfile: (p) =>
        set({
          profileId: p.id,
          role: p.role ?? 'user',
          identity: p.data.identity,
          stage: p.data.stage,
          path: p.data.path,
          doneSteps: p.data.doneSteps ?? [],
          decisions: p.data.decisions ?? {},
          codex: p.data.codex ?? [],
          taken: p.data.taken ?? [],
          timetable: p.data.timetable ?? [],
          records: p.data.records ?? [],
          courses: p.data.courses ?? [],
          deducts: p.data.deducts ?? [],
          trackId: null,
          routeReturn: null,
          startedAt: p.data.startedAt || Date.now(),
          view: p.data.identity ? 'hub' : 'setup',
        }),

      loadRemote: (u, data) =>
        set({
          remote: true,
          acct: { name: u.name, role: u.role },
          profileId: u.id,
          role: u.role,
          identity: data?.identity ?? null,
          stage: data?.stage ?? null,
          path: data?.path ?? null,
          doneSteps: data?.doneSteps ?? [],
          decisions: data?.decisions ?? {},
          codex: data?.codex ?? [],
          taken: data?.taken ?? [],
          timetable: data?.timetable ?? [],
          records: data?.records ?? [],
          courses: data?.courses ?? [],
          deducts: data?.deducts ?? [],
          trackId: null,
          routeReturn: null,
          startedAt: data?.startedAt || Date.now(),
          view: u.role === 'admin' ? 'inbox' : data?.identity ? 'hub' : 'setup',
        }),

      /** 只清账号和进度；生活清单、收藏这些本机小东西留着 */
      signOut: () =>
        set({
          view: 'boot',
          remote: false,
          acct: null,
          profileId: null,
          role: 'user',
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
          trackId: null,
          routeReturn: null,
          startedAt: Date.now(),
        }),

      setProfileId: (id) => set({ profileId: id }),

      startNew: () =>
        set({
          ...FRESH,
          view: 'setup',
          doneSteps: [],
          decisions: {},
          codex: [],
          taken: [],
          timetable: [],
          records: [],
          courses: [],
          deducts: [],
          startedAt: Date.now(),
        }),

      setStage: (id) => set({ stage: id }),
      setPath: (id) => set({ path: id }),

      setIdentity: (i) => set({ identity: i, view: 'hub' }),

      // 从支线卡片直接进路线图：算是外部打开，不带着「回到原站」的记录
      openTrack: (id) => set({ trackId: id, view: 'track', routeReturn: null }),

      togglePin: (id) =>
        set((s) => ({
          pinned: s.pinned.includes(id)
            ? s.pinned.filter((x) => x !== id)
            : [...s.pinned, id],
        })),

      openCodex: (tab, resCat) =>
        set((s) => ({
          codexTab: tab,
          resCat: resCat ?? s.resCat,
          view: 'codex',
        })),

      addLife: (cat, text) =>
        set((s) => ({
          life: [
            ...s.life,
            {
              id: `life-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              cat,
              text: text.trim(),
              done: false,
              addedAt: Date.now(),
            },
          ],
        })),

      addRecord: (item) => set((s) => ({ records: [item, ...s.records] })),

      updateRecord: (id, patch) =>
        set((s) => ({
          records: s.records.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),

      removeRecord: (id) => set((s) => ({ records: s.records.filter((x) => x.id !== id) })),

      addCourse: (c) => set((s) => ({ courses: [...s.courses, c] })),

      updateCourse: (id, patch) =>
        set((s) => ({
          courses: s.courses.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),

      removeCourse: (id) => set((s) => ({ courses: s.courses.filter((x) => x.id !== id) })),

      /** 同一条减分项只留一行，改次数 */
      setDeduct: (item, times) =>
        set((s) => {
          const rest = s.deducts.filter((d) => d.item !== item)
          if (times <= 0) return { deducts: rest }
          const old = s.deducts.find((d) => d.item === item)
          return {
            deducts: [...rest, { id: old?.id ?? `d-${item}`, item, times }],
          }
        }),

      removeDeduct: (id) => set((s) => ({ deducts: s.deducts.filter((d) => d.id !== id) })),

      addNote: (kind, text, contact) => {
        const st = get()
        const item: NoteItem = {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind,
          text: text.trim(),
          contact: contact.trim() || undefined,
          from: st.identity?.name ?? '没建角色的账号',
          fromId: st.profileId ?? undefined,
          createdAt: Date.now(),
          sent: false,
        }
        set((s) => ({ notes: [item, ...s.notes] }))
        return item
      },

      markNote: (id, sent, error) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.id === id ? { ...n, sent, error } : n)),
        })),

      removeNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),

      setInboxUrl: (u) => set({ inboxUrl: u.trim() }),

      toggleLife: (id) =>
        set((s) => ({
          life: s.life.map((x) => (x.id === id ? { ...x, done: !x.done } : x)),
        })),

      removeLife: (id) => set((s) => ({ life: s.life.filter((x) => x.id !== id) })),

      setCodexTab: (tab) => set({ codexTab: tab }),
      setResCat: (c) => set({ resCat: c }),

      toggleStep: (id) =>
        set((s) => ({
          doneSteps: s.doneSteps.includes(id)
            ? s.doneSteps.filter((x) => x !== id)
            : [...s.doneSteps, id],
        })),

      decide: (decisionId, optionId) =>
        set((s) => ({ decisions: { ...s.decisions, [decisionId]: optionId } })),

      clearDecisions: () => set({ decisions: {} }),

      readCodex: (id) =>
        set((s) => ({
          codex: s.codex.includes(id) ? s.codex : [...s.codex, id],
        })),

      setTimetable: (l) => set({ timetable: l }),
      addLesson: (l) => set((s) => ({ timetable: [...s.timetable, l] })),
      removeLesson: (id) =>
        set((s) => ({ timetable: s.timetable.filter((x) => x.id !== id) })),

      toggleTaken: (id) =>
        set((s) => ({
          taken: s.taken.includes(id) ? s.taken.filter((x) => x !== id) : [...s.taken, id],
        })),

      say: (t) => set({ toast: t }),
      clearToast: () => set({ toast: null }),

      reset: () => set({ ...FRESH, view: 'boot' }),

      hydrateFrom: (s) =>
        set({
          identity: s.identity,
          stage: s.stage ?? null,
          path: s.path ?? null,
          doneSteps: s.doneSteps ?? [],
          decisions: s.decisions ?? {},
          codex: s.codex,
          taken: s.taken ?? [],
          timetable: s.timetable ?? [],
          records: (s as SaveSlot).records ?? [],
          courses: (s as SaveSlot).courses ?? [],
          deducts: (s as SaveSlot).deducts ?? [],
          trackId: null,
          routeReturn: null,
          view: 'hub',
        }),

      snapshot: (name) => {
        const s = get()
        return {
          id: `save-${Date.now()}`,
          name,
          savedAt: Date.now(),
          identity: s.identity ?? ({} as Identity),
          stage: s.stage ?? undefined,
          path: s.path ?? undefined,
          stats: { ...EMPTY_STATS } as Stats,
          doneSteps: s.doneSteps,
          decisions: s.decisions,
          codex: s.codex,
          taken: s.taken,
          timetable: s.timetable,
          records: s.records,
          courses: s.courses,
          deducts: s.deducts,
          playtime: Math.floor((Date.now() - s.startedAt) / 1000),
        }
      },
    }),
    {
      name: 'ljsq-run-v2',
      partialize: (s) => ({
        identity: s.identity,
        stage: s.stage,
        path: s.path,
        doneSteps: s.doneSteps,
        decisions: s.decisions,
        codex: s.codex,
        taken: s.taken,
        timetable: s.timetable,
        records: s.records,
        courses: s.courses,
        deducts: s.deducts,
        pinned: s.pinned,
        life: s.life,
        notes: s.notes,
        inboxUrl: s.inboxUrl,
        codexTab: s.codexTab,
        resCat: s.resCat,
        startedAt: s.startedAt,
        role: s.role,
      }),
    },
  ),
)

/* ── 存档槽（与当前进度分开存） ───────────────────── */

export function readSaves(): SaveSlot[] {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return []
    return JSON.parse(raw) as SaveSlot[]
  } catch {
    return []
  }
}

export function writeSaves(slots: SaveSlot[]) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(slots))
}
