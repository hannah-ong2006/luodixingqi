import { useEffect, useState } from 'react'
import { useGame } from '../store'
import { hashPass, newProfile, readProfiles, writeProfiles, type Profile } from '../profiles'
import { detectRemote, remoteApi, remoteHasAdmin, remoteIsDesktop } from '../remote'

type Mode = 'login' | 'create'

export default function Boot() {
  const loadProfile = useGame((s) => s.loadProfile)
  const loadRemote = useGame((s) => s.loadRemote)

  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  /** 先问一下有没有服务器：有就连服务器，没有就用本机档案 */
  const [checking, setChecking] = useState(true)
  const [remote, setRemote] = useState(false)
  const [adminOnServer, setAdminOnServer] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const on = await detectRemote()
      if (!alive) return
      setRemote(on)
      if (on) {
        setAdminOnServer(remoteHasAdmin())
        // 上次登录的还在有效期，就直接进去，不用再输一遍密码
        const hit = await remoteApi.me()
        if (!alive) return
        if (hit) {
          loadRemote(hit.user, hit.data)
          return
        }
      }
      if (alive) setChecking(false)
    })()
    return () => {
      alive = false
    }
  }, [loadRemote])

  const reset = (m: Mode) => {
    setMode(m)
    setName('')
    setPass('')
    setErr('')
  }

  const enter = (p: Profile) => {
    loadProfile(p)
    // 管理员登录后直接进收件箱
    if (p.role === 'admin') useGame.getState().go('inbox')
  }

  const login = async () => {
    const n = name.trim()
    if (!n) {
      setErr('先填账号姓名')
      return
    }
    if (!pass) {
      setErr('再填密码')
      return
    }

    if (remote) {
      setBusy(true)
      try {
        const { user, data } = await remoteApi.login(n, pass)
        loadRemote(user, data)
      } catch (e) {
        setErr(e instanceof Error ? e.message : '登录没成功，再试一次')
      } finally {
        setBusy(false)
      }
      return
    }

    const p = readProfiles().find((x) => x.name === n)
    if (!p) {
      setErr('这台电脑上没有这个姓名的账号，第一次来就点「新建账号」')
      return
    }
    if (hashPass(pass) !== p.hash) {
      setErr('密码不对，再试一次')
      return
    }
    enter(p)
  }

  const create = async () => {
    const n = name.trim()
    if (!n) {
      setErr('先填账号姓名')
      return
    }
    if (n.length > 12) {
      setErr('姓名最多 12 个字')
      return
    }
    if (pass.length < 4) {
      setErr('密码至少 4 位')
      return
    }

    if (remote) {
      setBusy(true)
      try {
        const { user, data } = await remoteApi.register(n, pass)
        loadRemote(user, data)
      } catch (e) {
        setErr(e instanceof Error ? e.message : '没建成，再试一次')
      } finally {
        setBusy(false)
      }
      return
    }

    const list = readProfiles()
    if (list.some((x) => x.name === n)) {
      setErr('这个名字已经有人用了，换一个')
      return
    }
    // 本机不设管理员：这台电脑上的账号都是普通账号，管理员只在服务器那边有一个
    const p = newProfile(n, pass)
    writeProfiles([...list, p])
    enter(p)
  }

  const noAdminYet = remote && !adminOnServer

  return (
    <div className="boot grain">
      <img className="boot-img" src="./img/hero-male.webp" alt="" />
      <div className="boot-veil" />

      <div className="boot-body">
        <div className="boot-kicker">武汉大学 · 地球与空间科学技术学院</div>
        <h1 className="boot-title">珞地星启</h1>
        <p className="boot-sub">探天测地，笃行致远。</p>

        {checking && (
          <div className="boot-panel">
            <div className="boot-panel-h">
              正在连接
              <span>看一下这次是从服务器打开，还是直接开的本机文件</span>
            </div>
            <p className="muted mt8">稍等。</p>
          </div>
        )}

        {!checking && mode === 'login' && (
          <div className="boot-panel">
            <div className="boot-panel-h">
              账号登录
              <span>填自己的账号姓名和密码</span>
            </div>
            <input
              className="text-input"
              autoFocus
              placeholder="账号姓名"
              maxLength={12}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setErr('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && login()}
            />
            <input
              className="text-input mt10"
              type="password"
              placeholder="密码"
              value={pass}
              onChange={(e) => {
                setPass(e.target.value)
                setErr('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && login()}
            />
            {err && <div className="boot-err">{err}</div>}
            <div className="row mt12" style={{ gap: 10 }}>
              <button className="btn" onClick={login} disabled={busy}>
                {busy ? '正在登录…' : '登录'}
              </button>
              <button className="btn ghost" onClick={() => reset('create')} disabled={busy}>
                新建账号
              </button>
            </div>
            <p className="boot-note">
              {remote
                ? remoteIsDesktop()
                  ? '账号和进度存在这台电脑上，不传到任何地方。换一台电脑用这个程序，账号不跟过去。'
                  : '账号和进度存在服务器上，换一台电脑登录能接着用。'
                : '每个账号的进度分开存，只在这台电脑的浏览器里，不传到任何地方。'}
            </p>
          </div>
        )}

        {!checking && mode === 'create' && (
          <div className="boot-panel">
            <div className="boot-panel-h">
              新建账号
              <span>账号姓名 + 密码，新建后就用它登录</span>
            </div>
            <input
              className="text-input"
              autoFocus
              placeholder="账号姓名"
              maxLength={12}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setErr('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && create()}
            />
            <input
              className="text-input mt10"
              type="password"
              placeholder="设一个密码（至少 4 位）"
              value={pass}
              onChange={(e) => {
                setPass(e.target.value)
                setErr('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && create()}
            />
            {err && <div className="boot-err">{err}</div>}
            <div className="row mt12" style={{ gap: 10 }}>
              <button className="btn" onClick={create} disabled={busy}>
                {busy ? '正在建…' : '建好，进去'}
              </button>
              <button className="btn ghost" onClick={() => reset('login')} disabled={busy}>
                返回登录
              </button>
            </div>
            <p className="boot-note">
              {remote
                ? '密码存在服务器上，存的是加过盐的散列，不是原文。'
                : '密码只是防止别人在这台电脑上随手点开你的进度，不做加密，也不会传到任何地方。'}
            </p>
            {noAdminYet && (
              <p className="boot-note">
                服务器上还没有管理员账号。管理员只能由服务器主人在启动时设置，在页面上注册的账号都是普通账号。
              </p>
            )}
          </div>
        )}

        <div className="boot-credit">
          一个新生向的互动指南 · 内容依据学院公开资料与校历整理
        </div>
      </div>
    </div>
  )
}
