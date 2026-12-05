import { useEffect, useRef, useState } from 'react'
import { askAI, loadConfig, saveConfig, PROVIDER_LABEL } from '../lib/ai'
import type { AIConfig, Msg, Provider } from '../lib/ai'

const NAME_KEY = 'ljsq-mascot-v1'

function loadName(): string {
  try {
    const raw = localStorage.getItem(NAME_KEY)
    return raw ? ((JSON.parse(raw) as { name?: string }).name ?? '') : ''
  } catch {
    return ''
  }
}

function storeName(n: string) {
  localStorage.setItem(NAME_KEY, JSON.stringify({ name: n }))
}

const QUICK = ['军训安排', '大一怎么选课', '推免加分怎么算', '入党流程与时间']

const HELLO = '学院的事按资料回答；没有资料的内容会标「待补充」。'

export default function Companion() {
  const [open, setOpen] = useState(false)
  const [showCfg, setShowCfg] = useState(false)
  const [cfg, setCfg] = useState<AIConfig>(loadConfig)
  const [name, setName] = useState<string>(loadName)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(() => !loadName())
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: HELLO }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [via, setVia] = useState<string>('')
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    boxRef.current?.scrollTo({ top: 9e9, behavior: 'smooth' })
  }, [msgs, open, editing])

  const commitName = () => {
    const n = draft.trim()
    if (!n) return
    setName(n)
    storeName(n)
    setEditing(false)
    setDraft('')
  }

  const send = async (text?: string) => {
    const q = (text ?? input).trim()
    if (!q || busy) return
    const next: Msg[] = [...msgs, { role: 'user', content: q }]
    setMsgs(next)
    setInput('')
    setBusy(true)
    const r = await askAI(next, cfg)
    setVia(r.via)
    setMsgs([...next, { role: 'assistant', content: r.text }])
    setBusy(false)
  }

  const update = (patch: Partial<AIConfig>) => {
    const c = { ...cfg, ...patch }
    setCfg(c)
    saveConfig(c)
  }

  return (
    <>
      <button
        className={`companion-fab ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="助手"
      >
        <img src="./img/mascot.webp" alt="" />
      </button>

      {open && (
        <div className="companion">
          <div className="cp-head">
            <img className="cp-ava" src="./img/mascot.webp" alt="" />
            <div className="cp-id">
              {editing ? (
                <div className="cp-edit-row">
                  <input
                    className="text-input"
                    value={draft}
                    placeholder="姓名"
                    aria-label="姓名"
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitName()
                    }}
                  />
                  <button className="cp-mini" onClick={commitName} disabled={!draft.trim()}>
                    确认
                  </button>
                </div>
              ) : (
                <button
                  className="cp-name"
                  onClick={() => {
                    setDraft(name)
                    setEditing(true)
                  }}
                >
                  {name}
                  <span className="cp-rename">改名</span>
                </button>
              )}
              <div className="cp-sub">
                {busy ? '正在查资料…' : via ? `来源：${via}` : PROVIDER_LABEL[cfg.provider]}
              </div>
            </div>
            <button className="cp-cfg-btn" onClick={() => setShowCfg((v) => !v)}>
              设置
            </button>
          </div>

          {showCfg && (
            <div className="cp-cfg">
              <div className="field-label">模型来源</div>
              <div className="opt-row">
                {(['lmstudio', 'platform', 'preset'] as Provider[]).map((p) => (
                  <button
                    key={p}
                    className={`opt ${cfg.provider === p ? 'on' : ''}`}
                    onClick={() => update({ provider: p })}
                  >
                    {PROVIDER_LABEL[p]}
                  </button>
                ))}
              </div>
              {cfg.provider !== 'preset' && (
                <>
                  <div className="field-label mt14">接口地址</div>
                  <input
                    className="text-input"
                    value={cfg.baseUrl}
                    onChange={(e) => update({ baseUrl: e.target.value })}
                    placeholder="http://localhost:1234/v1"
                  />
                  <div className="field-label mt14">模型名</div>
                  <input
                    className="text-input"
                    value={cfg.model}
                    onChange={(e) => update({ model: e.target.value })}
                    placeholder="qwen/qwen3.5-9b"
                  />
                  <div className="field-label mt14">API Key（只存本机，不写进代码）</div>
                  <input
                    className="text-input"
                    type="password"
                    value={cfg.apiKey}
                    onChange={(e) => update({ apiKey: e.target.value })}
                    placeholder="没有就留空"
                  />
                </>
              )}
              <p className="tiny mt8">
                连不上自动退回内置知识库。LM Studio 需先启动 Local Server。
              </p>
            </div>
          )}

          <div className="cp-body" ref={boxRef}>
            {msgs.map((m, i) => (
              <div key={i} className={`bubble ${m.role}`}>
                {m.content}
              </div>
            ))}
            {busy && <div className="bubble assistant typing">…</div>}
          </div>

          <div className="cp-quick">
            {QUICK.map((q) => (
              <button key={q} className="chip line" onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>

          <div className="cp-input">
            <input
              className="text-input"
              value={input}
              placeholder="请输入问题"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') send()
              }}
            />
            <button className="btn" onClick={() => send()} disabled={busy}>
              发送
            </button>
          </div>
        </div>
      )}
    </>
  )
}
