import { useState } from 'react'
import { useGame } from '../store'
import { TRACKS, PATH_CHOICES } from '../data/tracks'
import { STAGE_MAP } from '../data/setup'
import type { Track } from '../types'

const MAJOR_NAME: Record<string, string> = {
  geophysics: '地球物理学 · 强基班',
  radio: '电波传播与天线',
  hongyi: '数智地空 · 弘毅班',
}

function greet() {
  const h = new Date().getHours()
  if (h < 5) return '夜深了'
  if (h < 11) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
}

export default function Hub() {
  const identity = useGame((s) => s.identity)
  const stage = useGame((s) => s.stage)
  const path = useGame((s) => s.path)
  const doneSteps = useGame((s) => s.doneSteps)
  const decisions = useGame((s) => s.decisions)
  const openTrack = useGame((s) => s.openTrack)
  const pinned = useGame((s) => s.pinned)
  const togglePin = useGame((s) => s.togglePin)
  const go = useGame((s) => s.go)
  const [picking, setPicking] = useState(false)

  if (!identity) {
    return (
      <div className="card">
        <p>尚未建立角色。</p>
        <button className="btn mt14" onClick={() => useGame.getState().startNew()}>
          去创建
        </button>
      </div>
    )
  }

  const st = stage ? STAGE_MAP[stage] : undefined
  const pc = PATH_CHOICES.find((p) => p.id === path)
  const heroCut =
    identity.gender === 'male' ? './img/portrait-male-cut.webp' : './img/portrait-female-cut.webp'

  /** 没自己选过时，按未来方向给一套；生活这条不管选什么方向都放进来 */
  const base = pc ? pc.tracks : TRACKS.slice(0, 4).map((t) => t.id)
  const fallback = TRACKS.filter((t) => t.id === 'life' || base.includes(t.id))
  const recommended = pinned.length > 0 ? TRACKS.filter((t) => pinned.includes(t.id)) : fallback
  const others = TRACKS.filter((t) => !recommended.some((r) => r.id === t.id))

  const progress = (t: Track) => {
    const passed = st ? t.steps.filter((s) => s.phase < st.phase).length : 0
    const done = t.steps.filter((s) => doneSteps.includes(s.id)).length
    return { total: t.steps.length, finished: Math.max(passed, done), passed }
  }

  const trackCard = (t: Track) => {
    const p = progress(t)
    const pct = Math.round((p.finished / Math.max(1, p.total)) * 100)
    const forks = t.decisions.length
    const answered = t.decisions.filter((d) => decisions[d.id]).length
    return (
      <button key={t.id} className="hm-card" onClick={() => openTrack(t.id)}>
        <span className="hm-card-top">
          <span className="hm-card-name">
            {t.name}
            {t.kind === 'main' && <em>主线</em>}
          </span>
          <span className="hm-card-pct">{pct}%</span>
        </span>
        <span className="hm-card-tag">{t.tagline}</span>
        <span className="hm-card-bar">
          <i style={{ width: `${pct}%` }} />
        </span>
        <span className="hm-card-meta">
          {p.finished}/{p.total} 站
          {forks > 0 && ` · 岔路 ${answered}/${forks}`}
          {p.passed > 0 && ` · ${p.passed} 站已过时间点`}
        </span>
      </button>
    )
  }

  return (
    <div className="stage-wrap">
      <div className="stage stage-home">
        <img className="hm-bg" src="./img/bg-entrance.webp" alt="" />
        <div className="hm-wash" />

        <div className="hm-char" aria-hidden>
          <img src={heroCut} alt="" />
        </div>

        <header className="hm-top">
          <div className="hm-brand">
            珞地星启
            <span className="hm-brand-sub">地空学生指南</span>
          </div>
          <nav className="hm-menu">
            <button onClick={() => go('plan')}>课表与方案</button>
            <button onClick={() => go('portal')}>珞珈直达</button>
            <button onClick={() => go('codex')}>资料库</button>
            <button onClick={() => go('records')}>成长经历</button>
            <button onClick={() => go('lifebook')}>生活清单</button>
            <button onClick={() => go('inbox')}>信箱</button>
            <button onClick={() => go('saves')}>存档</button>
            <button onClick={() => go('setup')}>改资料</button>
          </nav>
        </header>

        <div className="hm-body">
          <div className="hm-hi">
            <div className="hm-day">{greet()}</div>
            <h1 className="hm-name">{identity.name}</h1>
            <div className="hm-meta">
              {identity.grade} 级 · {MAJOR_NAME[identity.major] ?? '地空学院'}
            </div>
          </div>

          <div className="hm-sec">
            <span className="hm-sec-t">支线</span>
            <button
              className={`hm-pick-btn ${picking ? 'on' : ''}`}
              onClick={() => setPicking(!picking)}
            >
              {picking ? '完成' : '选择支线'}
            </button>
          </div>

          {picking && (
            <div className="hm-pickset">
              <p className="hm-pick-hint">
                点一下选中，可以选多条；不选时按未来方向推荐。所有支线随时可进。
              </p>
              <div className="hm-pick-list">
                {TRACKS.map((t) => {
                  const on = pinned.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      className={`hm-pick ${on ? 'on' : ''}`}
                      onClick={() => togglePin(t.id)}
                    >
                      <span className="hm-pick-chk">{on ? '✓' : '+'}</span>
                      <span className="hm-pick-n">{t.name}</span>
                      <span className="hm-pick-k">
                        {t.kind === 'main' ? '主线' : `${t.steps.length} 站`}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="hm-grid">{recommended.map(trackCard)}</div>

          {others.length > 0 && (
            <div className="hm-more">
              <span className="hm-more-t">其它支线</span>
              {others.map((t) => (
                <button key={t.id} className="hm-chip" onClick={() => openTrack(t.id)}>
                  {t.name} ›
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
