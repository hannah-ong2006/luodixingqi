import { useGame, type View } from '../store'

const ITEMS: { id: View; label: string; ic: string }[] = [
  { id: 'hub', label: '七条支线', ic: '🌿' },
  { id: 'plan', label: '课表方案', ic: '📘' },
  { id: 'codex', label: '资料库', ic: '📖' },
  { id: 'records', label: '成长经历', ic: '🏅' },
  { id: 'lifebook', label: '生活清单', ic: '🌱' },
  { id: 'inbox', label: '信箱', ic: '✉️' },
  { id: 'saves', label: '存档', ic: '💾' },
]

export default function Nav() {
  const view = useGame((s) => s.view)
  const go = useGame((s) => s.go)

  return (
    <nav className="nav">
      {ITEMS.map((it) => (
        <button
          key={it.id}
          className={`nav-item ${view === it.id ? 'active' : ''}`}
          onClick={() => {
            go(it.id)
            if (location.hash) history.replaceState(null, '', location.pathname)
          }}
        >
          <span className="ic">{it.ic}</span>
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  )
}
