import { useState } from 'react'
import Timetable from './Timetable'
import Plan from './Plan'

type Tab = 'tt' | 'plan'

export default function Study() {
  const [tab, setTab] = useState<Tab>('tt')

  return (
    <div>
      <h1 className="h-display">课表与培养方案</h1>
      <p className="muted mt8">
        这学期的课和四年的课表放在这一页：上课前看课表，选课前看方案。
      </p>


      <div className="seg mt14">
        <button className={`seg-btn ${tab === 'tt' ? 'on' : ''}`} onClick={() => setTab('tt')}>
          我的课表
        </button>
        <button className={`seg-btn ${tab === 'plan' ? 'on' : ''}`} onClick={() => setTab('plan')}>
          培养方案
        </button>
      </div>

      {tab === 'tt' ? <Timetable /> : <Plan embedded />}
    </div>
  )
}
