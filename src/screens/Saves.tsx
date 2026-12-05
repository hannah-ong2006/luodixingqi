import { useEffect, useState } from 'react'
import { useGame, readSaves, writeSaves } from '../store'
import { readProfiles, setProfilePass } from '../profiles'
import { remoteApi, remoteIsDesktop } from '../remote'
import type { SaveSlot } from '../types'

function fmt(t: number) {
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function Saves() {
  const identity = useGame((s) => s.identity)
  const snapshot = useGame((s) => s.snapshot)
  const hydrateFrom = useGame((s) => s.hydrateFrom)
  const say = useGame((s) => s.say)
  const profileId = useGame((s) => s.profileId)
  const remote = useGame((s) => s.remote)
  const acct = useGame((s) => s.acct)
  const signOut = useGame((s) => s.signOut)
  const [slots, setSlots] = useState<SaveSlot[]>([])

  const local = remote ? undefined : readProfiles().find((p) => p.id === profileId)
  const acctName = remote ? acct?.name : local?.name
  const acctRole = remote ? acct?.role : local?.role

  useEffect(() => setSlots(readSaves()), [])

  const save = () => {
    if (!identity) {
      say('还没创建人物，先开始一局。')
      return
    }
    const s = snapshot(identity.name || '无名')
    const next = [s, ...slots].slice(0, 12)
    writeSaves(next)
    setSlots(next)
    say('已存档。')
  }

  const changeOwnPass = async () => {
    if (remote) {
      const oldPass = prompt('先填现在的密码')
      if (!oldPass) return
      const pass = prompt('再设一个新密码（至少 4 位）')
      if (!pass) return
      if (pass.trim().length < 4) return say('至少 4 位')
      try {
        await remoteApi.changePassword(oldPass, pass.trim())
        say('密码改好了，下次登录用新密码')
      } catch (e) {
        say(e instanceof Error ? e.message : '没改成')
      }
      return
    }
    if (!local) return
    const pass = prompt('给自己设一个新密码（至少 4 位）')
    if (!pass) return
    if (pass.trim().length < 4) return say('至少 4 位')
    setProfilePass(local.id, pass.trim())
    say('密码改好了，下次登录用新密码')
  }

  const switchAcc = async () => {
    if (!confirm(`退出「${acctName ?? '当前账号'}」，回到登录页？进度已经自动存好了。`)) return
    if (remote) await remoteApi.logout()
    if (remote) return signOut()
    useGame.setState({ view: 'boot', profileId: null, role: 'user' })
  }

  const remove = (id: string) => {
    const next = slots.filter((s) => s.id !== id)
    writeSaves(next)
    setSlots(next)
  }

  return (
    <div>
      <h1 className="h-display">存档</h1>
      <p className="muted mt8">
        {remote
          ? remoteIsDesktop()
            ? '随时存、随时读，不限次数。进度自动存在这台电脑上，关掉程序再打开还在。'
            : '随时存、随时读，不限次数。进度自动存在服务器上，换一台电脑登录还在。'
          : '随时存、随时读，不限次数。进度也会自动留在浏览器里，关掉再打开还在。'}
      </p>


      <div className="divider" />

      {acctName && (
        <div className="card">
          <div className="row between wrap" style={{ gap: 10 }}>
            <div>
              <div className="field-label" style={{ margin: 0 }}>
                当前账号
              </div>
              <p className="mt8">
                {acctName}
                <span className="chip" style={{ marginLeft: 8 }}>
                  {acctRole === 'admin' ? '管理员' : '普通账号'}
                </span>
              </p>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn ghost sm" onClick={changeOwnPass}>
                改密码
              </button>
              <button className="btn ghost sm" onClick={switchAcc}>
                切换账号
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="divider" />

      <button className="btn block" onClick={save}>
        把现在存成一份
      </button>

      <div className="mt22">
        {slots.length === 0 && <p className="muted">还没有存档。</p>}
        {slots.map((s) => (
          <div className="slot" key={s.id}>
            <div className="slot-top">
              <div className="sn">{s.name}</div>
              <div className="row" style={{ gap: 8, flex: '0 0 auto' }}>
                <button className="chip" onClick={() => hydrateFrom(s)}>
                  读取
                </button>
                <button className="chip line" onClick={() => remove(s.id)}>
                  删除
                </button>
              </div>
            </div>
            <div className="sm">
              {fmt(s.savedAt)} · 已完成 {s.doneSteps?.length ?? 0} 步 · 读过{' '}
              {s.codex.length} 条
            </div>
          </div>
        ))}
      </div>

      <div className="divider" />
      <p className="tiny">
        {remote
          ? remoteIsDesktop()
            ? '进度自动存在这台电脑上；上面的存档槽是这台电脑额外的备份。'
            : '进度自动存在服务器上，换一台电脑登录接着用；上面的存档槽是这台电脑额外的备份。'
          : '存档存在这台设备上，换设备不会跟过去。'}
      </p>
    </div>
  )
}
