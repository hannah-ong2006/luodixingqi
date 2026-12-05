import { CODEX } from '../data/scenes'
import { PORTAL_LINKS } from '../data/links'
import { PATHWAYS } from '../data/paths'

/**
 * AI 陪伴模块
 *
 * 三级回退：
 *   1. 本地大模型（LM Studio，OpenAI 兼容接口，默认 http://localhost:1234/v1）
 *   2. 学校大模型平台（可配置 baseUrl / model / apiKey，只存在本机浏览器，不进代码库）
 *   3. 预设回复（关键词检索本地知识库，永远可用）
 *
 * 设计原则：没有模型也要能用。预设回复不是"兜底的废话"，而是从
 * 信息库/入口目录/规划数据里检索出来的真答案。
 */

export type Provider = 'lmstudio' | 'platform' | 'preset'

export interface AIConfig {
  provider: Provider
  baseUrl: string
  model: string
  apiKey: string
  temperature: number
}

const CFG_KEY = 'ljsq-ai-cfg-v1'

export const DEFAULT_CONFIG: AIConfig = {
  provider: 'lmstudio',
  baseUrl: 'http://localhost:1234/v1',
  model: 'qwen/qwen3.5-9b',
  apiKey: '',
  temperature: 0.6,
}

export function loadConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(CFG_KEY)
    if (!raw) return { ...DEFAULT_CONFIG }
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<AIConfig>) }
  } catch {
    return { ...DEFAULT_CONFIG }
  }
}

export function saveConfig(c: AIConfig) {
  localStorage.setItem(CFG_KEY, JSON.stringify(c))
}

export interface Msg {
  role: 'system' | 'user' | 'assistant'
  content: string
}

const SYSTEM_PROMPT = `你是「珞地星启」的吉祥物助手：一颗绿蓝各半的地球，头顶一朵云。
你回答武汉大学地球与空间科学技术学院新生提出的问题。

回答规则：
- 只依据下面的事实和用户给出的资料；没有资料的内容写「待补充」，不推测
- 不寒暄，不用「首先、其次、总之」，不用比喻、排比和感叹句
- 三段以内：先给结论，再给做法或办理地址
- 涉及操作时写明在哪个系统、哪个页面办理
- 不评价学生，不施加时间压力，不替学生做选择

已知事实（只依据这些）：
- 学院在文理学部于刚宋晓楼，学工办 B505
- 2026 级新生 8 月 31 日报到，9 月 1 日到 20 日军训，9 月 21 日开始上课
- 毕业总学分 150 = 公共基础 84 + 专业教育 60 + 跨学院课程 6（原文「至少选修 6 学分」）；实践教学 36.5、选修课程 39.5 是占比统计口径，不算在 150 之外
- 素质综合测评 F = F1×10% + F2×75% + F3×15%
- 推免综合成绩 = 课程成绩（满分 90）+ 学术活动加分（满分 10），综合素质测评是资格门槛
- 智慧珞珈不能被嵌入别的网页，只能新标签打开`

/** ── 预设回复：本地检索 ───────────────────────────── */

interface Fact {
  keys: string[]
  answer: string
}

const FACTS: Fact[] = [
  {
    keys: ['军训', '军', '晒', '教官'],
    answer:
      '军训为 9 月 1 日至 20 日，9 月 21 日开始上课。报到期间办理校园卡、校园网与团组织关系转接三项手续。',
  },
  {
    keys: ['选课', '通识', '抢课', '课表'],
    answer:
      '大一上不参加前两轮选课，只参加第三轮，有余量即可选上。第一学期多数课程由教学秘书导入课表，开学两周内可自行调整；通识必修 12 学分需本人配齐。',
  },
  {
    keys: ['宿舍', '寝室', '住', '床'],
    answer: '宿舍在报到当天领取钥匙时确定，楼栋与房间以学院分配为准。热水、空调、门禁问题向宿管询问或按报修流程处理。',
  },
  {
    keys: ['食堂', '吃', '饭'],
    answer: '文理学部有梅园、桂园等食堂，校园卡充值后刷卡消费。',
  },
  {
    keys: ['推免', '保研', '免试'],
    answer:
      '推免综合成绩 = 课程成绩（90 分）+ 学术活动加分（10 分）。综合素质测评满分 100 分为资格门槛：总分低于 60 分或单项低于该项满分 60% 不具备资格。',
  },
  {
    keys: ['综测', '综合测评', '奖学金', '评奖'],
    answer:
      '综测 F = F1×10% + F2×75% + F3×15%。F1 德育五项各 20 分，F2 是必修课加权成绩为主，F3 是体育美育劳育，竞赛、论文、志愿时长都算在里面。评奖学金看这个。',
  },
  {
    keys: ['入党', '申请书', '党员'],
    answer:
      '流程：递交入党申请书 → 团支部推优（汇报与投票）→ 入党积极分子（参加党校培训）→ 培养考察满一年、答辩通过 → 发展对象（参加党校培训）→ 预备党员 → 预备期满转正。各环节均有时间下限。',
  },
  {
    keys: ['团', '团组织', '智慧团建', '转接'],
    answer:
      '团组织关系转接在智慧团建办理，接收组织填写「武汉大学地球与空间科学技术学院团委」，开学两周内完成。',
  },
  {
    keys: ['大创', '创新创业', '科研', '进组'],
    answer:
      '大创通过智慧珞珈本科教务「大创 → 我的项目」申报，结题验收达到良好及以上才计入推免学术活动加分。',
  },
  {
    keys: ['竞赛', '比赛', '数模', '电赛'],
    answer:
      '推免加分只认定学院《推免研究生学术活动加分学科竞赛级别列表》中的Ⅰ类、Ⅱ类竞赛。Ⅰ类五项：中国国际大学生创新大赛、两项挑战杯、全国大学生数学建模竞赛、全国大学生电子设计竞赛。Ⅰ类国家级一等奖及以上、排名前五记满 10 分。',
  },
  {
    keys: ['出国', '留学', '雅思', '托福', '交换'],
    answer:
      'GPA 与语言成绩是主要门槛，具体分数线由目标院校决定。国际交流部官网发布交换项目通知；语言考试可在大二开始准备。',
  },
  {
    keys: ['考研'],
    answer:
      '初试在大四上进行。需提前确定目标院校与专业，核对数学、英语的考试科目（数一或数二、英一或英二）与专业课真题。',
  },
  {
    keys: ['就业', '工作', '实习', '简历'],
    answer:
      '实习一般从大二暑假开始。学院主要就业方向：天线设计、射频微波、无线通信算法、空间探测载荷、电子测试。秋季招聘在大四上，9 月至 11 月。',
  },
  {
    keys: ['选调', '公务员', '公职', '考公'],
    answer:
      '定向选调由各省分别发布公告，报考条件与时间不同，需按目标省份逐一查看。面试评价中计入学生工作、志愿服务与基层实践经历。',
  },
  {
    keys: ['学院', '在哪', '办公', '辅导员', 'B505', '于刚'],
    answer:
      '学院位于文理学部于刚宋晓楼，学工办在 B505，本科生辅导员与教学管理在此办公。',
  },
  {
    keys: ['智慧珞珈', '登录', '打不开', '进不去'],
    answer:
      '智慧珞珈不能被嵌进别的网页，只能新标签打开。第一次点会跳统一身份认证，登录一次浏览器就记住了。',
  },
  {
    keys: ['学分', '毕业', '培养方案'],
    answer:
      '毕业要 150 学分：公共基础 84 + 专业教育 60 + 跨学院课程 6（原文「至少选修 6 学分」）。大一把培养方案里的课按学期整理成一张表，四年都用得上。',
  },
  {
    keys: ['校历', '放假', '开学', '寒假', '考试周'],
    answer:
      '第一学期 9 月 6 日到次年 1 月 16 日，复习考试 1 月 3 日到 16 日，寒假 1 月 17 日到 2 月 20 日。第二学期 2 月 21 日报到。',
  },
]

function pickPreset(q: string): string {
  const hit = FACTS.map((f) => ({
    f,
    score: f.keys.reduce((n, k) => (q.includes(k) ? n + k.length : n), 0),
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)[0]

  if (hit) return hit.f.answer

  // 检索信息库
  const codexHit = CODEX.find((c) => q.includes(c.title.slice(0, 3)))
  if (codexHit) return codexHit.body.slice(0, 2).join('\n')

  // 检索入口
  const linkHit = PORTAL_LINKS.find((l) => q.includes(l.title) || l.title.includes(q))
  if (linkHit) return `${linkHit.title}：${linkHit.desc}\n入口收录在「珞珈直达」。`

  const pathHit = PATHWAYS.find((p) => q.includes(p.name))
  if (pathHit) return `${pathHit.name}：${pathHit.tagline}\n关键门槛：${pathHit.gates[0]}`

  return '这部分我还没有资料，标为「待补充」。可在「资料中心」查找，或向辅导员确认，学工办 B505。'
}

/** ── 调用 ─────────────────────────────────────────── */

export async function askAI(history: Msg[], cfg: AIConfig): Promise<{ text: string; via: Provider }> {
  const lastUser = [...history].reverse().find((m) => m.role === 'user')?.content ?? ''

  if (cfg.provider === 'preset') {
    return { text: pickPreset(lastUser), via: 'preset' }
  }

  const base = cfg.baseUrl.replace(/\/+$/, '')
  const body = {
    model: cfg.model,
    temperature: cfg.temperature,
    messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...history],
    stream: false,
  }

  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 45000)
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const text: string | undefined = data?.choices?.[0]?.message?.content
    if (!text) throw new Error('empty')
    return { text: text.trim(), via: cfg.provider }
  } catch {
    // 本地模型没开 / 平台不通 → 退回预设
    return { text: pickPreset(lastUser), via: 'preset' }
  }
}

export const PROVIDER_LABEL: Record<Provider, string> = {
  lmstudio: '本地 LM Studio',
  platform: '学校大模型平台',
  preset: '内置知识库',
}
