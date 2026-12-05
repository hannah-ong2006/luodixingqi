import { useGame } from '../store'
import { TRACK_MAP } from '../data/tracks'

/**
 * 从站点里点去别的页面（课表、资料库、成长经历…）之后，
 * 左下角浮一个「返回路线」，点了回到刚才那一站、那个界面。
 *
 * 只有从站里点进去才有这条记录；直接从导航打开页面时 routeReturn 是空的，不显示。
 */
export default function ReturnRoute() {
  const routeReturn = useGame((s) => s.routeReturn)
  const trackId = useGame((s) => s.trackId)
  const view = useGame((s) => s.view)

  if (!routeReturn || view === 'track') return null

  const track = trackId ? TRACK_MAP[trackId] : undefined
  const step = track?.steps[routeReturn.stepIndex]

  return (
    <button
      className="return-route"
      onClick={() => useGame.getState().go('track')}
      title={step ? `回到「${step.title}」` : '回到路线图'}
    >
      <span className="rr-arrow" aria-hidden>
        ←
      </span>
      <span className="rr-txt">
        返回路线
        {step && <em> · {step.title}</em>}
      </span>
    </button>
  )
}
