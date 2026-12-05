import { useState } from 'react'
import { useGame } from '../store'
import { LIFE_CATS } from '../types'
import type { LifeCat, LifeItem } from '../types'

/** 每一类怎么写，给一句提示，不替学生决定写什么 */
const HINT: Record<LifeCat, string> = {
  想做的事: '没做过的、想试一次的事。',
  想玩的: '运动、游戏、活动，和谁一起玩。',
  想去的地方: '校内的、校外的，写清楚在哪、怎么去。',
  喜欢的餐厅: '吃过的、想吃的店，顺手记下招牌菜。',
}

/** 怎么起步：只给方法，不下结论 */
const START = [
  '先写三条：一条今天剩下的时间能做，一条这周能做，一条这学期想做。',
  '今天那条排进今天的日程；这周那条写进日历，约上同学一起去。',
  '做完打勾，写一句当时的样子，方便以后想起来。',
  '每两周翻一次：删掉不想做的，补上新的。',
]

export default function LifeBook() {
  const life = useGame((s) => s.life)
  const addLife = useGame((s) => s.addLife)
  const toggleLife = useGame((s) => s.toggleLife)
  const removeLife = useGame((s) => s.removeLife)
  const say = useGame((s) => s.say)

  const [draft, setDraft] = useState<Record<string, string>>({})
  const [picked, setPicked] = useState<LifeItem | null>(null)

  const done = life.filter((x) => x.done).length

  const add = (cat: LifeCat) => {
    const t = (draft[cat] ?? '').trim()
    if (!t) {
      say('先写点什么')
      return
    }
    addLife(cat, t)
    setDraft({ ...draft, [cat]: '' })
  }

  const pickOne = () => {
    const pool = life.filter((x) => !x.done)
    if (pool.length === 0) {
      say(life.length === 0 ? '清单还是空的，先写一条' : '清单里的事都做完了，写点新的')
      return
    }
    setPicked(pool[Math.floor(Math.random() * pool.length)])
  }

  return (
    <div>
      <h1 className="h-display">我的生活清单</h1>
      <p className="muted mt8">
        想做的事、想玩的、想去的地方、喜欢的餐厅，都写在这里。写完不用急着做完，挑一件开始就行。
      </p>


      <div className="card mt18 lb-top">
        <div className="lb-stat">
          <b>{life.length === 0 ? '还没有写' : `${done} / ${life.length}`}</b>
          <span>{life.length === 0 ? '写第一条就开始' : '已经做过'}</span>
        </div>
        <div className="lb-draw">
          <button className="btn" onClick={pickOne}>
            今天做哪件
          </button>
          <span className="tiny">从没做过的事里随机抽一件</span>
        </div>
        {picked && (
          <div className="lb-picked">
            <span className="lb-picked-k">{picked.cat}</span>
            <p>{picked.text}</p>
            <div className="row" style={{ gap: 8, marginTop: 8 }}>
              <button
                className="btn sm"
                onClick={() => {
                  toggleLife(picked.id)
                  setPicked(null)
                }}
              >
                做完了
              </button>
              <button className="btn ghost sm" onClick={() => setPicked(null)}>
                换一件
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="lb-grid mt18">
        {LIFE_CATS.map((cat) => {
          const items = life.filter((x) => x.cat === cat)
          return (
            <div className="card lb-cat" key={cat}>
              <div className="row between">
                <h2 className="h-section" style={{ marginTop: 0 }}>
                  {cat}
                </h2>
                <span className="chip line">{items.filter((x) => x.done).length}/{items.length}</span>
              </div>
              <p className="tiny mt6">{HINT[cat]}</p>

              <div className="lb-add">
                <input
                  className="text-input"
                  value={draft[cat] ?? ''}
                  placeholder="写一条"
                  onChange={(e) => setDraft({ ...draft, [cat]: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') add(cat)
                  }}
                />
                <button className="btn sm" onClick={() => add(cat)}>
                  加
                </button>
              </div>

              {items.length === 0 ? (
                <p className="muted tiny mt12">还没写。</p>
              ) : (
                <ul className="lb-list">
                  {items.map((x) => (
                    <li key={x.id} className={`lb-item ${x.done ? 'done' : ''}`}>
                      <button
                        className={`lb-check ${x.done ? 'on' : ''}`}
                        onClick={() => toggleLife(x.id)}
                        aria-label={x.done ? '标为没做' : '标为做完'}
                      >
                        {x.done ? '✓' : ''}
                      </button>
                      <span className="lb-txt">{x.text}</span>
                      <button className="lb-del" onClick={() => removeLife(x.id)} aria-label="删掉">
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>

      <div className="card mt18">
        <h2 className="h-section" style={{ marginTop: 0 }}>
          怎么起步
        </h2>
        <ol className="info-steps mt8">
          {START.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p className="tiny mt12">
          清单只存在这台设备上，随时可以加、可以删；换设备不会带过去。
        </p>
      </div>
    </div>
  )
}
