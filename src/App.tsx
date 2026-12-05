import { useEffect } from 'react'
import { useGame } from './store'
import { saveToProfile, type ProfileData } from './profiles'
import { remoteApi } from './remote'
import type { TrackId } from './types'
import Nav from './components/Nav'
import Companion from './components/Companion'
import ReturnRoute from './components/ReturnRoute'
import Boot from './screens/Boot'
import Setup from './screens/Setup'
import Hub from './screens/Hub'
import Track from './screens/Track'
import Portal from './screens/Portal'
import Pathways from './screens/Pathways'
import Study from './screens/Study'
import Codex from './screens/Codex'
import Saves from './screens/Saves'
import LifeBook from './screens/LifeBook'
import Inbox from './screens/Inbox'
import Records from './screens/Records'

/**
 * 各页的整页底图。放在页面后面、压一层米色薄纱，字照样看得清。
 * 首页、支线、专题有自己整幅的场景图，这里不掺和。
 */
const PAGE_BG: Record<string, string> = {
  plan: 'bg-classroom',
  codex: 'bg-library',
  records: 'bg-cherry-night',
  saves: 'bg-window',
  pathway: 'bg-starry',
  lifebook: 'bg-lake',
  inbox: 'bg-dorm-hall',
}

/** 当前这一局里要存下来的东西 */
function progressOf(): ProfileData {
  const s = useGame.getState()
  return {
    identity: s.identity,
    stage: s.stage,
    path: s.path,
    doneSteps: s.doneSteps,
    decisions: s.decisions,
    codex: s.codex,
    taken: s.taken,
    timetable: s.timetable,
    records: s.records,
    courses: s.courses,
    deducts: s.deducts,
    startedAt: s.startedAt,
  }
}

export default function App() {
  const view = useGame((s) => s.view)
  const toast = useGame((s) => s.toast)
  const clearToast = useGame((s) => s.clearToast)

  // 当前档案的自动保存：身份、进度、课表一变就写回本机档案
  const profileId = useGame((s) => s.profileId)
  const identity = useGame((s) => s.identity)
  const stage = useGame((s) => s.stage)
  const path = useGame((s) => s.path)
  const doneSteps = useGame((s) => s.doneSteps)
  const decisions = useGame((s) => s.decisions)
  const codex = useGame((s) => s.codex)
  const taken = useGame((s) => s.taken)
  const timetable = useGame((s) => s.timetable)
  const records = useGame((s) => s.records)
  const courses = useGame((s) => s.courses)
  const deducts = useGame((s) => s.deducts)

  const remote = useGame((s) => s.remote)

  useEffect(() => {
    if (!profileId) return
    // 服务器模式：攒半秒再发，别每敲一下就请求一次
    if (remote) {
      const t = setTimeout(() => {
        remoteApi.saveProgress(progressOf()).catch(() => {
          /* 断网时先放着，下次改动会再存 */
        })
      }, 700)
      return () => clearTimeout(t)
    }
    saveToProfile(profileId, progressOf())
  }, [
    profileId,
    remote,
    identity,
    stage,
    path,
    doneSteps,
    decisions,
    codex,
    taken,
    timetable,
    records,
    courses,
    deducts,
  ])

  // 关页面 / 切标签时补存一次，尽量别丢最后那一下
  useEffect(() => {
    if (!remote) return
    const flush = () => {
      if (useGame.getState().profileId) remoteApi.flushProgress(progressOf())
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [remote])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(clearToast, 3200)
    return () => clearTimeout(t)
  }, [toast, clearToast])

  // 深度链接：/portal /pathway 之类可直接打开对应页，方便演示
  useEffect(() => {
    const p = window.location.hash.replace('#', '')
    const map: Record<string, () => void> = {
      setup: () => useGame.getState().go('setup'),
      portal: () => useGame.getState().go('portal'),
      pathway: () => useGame.getState().go('pathway'),
      codex: () => useGame.getState().go('codex'),
      plan: () => useGame.getState().go('plan'),
      info: () => useGame.getState().go('plan'),
      saves: () => useGame.getState().go('saves'),
      lifebook: () => useGame.getState().go('lifebook'),
      inbox: () => useGame.getState().go('inbox'),
      records: () => useGame.getState().go('records'),
      hub: () => useGame.getState().go('hub'),
    }
    if (p && map[p]) map[p]()
    // #track/work 之类的直链，方便演示时直接开到某条支线
    if (p.startsWith('track/')) {
      useGame.getState().openTrack(p.slice(6) as TrackId)
    }
  }, [])

  if (view === 'boot') return <Boot />

  if (view === 'setup') {
    return (
      <div className="shell grain">
        <main className="page">
          <Setup />
        </main>
        {toast && <div className="toast">{toast}</div>}
      </div>
    )
  }

  return (
    <div className={`shell grain has-nav${PAGE_BG[view] ? ' has-bg' : ''}`}>
      {PAGE_BG[view] && (
        <div
          className="pg-bg"
          style={{ backgroundImage: `url(./img/${PAGE_BG[view]}.webp)` }}
          aria-hidden
        />
      )}
      <Nav />
      <ReturnRoute />
      <main className="page">
        {view === 'hub' && <Hub />}
        {view === 'track' && <Track />}
        {view === 'portal' && <Portal />}
        {view === 'pathway' && <Pathways />}
        {view === 'codex' && <Codex />}
        {view === 'plan' && <Study />}
        {view === 'saves' && <Saves />}
        {view === 'lifebook' && <LifeBook />}
        {view === 'inbox' && <Inbox />}
        {view === 'records' && <Records />}
      </main>
      <Companion />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
