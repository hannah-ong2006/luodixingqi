/**
 * 综测算分 —— 全部照《地球与空间科学技术学院本科学生素质综合测评实施细则》（2026 年 7 月）：
 *
 *   F1 基本素质      = A1 + A2 + A3 + A4 + A5（每项 20 分，按附件 1 减分）
 *   F2 课程学习成绩  = B1 + B2
 *                      B1 = Σ(成绩×学分)/Σ学分（必修课）
 *                      B2 = Σ(成绩×学分×0.002)（选修、辅修，最多 8 门）
 *   F3 实践与创新    = C1 + C2 + C3 + C4 + C5（附件 2，各项上限 30/25/30/25/20，合计上限 100）
 *   F  = F1×10% + F2×75% + F3×15%
 */
import type { RecCat, RecCourse, RecDeduct, RecItem } from '../types'
import { CAT_INFO, DEDUCT_MAP, PART_INFO, RULE_MAP, type BasicPart, type RecRule } from '../data/records'

export interface Scored {
  item: RecItem
  rule: RecRule
  /** 选的是哪一档，写成一句话 */
  pick: string
  /** 算分过程，一条一行，页面上照这个显示 */
  steps: string[]
  /** 这一条算出来的分（已含角色折算、特殊折算；未含栏目上限） */
  score: number
  /** 按「最多算几条」被砍掉的分 */
  dropped: number
}

export const r2 = (n: number) => Math.round(n * 100) / 100

/** 一条记录算多少分 */
export function scoreItem(it: RecItem): Scored | null {
  const rule = RULE_MAP[it.rule]
  if (!rule) return null
  if (rule.cat === 'EXP') {
    return { item: it, rule, pick: '', steps: [], score: 0, dropped: 0 }
  }

  const steps: string[] = []
  let base = 0
  let pick = ''

  if (rule.kind === 'hours') {
    const h = Math.max(0, Number(it.qty ?? 0))
    const over = r2(Math.max(0, h - 20))
    const units = Math.floor(over / 5)
    base = Math.min(6, units * 1.5)
    pick = `${h} 小时`
    steps.push(`学年总时长 ${h} 小时；超过 20 小时的部分 ${over} 小时，每满 5 小时 1.5 分`)
    steps.push(`${units} 个 5 小时 × 1.5 = ${r2(units * 1.5)}${units * 1.5 > 6 ? '，封顶 6 分' : ''}`)
    return { item: it, rule, pick, steps, score: r2(base), dropped: 0 }
  }

  if (rule.kind === 'manual') {
    const v = Number(it.manual ?? 0)
    const m = rule.manual!
    base = Math.min(m.max, Math.max(m.min, v))
    pick = `每次 ${base} 分`
    steps.push(`${rule.title}：每次 1—4 分，按学院认定的 ${v} 分算`)
    return { item: it, rule, pick, steps, score: r2(base), dropped: 0 }
  }

  // 表格类
  const row = it.row ?? 0
  const col = it.col ?? 0
  const rowLabel = rule.rows?.[row] ?? ''
  const colLabel = rule.cols?.[col] ?? ''
  base = rule.matrix?.[row]?.[col] ?? 0
  pick = [rowLabel, colLabel].filter(Boolean).join(' · ')
  steps.push(`${rule.title}：${pick} = ${base} 分`)

  let score = base

  if (rule.roles && it.role !== undefined) {
    const role = rule.roles[it.role]
    if (role) {
      if (role.manual) {
        const v = Number(it.manual ?? 0)
        score = v
        steps.push(`${role.label} → 自己填 ${v} 分`)
      } else if (role.fixed !== undefined) {
        score = role.fixed
        steps.push(`${role.label} → ${role.fixed} 分`)
      } else if (role.f !== undefined && role.f !== 1) {
        score = base * role.f
        steps.push(`${role.label} → ×${role.f} = ${r2(score)} 分`)
      } else if (role.label) {
        steps.push(`${role.label} → 计满分`)
      }
    }
  }

  if (rule.boosts && it.boost !== undefined) {
    const b = rule.boosts[it.boost]
    if (b) {
      if (b.setScore !== undefined) {
        steps.push(`${b.label} → ${b.setScore} 分`)
        score = b.setScore
      } else if (b.mul !== undefined) {
        score = score * b.mul
        steps.push(`${b.label} → ×${b.mul} = ${r2(score)} 分`)
      } else if (b.add !== undefined) {
        score = score + b.add
        steps.push(`${b.label} → +${b.add} = ${r2(score)} 分`)
      }
    }
  }

  return { item: it, rule, pick, steps, score: r2(score), dropped: 0 }
}

export interface Block {
  cat: RecCat
  name: string
  cap: number
  /** 上限之内加了多少 */
  got: number
  /** 超上限被砍掉多少 */
  cut: number
  items: Scored[]
  /** 这一栏为空的提示 */
  empty: string
}

const EMPTY_HINT: Record<RecCat, string> = {
  C1: '论文、作品发表以后，记一条，附上刊物页面或检索截图。',
  C2: '大创结题、专利授权以后，记一条。',
  C3: '竞赛的证书下来以后，记一条，写清赛事级别和名次。',
  C4: '集体荣誉、先进个人、报告获奖，都可以记在这里。',
  C5: '外语成绩、技能证书、理论学习、志愿时长，记在这里。',
  EXP: '',
}

/** F3：五项分类算，各自封顶，合计再加一次 100 分封顶 */
export function computeF3(items: RecItem[]) {
  const cats: RecCat[] = ['C1', 'C2', 'C3', 'C4', 'C5']
  const scored = items
    .map(scoreItem)
    .filter((s): s is Scored => !!s && s.rule.cat !== 'EXP')
    .map((s) => ({ ...s }))

  const blocks: Block[] = cats.map((cat) => {
    const all = scored.filter((s) => s.rule.cat === cat)
    // 同一规则内部：先按分排序，再按「最多算几条」和单项封顶处理
    const byRule = new Map<string, Scored[]>()
    for (const s of all) {
      const list = byRule.get(s.rule.id) ?? []
      list.push(s)
      byRule.set(s.rule.id, list)
    }
    const kept: Scored[] = []
    for (const [ruleId, list] of byRule) {
      const rule = RULE_MAP[ruleId]
      list.sort((a, b) => b.score - a.score)
      const max = rule.maxCount ?? list.length
      list.forEach((s, i) => {
        if (i >= max) {
          s.dropped = s.score
          s.score = 0
          s.steps = [...s.steps, `按文件，这一类填表时只列前 ${max} 条`]
        }
        kept.push(s)
      })
      if (rule.maxScore !== undefined) {
        let sum = kept.filter((s) => s.rule.id === ruleId).reduce((a, b) => a + b.score, 0)
        if (sum > rule.maxScore) {
          const ratio = rule.maxScore / sum
          for (const s of kept.filter((x) => x.rule.id === ruleId)) {
            s.dropped = r2(s.score - s.score * ratio)
            s.score = r2(s.score * ratio)
            s.steps = [...s.steps, `这一类合计封顶 ${rule.maxScore} 分，按比例折算`]
          }
          sum = rule.maxScore
        }
      }
    }

    const raw = r2(kept.reduce((a, b) => a + b.score, 0))
    const cap = CAT_INFO[cat].cap
    let got = raw
    let cut = 0
    if (raw > cap) {
      cut = r2(raw - cap)
      got = cap
      // 超上限时从分低的开始标出来，页面上看得明白
      let left = cap
      const sorted = [...kept].sort((a, b) => b.score - a.score)
      for (const s of sorted) {
        if (left >= s.score) {
          left = r2(left - s.score)
        } else {
          s.dropped = r2(s.score - left)
          s.score = left
          s.steps = [...s.steps, `这一栏合计上限 ${cap} 分，超出的 ${s.dropped} 分填不进去`]
          left = 0
        }
      }
      got = cap
    }

    kept.sort((a, b) => b.score - a.score)
    return { cat, name: CAT_INFO[cat].name, cap, got, cut, items: kept, empty: EMPTY_HINT[cat] }
  })

  const subtotal = r2(blocks.reduce((a, b) => a + b.got, 0))
  const total = Math.min(100, subtotal)
  return { blocks, total, subtotal, capped: subtotal > 100 }
}

export interface F2Result {
  /** 必修加权平均 */
  B1: number
  /** 选修、辅修 */
  B2: number
  F2: number
  /** 算进 B1 的课 */
  must: RecCourse[]
  /** 算进 B2 的课（最多 8 门） */
  opt: RecCourse[]
  /** 没有学分或没有成绩、没算进去的课 */
  skipped: RecCourse[]
  /** 超过 8 门、没算进去的选修 */
  over: RecCourse[]
}

export function computeF2(courses: RecCourse[]): F2Result {
  const valid = courses.filter((c) => c.credit > 0 && c.score > 0)
  const skipped = courses.filter((c) => !(c.credit > 0 && c.score > 0))
  const must = valid.filter((c) => c.kind === '必修')
  const optAll = valid
    .filter((c) => c.kind !== '必修')
    .sort((a, b) => b.score * b.credit - a.score * a.credit)
  const opt = optAll.slice(0, 8)
  const over = optAll.slice(8)

  const crSum = must.reduce((a, c) => a + c.credit, 0)
  const B1 = crSum > 0 ? must.reduce((a, c) => a + c.score * c.credit, 0) / crSum : 0
  const B2 = opt.reduce((a, c) => a + c.score * c.credit * 0.002, 0)

  return {
    B1: r2(B1),
    B2: r2(B2),
    F2: r2(B1 + B2),
    must,
    opt,
    skipped,
    over,
  }
}

export interface F1Part {
  key: BasicPart
  name: string
  full: string
  minus: number
  got: number
  /** 这一项减了哪些 */
  hits: { label: string; times: number; minus: number }[]
}

export function computeF1(deducts: RecDeduct[]) {
  const parts: F1Part[] = (['A1', 'A2', 'A3', 'A4', 'A5'] as BasicPart[]).map((key) => {
    const hits = deducts
      .map((d) => ({ rule: DEDUCT_MAP[d.item], times: Math.max(0, d.times) }))
      .filter((h) => h.rule && h.rule.part === key && h.times > 0)
      .map((h) => ({ label: h.rule.label, times: h.times, minus: h.rule.per * h.times }))
    const minus = Math.min(20, hits.reduce((a, h) => a + h.minus, 0))
    return {
      key,
      name: PART_INFO[key].name,
      full: PART_INFO[key].full,
      minus: r2(minus),
      got: r2(20 - minus),
      hits,
    }
  })
  return { parts, total: r2(parts.reduce((a, p) => a + p.got, 0)) }
}

export interface ZongceResult {
  F1: number
  F2: number
  F3: number
  F: number
  f1: ReturnType<typeof computeF1>
  f2: F2Result
  f3: ReturnType<typeof computeF3>
}

export function computeAll(
  items: RecItem[],
  courses: RecCourse[],
  deducts: RecDeduct[],
): ZongceResult {
  const f1 = computeF1(deducts)
  const f2 = computeF2(courses)
  const f3 = computeF3(items)
  const F = r2(f1.total * 0.1 + f2.F2 * 0.75 + f3.total * 0.15)
  return { F1: f1.total, F2: f2.F2, F3: f3.total, F, f1, f2, f3 }
}
