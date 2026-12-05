import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from '../store'
import { TRACK_MAP } from '../data/tracks'
import { STAGE_MAP } from '../data/setup'
import { LINK_MAP } from '../data/links'
import { RES_MAP } from '../data/files'
import type { RouteReturn, Track, TrackDecision, TrackStep } from '../types'

/* ═════════════════════════════════════════════
   路线图：一条蛇形的路，节点是一个个圆站牌
   ═════════════════════════════════════════════ */
const GAP = 214 // 两个站之间隔多远
const OFFS = [64, -14, -78, 24, 80, 10] // 左右错开的节奏
const CW = 600 // 画布宽（所有坐标都按这个算，显示时等比缩）

function geom(n: number) {
  const cx = CW / 2
  const pts = Array.from({ length: n }, (_, i) => ({
    x: cx + OFFS[i % OFFS.length],
    y: 100 + i * GAP,
  }))
  const curve = (to: number) => {
    let d = `M ${pts[0].x} ${pts[0].y}`
    for (let i = 1; i <= to; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      d += ` C ${a.x} ${a.y + GAP * 0.44} ${b.x} ${b.y - GAP * 0.44} ${b.x} ${b.y}`
    }
    return d
  }
  return { pts, full: curve(n - 1), h: 100 + (n - 1) * GAP + 140 }
}

/* ═════════════════════════════════════════════
   转场：进站时的章节卡
   ═════════════════════════════════════════════ */
function TitleCard({
  step,
  index,
  total,
  trackName,
  bg,
  onDone,
}: {
  step: TrackStep
  index: number
  total: number
  trackName: string
  bg: string
  onDone: () => void
}) {
  useEffect(() => {
    const t = setTimeout(onDone, 2200)
    return () => clearTimeout(t)
  }, [onDone])

  return (
    <div className="vn-card" onClick={onDone}>
      <img className="vn-bg" src={`./img/${bg}.webp`} alt="" />
      <div className="vn-card-veil" />
      <div className="vn-card-in">
        <div className="vnc-k">
          {trackName} · 第 {index + 1} 站 / 共 {total} 站
        </div>
        <h2 className="vnc-t">{step.title}</h2>
        <div className="vnc-sub">
          {step.place ? `${step.place}　` : ''}
          {step.when}
        </div>
        <div className="vnc-bar">
          <i />
        </div>
      </div>
    </div>
  )
}

/* ═════════════════════════════════════════════
   岔路：整屏的选项按钮
   ═════════════════════════════════════════════ */
function ChoiceScreen({ d, onDone }: { d: TrackDecision; onDone: () => void }) {
  const picked = useGame((s) => s.decisions[d.id])
  const decide = useGame((s) => s.decide)
  const chosen = d.options.find((o) => o.id === picked)

  return (
    <div className="vn-choice">
      <div className="vnc-in">
        <div className="vnc-k">岔路</div>
        <h3 className="vnc-q">{d.question}</h3>
        {d.tip && <p className="vnc-tip">{d.tip}</p>}
        <div className="vnc-list">
          {d.options.map((o, i) => (
            <button
              key={o.id}
              className={`vnc-opt ${picked === o.id ? 'on' : ''}`}
              onClick={() => decide(d.id, o.id)}
            >
              <span className="vnc-oi">{i + 1}</span>
              <span className="vnc-ot">{o.text}</span>
              <span className="vnc-oa">›</span>
            </button>
          ))}
        </div>
        {chosen && (
          <div className="vnc-res">
            <p>{chosen.result}</p>
            <button className="vnc-next" onClick={onDone}>
              记下了 ›
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ═════════════════════════════════════════════
   一个站：背景 + 立绘 + 台词 / 岔路 / 清单
   ═════════════════════════════════════════════ */
function NodeScene({
  step,
  index,
  total,
  track,
  initial,
  onClose,
  onNext,
}: {
  step: TrackStep
  index: number
  total: number
  track: Track
  /** 从别的页面回来时，直接落回原来那个界面 */
  initial?: Pick<RouteReturn, 'mode' | 'lineIdx' | 'ci'> | null
  onClose: () => void
  onNext: () => void
}) {
  const lines = step.lines ?? []
  const [lineIdx, setLineIdx] = useState(initial?.lineIdx ?? 0)
  const [mode, setMode] = useState<'card' | 'lines' | 'choice' | 'sheet'>(
    initial?.mode ?? 'card',
  )
  const [ci, setCi] = useState(initial?.ci ?? 0)

  const doneSteps = useGame((s) => s.doneSteps)
  const answers = useGame((s) => s.decisions)
  const toggleStep = useGame((s) => s.toggleStep)
  const identity = useGame((s) => s.identity)

  const done = doneSteps.includes(step.id)
  const decisions = useMemo(
    () => (track.decisions ?? []).filter((d) => d.stepId === step.id),
    [track, step.id],
  )
  const unanswered = decisions.filter((d) => !answers[d.id])
  const cur = decisions[ci]
  const bg = step.bg ?? track.cover
  const nxt = track.steps[index + 1]
  const heroCut = identity?.gender === 'male' ? 'portrait-male-cut' : 'portrait-female-cut'
  const showChar = mode !== 'card'

  /** 台词推到最后一句之后：有没答的岔路就进岔路，否则进清单 */
  const advance = () => {
    if (lineIdx < lines.length - 1) {
      setLineIdx(lineIdx + 1)
      return
    }
    if (unanswered.length > 0) {
      setCi(decisions.indexOf(unanswered[0]))
      setMode('choice')
      return
    }
    setMode('sheet')
  }

  const nextChoice = () => {
    const rest = decisions.filter((d, i) => i > ci && !answers[d.id])
    if (rest.length > 0) {
      setCi(decisions.indexOf(rest[0]))
    } else {
      setMode('sheet')
    }
  }

  /** 倒带：清单 → 上一条岔路 → 上一句台词，一路退回去 */
  const back = () => {
    if (mode === 'sheet') {
      if (decisions.length > 0) {
        setCi(decisions.length - 1)
        setMode('choice')
      } else if (lines.length > 0) {
        setLineIdx(lines.length - 1)
        setMode('lines')
      } else {
        setMode('card')
      }
      return
    }
    if (mode === 'choice') {
      if (ci > 0) {
        setCi(ci - 1)
      } else if (lines.length > 0) {
        setLineIdx(lines.length - 1)
        setMode('lines')
      } else {
        setMode('card')
      }
      return
    }
    if (mode === 'lines' && lineIdx > 0) {
      setLineIdx(lineIdx - 1)
    }
  }

  const canBack = mode !== 'card' && (mode !== 'lines' || lineIdx > 0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (mode === 'lines' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        advance()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="stage-wrap">
      <div className="stage vn-stage">
        <img className="vn-bg" src={`./img/${bg}.webp`} alt="" />
        <div className="vn-veil" />

        {/* 第一人称：站在场景里的是你自己 */}
        <div className={`vn-char ${showChar ? '' : 'gone'}`} aria-hidden>
          <img src={`./img/${heroCut}.webp`} alt="" />
        </div>

        <div className="vn-top">
          <div className="vn-place">
            <span className="np-dot" />
            {step.place ?? '珞珈山'}
            <span className="np-when">{step.when}</span>
          </div>
          <div className="vn-top-right">
            {canBack && (
              <button
                className="vn-back"
                onClick={back}
                aria-label={mode === 'lines' ? '回到上一句' : '回到上一步'}
              >
                {mode === 'lines' ? '← 上一句' : '← 上一步'}
              </button>
            )}
            <button className="vn-close" onClick={onClose} aria-label="关闭">
              ✕
            </button>
          </div>
        </div>

        {mode === 'card' && (
          <TitleCard
            step={step}
            index={index}
            total={total}
            trackName={track.name}
            bg={bg}
            onDone={() => setMode('lines')}
          />
        )}

        {mode === 'lines' && (
          <div className="vn-dlg" onClick={advance} role="button" tabIndex={0}>
            <div className="vn-name">要点</div>
            <p key={lineIdx}>{lines[lineIdx]}</p>
            <span className="vn-more" aria-hidden />
          </div>
        )}

        {mode === 'choice' && cur && (
          <ChoiceScreen key={cur.id} d={cur} onDone={nextChoice} />
        )}

        {mode === 'sheet' && (
          <div className="vn-sheet">
            <div className="vs-in">
              <div className="vs-head">
                <div className="vs-no">
                  第 {index + 1} 站 / 共 {total} 站 · {step.place ?? '珞珈山'}
                </div>
                <h3>{step.title}</h3>
                <div className="vs-meta">
                  <span className="vs-when">{step.when}</span>
                  {done && <span className="chip">✓ 已办</span>}
                  {step.pending && <span className="chip sand">细节待补充</span>}
                </div>
              </div>

              <div className="vs-grid">
                <div className="vs-main">
                  <div className="vs-cap">做法</div>
                  <ul className="step-actions">
                    {step.actions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>

                  {decisions
                    .filter((d) => answers[d.id])
                    .map((d) => {
                      const o = d.options.find((x) => x.id === answers[d.id])
                      if (!o) return null
                      return (
                        <div key={d.id} className="vs-chosen">
                          <b>已选</b>
                          <p>{o.text}</p>
                          <span>{o.result}</span>
                        </div>
                      )
                    })}
                </div>

                <div className="vs-side">
                  {step.need && step.need.length > 0 && (
                    <div className="step-need">
                      <b>准备</b>
                      <span>{step.need.join('、')}</span>
                    </div>
                  )}

                  {step.pitfall && (
                    <div className="step-pit">
                      <b>注意事项</b>
                      <span>{step.pitfall}</span>
                    </div>
                  )}

                  {step.open && (
                    <div className="step-files">
                      <b>直接办理</b>
                      <div className="row wrap mt8" style={{ gap: 7 }}>
                        <button
                          className="chip"
                          style={{ cursor: 'pointer', border: 0 }}
                          onClick={() => {
                            const o = step.open!
                            // 先记下现在停在哪，回来时落回原处
                            useGame.getState().stashRoute({
                              trackId: track.id,
                              stepIndex: index,
                              mode,
                              lineIdx,
                              ci,
                            })
                            if (o.view === 'codex') {
                              useGame
                                .getState()
                                .openCodex((o.tab as 'info' | 'files' | 'path') ?? 'info', o.resCat)
                            } else {
                              useGame.getState().go(o.view as never)
                            }
                          }}
                        >
                          {step.open.label} ›
                        </button>
                      </div>
                    </div>
                  )}

                  {step.files && step.files.length > 0 && (
                    <div className="step-files">
                      <b>资料</b>
                      <div className="row wrap mt8" style={{ gap: 7 }}>
                        {step.files.map((id) => {
                          const f = RES_MAP[id]
                          if (!f) return null
                          if (f.pending) {
                            return (
                              <span key={id} className="chip sand" title={f.desc}>
                                {f.title} · 待补充
                              </span>
                            )
                          }
                          return (
                            <a
                              key={id}
                              className="chip"
                              href={`./${f.file}`}
                              download
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ textDecoration: 'none' }}
                            >
                              {f.title} ↓
                            </a>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {step.links && step.links.length > 0 && (
                    <div className="vs-links">
                      <b>办事地址</b>
                      <div className="row wrap mt8" style={{ gap: 7 }}>
                        {step.links.map((id) => {
                          const l = LINK_MAP[id]
                          if (!l) return null
                          return (
                            <a
                              key={id}
                              className="chip"
                              href={l.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ textDecoration: 'none' }}
                            >
                              {l.title} ↗
                            </a>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="vs-foot">
                <button
                  className={`step-check ${done ? 'on' : ''}`}
                  onClick={() => toggleStep(step.id)}
                >
                  {done ? '✓ 这一步做完了' : '标记为做完'}
                </button>
                <button className="btn ghost" onClick={onClose}>
                  回到路线图
                </button>
                {nxt ? (
                  <button className="btn" onClick={onNext}>
                    下一站 · {nxt.title} ›
                  </button>
                ) : (
                  <button className="btn" onClick={onNext}>
                    这条线走完了 ›
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ═════════════════════════════════════════════
   支线页：左边是这趟路的说明，右边是路
   ═════════════════════════════════════════════ */
export default function Track() {
  const trackId = useGame((s) => s.trackId)
  const doneSteps = useGame((s) => s.doneSteps)
  const stage = useGame((s) => s.stage)
  const decisions = useGame((s) => s.decisions)
  const go = useGame((s) => s.go)
  // 从站里点去别的页面后回来，落回原来那一站、那个界面
  const [restore, setRestore] = useState<RouteReturn | null>(() => {
    const rr = useGame.getState().routeReturn
    return rr && rr.trackId === trackId ? rr : null
  })
  const [openIdx, setOpenIdx] = useState<number | null>(restore?.stepIndex ?? null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const didScroll = useRef(false)

  useEffect(() => {
    if (!restore) return
    useGame.getState().clearRoute()
    setRestore(null)
  }, [restore])

  const t = trackId ? TRACK_MAP[trackId] : undefined
  const g = useMemo(() => geom(t?.steps.length ?? 1), [t?.steps.length])

  if (!t) {
    return (
      <div className="card">
        <p>没有找到这条支线。</p>
        <button className="btn mt14" onClick={() => go('hub')}>
          回主界面
        </button>
      </div>
    )
  }

  const st = stage ? STAGE_MAP[stage] : undefined
  const finished = t.steps.filter((s) => doneSteps.includes(s.id)).length
  const pct = Math.round((finished / t.steps.length) * 100)
  const curIdx = t.steps.findIndex((s) => !doneSteps.includes(s.id))

  // 打开时把当前这一站滚到眼前
  useEffect(() => {
    if (openIdx !== null || !scrollRef.current || didScroll.current) return
    didScroll.current = true
    const k = curIdx < 0 ? t.steps.length - 1 : curIdx
    const node = scrollRef.current.querySelector(`[data-i="${k}"]`) as HTMLElement | null
    if (node) {
      const box = scrollRef.current
      box.scrollTop = Math.max(0, node.offsetTop - box.clientHeight * 0.45)
    }
  }, [openIdx, curIdx, t.steps.length])

  return (
    <div className="stage-wrap">
      <div className="stage stage-map">
        <img className="sm-bg" src={`./img/${t.cover}.webp`} alt="" />
        <div className="sm-veil" />
        <div className="sm-scrim" />

        <aside className="sm-side">
          <button className="sm-back" onClick={() => go('hub')}>
            ← 全部支线
          </button>
          <div className="sm-kind">
            {t.kind === 'main' ? '主线' : '支线'} · {t.steps.length} 站
          </div>
          <h1 className="sm-name">{t.name}</h1>
          <div className="sm-tag">{t.tagline}</div>

          <div className="sm-bar">
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="sm-count">
            {finished} / {t.steps.length} 站走完
          </div>

          <p className="sm-intro">{t.intro}</p>
          {t.source && <p className="sm-src">内容出处：{t.source}</p>}
        </aside>

        <div className="sm-road" ref={scrollRef}>
          <div
            className="pn-canvas"
            style={{ aspectRatio: `${CW} / ${g.h}`, minHeight: t.steps.length * 212 }}
          >
            <svg className="pn-svg" viewBox={`0 0 ${CW} ${g.h}`} preserveAspectRatio="none">
              <path className="pn-track" d={g.full} />
              {curIdx > 0 && (
                <path className="pn-done" d={g.full.split(' C ').slice(0, curIdx).join(' C ')} />
              )}
            </svg>

            {t.steps.map((s, i) => {
              const p = g.pts[i]
              const isDone = doneSteps.includes(s.id)
              const passed = !!st && s.phase < st.phase
              const now = i === curIdx
              const ds = t.decisions.filter((d) => d.stepId === s.id)
              const answered = ds.filter((d) => decisions[d.id]).length
              return (
                <div
                  key={s.id}
                  data-i={i}
                  className={`pn ${isDone ? 'done' : ''} ${now ? 'now' : ''} ${passed ? 'passed' : ''}`}
                  style={{ left: `${(p.x / CW) * 100}%`, top: `${(p.y / g.h) * 100}%` }}
                >
                  <button className="pn-btn" onClick={() => setOpenIdx(i)}>
                    <span className="pn-txt">
                      {isDone ? '✓' : String(i + 1).padStart(2, '0')}
                    </span>
                    {now && <span className="pn-halo" />}
                  </button>
                  <div className="pn-lb">
                    <b>{s.title}</b>
                    <small>
                      {s.when}
                      {s.place ? ` · ${s.place}` : ''}
                    </small>
                    {(answered > 0 || s.pending) && (
                      <small className="pn-tag">
                        {answered > 0 && `岔路 ${answered}/${ds.length}`}
                        {answered > 0 && s.pending ? '　' : ''}
                        {s.pending ? '待补充' : ''}
                      </small>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {t.timeline && t.timeline.length > 0 && (
            <details className="tl">
              <summary className="tl-sum">
                <span className="tl-sum-t">一年里的时间参考</span>
                <span className="tl-sum-s">
                  {t.timeline.length} 条 · 学院群通知里的实际日期，每年会浮动
                </span>
              </summary>
              <ol className="tl-list">
                {t.timeline.map((it, i) => (
                  <li className="tl-row" key={`${it.when}-${i}`}>
                    <div className="tl-when">{it.when}</div>
                    <div className="tl-body">
                      <div className="tl-t">
                        <span className={`chip ${it.kind === '评优' ? 'sand' : 'line'}`}>
                          {it.kind}
                        </span>
                        {it.title}
                      </div>
                      {it.note && <p className="tl-note">{it.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
              {t.timelineNote && <p className="tl-foot">{t.timelineNote}</p>}
            </details>
          )}
        </div>
      </div>

      {openIdx !== null && (
        <NodeScene
          key={t.steps[openIdx].id}
          step={t.steps[openIdx]}
          index={openIdx}
          total={t.steps.length}
          track={t}
          initial={restore}
          onClose={() => setOpenIdx(null)}
          onNext={() => setOpenIdx(openIdx + 1 < t.steps.length ? openIdx + 1 : null)}
        />
      )}
    </div>
  )
}
