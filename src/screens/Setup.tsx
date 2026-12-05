import { useMemo, useState } from 'react'
import { useGame } from '../store'
import { STAGES } from '../data/setup'
import { PATH_CHOICES, TRACK_MAP } from '../data/tracks'
import type { Gender, Identity, MajorId, PathId } from '../types'

const MAJORS: { id: MajorId; name: string; desc: string; facts: string[] }[] = [
  {
    id: 'geophysics',
    name: '地球物理学 · 强基班',
    desc: '国家级一流本科专业建设点。地球物理学是“双一流”建设学科、国家重点学科。',
    facts: [
      '侧重固体地球物理、地震学、重磁电勘探方向',
      '强基计划，本研衔接',
      '对应硕士点：固体地球物理学',
    ],
  },
  {
    id: 'radio',
    name: '电波传播与天线',
    desc: '国防特色专业、国家级一流本科专业建设点。对应无线电物理（国家重点学科）。',
    facts: [
      '侧重电磁场、微波、天线、雷达、空间探测',
      '与无线电与现代探测技术研究所直接衔接',
      '对应硕士点：无线电物理、电子信息（专硕）',
    ],
  },
  {
    id: 'hongyi',
    name: '数智地空 · 弘毅班',
    desc: '学院拔尖人才培养班型，面向地球与空间科学的数智化方向。',
    facts: ['小班化、导师制', '强调计算与数据能力', '具体课程设置见培养方案'],
  },
]

const STEP_NAMES = ['报到', '方向', '支线', '名字']

type Step = 1 | 2 | 3 | 4

export default function Setup() {
  const setStage = useGame((s) => s.setStage)
  const setPath = useGame((s) => s.setPath)
  const setIdentity = useGame((s) => s.setIdentity)
  const stage = useGame((s) => s.stage)
  const path = useGame((s) => s.path)

  // 改资料时从原来的填写往上改，进度不动
  const old = useGame((s) => s.identity)
  const [step, setStep] = useState<Step>(old ? 4 : stage ? (path ? 3 : 2) : 1)
  const [name, setName] = useState(old?.name ?? '')
  const [gender, setGender] = useState<Gender>(old?.gender ?? 'male')
  const [major, setMajor] = useState<MajorId>(old?.major ?? 'radio')
  const [political, setPolitical] = useState<Identity['political']>(
    old?.political ?? '共青团员',
  )
  const [hometown, setHometown] = useState(old?.hometown ?? '')

  const chosenPath = PATH_CHOICES.find((p) => p.id === path)
  const canEnter = name.trim().length > 0 && !!stage && !!path
  const heroCut =
    gender === 'male' ? './img/portrait-male-cut.webp' : './img/portrait-female-cut.webp'

  /** 按刚才选的方向，把推荐的支线排出来 */
  const reco = useMemo(() => {
    const ids = chosenPath?.tracks ?? ['study', 'life']
    return ids.map((id) => TRACK_MAP[id]).filter(Boolean)
  }, [chosenPath])

  const enter = () => {
    if (!canEnter) return
    setIdentity({
      name: name.trim(),
      gender,
      major,
      grade: 2026,
      political,
      hometown: hometown.trim(),
    })
  }

  const next = () => setStep((s) => (s < 4 ? ((s + 1) as Step) : s))
  const back = () => setStep((s) => (s > 1 ? ((s - 1) as Step) : s))

  return (
    <div className="stage-wrap">
      <div className="stage stage-setup">
        <img className="su-bg" src="./img/bg-building.webp" alt="" />
        <div className="su-wash" />

        <div className="su-hero" aria-hidden>
          <img src={heroCut} alt="" />
        </div>

        <div className="su-top">
          <div className="su-brand">珞地星启</div>
          <div className="su-dots">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={`su-dot ${step >= n ? 'on' : ''}`} />
            ))}
            <span className="su-dot-txt">
              第 {step} 幕 · {STEP_NAMES[step - 1]}
            </span>
          </div>
        </div>

        <div className="su-panel" key={step}>
          {/* ── 第一幕：你现在走到哪一步 ── */}
          {step === 1 && (
            <>
              <div className="su-kicker">第一幕 · 报到</div>
              <h1 className="su-h">你现在，走到哪一步了？</h1>
              <p className="su-sub">
                先对一下时间点。已经过去的事会替你标好，不用回头补；选错了随时能改。
              </p>
              <div className="su-list">
                {STAGES.map((s, i) => (
                  <button
                    key={s.id}
                    className="su-opt"
                    onClick={() => {
                      setStage(s.id)
                      next()
                    }}
                  >
                    <span className="num">{i + 1}</span>
                    <span className="txt">
                      <span className="t">{s.name}</span>
                    </span>
                    <span className="go">›</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* ── 第二幕：有没有想试试的方向 ── */}
          {step === 2 && (
            <>
              <div className="su-kicker">第二幕 · 方向</div>
              <h1 className="su-h">有没有想试着走的路？</h1>
              <p className="su-sub">
                只是先记一笔，用来决定先给你推荐什么。想换、或者暂时不定，都不影响——
                所有支线一直是开着的。
              </p>
              <div className="su-list">
                {PATH_CHOICES.map((p) => (
                  <button
                    key={p.id}
                    className="su-opt"
                    onClick={() => {
                      setPath(p.id as PathId)
                      next()
                    }}
                  >
                    <span className="txt">
                      <span className="t">{p.name}</span>
                      <span className="d">{p.hint}</span>
                    </span>
                    <span className="go">›</span>
                  </button>
                ))}
              </div>
              <div className="su-foot">
                <button className="su-link" onClick={back}>
                  ← 上一步
                </button>
              </div>
            </>
          )}

          {/* ── 第三幕：推荐几条支线 ── */}
          {step === 3 && (
            <>
              <div className="su-kicker">第三幕 · 支线</div>
              <h1 className="su-h">这几条，先逛着</h1>
              <p className="su-sub">
                按「{chosenPath?.name ?? '还没定'}」给你排的顺序。别的支线也都能进，
                不想按顺序走也行，看到哪条顺眼点哪条。
              </p>
              <div className="su-reco">
                {reco.map((t) => (
                  <div key={t.id} className="su-reco-item">
                    <div>
                      <span className="t">{t.name}</span>
                      <span className="d">
                        {t.kind === 'main' ? '主线 · ' : ''}
                        {t.tagline}
                      </span>
                    </div>
                    <span className="go">主界面见</span>
                  </div>
                ))}
              </div>
              <div className="su-foot">
                <button className="btn" onClick={next}>
                  进去以后先逛这些
                </button>
              </div>
              <div className="su-foot" style={{ marginTop: 4 }}>
                <button className="su-link" onClick={back}>
                  ← 上一步
                </button>
                <button className="su-link" onClick={() => setStep(4)}>
                  先跳过 ›
                </button>
              </div>
            </>
          )}

          {/* ── 第四幕：名字和形象 ── */}
          {step === 4 && (
            <>
              <div className="su-kicker">第四幕 · 名字</div>
              <h1 className="su-h">{old ? '改改资料，进度都留着' : '最后，给自己起个名字'}</h1>
              <p className="su-sub">
                名字和形象只决定台词里怎么称呼你，不影响任何内容。
              </p>

              <div className="su-list" style={{ gap: 12 }}>
                <div>
                  <div className="field-label">名字</div>
                  <input
                    className="text-input"
                    placeholder="随便取一个"
                    value={name}
                    maxLength={12}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div>
                  <div className="field-label">选一个形象</div>
                  <div className="su-chars">
                    <button
                      className={`su-char-pick ${gender === 'male' ? 'on' : ''}`}
                      onClick={() => setGender('male')}
                      aria-label="男"
                    >
                      <img src="./img/portrait-male.webp" alt="男" />
                      <span className="lbl">男</span>
                    </button>
                    <button
                      className={`su-char-pick ${gender === 'female' ? 'on' : ''}`}
                      onClick={() => setGender('female')}
                      aria-label="女"
                    >
                      <img src="./img/portrait-female.webp" alt="女" />
                      <span className="lbl">女</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="field-label">专业</div>
                  <div className="su-list" style={{ marginTop: 8, gap: 8 }}>
                    {MAJORS.map((m) => (
                      <button
                        key={m.id}
                        className="su-opt"
                        style={
                          major === m.id
                            ? { borderColor: 'var(--green-500)', background: '#fff' }
                            : undefined
                        }
                        onClick={() => setMajor(m.id)}
                      >
                        <span className="txt">
                          <span className="t">{m.name}</span>
                          <span className="d">{m.desc}</span>
                        </span>
                        {major === m.id && <span className="go">✓</span>}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="field-label">生源地（可不填）</div>
                  <input
                    className="text-input"
                    placeholder="比如「湖北 · 武汉」"
                    value={hometown}
                    maxLength={20}
                    onChange={(e) => setHometown(e.target.value)}
                  />
                </div>

                <div>
                  <div className="field-label">政治面貌</div>
                  <div className="opt-row mt8">
                    {(['群众', '共青团员', '中共预备党员', '中共党员'] as const).map((p) => (
                      <button
                        key={p}
                        className={`opt ${political === p ? 'on' : ''}`}
                        onClick={() => setPolitical(p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="su-foot">
                <button className="btn" disabled={!canEnter} onClick={enter}>
                  {!canEnter ? '先取个名字' : old ? '改好，回主界面 ›' : '开始这学期 ›'}
                </button>
              </div>
              <div className="su-foot" style={{ marginTop: 4 }}>
                <button className="su-link" onClick={back}>
                  ← 上一步
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
