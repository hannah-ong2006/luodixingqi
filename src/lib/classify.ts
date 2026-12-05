/**
 * 读截图 → 猜这是哪一类成长记录、算多少分。
 *
 * 原则：能确定的就填好，拿不准的写进 check 里让同学自己核对，
 * 绝不悄悄按高分算。
 */
import type { RecItem } from '../types'
import { RULE_MAP } from '../data/records'
import { scoreItem } from './zongce'

export interface Readout {
  /** 认出来的名称，认不出就是空串 */
  title: string
  ruleId: string
  row: number
  col: number
  boost?: number
  qty?: number
  manual?: number
  /** 判断依据，一句话一条 */
  why: string[]
  /** 没把握的地方，页面上要标出来 */
  check: string[]
  /** 按表算出的分（还没算栏目上限）；成长经历为 0 */
  score: number
  steps: string[]
  /** 名字都没认出来（活动照片、糊图） */
  blank: boolean
  /** 0—10，越大越像奖状，用来在多张图里挑一张 */
  signal: number
}

/* ── 常用词 ─────────────────────────────────── */

const AWARD =
  /(特等奖|一等奖|二等奖|三等奖|优秀奖|优胜奖|参与奖|入围奖|金奖|银奖|铜奖|冠军|亚军|季军|奖学金|荣誉称号|优秀|先进|标兵|十佳|模范|获评|荣获)/
const EVENT =
  /(竞赛|大赛|比赛|挑战杯|数学建模|电子设计|创新创业|科研|项目|论文|专利|著作|志愿|实践|交流|培训|考试|证书|课题|计划|活动|奖学金|表彰|表扬|发表)/
const VERB = /(荣获|获得|获评|被评为|授予|取得|通过|认定|颁发)/
const PERSON = /(同学|同志|兹证明|兹有|身份证|学号|性别|出生|特发此证|以资鼓励)/
const BOILER =
  /^(荣誉证书|获奖证书|荣誉证|证书|奖状|聘书|证明|特发此证|以资鼓励|此证|盖章|（盖章）|\(盖章\)|武汉大学|地球与空间科学技术学院|共青团|二〇|20\d\d|年\s*月\s*日|编号|No\.?)/i

const clean = (s: string) => s.replace(/[\s　]+/g, '')

interface LevelHit {
  row: number
  name: string
}

/** 国际 / 全国 / 省 / 校 / 院 —— 只看明确写了的级别词 */
function levelOf(title: string, all: string): LevelHit | null {
  const pick = (t: string): LevelHit | null => {
    if (/国际|世界|全球|亚洲|亚太/.test(t)) return { row: 0, name: '国际' }
    if (/全国|国家|中华|中国/.test(t)) return { row: 1, name: '全国' }
    if (/省级|省赛|湖北省/.test(t)) return { row: 2, name: '省级' }
    if (/院级|院赛|学院[^，。；]{0,12}?(?:竞赛|大赛|比赛|评选|表彰|优秀|先进|标兵|文明)/.test(t))
      return { row: 4, name: '院级' }
    if (/校级|校赛|全校|学校|武汉大学[^，。；]{0,16}?(?:竞赛|大赛|比赛|评选|表彰|优秀|先进|标兵|文明|奖学金|志愿者)/.test(t))
      return { row: 3, name: '校级' }
    return null
  }
  return pick(title) ?? (all && all !== title ? pick(all) : null)
}

/** 竞赛奖等 → cols 下标（c3 的四档） */
function gradeOf(t: string): { col: number; boost?: number; name: string } | null {
  if (/特等奖/.test(t)) return { col: 0, boost: 1, name: '特等奖' }
  if (/一等奖|金奖|冠军|第一名|第1名/.test(t)) return { col: 0, name: '一等奖' }
  if (/二等奖|银奖|亚军|第二名|第2名/.test(t)) return { col: 1, name: '二等奖' }
  if (/三等奖|铜奖|季军|第三名|第3名/.test(t)) return { col: 2, name: '三等奖' }
  if (/优秀奖|优胜奖|入围奖|纪念奖/.test(t)) return { col: 3, name: '优秀奖' }
  return null
}

/* ── 从图里挑名称 ───────────────────────────── */

function lineScore(raw: string): number {
  const l = raw.trim()
  if (l.length < 3 || l.length > 80) return 0
  if (/^[\d年月日.\-/：:（）()\s]+$/.test(l)) return -5
  let s = 0
  if (AWARD.test(l)) s += 3
  if (EVENT.test(l)) s += 3
  if (VERB.test(l)) s += 2
  if (l.length >= 6 && l.length <= 45) s += 2
  if (PERSON.test(l)) s -= 4
  if (BOILER.test(l)) s -= 4
  if (/^关于/.test(l)) s -= 3
  return s
}

/** 去掉「在」「2025年」「荣获」这类前后缀 */
function tidy(s: string): string {
  let v = s.replace(/(?<=[一-龥])\s+(?=[一-龥])/g, '').trim()
  for (let i = 0; i < 4; i++) {
    v = v
      .replace(/^(?:兹有|兹证明|经|根据|按照)[^，。]{0,12}?/, '')
      .replace(/^(?:荣获|获得|获评|被评为|授予|取得|被评为)/, '')
      .replace(/^(?:在|于)/, '')
      .replace(/^(?:20\d{2})\s*[—\-–~至]\s*(?:20\d{2})\s*学年(?:度)?/, '')
      .replace(/^(?:20\d{2})\s*学年(?:度)?/, '')
      .replace(/^(?:20\d{2}|二〇[〇一二三四五六七八九]{2})(?:年)?(?:度)?/, '')
      .replace(/^[，,。；;：:、·\s]+/, '')
  }
  const noPerson = v.replace(/^[^，。；]{0,14}?同学(?:撰写|创作|参与|设计|完成)?(?:的)?/, '')
  if (noPerson.trim().length >= 3) v = noPerson
  return v
    .replace(/(?:中和|中上|[和与及])$/, '')
    .replace(/[，,。；;：:、·\s]+$/, '')
    .replace(/^[「『“"']|[」』”"']$/g, '')
    .replace(/(?:特发此证|以资鼓励).*$/, '')
    .trim()
}

function pickTitle(lines: string[], all: string): string {
  const flat = clean(all)

  // ① 证书最常见的句式：「……荣获 X」「……获得 X」
  const m = flat.match(/(?:荣获|获得|获评|被评为|授予|取得)([^，。；]{2,45})/)
  if (m) {
    const tail = tidy(m[1].replace(/(?:特发此证|以资鼓励).*$/, ''))
    const before = flat.slice(0, m.index)
    const clause = before.split(/[，。；：:]/).pop() ?? ''
    const evm = clause.match(/(?:在|于)([^，。；]{4,60}?)(?:中|上|里)?$/)
    const ev = evm ? tidy(evm[1]) : ''
    const evOk = !!ev && EVENT.test(ev) && !/学年度|学年/.test(ev) && ev.length >= 4
    if (tail && (AWARD.test(tail) || EVENT.test(tail) || tail.length >= 5)) {
      if (evOk && !tail.includes(ev)) return `${ev}${tail}`.slice(0, 60)
      return tail.slice(0, 60)
    }
  }

  // ② 论文、文章、作品：书名号里的就是名字
  const bk = flat.match(/(?:论文|文章|作品|报告)?《([^》]{3,60})》/)
  if (bk && /发表|录用|刊发|刊登|见刊|收录/.test(flat)) return `《${bk[1]}》`

  // ③ 没有句式，就挑最像名称的一行
  const cands = lines
    .map((raw) => ({ raw: tidy(raw), s: lineScore(raw) }))
    .filter((c) => c.s > 0 && c.raw.length >= 3)
    .sort((a, b) => b.s - a.s)
  let best = cands[0]?.raw ?? ''
  if (!best) return ''

  // 名称和等级分两行写的：「全国大学生数学建模竞赛」/「二等奖」
  if (!AWARD.test(best)) {
    const g = lines.find((l) =>
      /^(?:特等奖|一等奖|二等奖|三等奖|优秀奖|金奖|银奖|铜奖|冠军|亚军|季军)$/.test(clean(l)),
    )
    if (g && best.length + clean(g).length <= 60) best = `${best}${clean(g)}`
  }
  return best.slice(0, 60)
}

/* ── 算分 ───────────────────────────────────── */

function scoreFor(
  ruleId: string,
  row: number,
  col: number,
  boost?: number,
  qty?: number,
  manual?: number,
): { score: number; steps: string[] } {
  const rule = RULE_MAP[ruleId]
  if (!rule || rule.cat === 'EXP') return { score: 0, steps: [] }
  const it: RecItem = {
    id: 'guess',
    rule: ruleId,
    title: '',
    year: new Date().getFullYear(),
    row,
    col,
    boost,
    qty,
    manual,
    photos: [],
    createdAt: 0,
  }
  const s = scoreItem(it)
  return { score: s?.score ?? 0, steps: s?.steps ?? [] }
}

/* ── 各类的细微判断 ─────────────────────────── */

function personRow(title: string, lv: LevelHit | null): number {
  const t = clean(title)
  if (lv?.row === 0) return 0
  if (lv?.row === 1) return 1
  const lowTier =
    /优秀青年志愿者|社会实践先进个人|理论学习先进个人|科技创新先进个人|未来学院.*优秀|阳光体育|心理健康教育|金秋/.test(t)
  if (lv?.row === 3) return lowTier ? 3 : 2
  if (lv?.row === 4) {
    if (/优秀青年志愿者|评议优秀成员/.test(t)) return 5
    if (/理论学习先进个人|志愿活动积极分子/.test(t)) return 6
    return 4
  }
  if (lv?.row === 2) return 1
  return 4
}

function paperRow(t: string): number {
  if (/SCI/i.test(t)) {
    if (/一区|1\s*区|中科院一区/.test(t)) return 0
    if (/二区|2\s*区|中科院二区/.test(t)) return 1
    return 2
  }
  if (/CCF/i.test(t)) {
    if (/A\s*类|A类/.test(t)) return 3
    if (/B\s*类|B类/.test(t)) return 4
    return 5
  }
  if (/EI/i.test(t)) return /会议/.test(t) ? 7 : 6
  if (/IEEE/i.test(t)) return 8
  if (/核心/.test(t)) return 9
  if (/外文|英文/.test(t)) return 10
  return 11
}

function langRow(t: string): { row: number; sure: boolean } {
  const nums = t.match(/\d{2,3}(?:\.\d)?/g)?.map(Number) ?? []
  const cet = nums.find((n) => n >= 220 && n <= 710)
  const is4 = /四级|CET-?4/i.test(t)
  const is6 = /六级|CET-?6/i.test(t)
  if (is4 || is6) {
    if (cet === undefined) return { row: is4 ? 0 : 2, sure: false }
    if (is4) {
      if (cet >= 550) return { row: 1, sure: true }
      if (cet >= 425) return { row: 0, sure: true }
      return { row: 0, sure: false }
    }
    if (cet >= 550) return { row: 3, sure: true }
    if (cet >= 425) return { row: 2, sure: true }
    return { row: 2, sure: false }
  }
  if (/雅思|IELTS/i.test(t)) {
    const s = nums.find((n) => n >= 4 && n <= 9)
    if (s === undefined) return { row: 4, sure: false }
    if (s >= 7.5) return { row: 7, sure: true }
    if (s >= 7.0) return { row: 6, sure: true }
    if (s >= 6.5) return { row: 5, sure: true }
    if (s >= 6.0) return { row: 4, sure: true }
    return { row: 4, sure: false }
  }
  if (/托福|TOEFL/i.test(t)) {
    const s = nums.find((n) => n >= 30 && n <= 120)
    if (s === undefined) return { row: 8, sure: false }
    if (s >= 102) return { row: 11, sure: true }
    if (s >= 94) return { row: 10, sure: true }
    if (s >= 79) return { row: 9, sure: true }
    if (s >= 60) return { row: 8, sure: true }
    return { row: 8, sure: false }
  }
  return { row: 12, sure: false }
}

/** 奖状有多「像奖状」，给多图挑图用 */
export function signalOf(text: string): number {
  const t = clean(text)
  let s = 0
  if (AWARD.test(t)) s += 3
  if (EVENT.test(t)) s += 3
  if (/荣誉证书|获奖证书|证书|奖状|表彰/.test(t)) s += 2
  return s
}

/* ── 主入口 ─────────────────────────────────── */

export function readRecord(ocr: { text: string; lines: string[]; conf: number }): Readout {
  const all = clean(ocr.text)
  let title = pickTitle(ocr.lines, ocr.text)
  const why: string[] = []
  const check: string[] = []

  let ruleId = 'exp-act'
  let row = 0
  let col = 0
  let boost: number | undefined
  let qty: number | undefined
  let manual: number | undefined

  const titleClean = clean(title)
  const t = titleClean ? `${titleClean}|${all}` : all
  const lv = levelOf(title, all)
  const grade = gradeOf(t)

  const done = () => {
    const s = scoreFor(ruleId, row, col, boost, qty, manual)
    if (ocr.conf > 0 && ocr.conf < 60) {
      check.push(`图有点糊（识别把握 ${ocr.conf}%），名称和级别请对着原件再核一遍`)
    }
    if (!title) {
      check.push('这张图没认出证件上的字，名称自己写一下')
    } else if (/^(结业证书|荣誉证书|证书|奖状|聘书)$/.test(title) && RULE_MAP[ruleId]?.rows?.length) {
      const r = RULE_MAP[ruleId].rows?.[row]?.replace(/（[^）]*）/g, '').replace(/\s*·\s*/g, '')
      if (r) title = r
    }
    return {
      title,
      ruleId,
      row,
      col,
      boost,
      qty,
      manual,
      why,
      check,
      score: s.score,
      steps: s.steps,
      blank: !title,
      signal: signalOf(ocr.text),
    }
  }

  if (!all) {
    return done()
  }

  /* 志愿服务时长 */
  if (/志愿/.test(t) && /时长|小时|志愿汇/.test(all)) {
    ruleId = 'c5-volunteer'
    const m = all.match(/(\d+(?:\.\d+)?)\s*(?:个)?\s*(?:小时|h(?![a-z]))/i)
    if (m) {
      qty = Number(m[1])
      why.push(`图里读到志愿服务 ${qty} 小时`)
    } else {
      // 有的截图只把数字认出来了，「小时」两个字在另一行
      const nums = (all.match(/\d+(?:\.\d+)?/g) ?? [])
        .map(Number)
        .filter((n) => n >= 0.5 && n <= 2000)
      if (nums.length > 0) {
        qty = Math.max(...nums)
        check.push(`时长是按图里的数字认的（${qty} 小时），核对一下`)
      } else {
        qty = 0
        check.push('没读出来总时长，核实后填上')
      }
    }
    if (!/志愿/.test(title) || /志愿汇|我的|累计/.test(title)) title = '志愿服务时长'
  } else if (/四级|六级|CET-?[46]|雅思|IELTS|托福|TOEFL|外语等级/i.test(t)) {
    ruleId = 'c5-lang'
    const l = langRow(t)
    row = l.row
    if (!l.sure) check.push('成绩档位没认准，按表核对一下分数')
  } else if (/软件著作权|实用新型|外观设计/.test(t)) {
    ruleId = 'c5-invent'
    row = /软件著作权/.test(t) ? 0 : /实用新型/.test(t) ? 1 : 2
  } else if (/发明专利/.test(t)) {
    ruleId = 'c2-patent'
    row = /实质审查/.test(t) ? 1 : 0
    if (!/授权|实质审查/.test(t)) check.push('没看到是「授权」还是「实质审查」，先按授权记')
  } else if (/通报表扬|通报表彰|予以表扬/.test(t)) {
    ruleId = 'c5-praise'
    row = lv ? Math.min(3, lv.row) : 2
    if (!lv) check.push('没看清是哪一级的表扬，先按校级记')
  } else if (/青马|青年马克思主义|党校|团校|发展对象|入党积极分子|未来学院|心理健康.*培训|讲座|学术论坛/.test(t)) {
    ruleId = 'c5-theory'
    const good = /优秀学员|优秀/.test(t)
    if (/校级青马|校级青年马克思主义/.test(t)) row = 0
    else if (/青马|青年马克思主义/.test(t)) row = good ? 1 : 2
    else if (/发展对象|入党积极分子/.test(t)) row = good ? 3 : 4
    else if (/团校/.test(t)) row = good ? 5 : 6
    else if (/未来学院/.test(t)) row = good ? 7 : 8
    else if (/心理健康/.test(t)) row = lv?.row === 4 ? 10 : 9
    else row = 11
  } else if (/计算机等级|全国计算机|驾驶证|机动车驾驶|裁判员|普通话|钢琴|技能证书|培训证书/.test(t)) {
    ruleId = 'c5-skill'
    row = /计算机|程序员/.test(t) ? 0 : 1
  } else if (/(调查报告|实践报告|调研报告).*(奖|等)|(奖|等).*(调查报告|实践报告|调研报告)/.test(t)) {
    ruleId = 'c4-report'
    row = lv ? Math.min(3, lv.row) : 2
    col = grade ? grade.col : 3
    if (!lv) check.push('没看清报告是国家级、省级、校级还是院级，先按校级记')
    if (!grade) check.push('没看清获奖等级，先按「参加」记')
  } else if (/论文|期刊|SCI|EI|CCF|核心期刊|IEEE|影响因子|录用通知|见刊/.test(t)) {
    ruleId = 'c1-paper'
    row = paperRow(t)
    why.push('按论文、作品的收录情况归类')
    if (/SCI/i.test(t) && !/一区|二区|1\s*区|2\s*区/.test(t)) {
      check.push('没写清楚是 SCI 几区，先按「其他区」记')
    }
  } else if (/(?:报刊|报纸|媒体|新闻|摄影|征文|文章|作品)[^，。；]{0,20}(?:发表|刊发|刊登|见刊)|(?:发表|刊发|刊登)[^，。；]{0,20}(?:文章|作品|报刊|报纸|媒体)/.test(t)) {
    ruleId = 'c1-work'
    if (/人民日报|光明日报|新华社|央视|中国青年报/.test(t)) row = 0
    else if (/湖北日报|省级|省电视台/.test(t)) row = 1
    else if (/武汉大学报|学校主办|武大/.test(t)) row = 3
    else if (/院刊|学院/.test(t)) row = 4
    else row = 2
  } else if (/大创|创新创业训练|创新训练|科研项目|结题|立项/.test(t)) {
    ruleId = 'c2-project'
    const good = /优秀/.test(t)
    const ok = /良好/.test(t)
    if (lv?.row === 1) row = good ? 0 : ok ? 1 : 2
    else if (lv?.row === 2) row = good ? 3 : ok ? 4 : 5
    else {
      row = 6
      if (!lv) check.push('没看清是国家级、省级还是校级项目，先按校级结题记')
    }
  } else if (
    /先进个人|积极分子|优秀共青团员|优秀团员|优秀共青团干部|优秀学生干部|优秀共产党员|三好学生|优秀青年志愿者|优秀志愿者|榜样珞珈|珞珈风云学子|杰出青年|优秀毕业生|优秀学员/.test(
      t,
    )
  ) {
    ruleId = 'c4-person'
    row = personRow(t, lv)
    if (!lv) check.push('没看清是校级还是院级，先按院级记，核实后再改')
  } else if (/党支部|样板党支部/.test(t)) {
    ruleId = 'c4-branch'
    row = lv?.row === 0 ? 0 : lv?.row === 2 ? 1 : 2
  } else if (/五四红旗团委|共青团工作先进|共青团工作进步/.test(t)) {
    ruleId = 'c4-league'
    row = 0
  } else if (/优秀学生会/.test(t)) {
    ruleId = 'c4-union'
    row = 0
  } else if (/团支部|主题团日/.test(t)) {
    ruleId = 'c4-tuanzhi'
    if (/五四红旗团支部/.test(t)) row = 0
    else if (/院级先进团支部/.test(t)) row = 2
    else if (/主题团日/.test(t)) row = 3
    else row = 1
  } else if (/先进班集体|班集体/.test(t)) {
    ruleId = 'c4-class'
    row = /标兵/.test(t) ? 0 : lv?.row === 4 ? 2 : 1
  } else if (/文明寝室|寝室/.test(t)) {
    ruleId = 'c4-dorm'
    row = /标兵/.test(t) ? 0 : 1
  } else if (/社会实践|暑期实践|寒假实践|三下乡|返家乡/.test(t)) {
    ruleId = 'c5-practice'
    row = 0
    why.push('寒暑期社会实践，每次 2 分')
  } else if (/交流营|国际交流|对外交流|交换生|暑期学校|夏令营/.test(t)) {
    ruleId = 'c5-exchange'
    row = 0
    why.push('国际交流营或对外交流，每次 3 分')
  } else if (
    /竞赛|大赛|比赛|挑战杯|数学建模|电子设计|互联网\+|创新创业大赛|奥林匹克|锦标赛|联赛|选拔赛|赛区/.test(t)
  ) {
    ruleId = 'c3-contest'
    row = lv ? lv.row : 3
    if (grade) {
      col = grade.col
      boost = grade.boost
      why.push(`图里看到「${grade.name}」`)
    } else {
      col = 3
      check.push('没看清获了几等奖，先按优秀奖记')
    }
    if (/成功参赛|未获奖|参与/.test(t)) {
      col = 3
      boost = 3
      why.push('按「参加但没获奖」折算')
    }
    if (!lv) check.push('没看清是国家级、省级还是校级，先按校级记，核实后再改')
    if (isTeam(t)) check.push('团体项目的角色按实际分工算，默认按满分，记得核对')
  } else if (/奖学金|荣誉称号|标兵|优秀学生|表彰/.test(t) || (AWARD.test(t) && !EVENT.test(t))) {
    ruleId = 'exp-honour'
    why.push('奖学金、荣誉称号这类记在成长经历里，不进综测 F3')
  } else {
    ruleId = 'exp-act'
    if (title) why.push('没对上综测的哪一项，先记在成长经历里，以后随时能改')
  }

  return done()
}

function isTeam(t: string) {
  return /团队|团体|集体|队伍|战队/.test(t)
}
