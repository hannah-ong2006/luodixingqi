import { useState } from 'react'
import { PATHWAYS, CAREERS } from '../data/paths'
import { LINK_MAP } from '../data/links'

export default function Pathways() {
  const [pid, setPid] = useState(PATHWAYS[0].id)
  const [year, setYear] = useState('大一')

  const p = PATHWAYS.find((x) => x.id === pid)!
  const stage = p.stages.find((s) => s.year === year) ?? p.stages[0]

  return (
    <div>
      <h1 className="h-display">未来规划</h1>
      <p className="muted mt8">
        七条路，全部常开。没人规定大一只能想一件事——先看清楚每条路长什么样，再决定先走哪条。
      </p>


      <div className="divider" />

      <div className="path-tabs">
        {PATHWAYS.map((x) => (
          <button
            key={x.id}
            className={`path-tab ${pid === x.id ? 'on' : ''}`}
            onClick={() => {
              setPid(x.id)
              setYear('大一')
            }}
          >
            {x.name}
          </button>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 20 }}>{p.name}</h2>
        <p className="muted mt8">{p.tagline}</p>
      </div>

      <h2 className="h-section">关键门槛</h2>
      <div className="card" style={{ marginBottom: 22 }}>
        <ul className="gate-list">
          {p.gates.map((g, i) => (
            <li key={i}>{g}</li>
          ))}
        </ul>
      </div>

      <h2 className="h-section">分阶段：每年该干什么</h2>
      <div className="stage-line">
        {p.stages.map((s) => (
          <button
            key={s.year}
            className={`stage-dot ${year === s.year ? 'on' : ''}`}
            onClick={() => setYear(s.year)}
          >
            {s.year}
          </button>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 22 }}>
        <div className="field-label">能力水平</div>
        <p style={{ fontSize: 14.5 }}>{stage.ability}</p>
        <div className="field-label mt14">获取方式</div>
        <p style={{ fontSize: 14.5 }}>{stage.action}</p>
      </div>

      {p.id === 'employ' && (
        <>
          <h2 className="h-section">五个岗位方向</h2>
          <div className="idx-grid" style={{ marginBottom: 22 }}>
            {CAREERS.map((c) => (
              <div className="card" key={c.id}>
                <div className="mt" style={{ fontFamily: 'var(--serif)', fontWeight: 600 }}>
                  {c.title}
                </div>
                <div className="mt8" style={{ fontSize: 13 }}>
                  <b className="muted">专业学科能力</b> {c.academic}
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  <b className="muted">业务技能要求</b> {c.skill}
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  <b className="muted">综合素质能力</b> {c.soft}
                </div>
                <div className="mt8">
                  <span className="chip blue">{c.industries}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="h-section">典型去向</h2>
      <div className="card" style={{ marginBottom: 22 }}>
        <ul className="gate-list">
          {p.destinations.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      </div>

      <h2 className="h-section">去哪儿办</h2>
      <div className="row wrap" style={{ gap: 8, marginBottom: 22 }}>
        {p.links.map((id) => {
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

      <p className="tiny">
        数据来源：{p.source}。学院成长路径目前只覆盖「电波传播与天线」一个专业，
        其余专业的阶段数据还是空的，界面里如实标注为"待补充"，没有编。
      </p>
    </div>
  )
}
