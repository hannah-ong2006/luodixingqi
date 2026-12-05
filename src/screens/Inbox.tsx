import { useCallback, useEffect, useState } from 'react'
import { useGame } from '../store'
import { NOTE_KINDS } from '../types'
import type { NoteItem, NoteKind } from '../types'
import { ADMIN_LABEL, readProfiles, removeProfile, setProfilePass, type Role } from '../profiles'
import { remoteApi, remoteIsDesktop } from '../remote'

const fmt = (t: number) => {
  const d = new Date(t)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${mi}`
}

/** 管账号那一页要显示的一行，本机和服务器两种来源都归到这个形状 */
interface AccRow {
  id: string
  name: string
  role: Role
  updatedAt: number
  info: string
}

export default function Inbox() {
  const role = useGame((s) => s.role)
  return role === 'admin' ? <AdminInbox /> : <StudentInbox />
}

/* ── 普通账号：只能寄信 ─────────────────────────────── */
function StudentInbox() {
  const notes = useGame((s) => s.notes)
  const inboxUrl = useGame((s) => s.inboxUrl)
  const profileId = useGame((s) => s.profileId)
  const remote = useGame((s) => s.remote)
  const addNote = useGame((s) => s.addNote)
  const markNote = useGame((s) => s.markNote)
  const removeNote = useGame((s) => s.removeNote)
  const say = useGame((s) => s.say)

  const [kind, setKind] = useState<NoteKind>('想要的功能')
  const [text, setText] = useState('')
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)
  /** 服务器模式：我寄出的留言从服务器拉 */
  const [mineRemote, setMineRemote] = useState<NoteItem[] | null>(null)

  const loadMine = useCallback(async () => {
    try {
      setMineRemote(await remoteApi.myNotes())
    } catch {
      /* 拉不到就先显示空，发送还能用 */
    }
  }, [])

  useEffect(() => {
    if (remote) loadMine()
  }, [remote, loadMine])

  const mine = remote ? mineRemote ?? [] : notes.filter((n) => n.fromId === profileId)

  /** 服务器模式直接寄到服务器；本机模式只留在本机，或寄到你填的接收地址 */
  const send = async (n: NoteItem) => {
    if (remote) {
      try {
        await remoteApi.sendNote(n.kind, n.text, n.contact ?? '')
        await loadMine()
        removeNote(n.id)
        return true
      } catch (e) {
        markNote(n.id, false, e instanceof Error ? e.message : '发送失败')
        return false
      }
    }

    if (!inboxUrl) {
      markNote(n.id, true, undefined)
      return true
    }
    setBusy(true)
    try {
      const res = await fetch(inboxUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: '珞地星启',
          to: ADMIN_LABEL,
          id: n.id,
          kind: n.kind,
          text: n.text,
          contact: n.contact ?? '',
          from: n.from ?? '',
          createdAt: new Date(n.createdAt).toISOString(),
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      markNote(n.id, true, undefined)
      return true
    } catch (e) {
      markNote(n.id, false, e instanceof Error ? e.message : '发送失败')
      return false
    } finally {
      setBusy(false)
    }
  }

  const submit = async () => {
    const t = text.trim()
    if (!t) {
      say('先写点什么')
      return
    }
    setBusy(true)
    try {
      if (remote) {
        await remoteApi.sendNote(kind, t, contact.trim())
        setText('')
        setContact('')
        await loadMine()
        say('已经寄给管理员了')
        return
      }
      const n = addNote(kind, t, contact)
      setText('')
      setContact('')
      const ok = await send(n)
      if (ok) say('已经寄给管理员了')
    } catch (e) {
      say(e instanceof Error ? e.message : '没寄出去，再试一次')
    } finally {
      setBusy(false)
    }
  }

  const del = async (n: NoteItem) => {
    if (remote) {
      try {
        await remoteApi.deleteNote(n.id)
        await loadMine()
      } catch (e) {
        say(e instanceof Error ? e.message : '删不掉')
      }
      return
    }
    removeNote(n.id)
  }

  return (
    <div>
      <h1 className="h-display">信箱</h1>
      <p className="muted mt8">
        想加什么功能、哪一步不好用、哪句话写错了，写在这里，寄给管理员。
        写清楚在哪一页、希望改成什么样，管理员收到的就是这段原文。
      </p>


      <div className="card mt18">
        <div className="row wrap" style={{ gap: 7 }}>
          {NOTE_KINDS.map((k) => (
            <button
              key={k}
              className={`path-tab ${kind === k ? 'on' : ''}`}
              onClick={() => setKind(k)}
            >
              {k}
            </button>
          ))}
        </div>

        <textarea
          className="info-paste mt12"
          rows={5}
          placeholder={
            '例如：\n页面：生活 → 网购取件\n问题：菜鸟驿站几点关门没写\n希望改成：写明营业时间'
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div className="row wrap mt12" style={{ gap: 10 }}>
          <input
            className="text-input"
            style={{ maxWidth: 260 }}
            placeholder="联系方式（可不填）"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
          <button className="btn" onClick={submit} disabled={busy}>
            {busy ? '正在送出…' : '寄给管理员'}
          </button>
        </div>
        <p className="tiny mt8">
          {remote
            ? remoteIsDesktop()
              ? '留言存在这台电脑上，服务器上的管理员收不到。'
              : '留言存在服务器上，管理员在任何一台电脑登录都能看到。'
            : inboxUrl
              ? '这台电脑没连服务器，留言会寄到你填的接收地址。'
              : '这台电脑没连服务器，留言只留在本机，管理员收不到。管理员只在服务器那边有一个。'}
        </p>
      </div>

      <div className="card mt18">
        <div className="row between">
          <h2 className="h-section" style={{ marginTop: 0 }}>
            我寄出的
          </h2>
          <span className="tiny">{mine.length} 条</span>
        </div>

        {mine.length === 0 ? (
          <p className="muted mt8">还没有留言。</p>
        ) : (
          <ul className="note-list">
            {mine.map((n) => (
              <li key={n.id} className="note-item">
                <div className="note-head">
                  <span className="chip line">{n.kind}</span>
                  <span className="tiny">{fmt(n.createdAt)}</span>
                  {n.sent ? (
                    <span className="chip">已送达</span>
                  ) : (
                    <span className="chip sand">没发出去</span>
                  )}
                </div>
                <p className="note-text">{n.text}</p>
                {n.contact && <p className="tiny">联系方式：{n.contact}</p>}
                {n.error && <p className="tiny">原因：{n.error}</p>}
                <div className="row mt8" style={{ gap: 8 }}>
                  {!n.sent && (
                    <button className="btn ghost sm" onClick={() => send(n)} disabled={busy}>
                      再发一次
                    </button>
                  )}
                  <button className="btn ghost sm" onClick={() => del(n)}>
                    删掉
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/* ── 管理员：收信 + 管账号 ──────────────────────────── */
function AdminInbox() {
  const notes = useGame((s) => s.notes)
  const inboxUrl = useGame((s) => s.inboxUrl)
  const setInboxUrl = useGame((s) => s.setInboxUrl)
  const removeNote = useGame((s) => s.removeNote)
  const say = useGame((s) => s.say)
  const me = useGame((s) => s.profileId)
  const remote = useGame((s) => s.remote)
  const acct = useGame((s) => s.acct)

  const [url, setUrl] = useState(inboxUrl)
  const [tab, setTab] = useState<'in' | 'acc'>('in')
  const [kindFilter, setKindFilter] = useState<'全部' | NoteKind>('全部')
  const [rows, setRows] = useState<AccRow[]>([])
  const [got, setGot] = useState<NoteItem[] | null>(null)

  const loadAcc = useCallback(async () => {
    if (remote) {
      try {
        const list = await remoteApi.accounts()
        setRows(
          list.map((a) => ({
            id: a.id,
            name: a.name,
            role: a.role,
            updatedAt: a.updatedAt,
            info: `${a.hasIdentity ? '建好角色' : '还没建角色'} · 完成 ${a.done} 站`,
          })),
        )
      } catch (e) {
        say(e instanceof Error ? e.message : '拉不到账号列表')
      }
      return
    }
    setRows(
      readProfiles().map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        updatedAt: p.updatedAt,
        info: p.data.identity
          ? `角色：${p.data.identity.name} · 完成 ${p.data.doneSteps.length} 站 · 课表 ${p.data.timetable.length} 节`
          : '还没建角色',
      })),
    )
  }, [remote, say])

  const loadNotes = useCallback(async () => {
    if (!remote) return
    try {
      setGot(await remoteApi.allNotes())
    } catch (e) {
      say(e instanceof Error ? e.message : '拉不到留言')
    }
  }, [remote, say])

  useEffect(() => {
    loadAcc()
    loadNotes()
  }, [loadAcc, loadNotes])

  const allNotes = remote ? got ?? [] : notes
  const meName = remote ? acct?.name ?? '管理员' : rows.find((r) => r.id === me)?.name ?? '管理员'
  const shown = kindFilter === '全部' ? allNotes : allNotes.filter((n) => n.kind === kindFilter)

  const resetPass = async (r: AccRow) => {
    const pass = prompt(`给「${r.name}」设一个新密码（至少 4 位）`)
    if (!pass) return
    if (pass.trim().length < 4) return say('至少 4 位')
    if (remote) {
      try {
        await remoteApi.setUserPassword(r.id, pass.trim())
        say(`「${r.name}」的密码改好了`)
      } catch (e) {
        say(e instanceof Error ? e.message : '改不了')
      }
      return
    }
    setProfilePass(r.id, pass.trim())
    loadAcc()
    say(`「${r.name}」的密码改好了`)
  }

  const delAcc = async (r: AccRow) => {
    if (!confirm(`删掉「${r.name}」这份账号？进度会一起没有。`)) return
    if (remote) {
      try {
        await remoteApi.deleteUser(r.id)
        await loadAcc()
        say(`「${r.name}」删掉了`)
      } catch (e) {
        say(e instanceof Error ? e.message : '删不掉')
      }
      return
    }
    if (!removeProfile(r.id)) return say('至少要留一个管理员账号，这个删不了')
    loadAcc()
    say(`「${r.name}」删掉了`)
  }

  const delNote = async (n: NoteItem) => {
    if (remote) {
      try {
        await remoteApi.deleteNote(n.id)
        await loadNotes()
      } catch (e) {
        say(e instanceof Error ? e.message : '删不掉')
      }
      return
    }
    removeNote(n.id)
  }

  return (
    <div>
      <h1 className="h-display">{meName} · 信箱</h1>
      <p className="muted mt8">
        {remote
          ? '管理员账号收信、管服务器上的账号。别的账号只有寄信那一半，看不到这里。'
          : '管理员账号收信、管本机账号。别的账号只有寄信那一半，看不到这里。'}
      </p>


      <div className="row wrap mt14" style={{ gap: 8 }}>
        <button
          className={`path-tab ${tab === 'in' ? 'on' : ''}`}
          onClick={() => setTab('in')}
        >
          收到的留言（{allNotes.length}）
        </button>
        <button
          className={`path-tab ${tab === 'acc' ? 'on' : ''}`}
          onClick={() => {
            setTab('acc')
            loadAcc()
          }}
        >
          管理账号（{rows.length}）
        </button>
      </div>

      {tab === 'in' && (
        <>
          <div className="card mt18">
            <div className="row wrap" style={{ gap: 7 }}>
              {(['全部', ...NOTE_KINDS] as const).map((k) => (
                <button
                  key={k}
                  className={`path-tab ${kindFilter === k ? 'on' : ''}`}
                  onClick={() => setKindFilter(k)}
                >
                  {k}
                </button>
              ))}
              {remote && (
                <button className="tiny link-btn" onClick={loadNotes}>
                  刷新
                </button>
              )}
            </div>

            {shown.length === 0 ? (
              <p className="muted mt14">还没有留言。</p>
            ) : (
              <ul className="note-list mt14">
                {shown.map((n) => (
                  <li key={n.id} className="note-item">
                    <div className="note-head">
                      <span className="chip line">{n.kind}</span>
                      <span className="tiny">{fmt(n.createdAt)}</span>
                      <span className="chip">{n.from ?? '没建角色的账号'}</span>
                    </div>
                    <p className="note-text">{n.text}</p>
                    {n.contact && <p className="tiny">联系方式：{n.contact}</p>}
                    <div className="row mt8" style={{ gap: 8 }}>
                      <button className="btn ghost sm" onClick={() => delNote(n)}>
                        处理完，删掉
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="row between mt18">
              <div className="field-label" style={{ margin: 0 }}>
                导出
              </div>
              <button
                className="tiny link-btn"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(allNotes, null, 2)], {
                    type: 'application/json',
                  })
                  const a = document.createElement('a')
                  a.href = URL.createObjectURL(blob)
                  a.download = `ljsq-notes-${Date.now()}.json`
                  a.click()
                  URL.revokeObjectURL(a.href)
                }}
              >
                导出 JSON
              </button>
            </div>
          </div>

          {!remote && (
            <div className="card mt18">
              <div className="field-label">跨设备收信的接口地址（没有就留空）</div>
              <div className="row wrap mt8" style={{ gap: 8 }}>
                <input
                  className="text-input"
                  style={{ flex: 1, minWidth: 240 }}
                  value={url}
                  placeholder="https://你的接口地址"
                  onChange={(e) => setUrl(e.target.value)}
                />
                <button
                  className="btn sm"
                  onClick={() => {
                    setInboxUrl(url)
                    setUrl(url.trim())
                    say('接收地址存好了')
                  }}
                >
                  保存
                </button>
              </div>
              <p className="tiny mt8">
                留空时留言只在这台设备里流转：同学写信 → 本机留言表 → 你登录后在这里看到。
                换设备收信要接服务器。
              </p>
            </div>
          )}
        </>
      )}

      {tab === 'acc' && (
        <div className="card mt18">
          <div className="row between">
            <div className="field-label" style={{ margin: 0 }}>
              {remote ? '服务器上的账号' : '本机上的账号'}
            </div>
            <button className="tiny link-btn" onClick={loadAcc}>
              刷新
            </button>
          </div>
          <ul className="note-list mt14">
            {rows.map((r) => (
              <li key={r.id} className="note-item">
                <div className="note-head">
                  <span className="chip line">{r.name}</span>
                  <span className="chip">{r.role === 'admin' ? '管理员' : '普通账号'}</span>
                  {r.id === me && <span className="chip sand">当前账号</span>}
                  <span className="tiny">上次打开 {fmt(r.updatedAt)}</span>
                </div>
                <p className="tiny">{r.info}</p>
                <div className="row mt8" style={{ gap: 8 }}>
                  <button className="btn ghost sm" onClick={() => resetPass(r)}>
                    改密码
                  </button>
                  {r.id !== me && (
                    <button className="btn ghost sm" onClick={() => delAcc(r)}>
                      删掉
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="tiny mt12">
            {remote
              ? remoteIsDesktop()
                ? '账号存在这台电脑上。管理员账号可以有好几个，但至少要留一个。'
                : '账号存在服务器上，换一台电脑登录还在。管理员账号可以有好几个，但至少要留一个。'
              : '账号存在这台设备的浏览器里，管的是本机档案。管理员账号可以有好几个，但至少要留一个，都删了就没人管账号了。'}
          </p>
        </div>
      )}
    </div>
  )
}
