import { useState } from 'react'
import { CODEX } from '../data/scenes'
import { LINK_MAP } from '../data/links'
import { useGame } from '../store'
import ResLibrary from '../components/ResLibrary'
import Pathways from './Pathways'

const CATS = ['全部', '学业', '生活', '党团', '奖助', '未来'] as const

export default function Codex() {
  const tab = useGame((s) => s.codexTab)
  const setTab = useGame((s) => s.setCodexTab)
  const resCat = useGame((s) => s.resCat)
  const setResCat = useGame((s) => s.setResCat)

  return (
    <div>
      <h1 className="h-display">资料库</h1>
      <p className="muted mt8">
        规则、日期、办事地点、能直接下载的表和模板，还有几条长期路线的样子。全部有出处。
      </p>


      <div className="seg mt14">
        <button className={`seg-btn ${tab === 'info' ? 'on' : ''}`} onClick={() => setTab('info')}>
          信息条目
        </button>
        <button className={`seg-btn ${tab === 'files' ? 'on' : ''}`} onClick={() => setTab('files')}>
          文件与模板
        </button>
        <button className={`seg-btn ${tab === 'path' ? 'on' : ''}`} onClick={() => setTab('path')}>
          未来规划
        </button>
      </div>

      {tab === 'files' ? (
        <ResLibrary key={resCat} initialCat={resCat} onCat={setResCat} />
      ) : tab === 'path' ? (
        <Pathways />
      ) : (
        <InfoList />
      )}
    </div>
  )
}

function InfoList() {
  const [cat, setCat] = useState<(typeof CATS)[number]>('全部')
  const [open, setOpen] = useState<string | null>(CODEX[0]?.id ?? null)
  const codex = useGame((s) => s.codex)

  const list = cat === '全部' ? CODEX : CODEX.filter((c) => c.category === cat)

  return (
    <div>
      <div className="path-tabs mt14">
        {CATS.map((c) => (
          <button key={c} className={`path-tab ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="idx-grid">
        {list.map((c) => {
          const isOpen = open === c.id
          const seen = codex.includes(c.id)
          return (
            <div className="card" key={c.id}>
              <button
                className="row between"
                style={{ width: '100%', textAlign: 'left' }}
                onClick={() => setOpen(isOpen ? null : c.id)}
              >
                <span style={{ fontFamily: 'var(--serif)', fontSize: 16, fontWeight: 600 }}>
                  {c.title}
                </span>
                <span className="row" style={{ gap: 8 }}>
                  {seen && <span className="chip">已读过</span>}
                  <span className="chip line">{c.category}</span>
                  <span className="ext">{isOpen ? '▴' : '▾'}</span>
                </span>
              </button>

              {isOpen && (
                <div className="mt14">
                  {c.body.map((b, i) => (
                    <p key={i} style={{ fontSize: 14, lineHeight: 1.85, marginBottom: 6 }}>
                      {b}
                    </p>
                  ))}
                  {c.source && <p className="tiny mt8">出处：{c.source}</p>}
                  {c.links?.length ? (
                    <div className="row wrap mt8" style={{ gap: 8 }}>
                      {c.links.map((id) => {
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
                  ) : null}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
