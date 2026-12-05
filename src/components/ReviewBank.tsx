import { useState } from 'react'
import { BANK_STATS, REVIEW_BANK } from '../data/reviewBank'
import type { BankTerm } from '../data/reviewBank'
import { RES_MAP } from '../data/files'

const TERMS: (BankTerm | '全部')[] = ['全部', '大一上', '大一下', '大二上', '大二起']

export default function ReviewBank() {
  const [term, setTerm] = useState<BankTerm | '全部'>('全部')
  const list = term === '全部' ? REVIEW_BANK : REVIEW_BANK.filter((b) => b.term === term)

  return (
    <div>
      <div className="card mt14">
        <div className="res-title">历届复习资料库</div>
        <div className="res-desc">
          历年攒起来的一份库：原包 {BANK_STATS.zip}，解开 {BANK_STATS.raw}、1,897 个文件。已经按内容去重、
          清掉 IDE 缓存和编译中间文件、去掉文件名里的人名和 QQ 号，重排成 {BANK_STATS.folders} 个课程夹、
          {BANK_STATS.files.toLocaleString()} 个文件、{BANK_STATS.size}。这个体积放不进网页，所以这里只做目录：
          每个夹子对应培养方案里的哪门课、里面有什么。已经挑出来打包好的，在「复习资料」里直接下。
        </div>
        <div className="res-meta">
          <span className="chip">去重后 {BANK_STATS.size}</span>
          <span className="chip">{BANK_STATS.files.toLocaleString()} 个文件</span>
          <span className="chip line">{BANK_STATS.folders} 个课程夹</span>
          <span className="chip line">
            删重复 {BANK_STATS.dupFiles} 个 / {BANK_STATS.dupSize}
          </span>
        </div>
        <p className="tiny mt8">
          完整包要找地方单独放（网盘或学院服务器），放好之后把地址给我，我接进来。现在网页里能下的只是其中一部分。
        </p>
      </div>

      <div className="path-tabs mt14">
        {TERMS.map((t) => (
          <button
            key={t}
            className={`path-tab ${term === t ? 'on' : ''}`}
            onClick={() => setTerm(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="res-list">
        {list.map((b) => (
          <div className="res-item" key={b.folder}>
            <div className="res-thumb ph">
              <span>{b.term}</span>
            </div>

            <div className="res-body">
              <div className="res-title">{b.folder}</div>

              <div className="res-meta">
                {b.courses.length > 0 ? (
                  b.courses.map((c) => (
                    <span className="chip line" key={c}>
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="chip sand">培养方案里没有对应课程</span>
                )}
                <span className="chip">{b.files} 份文件</span>
                <span className="chip">{b.size}</span>
              </div>

              {b.inside.length > 0 && (
                <details className="res-inside">
                  <summary>里面有什么（{b.inside.length} 条）</summary>
                  <ul>
                    {b.inside.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </details>
              )}

              {b.note && <div className="res-src">{b.note}</div>}

              {b.packed?.length ? (
                <div className="row wrap mt8" style={{ gap: 8 }}>
                  {b.packed.map((id) => {
                    const f = RES_MAP[id]
                    if (!f?.file) return null
                    return (
                      <a
                        key={id}
                        className="chip"
                        href={`./${f.file}`}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ textDecoration: 'none' }}
                      >
                        已打包 · {f.title} ⤓
                      </a>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <div className="divider" />
      <p className="tiny">
        这份库是历年传下来的资料，不是学院官方发布；卷子年份、答案对错都要自己核一遍。
        培养方案里没有同名课的，直接写在「培养方案外」，没有硬凑。
      </p>
    </div>
  )
}
