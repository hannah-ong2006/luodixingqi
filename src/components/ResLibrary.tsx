import { useState } from 'react'
import { RES_CATS, RES_FILES } from '../data/files'
import type { ResCat } from '../data/files'
import ReviewBank from './ReviewBank'

const ALL = '全部' as const
const BANK = '资料库目录' as const

export default function ResLibrary({
  initialCat = ALL,
  onCat,
}: {
  initialCat?: string
  onCat?: (c: string) => void
}) {
  const [cat, setCat] = useState<ResCat | typeof ALL | typeof BANK>(initialCat as ResCat)
  const isBank = cat === BANK
  const list = cat === ALL ? RES_FILES : RES_FILES.filter((f) => f.cat === cat)

  return (
    <div>
      <p className="muted mt8">
        {isBank
          ? '历年复习资料库，按培养方案的课程对好了，标出每个夹子里有什么。'
          : '学院下发的表、能直接改的模板，都在这里。打包在应用里，不联网也能下。'}
      </p>

      <div className="path-tabs mt14">
        {[ALL, ...RES_CATS, BANK].map((c) => (
          <button
            key={c}
            className={`path-tab ${cat === c ? 'on' : ''}`}
            onClick={() => {
              setCat(c as ResCat | typeof ALL | typeof BANK)
              onCat?.(c)
            }}
          >
            {c}
          </button>
        ))}
      </div>

      {isBank ? <ReviewBank /> : (
      <div className="res-list">
        {list.map((f) => (
          <div className={`res-item ${f.pending ? 'pending' : ''}`} key={f.id}>
            {f.thumb ? (
              <img className="res-thumb" src={`./${f.thumb}`} alt="" />
            ) : (
              <div className="res-thumb ph">
                <span>{f.ext ? f.ext.toUpperCase() : '—'}</span>
              </div>
            )}

            <div className="res-body">
              <div className="res-title">{f.title}</div>
              <div className="res-desc">{f.desc}</div>
              <div className="res-meta">
                {f.term ? (
                  <span className="chip line">{f.term}</span>
                ) : (
                  <span className="chip line">{f.cat}</span>
                )}
                {f.ext && <span className="chip">{f.ext.toUpperCase()}</span>}
                {f.size && <span className="chip">{f.size}</span>}
                {f.pending && <span className="chip sand">待补充</span>}
              </div>
              {f.source && <div className="res-src">{f.source}</div>}

              {f.contents && f.contents.length > 0 && (
                <details className="res-inside">
                  <summary>包里有什么（{f.contents.length} 份）</summary>
                  <ul>
                    {f.contents.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </details>
              )}

              {f.file && (
                <a
                  className="btn sm mt8"
                  href={`./${f.file}`}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none', display: 'inline-block' }}
                >
                  下载 / 打开
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
      )}

      <div className="divider" />
      <p className="tiny">
        班委竞选的发言稿、部门面试的自我介绍，目前没有现成范本，标成待补充而不是随手编一份。
        你要是找到干净的简历模板，放进 <code>资料补充/</code> 我再加进来。
      </p>
    </div>
  )
}
