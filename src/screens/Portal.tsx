import { useEffect, useRef, useState } from 'react'
import { PORTAL_LINKS, PORTAL_GROUPS } from '../data/links'
import { useGame } from '../store'

const OVR_KEY = 'ljsq-link-overrides-v1'

function loadOverrides(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(OVR_KEY) || '{}')
  } catch {
    return {}
  }
}

export default function Portal() {
  const say = useGame((s) => s.say)
  const [q, setQ] = useState('')
  const [ovr, setOvr] = useState<Record<string, string>>(loadOverrides)
  const pending = useRef<string | null>(null)

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && pending.current) {
        const t = pending.current
        pending.current = null
        say(`回到「${t}」了。办完接着往下走。`)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [say])

  const kw = q.trim()
  const list = kw
    ? PORTAL_LINKS.filter(
        (l) =>
          l.title.includes(kw) ||
          l.desc.includes(kw) ||
          l.group.includes(kw) ||
          (l.tip ?? '').includes(kw),
      )
    : PORTAL_LINKS

  const open = (title: string, id: string, fallback: string) => {
    pending.current = title
    window.open(ovr[id] || fallback, '_blank', 'noopener,noreferrer')
  }

  const edit = (id: string, title: string, fallback: string) => {
    const v = window.prompt(
      `把「${title}」的真实地址粘进来。\n\n登录后在那个页面复制地址栏的完整网址即可，只保存在你这台设备上。\n留空则恢复默认地址。`,
      ovr[id] || fallback,
    )
    if (v === null) return
    const next = { ...ovr }
    const t = v.trim()
    if (!t || t === fallback) delete next[id]
    else next[id] = t
    setOvr(next)
    localStorage.setItem(OVR_KEY, JSON.stringify(next))
    say(t ? '地址已保存。' : '已恢复默认地址。')
  }

  return (
    <div>
      <div className="portal-hero">
        <h2>珞珈直达</h2>
        <p>
          每一个入口都是学校真实的页面。点一下，新标签打开，登录一次之后浏览器就记住了，
          下次直接进到里面。
        </p>
      </div>

      <div className="portal-note">
        <span>①</span>
        <span>
          智慧珞珈的服务器设置了 <b>禁止被其他网页嵌入</b>（X-Frame-Options: SAMEORIGIN），
          所以不能在游戏里直接用内嵌窗口登录。这里改成「新标签直达 + 回来自动接着走」，
          体验上是一样的，也不用把你的账号密码交给任何第三方页面。
        </span>
      </div>

      <div className="portal-note" style={{ background: 'var(--blue-100)', color: 'var(--blue-700)' }}>
        <span>②</span>
        <span>
          <b>选课</b>和<b>大创</b>已经做成一键直达页，点开就是那个界面。
          别的页面想精准跳，就在那边打开它、复制地址栏，点卡片右下角的 <b>改地址</b> 粘进来。
          改完只存在你本机。
        </span>
      </div>

      <input
        className="text-input"
        placeholder="搜一下：选课 / 大创 / 校园卡 / 团组织 / 出国"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <div className="mt22">
        {PORTAL_GROUPS.map((g) => {
          const group = list.filter((l) => l.group === g)
          if (!group.length) return null
          return (
            <section key={g} style={{ marginBottom: 26 }}>
              <h2 className="h-section">{g}</h2>
              <div className="link-grid">
                {group.map((l) => {
                  const custom = !!ovr[l.id]
                  return (
                    <div
                      key={l.id}
                      className="link-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => open(l.title, l.id, l.url)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') open(l.title, l.id, l.url)
                      }}
                    >
                      <span className="lt">
                        <span>{l.title}</span>
                        <span className="ext">↗</span>
                      </span>
                      <span className="ld">{l.desc}</span>
                      {l.tip && <span className="ltip">{l.tip}</span>}
                      <span className="row between" style={{ gap: 6 }}>
                        <span className="row wrap" style={{ gap: 6 }}>
                          {l.needLogin && <span className="chip line">需登录</span>}
                          {custom ? (
                            <span className="chip">已改自定义地址</span>
                          ) : l.status === 'verified' ? (
                            <span className="chip">地址已验证</span>
                          ) : (
                            <span className="chip sand">地址待核验</span>
                          )}
                        </span>
                        <button
                          className="chip line"
                          onClick={(e) => {
                            e.stopPropagation()
                            edit(l.id, l.title, l.url)
                          }}
                        >
                          改地址
                        </button>
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
        {!list.length && <p className="muted">没有匹配的入口。换个词试试。</p>}
      </div>
    </div>
  )
}
