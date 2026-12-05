import { useMemo, useState } from 'react'
import { useGame } from '../store'
import { CURRICULUM, TERMS, type CrCourse } from '../data/curriculum'
import type { MajorId } from '../types'

const MAJOR_IDS: MajorId[] = ['geophysics', 'radio', 'hongyi']

/** 现在大概读到大几的第几学期（按 2026 级、9 月开学算） */
function currentTerm(grade: number | undefined) {
  if (!grade) return 1
  const now = new Date()
  const y = now.getFullYear()
  const autumn = now.getMonth() + 1 >= 8
  const n = (y - grade) * 2 + (autumn ? 1 : 2)
  return Math.min(8, Math.max(1, n))
}

export default function Plan({ embedded = false }: { embedded?: boolean }) {
  const identity = useGame((s) => s.identity)
  const taken = useGame((s) => s.taken)
  const toggleTaken = useGame((s) => s.toggleTaken)
  const say = useGame((s) => s.say)
  const go = useGame((s) => s.go)

  const [major, setMajor] = useState<MajorId>(identity?.major ?? 'radio')
  const [term, setTerm] = useState(currentTerm(identity?.grade))
  /** 强基班只有一个方向选择：地球物理模块 / 空间物理模块 */
  const [dir, setDir] = useState<'M1' | 'M2'>('M1')

  const plan = CURRICULUM[major]
  const has = (id: string) => taken.includes(id)

  const inTerm = useMemo(
    () => plan.courses.filter((c) => c.sems.includes(term)),
    [plan, term],
  )
  const guides = useMemo(() => plan.courses.filter((c) => c.group === 'guiding'), [plan])
  const guidePicked = guides.filter((c) => has(c.id)).length
  const hasDir = major === 'geophysics'

  const shown = inTerm.filter((c) => {
    if (c.group === 'guiding') return false
    if (hasDir && (c.cat === 'M1 模块' || c.cat === 'M2 模块')) return c.cat === `${dir} 模块`
    return true
  })
  const must = shown.filter((c) => !c.opt && c.sems.length === 1)
  const multi = shown.filter((c) => !c.opt && c.sems.length > 1)
  const opts = shown.filter((c) => c.opt)
  const left = must.filter((c) => !has(c.id)).length
  const crSum = (list: CrCourse[]) => list.reduce((a, c) => a + c.cr, 0)

  const doneCr = plan.courses.filter((c) => has(c.id)).reduce((a, c) => a + c.cr, 0)
  const pct = Math.round((doneCr / plan.total) * 100)

  const pick = (c: CrCourse) => {
    if (c.group === 'guiding' && !has(c.id) && guidePicked >= 3) {
      say('这 4 门里选 3 门就够了，想换就先把已选的取消')
      return
    }
    toggleTaken(c.id)
  }

  const row = (c: CrCourse) => (
    <button
      key={c.id}
      className={`pl-row ${has(c.id) ? 'on' : ''}`}
      onClick={() => pick(c)}
      title={c.note || undefined}
    >
      <span className="pl-tick">{has(c.id) ? '✓' : ''}</span>
      <span className="pl-nm">{c.name}</span>
      {c.opt && <span className="pl-opt">选</span>}
      <span className="pl-cat">{c.cat}</span>
      <span className="pl-cr">{c.cr}</span>
    </button>
  )

  const termName = TERMS[term - 1]

  return (
    <div className={embedded ? 'plan-embed' : 'stage-wrap'}>
      <div className={embedded ? 'plan-embed-inner' : 'stage plan-stage'}>
        {!embedded && <img className="pl-bg" src="./img/bg-dorm-desk.webp" alt="" />}
        {!embedded && <div className="pl-wash" />}

        <header className="pl-top">
          {!embedded && (
            <button className="pl-back" onClick={() => go('hub')}>
              ← 主界面
            </button>
          )}
          <div className="pl-title">培养方案</div>
          <div className="pl-majors">
            {MAJOR_IDS.map((m) => (
              <button
                key={m}
                className={major === m ? 'on' : ''}
                onClick={() => setMajor(m)}
              >
                {CURRICULUM[m].name}
              </button>
            ))}
          </div>
        </header>

        <div className="pl-body">
          <aside className="pl-side">
            <div className="pl-prog">
              <div className="pl-prog-n">
                {doneCr}
                <span> / {plan.total} 学分</span>
              </div>
              <div className="pl-prog-bar">
                <i style={{ width: `${pct}%` }} />
              </div>
              <div className="pl-prog-t">已经勾上的课，加起来这么多学分</div>
            </div>

            <div className="pl-rules-h">选课规则（培养方案原文）</div>
            <ol className="pl-rules">
              {plan.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>

            <p className="pl-src">
              出处：《武汉大学地球与空间科学技术本科培养计划》{plan.name}部分。学期写的是方案里的修读学期，
              实际开课以每学期教务系统的课头为准。
            </p>
          </aside>

          <main className="pl-main">
            <div className="pl-terms">
              {TERMS.map((t, i) => (
                <button
                  key={t}
                  className={`pl-term ${term === i + 1 ? 'on' : ''}`}
                  onClick={() => setTerm(i + 1)}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="pl-head">
              <h2>{termName}</h2>
              <div className="pl-head-r">
                方案排了 {must.length} 门必修（{crSum(must)} 学分）
                {multi.length > 0 && ` + ${multi.length} 门跨学期的`}
                {opts.length > 0 && `，${opts.length} 门选修`}
              </div>
            </div>

            <div className="pl-tip">
              {must.length === 0 && opts.length === 0 && guides.length === 0 ? (
                <span>这一学期方案里没有排课，可以拿来回补、重修或者多选通识。</span>
              ) : (
                <span>
                  先把必修勾上：这些是方案定在这一学期开的。
                  {left > 0 ? `　这学期还有 ${left} 门没勾。` : '　本学期的必修都勾上了。'}
                  {opts.length > 0 && '选修按下面的模块规则凑学分，勾错了随时点掉重来。'}
                </span>
              )}
            </div>

            {hasDir && term >= 3 && (
              <div className="pl-dir">
                <span className="pl-dir-t">方向模块</span>
                <div className="pl-dir-btns">
                  <button className={dir === 'M1' ? 'on' : ''} onClick={() => setDir('M1')}>
                    M1 地球物理
                  </button>
                  <button className={dir === 'M2' ? 'on' : ''} onClick={() => setDir('M2')}>
                    M2 空间物理
                  </button>
                </div>
                <span className="pl-dir-n">
                  含指定选修在内至少 13 学分（原文）
                </span>
              </div>
            )}

            {guides.length > 0 && term <= 3 && (
              <section className="pl-group">
                <div className="pl-group-h">
                  <b>4 门经典导引，选 3 门</b>
                  <span>
                    已选 {guidePicked} / 3
                  </span>
                </div>
                {guides.map(row)}
              </section>
            )}

            {must.length > 0 && (
              <section className="pl-group">
                <div className="pl-group-h">
                  <b>必修</b>
                  <span>{crSum(must)} 学分</span>
                </div>
                {must.map(row)}
              </section>
            )}

            {multi.length > 0 && (
              <section className="pl-group">
                <div className="pl-group-h">
                  <b>跨学期的必修</b>
                  <span>几个学期里修完就行，不带进本学期的学分</span>
                </div>
                {multi.map(row)}
              </section>
            )}

            {opts.length > 0 && (
              <section className="pl-group">
                <div className="pl-group-h">
                  <b>{hasDir ? `${dir} 模块 · 选修` : '选修'}</b>
                  <span>已勾 {crSum(opts.filter((c) => has(c.id)))} 学分</span>
                </div>
                {opts.map(row)}
              </section>
            )}

            {term >= 1 && (
              <section className="pl-group pl-group-tongshi">
                <div className="pl-group-h">
                  <b>通识选修（6 学分）</b>
                  <span>方案没列具体课名</span>
                </div>
                <p>
                  五个模块里自己挑：中华文化与世界文明、科学精神与生命关怀、数字思维与数字素养、
                  社会科学与现代社会、艺术体验与审美鉴赏。其中艺术体验与审美鉴赏至少 2 学分。
                  具体开哪些课，看每学期教务系统的通识课头。
                </p>
              </section>
            )}

            <p className="pl-foot">
              标了多个学期的课（比如“1—3”），意思是这几个学期都可以修，修一次就行；
              上面「跨学期的必修」就是这一类。
            </p>
          </main>
        </div>
      </div>
    </div>
  )
}
