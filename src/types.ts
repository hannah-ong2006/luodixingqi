/** 全局数据模型 */

export type Gender = 'male' | 'female'

export type MajorId = 'geophysics' | 'radio' | 'hongyi'

export interface Major {
  id: MajorId
  name: string
  short: string
  /** 学院官方口径的说明，来自学院官网 / 培养方案 */
  desc: string
  /** 培养方案里的关键信息（学分结构等） */
  facts: string[]
}

/** 玩家身份 */
export interface Identity {
  name: string
  gender: Gender
  major: MajorId
  /** 入学年级，如 2026 */
  grade: number
  /** 政治面貌 */
  political: '群众' | '共青团员' | '中共预备党员' | '中共党员'
  /** 生源地（省市） */
  hometown: string
}

/** 角色成长数值 */
export interface Stats {
  /** 学业 */
  study: number
  /** 生活适应 */
  life: number
  /** 社交 / 人脉 */
  social: number
  /** 视野 / 信息 */
  vision: number
  /** 身心 / 韧性 */
  spirit: number
}

export const EMPTY_STATS: Stats = { study: 0, life: 0, social: 0, vision: 0, spirit: 0 }

export const STAT_LABELS: Record<keyof Stats, string> = {
  study: '学业',
  life: '生活',
  social: '社交',
  vision: '视野',
  spirit: '身心',
}

/** 一条对话 */
export interface Line {
  /** 说话人；空字符串表示旁白 */
  who: string
  text: string
  /** 该句由 AI 生成（用于 UI 标注） */
  ai?: boolean
  /** 换背景 */
  bg?: string
  /** 是否展示"继续"手指 */
  fx?: 'shake' | 'sparkle'
}

export interface Effect {
  stats?: Partial<Stats>
  /** 解锁/记录的信息卡片 id */
  codex?: string[]
  /** 标记已完成的事情 */
  flags?: string[]
}

export interface Choice {
  id: string
  text: string
  /** 选完后说的一句话（可选） */
  reply?: string
  effect?: Effect
  /** 跳到哪个场景；为空表示留在本场景看后续行 */
  next?: string
  /** 提示：这个选择对应现实中的什么 */
  hint?: string
}

/** 场景 = 一个时间节点里的一个片段 */
export interface Scene {
  id: string
  /** 所属章节（时间节点） */
  chapter: string
  title: string
  /** 地点名 */
  place: string
  /** 背景图 key（public/img 下的文件名，不含后缀） */
  bg: string
  /** 时段色调（用 CSS 滤镜模拟，等新图到位后替换为真实场景图） */
  tone?: 'dawn' | 'day' | 'dusk' | 'night' | 'rain'
  /** 出场人物 */
  cast?: string[]
  lines: Line[]
  choices?: Choice[]
  /** 无 choices 时的下一步 */
  next?: string
  /** 该场景里要展现的"珞珈直达"入口 id */
  links?: string[]
  effect?: Effect
}

/** 章节 = 时间节点 */
export interface Chapter {
  id: string
  /** 阶段：衔接期 / 大一上 / 大一下 ... */
  phase: string
  title: string
  /** 真实日期 */
  date: string
  /** 一句话简介 */
  summary: string
  /** 该章节包含的场景 id，第一个是入口 */
  scenes: string[]
  /** 对应的时间轴刻度，用于排序 */
  order: number
}

/** 信息卡（信息库里的知识条目） */
export interface CodexEntry {
  id: string
  title: string
  category: '学业' | '生活' | '党团' | '奖助' | '未来'
  body: string[]
  source?: string
  /** 相关链接 */
  links?: string[]
}

/** 珞珈直达的一个入口 */
export interface PortalLink {
  id: string
  title: string
  /** 归属分类 */
  group: '教务学习' | '创新创业' | '生活服务' | '党团组织' | '就业深造' | '学院学校'
  url: string
  desc: string
  /** 前置条件 / 提醒 */
  tip?: string
  /** 是否需要登录 */
  needLogin: boolean
  /** 核验状态：verified = 我实测过；unverified = 待你补充准确地址 */
  status: 'verified' | 'unverified'
}

/** 未来规划路线 */
export interface Pathway {
  id: string
  name: string
  icon: string
  /** 一句话定位 */
  tagline: string
  /** 关键门槛 */
  gates: string[]
  /** 分阶段：大一 ~ 大四 */
  stages: { year: string; ability: string; action: string }[]
  /** 典型去向 */
  destinations: string[]
  /** 相关入口 id */
  links: string[]
  /** 资料来源 */
  source: string
}

/** 就业方向：一个具体岗位 */
export interface Career {
  id: string
  title: string
  /** 专业学科能力 */
  academic: string
  /** 业务技能要求 */
  skill: string
  /** 综合素质能力 */
  soft: string
  /** 典型行业 */
  industries: string
}

/* ── 支线（新结构） ───────────────────────────────────── */

export type TrackId =
  | 'study'
  | 'life'
  | 'club'
  | 'work'
  | 'contest'
  | 'research'
  | 'party'

export type PathId =
  | 'baoyan'
  | 'kaoyan'
  | 'employ'
  | 'public'
  | 'abroad'
  | 'unsure'

/** 从站点里点去别的页面前，记下回来时要落回哪一站、哪个界面 */
export interface RouteReturn {
  trackId: TrackId
  /** 第几站（steps 的下标） */
  stepIndex: number
  /** 离开时的界面：章节卡 / 台词 / 岔路 / 清单 */
  mode: 'card' | 'lines' | 'choice' | 'sheet'
  /** 第几句台词 */
  lineIdx: number
  /** 第几个岔路 */
  ci: number
}

/** 阶段（第一个问题） */
export interface Stage {
  id: string
  name: string
  /** 这个阶段之前的事都算过去了，可以跳过 */
  phase: number
}

/** 支线里的一步 */
export interface TrackStep {
  id: string
  /** 第几步的标题，动宾结构，别写成标题党 */
  title: string
  /** 什么时候做 */
  when: string
  /** 属于哪个阶段（用来判断老生跳过） */
  phase: number
  /** 怎么做：具体动作，一条一件事 */
  actions: string[]
  /** 要提前准备的东西 */
  need?: string[]
  /** 去哪办（珞珈直达的 id） */
  links?: string[]
  /** 这一步要用的资料（资料库 ResFile 的 id） */
  files?: string[]
  /** 常见的坑 */
  pitfall?: string
  /** 这一步的内容还缺官方材料 */
  pending?: boolean
  /** 地点（显示在路线图节点和场景顶栏） */
  place?: string
  /** 这一步专用的背景图；不填就用支线封面 */
  bg?: string
  /** 第一人称的几句话，进入节点时一句一句出 */
  lines?: string[]
  /** 这一步可以直接跳去的页面（信息中心之类），值为 View id */
  open?: {
    view: string
    label: string
    /** 资料库要落在哪个标签：info / files / path */
    tab?: string
    /** 资料库「文件与模板」里的分类，如「复习资料」 */
    resCat?: string
  }
}

/** 课表里的一节课 */
export interface Lesson {
  id: string
  name: string
  /** 1 周一 … 7 周日；0 表示没识别出星期 */
  day: number
  /** 第几节开始/结束（1 起）；0 表示没识别出节次 */
  start: number
  end: number
  place: string
  /** 第几周开始 / 结束（1 起）；不填表示全学期 */
  weekStart?: number
  weekEnd?: number
}

/** 决策点：一个选择 + 每个选项的后果 */
export interface TrackOption {
  id: string
  text: string
  /** 选了之后会怎样，写清楚代价 */
  result: string
}

export interface TrackDecision {
  id: string
  /** 挂在哪一步后面 */
  stepId: string
  question: string
  options: TrackOption[]
  /** 一句话提示，可选 */
  tip?: string
}

/** 时间参考里的一条：什么时候、要留意什么 */
export interface TrackTimelineItem {
  /** 日期写法随学年变，只写「9 月 21 日 18:00」这种 */
  when: string
  /** 事项 */
  title: string
  /** 补充说明，一句话 */
  note?: string
  /** 归在哪一类，页面上显示成小标签 */
  kind: '竞赛' | '评优'
}

/** 支线 */
export interface Track {
  id: TrackId
  name: string
  /** 封面图（public/img 下的文件名，不含后缀） */
  cover: string
  kind: 'main' | 'side'
  tagline: string
  /** 哪几条未来规划会推荐它 */
  fit: PathId[]
  intro: string
  steps: TrackStep[]
  decisions: TrackDecision[]
  /** 内容出处 */
  source?: string
  /** 一年里的时间参考（目前只有竞赛支线有） */
  timeline?: TrackTimelineItem[]
  /** 时间参考底下的说明，比如哪段缺 */
  timelineNote?: string
}

/** 信箱里的一条留言 */
export const NOTE_KINDS = ['想要的功能', '用起来有问题', '内容有错'] as const
export type NoteKind = (typeof NOTE_KINDS)[number]

export interface NoteItem {
  id: string
  kind: NoteKind
  text: string
  /** 联系方式，可不填 */
  contact?: string
  /** 寄信人：本机哪份档案写的，管理员收信时看这个 */
  from?: string
  fromId?: string
  createdAt: number
  /** 有没有送到接收地址 */
  sent: boolean
  /** 上一次发送失败的原因 */
  error?: string
}

/** 生活清单的四类 */
export const LIFE_CATS = ['想做的事', '想玩的', '想去的地方', '喜欢的餐厅'] as const
export type LifeCat = (typeof LIFE_CATS)[number]

/** 自己写进生活清单的一件事 */
export interface LifeItem {
  id: string
  cat: LifeCat
  text: string
  done: boolean
  addedAt: number
}

/* ── 成长经历（记录、荣誉、活动、成绩） ───────────────── */

/** 成长经历里的栏目：C1—C5 对应综测的栏目，EXP 是另外记下的经历 */
export type RecCat = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'EXP'

/** 一张截图（证书、奖状、通知截图） */
export interface RecPhoto {
  id: string
  /** 原文件名，只用来显示 */
  name: string
}

/** 成长经历里的一条 */
export interface RecItem {
  id: string
  /** 对应哪条评分规则（data/records.ts 里的 id）；'exp' 开头的表示另外记下的经历 */
  rule: string
  /** 写给人看的名称，比如「武汉大学甲等奖学金」 */
  title: string
  /** 获得年度，如 2026 */
  year: number
  /** 规则里的级别（rows 下标） */
  row?: number
  /** 规则里的等级（cols 下标） */
  col?: number
  /** 角色 / 作者次序（roles 下标） */
  role?: number
  /** 特殊折算（boosts 下标） */
  boost?: number
  /** 数量：篇、次、小时 */
  qty?: number
  /** 自己填的分（规则说不按表算的时候用，比如「按指导老师认定的工作量」） */
  manual?: number
  note?: string
  photos: RecPhoto[]
  createdAt: number
}

/** 一门课的成绩（算 F2 用） */
export interface RecCourse {
  id: string
  name: string
  credit: number
  score: number
  kind: '必修' | '选修' | '辅修'
  /** 来自培养方案的课程 id；手填的课没有这一项 */
  crId?: string
}

/** 基本素质里的减分记录 */
export interface RecDeduct {
  id: string
  /** 对应 data/records.ts 里 DEDUCT_RULES 的 id */
  item: string
  times: number
}

/** 存档 */
export interface SaveSlot {
  id: string
  name: string
  savedAt: number
  identity: Identity
  stage?: string
  path?: PathId
  stats: Stats
  /** 已完成的步骤 id */
  doneSteps: string[]
  /** 决策点记录 */
  decisions: Record<string, string>
  /** 已解锁信息 */
  codex: string[]
  /** 已修/已排的培养方案课程 */
  taken?: string[]
  /** 课表 */
  timetable?: Lesson[]
  /** 成长经历 */
  records?: RecItem[]
  /** 课程成绩 */
  courses?: RecCourse[]
  /** 基本素质减分 */
  deducts?: RecDeduct[]
  /** 游玩时长（秒） */
  playtime: number
}
