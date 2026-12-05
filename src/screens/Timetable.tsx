import { useMemo, useState } from 'react'
import { useGame } from '../store'
import { LINK_MAP } from '../data/links'
import { PERIOD_COUNT, PERIOD_START, periodRange } from '../data/periods'
import type { Lesson } from '../types'

const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const DAY_CH: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  日: 7,
  天: 7,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
}

/** 把粘贴进来的一段课表文字拆成一条条课 */
export function parseTimetable(text: string): Lesson[] {
  const out: Lesson[] = []
  const rows = text
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean)

  rows.forEach((row, i) => {
    // 先按制表符拆，没有制表符就按两个以上空格拆，再不行按空白拆
    let cells = row.split('\t').map((c) => c.trim()).filter(Boolean)
    if (cells.length < 2) cells = row.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean)
    if (cells.length < 2) cells = row.split(/\s+/).filter(Boolean)

    // 星期
    let day = 0
    const dayCell = cells.find((c) => /周|星期/.test(c))
    if (dayCell) {
      const ch = dayCell.match(/(?:周|星期)\s*([一二三四五六日天1-7])/)
      if (ch) day = DAY_CH[ch[1]] ?? 0
    }

    // 节次
    let start = 0
    let end = 0
    const periodCell = cells.find((c) => /节/.test(c))
    if (periodCell) {
      const range = periodCell.match(/(\d+)\s*[-~—至]\s*(\d+)/)
      if (range) {
        start = Number(range[1])
        end = Number(range[2])
      } else {
        const one = periodCell.match(/(\d+)/)
        if (one) {
          start = Number(one[1])
          end = start
        }
      }
    }

    // 周次：1-16周 / 第1-8周 / 1-16周(单)
    let weekStart = 0
    let weekEnd = 0
    for (const c of cells) {
      if (/周/.test(c) && /\d/.test(c)) {
        const r = c.match(/(\d+)\s*[-~—至]\s*(\d+)/)
        if (r) {
          weekStart = Number(r[1])
          weekEnd = Number(r[2])
        } else {
          const one = c.match(/(\d+)\s*周/)
          if (one) {
            weekStart = Number(one[1])
            weekEnd = weekStart
          }
        }
        if (weekStart) break
      }
    }

    // 课程名：去掉星期、节次、看起来像地点的格子，剩下的第一个
    const rest = cells.filter(
      (c) =>
        !/节/.test(c) &&
        !/\d+\s*周/.test(c) &&
        !/^周|星期/.test(c) &&
        !/^[\d:：\-~—]+$/.test(c) &&
        !/^(第?\d+[-~—至]?\d*节?)$/.test(c),
    )
    const name = rest[0] ?? ''
    if (!name || name.length < 2) return
    const place =
      rest.find((c) => /楼|区|教|室|馆|场|机房|中心|报告厅|\d/.test(c) && c !== name) ?? ''

    out.push({
      id: `tt-${Date.now()}-${i}`,
      name,
      day,
      start,
      end,
      place,
      ...(weekStart ? { weekStart, weekEnd } : {}),
    })
  })
  return out
}


export default function Timetable() {
  const timetable = useGame((s) => s.timetable)
  const setTimetable = useGame((s) => s.setTimetable)
  const addLesson = useGame((s) => s.addLesson)
  const removeLesson = useGame((s) => s.removeLesson)
  const say = useGame((s) => s.say)

  const [text, setText] = useState('')
  const [preview, setPreview] = useState<Lesson[]>([])

  const [manual, setManual] = useState({
    name: '',
    day: 1,
    start: 1,
    end: 2,
    place: '',
    weekStart: 1,
    weekEnd: 16,
  })

  const byDay = useMemo(() => {
    const g: Lesson[][] = [[], [], [], [], [], [], [], []]
    timetable.forEach((l) => g[l.day >= 1 && l.day <= 7 ? l.day : 0].push(l))
    g.forEach((arr) => arr.sort((a, b) => a.start - b.start))
    return g
  }, [timetable])

  const jwgl = LINK_MAP['jwgl']

  return (
    <div>
        <div className="card mt22">
          <h2 className="h-section" style={{ marginTop: 0 }}>
            导入课程表
          </h2>

          <ol className="info-steps">
            <li>
              在智慧珞珈 / 本科教务里打开「我的课表」，
              <a href={jwgl?.url} target="_blank" rel="noopener noreferrer">
                先开教务系统 ↗
              </a>
            </li>
            <li>把课表那一块整片选中复制（Ctrl+C），贴到下面的框里</li>
            <li>点「认一下」，核对了再保存</li>
          </ol>

          <textarea
            className="info-paste"
            placeholder={
              '一行一节课，比如：\n高等数学A1\t周一\t1-2节\t1区4-201\t1-16周\n大学英语\t周三\t3-4节\t1区1-301\t1-8周'
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
          />

          <div className="row mt14" style={{ gap: 10 }}>
            <button
              className="btn"
              onClick={() => {
                const list = parseTimetable(text)
                setPreview(list)
                if (list.length === 0) say('这一段里没认出课来，试试一行一节课、中间用空格分开')
              }}
            >
              认一下
            </button>
            {text && (
              <button className="btn ghost" onClick={() => setText('')}>
                清空
              </button>
            )}
            <span className="tiny">
              认不准也没关系，下面可以手动补、也可以删掉不对的
            </span>
          </div>

          {preview.length > 0 && (
            <div className="mt18">
              <div className="field-label">认出 {preview.length} 节课，对吗？</div>
              <ul className="info-list">
                {preview.map((l) => (
                  <li key={l.id}>
                    <b>{l.name}</b>
                    <span>
                      {l.day ? DAYS[l.day - 1] : '星期没认出来'}
                      {l.start ? ` · 第 ${l.start}${l.end !== l.start ? `-${l.end}` : ''} 节` : ''}
                      {l.start ? `（${periodRange(l.start, l.end)}）` : ''}
                      {l.place ? ` · ${l.place}` : ''}
                      {l.weekStart ? ` · ${l.weekStart}-${l.weekEnd ?? l.weekStart} 周` : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                className="btn mt14"
                onClick={() => {
                  setTimetable([...timetable, ...preview])
                  setPreview([])
                  setText('')
                  say('课表存好了')
                }}
              >
                保存到我的课表（{preview.length} 节）
              </button>
            </div>
          )}
        </div>

        <div className="card mt18">
          <h2 className="h-section" style={{ marginTop: 0 }}>
            手动加一节
          </h2>
          <div className="idx-grid">
            <div>
              <div className="field-label">课程名</div>
              <input
                className="text-input"
                value={manual.name}
                onChange={(e) => setManual({ ...manual, name: e.target.value })}
                placeholder="比如「高等数学A1」"
              />
            </div>
            <div>
              <div className="field-label">地点（可不填）</div>
              <input
                className="text-input"
                value={manual.place}
                onChange={(e) => setManual({ ...manual, place: e.target.value })}
                placeholder="比如「1区4-201」"
              />
            </div>
          </div>
          <div className="row wrap mt14" style={{ gap: 8 }}>
            <select
              className="text-input"
              style={{ width: 110 }}
              value={manual.day}
              onChange={(e) => setManual({ ...manual, day: Number(e.target.value) })}
            >
              {DAYS.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
            <select
              className="text-input"
              style={{ width: 100 }}
              value={manual.start}
              onChange={(e) => setManual({ ...manual, start: Number(e.target.value) })}
            >
              {Array.from({ length: PERIOD_COUNT }, (_, i) => (
                <option key={i} value={i + 1}>
                  第 {i + 1} 节
                </option>
              ))}
            </select>
            <span className="tiny">到</span>
            <select
              className="text-input"
              style={{ width: 100 }}
              value={manual.end}
              onChange={(e) => setManual({ ...manual, end: Number(e.target.value) })}
            >
              {Array.from({ length: PERIOD_COUNT }, (_, i) => (
                <option key={i} value={i + 1}>
                  第 {i + 1} 节
                </option>
              ))}
            </select>
            <span className="tiny">第</span>
            <select
              className="text-input"
              style={{ width: 90 }}
              value={manual.weekStart}
              onChange={(e) => setManual({ ...manual, weekStart: Number(e.target.value) })}
            >
              {Array.from({ length: 20 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} 周
                </option>
              ))}
            </select>
            <span className="tiny">到第</span>
            <select
              className="text-input"
              style={{ width: 90 }}
              value={manual.weekEnd}
              onChange={(e) => setManual({ ...manual, weekEnd: Number(e.target.value) })}
            >
              {Array.from({ length: 20 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} 周
                </option>
              ))}
            </select>
            <button
              className="btn"
              onClick={() => {
                if (!manual.name.trim()) return say('先写个课程名')
                addLesson({
                  id: `tt-${Date.now()}`,
                  name: manual.name.trim(),
                  day: manual.day,
                  start: manual.start,
                  end: manual.end,
                  place: manual.place.trim(),
                  weekStart: manual.weekStart,
                  weekEnd: manual.weekEnd,
                })
                setManual({ name: '', day: 1, start: 1, end: 2, place: '', weekStart: 1, weekEnd: 16 })
                say('加好了')
              }}
            >
              加进去
            </button>
          </div>
        </div>

        <div className="card mt18">
          <div className="row between">
            <h2 className="h-section" style={{ marginTop: 0 }}>
              我这学期的课表
            </h2>
            {timetable.length > 0 && (
              <button className="tiny link-btn" onClick={() => setTimetable([])}>
                全部清掉
              </button>
            )}
          </div>

          {timetable.length === 0 ? (
            <p className="muted mt8">还没有课。导进来以后，这里会按星期排好。</p>
          ) : (
            <div className="tt-grid">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <div key={d} className="tt-col">
                  <div className="tt-day">{DAYS[d - 1]}</div>
                  {byDay[d].length === 0 ? (
                    <div className="tt-empty">—</div>
                  ) : (
                    byDay[d].map((l) => (
                      <div key={l.id} className="tt-item">
                        <div className="tt-p">
                          {l.start ? `${l.start}${l.end !== l.start ? `-${l.end}` : ''} 节` : '时间待定'}
                        </div>
                        {l.start > 0 && (
                          <div className="tt-pl">{periodRange(l.start, l.end)}</div>
                        )}
                        <div className="tt-n">{l.name}</div>
                        {l.place && <div className="tt-pl">{l.place}</div>}
                        {l.weekStart && (
                          <div className="tt-pl">
                            {l.weekStart}-{l.weekEnd ?? l.weekStart} 周
                          </div>
                        )}
                        <button className="tt-x" onClick={() => removeLesson(l.id)} title="删掉">
                          ✕
                        </button>
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          )}

          {byDay[0].length > 0 && (
            <div className="mt14">
              <div className="field-label">没认出星期／节次的（{byDay[0].length}）</div>
              <ul className="info-list">
                {byDay[0].map((l) => (
                  <li key={l.id}>
                    <b>{l.name}</b>
                    <span>{l.place || '—'}</span>
                    <button className="tiny link-btn" onClick={() => removeLesson(l.id)}>
                      删掉
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

    </div>
  )
}
