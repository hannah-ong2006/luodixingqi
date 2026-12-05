import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from '../store'
import { CURRICULUM } from '../data/curriculum'
import {
  CAT_INFO,
  DEDUCT_RULES,
  PART_INFO,
  REC_RULES,
  RULE_MAP,
  type BasicPart,
  type DeductRule,
  type RecRole,
  type RecRule,
} from '../data/records'
import type { RecCat, RecCourse, RecItem, RecPhoto } from '../types'
import { computeAll, r2, scoreItem } from '../lib/zongce'
import { compressImage, delPhoto, getPhoto, putPhoto } from '../lib/photos'
import type { Readout } from '../lib/classify'

type Tab = 'add' | 'mine' | 'score' | 'export'

const TABS: { id: Tab; label: string }[] = [
  { id: 'add', label: '添加成长记录' },
  { id: 'mine', label: '我的记录' },
  { id: 'score', label: '综测' },
  { id: 'export', label: '导出' },
]

const CAT_ORDER: RecCat[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'EXP']

const newId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

/* ═════════════════════════════════════════════
   一张照片：本机模式从 IndexedDB 取，服务器模式直接给地址
   ═════════════════════════════════════════════ */
function Thumb({ photo, size = 64 }: { photo: RecPhoto; size?: number }) {
  const profileId = useGame((s) => s.profileId)
  const remote = useGame((s) => s.remote)
  const [url, setUrl] = useState<string | null>(null)
  const [zoom, setZoom] = useState(false)

  useEffect(() => {
    let alive = true
    getPhoto(profileId, photo.id, remote).then((u) => {
      if (alive) setUrl(u)
    })
    return () => {
      alive = false
    }
  }, [photo.id, profileId, remote])

  return (
    <>
      <button
        className="rec-thumb"
        style={{ width: size, height: size }}
        onClick={() => setZoom(true)}
        title={photo.name}
      >
        {url ? <img src={url} alt={photo.name} /> : <span>…</span>}
      </button>
      {zoom && url && (
        <div className="rec-zoom" onClick={() => setZoom(false)}>
          <img src={url} alt={photo.name} />
          <div className="rec-zoom-h">{photo.name}　点任意处关闭</div>
        </div>
      )}
    </>
  )
}

/* ═════════════════════════════════════════════
   记一件 / 改一件
   新记一条时先让同学传截图：认字、归类、算分都由这边先做，
   同学只需要看一眼「对不对」。
   ═════════════════════════════════════════════ */
function ItemForm({ init, onDone }: { init?: RecItem; onDone: () => void }) {
  const profileId = useGame((s) => s.profileId)
  const remote = useGame((s) => s.remote)
  const addRecord = useGame((s) => s.addRecord)
  const updateRecord = useGame((s) => s.updateRecord)
  const say = useGame((s) => s.say)

  const [ruleId, setRuleId] = useState(init?.rule ?? 'exp-act')
  const [title, setTitle] = useState(init?.title ?? '')
  const [year, setYear] = useState(String(init?.year ?? new Date().getFullYear()))
  const [row, setRow] = useState(init?.row ?? 0)
  const [col, setCol] = useState(init?.col ?? 0)
  const [role, setRole] = useState<number | undefined>(init?.role)
  const [boost, setBoost] = useState<number | undefined>(init?.boost)
  const [qty, setQty] = useState(String(init?.qty ?? ''))
  const [manual, setManual] = useState(String(init?.manual ?? ''))
  const [note, setNote] = useState(init?.note ?? '')
  const [photos, setPhotos] = useState<RecPhoto[]>(init?.photos ?? [])
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  /** shot 传图 → reading 认字 → guess 同学确认 → fill 补细节 */
  const [step, setStep] = useState<'shot' | 'reading' | 'guess' | 'fill'>(init ? 'fill' : 'shot')
  const [readout, setReadout] = useState<Readout | null>(null)
  const [prog, setProg] = useState(0)
  const [progWhat, setProgWhat] = useState('准备')
  const [ocrErr, setOcrErr] = useState('')
  const [picker, setPicker] = useState(false)
  const [ocrText, setOcrText] = useState('')

  const rule: RecRule = RULE_MAP[ruleId]
  const curRole: RecRole | undefined = rule.roles?.[role ?? -1]

  const draft: RecItem = {
    id: init?.id ?? 'preview',
    rule: ruleId,
    title: title.trim() || rule.title,
    year: Number(year) || new Date().getFullYear(),
    row,
    col,
    role,
    boost,
    qty: qty ? Number(qty) : undefined,
    manual: manual ? Number(manual) : undefined,
    note: note.trim() || undefined,
    photos,
    createdAt: init?.createdAt ?? Date.now(),
  }
  const preview = scoreItem(draft)

  const pickRule = (id: string) => {
    setRuleId(id)
    setRow(0)
    setCol(0)
    setRole(undefined)
    setBoost(undefined)
    setManual('')
    setQty('')
  }

  const addFiles = async (files: FileList | null): Promise<RecPhoto[] | null> => {
    if (!files || files.length === 0) return null
    setBusy(true)
    const next: RecPhoto[] = [...photos]
    for (const f of Array.from(files).slice(0, 6)) {
      if (!f.type.startsWith('image/')) {
        say('照片和截图可以直接传，其他文件先截个图')
        continue
      }
      try {
        const dataUrl = await compressImage(f)
        const pid = newId('ph')
        const err = await putPhoto(profileId, pid, dataUrl, remote)
        if (err) {
          say(err)
          continue
        }
        next.push({ id: pid, name: f.name || '照片' })
      } catch {
        say('这张图没处理成功，换一张试试')
      }
    }
    setPhotos(next)
    setBusy(false)
    return next
  }

  const removePhoto = async (ph: RecPhoto) => {
    await delPhoto(profileId, ph.id, remote)
    setPhotos(photos.filter((x) => x.id !== ph.id))
  }

  /** 认图 → 读名称、归类、算分 */
  const scan = async (list: RecPhoto[]) => {
    if (list.length === 0) return
    setOcrErr('')
    setProg(0)
    setProgWhat('准备')
    setStep('reading')
    try {
      const [{ readBest }, { readRecord, signalOf }] = await Promise.all([
        import('../lib/ocr'),
        import('../lib/classify'),
      ])
      const urls: string[] = []
      for (const p of list.slice(0, 3)) {
        const u = await getPhoto(profileId, p.id, remote)
        if (u) urls.push(u)
      }
      if (urls.length === 0) throw new Error('图片没打开，重新传一张试试')

      const res = await readBest(urls, (r) => signalOf(r.text), (p, what) => {
        setProg(p)
        setProgWhat(what)
      })
      if (!res) throw new Error('这张图没打开')

      const rd = readRecord(res)
      setReadout(rd)
      setOcrText(res.text)
      if (rd.title) setTitle(rd.title)
      setRuleId(rd.ruleId)
      setRow(rd.row)
      setCol(rd.col)
      setRole(undefined)
      setBoost(rd.boost)
      setQty(rd.qty !== undefined ? String(rd.qty) : '')
      setManual(rd.manual !== undefined ? String(rd.manual) : '')
      setStep('guess')
    } catch (e) {
      setOcrErr(e instanceof Error ? e.message : '认字没跑起来')
      setStep('shot')
    }
  }

  const save = () => {
    if (!title.trim()) {
      say('先写这件成长记录的名字，比如「武汉大学甲等奖学金」')
      return
    }
    if (rule.kind === 'hours' && !qty) {
      say('填一下志愿服务总时长')
      return
    }
    if (init) updateRecord(init.id, draft)
    else addRecord({ ...draft, id: newId('rec') })
    onDone()
  }

  const doubt = (readout?.check.length ?? 0) > 0

  /* 已经传上来的图，缩略图排一排（传图页和认字页用，不带输入框） */
  const photoStrip =
    photos.length > 0 ? (
      <div className="rec-strip mt12">
        {photos.map((p) => (
          <div className="rec-photo" key={p.id}>
            <Thumb photo={p} size={64} />
            <button className="rec-photo-del" onClick={() => removePhoto(p)} aria-label="删掉">
              ×
            </button>
          </div>
        ))}
      </div>
    ) : null

  /* 传照片这一块，三个步骤里都要有 */
  const photoBlock = (
    <div className="rec-photos mt12">
      <div className="row between">
        <b>照片和截图（奖状、证书、获奖名单，能传多张）</b>
      </div>
      <div className="row wrap mt8" style={{ gap: 10 }}>
        {photos.map((p) => (
          <div className="rec-photo" key={p.id}>
            <Thumb photo={p} size={72} />
            <button className="rec-photo-del" onClick={() => removePhoto(p)} aria-label="删掉">
              ×
            </button>
          </div>
        ))}
        <button className="rec-add-photo" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? '正在处理…' : '＋ 加照片'}
        </button>
      </div>
    </div>
  )

  return (
    <div className="card rec-form">
      <div className="row between">
        <h2 className="h-section" style={{ marginTop: 0 }}>
          {init ? '改这一件' : '记一件'}
        </h2>
        {init && (
          <button className="btn ghost sm" onClick={onDone}>
            取消修改
          </button>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={async (e) => {
          const before = photos.length
          const next = await addFiles(e.target.files)
          e.target.value = ''
          if (next && next.length > before) {
            if (step === 'shot') scan(next)
            else if (step === 'fill' && !init && !readout) scan(next)
          }
        }}
      />

      {/* ① 先传图 ───────────────────────── */}
      {step === 'shot' && (
        <div className="rec-shot mt12">
          <div className="rec-shot-icon" aria-hidden>
            照
          </div>
          <h3 className="rec-shot-h">先把截图传上来</h3>
          <p className="muted">
            奖状、证书、获奖名单都可以。我读图里的字，认出这是什么，帮你归好类、算好分；认不准的地方会标出来让你核对。
          </p>
          {ocrErr && <p className="rec-err">{ocrErr}</p>}
          {photoStrip}
          <div className="row mt16 wrap" style={{ gap: 10 }}>
            <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
              ＋ 传截图 / 照片
            </button>
            {photos.length > 0 && (
              <button className="btn" onClick={() => scan(photos)} disabled={busy}>
                开始认字
              </button>
            )}
            <button className="btn ghost sm" onClick={() => setStep('fill')}>
              没有截图，直接写
            </button>
          </div>
        </div>
      )}

      {/* ② 认字中 ───────────────────────── */}
      {step === 'reading' && (
        <div className="rec-shot mt12">
          <div className="rec-shot-icon reading" aria-hidden>
            读
          </div>
          <h3 className="rec-shot-h">
            {progWhat === '认字' ? '正在认图里的字' : '正在读中文模型'} {prog}%
          </h3>
          <div className="rec-bar">
            <i style={{ width: `${prog}%` }} />
          </div>
          <p className="tiny mt8">
            第一次用要把模型读进来，会多等几秒；再往后就快了。图只存在你自己的账号里。
          </p>
          {photoStrip}
        </div>
      )}

      {/* ③ 认出结果，同学确认 ─────────────── */}
      {step === 'guess' && readout && (
        <div className="rec-guess mt12">
          <div className="rec-guess-top">
            <span className="rec-guess-badge">从截图里认的</span>
            <span className={`rec-guess-state ${doubt ? 'doubt' : 'ok'}`}>
              {doubt ? '有拿不准的地方，请核对' : '看着对得上'}
            </span>
          </div>

          <label className="rec-field mt10">
            <span>
              名称{readout.blank ? '（图里没认出来，自己写一下）' : '（认出来的，可以直接改）'}
            </span>
            <input
              className="text-input rec-guess-title"
              value={title}
              autoFocus={readout.blank}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="比如：全国大学生数学建模竞赛二等奖"
            />
          </label>

          <div className="rec-guess-cat">
            我判断是
            <b>
              {CAT_INFO[rule.cat].name} · {rule.group}
            </b>
            <span>{rule.title}</span>
          </div>

          <div className="rec-guess-picks">
            {rule.rows?.length ? <span>级别：{rule.rows[row]}</span> : null}
            {rule.cols?.length ? <span>等级：{rule.cols[col]}</span> : null}
            {rule.kind === 'hours' && <span>时长：{qty || '还没填'} 小时</span>}
          </div>

          <div className="rec-guess-score">
            {rule.cat === 'EXP' ? (
              <>这一条记在成长经历里，不进综测 F3。</>
            ) : (
              <>
                按表算 <b>{preview?.score ?? 0}</b> 分（还没算栏目上限）
              </>
            )}
            <span>依据 {rule.src}</span>
          </div>

          {readout.why.length > 0 && (
            <ul className="rec-why">
              {readout.why.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
          {readout.check.length > 0 && (
            <ul className="rec-checks">
              {readout.check.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}

          <div className="row mt14 wrap" style={{ gap: 10 }}>
            <button className="btn" onClick={() => setStep('fill')}>
              {doubt ? '先这样，我去核对' : '就是这个'}
            </button>
            <button className="btn ghost" onClick={() => setPicker((v) => !v)}>
              不对，换一类
            </button>
          </div>

          {picker && (
            <div className="rec-guess-picker mt12">
              <label className="rec-field">
                <span>换成正确的一类</span>
                <select
                  className="text-input"
                  value={ruleId}
                  onChange={(e) => {
                    pickRule(e.target.value)
                    setPicker(false)
                    setStep('fill')
                  }}
                >
                  {CAT_ORDER.map((cat) => {
                    const list = REC_RULES.filter((r) => r.cat === cat)
                    if (list.length === 0) return null
                    return (
                      <optgroup key={cat} label={CAT_INFO[cat].name}>
                        {list.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.group} · {r.title}
                          </option>
                        ))}
                      </optgroup>
                    )
                  })}
                </select>
              </label>
            </div>
          )}

          {ocrText && (
            <details className="rec-ocr-text mt12">
              <summary>看看图里认出来的原文</summary>
              <pre>{ocrText}</pre>
            </details>
          )}

          {photoBlock}
        </div>
      )}

      {/* ④ 补细节 ───────────────────────── */}
      {step === 'fill' && (
        <>
          {readout && !init && (
            <p className="rec-fill-note mt8">
              已经按「{rule.group}」记好，下面可以改；分类不对就在第一栏换。
            </p>
          )}

          <div className="rec-form-grid mt10">
            <label className="rec-field">
              <span>归到哪一类（拿不准就先归到「成长经历」，以后随时能改）</span>
              <select className="text-input" value={ruleId} onChange={(e) => pickRule(e.target.value)}>
                {CAT_ORDER.map((cat) => {
                  const list = REC_RULES.filter((r) => r.cat === cat)
                  if (list.length === 0) return null
                  return (
                    <optgroup key={cat} label={CAT_INFO[cat].name}>
                      {list.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.group} · {r.title}
                        </option>
                      ))}
                    </optgroup>
                  )
                })}
              </select>
            </label>

            <label className="rec-field">
              <span>名称（写全，导出时直接用这一行）</span>
              <input
                className="text-input"
                placeholder="比如：全国大学生数学建模竞赛二等奖"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            <label className="rec-field">
              <span>哪一年</span>
              <input
                className="text-input"
                inputMode="numeric"
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
              />
            </label>

            {rule.rows && (
              <label className="rec-field">
                <span>{rule.cols ? '级别' : '档位'}</span>
                <select className="text-input" value={row} onChange={(e) => setRow(Number(e.target.value))}>
                  {rule.rows.map((r, i) => (
                    <option key={r} value={i}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {rule.cols && (
              <label className="rec-field">
                <span>等级 / 名次</span>
                <select className="text-input" value={col} onChange={(e) => setCol(Number(e.target.value))}>
                  {rule.cols.map((c, i) => (
                    <option key={c} value={i}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {rule.roles && (
              <label className="rec-field">
                <span>你排在第几 / 什么角色</span>
                <select
                  className="text-input"
                  value={role ?? ''}
                  onChange={(e) => setRole(e.target.value === '' ? undefined : Number(e.target.value))}
                >
                  <option value="">不选（按满分计）</option>
                  {rule.roles.map((r, i) => (
                    <option key={r.label} value={i}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {rule.boosts && (
              <label className="rec-field">
                <span>有没有特殊折算</span>
                <select
                  className="text-input"
                  value={boost ?? ''}
                  onChange={(e) => setBoost(e.target.value === '' ? undefined : Number(e.target.value))}
                >
                  <option value="">没有</option>
                  {rule.boosts.map((b, i) => (
                    <option key={b.label} value={i}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {rule.kind === 'hours' && (
              <label className="rec-field">
                <span>
                  {rule.qty?.label ?? '数量'}（{rule.qty?.unit}）
                </span>
                <input
                  className="text-input"
                  inputMode="decimal"
                  placeholder="比如 36"
                  value={qty}
                  onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ''))}
                />
              </label>
            )}

            {(rule.kind === 'manual' || curRole?.manual) && (
              <label className="rec-field">
                <span>
                  {rule.kind === 'manual'
                    ? `这一条算几分（每次 ${rule.manual?.min}—${rule.manual?.max} 分）`
                    : '自己填分（文件里写按实际承担的算）'}
                </span>
                <input
                  className="text-input"
                  inputMode="decimal"
                  placeholder="比如 2"
                  value={manual}
                  onChange={(e) => setManual(e.target.value.replace(/[^\d.]/g, ''))}
                />
              </label>
            )}

            <label className="rec-field rec-field-wide">
              <span>想记的话（可不填：谁发的、几等奖、和谁一起做的）</span>
              <input className="text-input" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </div>

          {photoBlock}

          {photos.length > 0 && (
            <button
              className="btn ghost sm mt10"
              onClick={() => {
                if (title.trim() && !confirm('重新认字会按图里的内容改掉现在的名称和分类，继续？')) return
                scan(photos)
              }}
            >
              从图里重新认一次
            </button>
          )}

          {rule.cat !== 'EXP' && preview && (
            <div className="rec-preview mt12">
              <div className="rec-preview-h">
                综测表里这一条：<b>{preview.score}</b> 分
                <span>依据 {rule.src}</span>
              </div>
              {preview.steps.length > 0 && (
                <ul className="rec-steps">
                  {preview.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              )}
              {rule.note && <p className="tiny mt6">{rule.note}</p>}
            </div>
          )}

          <div className="row mt14" style={{ gap: 10 }}>
            <button className="btn" onClick={save} disabled={busy}>
              {init ? '保存修改' : '记下'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/* ═════════════════════════════════════════════
   我的记录 · 走马灯
   ═════════════════════════════════════════════ */
function Carousel({
  items,
  onEdit,
  onDelete,
}: {
  items: RecItem[]
  onEdit: (it: RecItem) => void
  onDelete: (it: RecItem) => void
}) {
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(true)
  const touchX = useRef<number | null>(null)

  useEffect(() => {
    setI((v) => Math.min(v, Math.max(0, items.length - 1)))
  }, [items.length])

  useEffect(() => {
    if (!play || items.length <= 1) return
    const t = setInterval(() => setI((v) => (v + 1) % items.length), 5200)
    return () => clearInterval(t)
  }, [play, items.length])

  if (items.length === 0) {
    return (
      <div className="card rec-reel-empty">
        <p className="muted">这里会放你记下的每一件事。先去「添加成长记录」写下第一件。</p>
      </div>
    )
  }

  const it = items[i]
  const rule = RULE_MAP[it.rule]
  const go = (d: number) => setI((v) => (v + d + items.length) % items.length)

  return (
    <div
      className="rec-reel"
      onMouseEnter={() => setPlay(false)}
      onMouseLeave={() => setPlay(true)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        touchX.current = null
        if (Math.abs(dx) < 40) return
        go(dx < 0 ? 1 : -1)
      }}
    >
      <div className="rec-reel-card" key={it.id}>
        <div className={`rec-reel-media ${(it.photos ?? []).length ? '' : 'plain'}`}>
          {(it.photos ?? []).length > 0 ? (
            <div className={`rec-reel-pics n${Math.min(3, it.photos.length)}`}>
              {it.photos.slice(0, 3).map((p) => (
                <Thumb key={p.id} photo={p} size={0} />
              ))}
            </div>
          ) : (
            <div className="rec-reel-deco" aria-hidden>
              {CAT_INFO[rule?.cat ?? 'EXP'].name.slice(0, 2)}
            </div>
          )}
        </div>

        <div className="rec-reel-body">
          <div className="rec-reel-meta">
            <span className="chip line">{rule?.group ?? '记录'}</span>
            <span className="chip line">{it.year}</span>
          </div>
          <h2 className="rec-reel-title">{it.title}</h2>
          {it.note && <p className="rec-reel-note">{it.note}</p>}
          <div className="rec-reel-foot">
            <span className="tiny">
              {i + 1} / {items.length}
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn ghost sm" onClick={() => onEdit(it)}>
                改
              </button>
              <button className="btn ghost sm" onClick={() => onDelete(it)}>
                删
              </button>
            </div>
          </div>
        </div>
      </div>

      {items.length > 1 && (
        <>
          <button className="rec-reel-nav prev" onClick={() => go(-1)} aria-label="上一件">
            ‹
          </button>
          <button className="rec-reel-nav next" onClick={() => go(1)} aria-label="下一件">
            ›
          </button>
          <div className="rec-reel-ctrl">
            <button className="rec-reel-play" onClick={() => setPlay((v) => !v)}>
              {play ? '暂停放映' : '继续放映'}
            </button>
            <div className="rec-reel-dots">
              {items.map((x, k) => (
                <button
                  key={x.id}
                  className={`rec-dot ${k === i ? 'on' : ''}`}
                  onClick={() => setI(k)}
                  aria-label={`第 ${k + 1} 件`}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/* ═════════════════════════════════════════════
   主页面
   ═════════════════════════════════════════════ */
export default function Records() {
  const records = useGame((s) => s.records)
  const courses = useGame((s) => s.courses)
  const deducts = useGame((s) => s.deducts)
  const taken = useGame((s) => s.taken)
  const identity = useGame((s) => s.identity)
  const remote = useGame((s) => s.remote)
  const say = useGame((s) => s.say)
  const addCourse = useGame((s) => s.addCourse)
  const updateCourse = useGame((s) => s.updateCourse)
  const removeCourse = useGame((s) => s.removeCourse)
  const setDeduct = useGame((s) => s.setDeduct)
  const removeRecord = useGame((s) => s.removeRecord)
  const profileId = useGame((s) => s.profileId)

  const [tab, setTab] = useState<Tab>('add')
  const [editing, setEditing] = useState<RecItem | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [withYear, setWithYear] = useState(true)
  const [newest, setNewest] = useState(true)
  const [withAct, setWithAct] = useState(false)

  const z = useMemo(() => computeAll(records, courses, deducts), [records, courses, deducts])
  const scored = useMemo(
    () => records.map((r) => ({ r, s: scoreItem(r) })).filter((x) => x.s !== null),
    [records],
  )
  const scorable = useMemo(() => scored.filter((x) => x.s!.rule.cat !== 'EXP'), [scored])

  /* ── 荣誉清单（导出用） ── */
  const honourList = useMemo(() => {
    const list = records
      .filter((r) => {
        const rule = RULE_MAP[r.rule]
        if (!rule) return false
        // 志愿时长是一个数量，清单里不单列
        if (rule.kind === 'hours') return false
        // 奖项与荣誉默认列；活动经历要勾上才列
        if (rule.cat === 'EXP' && rule.id !== 'exp-honour' && !withAct) return false
        return true
      })
      .map((r) => ({ year: r.year, title: r.title.trim() || RULE_MAP[r.rule].title }))
    list.sort((a, b) => (newest ? b.year - a.year : a.year - b.year) || a.title.localeCompare(b.title))
    return list.map((x) => (withYear ? `${x.year} ${x.title}` : x.title))
  }, [records, withYear, newest, withAct])

  const honourText = honourList.join('\n')

  const copyHonours = async () => {
    if (!honourText) {
      say('先记几件，再回来复制')
      return
    }
    try {
      await navigator.clipboard.writeText(honourText)
      say('已复制，粘到申请表里就能用')
    } catch {
      say('浏览器不让复制，下面框里手动选一下')
    }
  }

  const downloadHonours = () => {
    const name = `${identity?.name ?? '我的'}成长经历.txt`
    const blob = new Blob([`${honourText}\n`], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  /* ── 课程成绩：从培养方案带出已修课程 ── */
  const planCourses = identity ? CURRICULUM[identity.major]?.courses ?? [] : []
  const importable = planCourses.filter(
    (c) => taken.includes(c.id) && !courses.some((x) => x.crId === c.id),
  )

  const importFromPlan = () => {
    if (importable.length === 0) {
      say('先在「培养方案」里勾上修过的课，这里就有课名和学分了')
      return
    }
    for (const c of importable) {
      addCourse({
        id: newId('crs'),
        name: c.name,
        credit: c.cr,
        score: 0,
        kind: c.opt ? '选修' : '必修',
        crId: c.id,
      })
    }
    say(`带出来 ${importable.length} 门课，填上分数就行`)
  }

  const addBlankCourse = () => {
    addCourse({ id: newId('crs'), name: '', credit: 2, score: 0, kind: '必修' })
  }

  const dropRecord = async (it: RecItem) => {
    for (const p of it.photos ?? []) await delPhoto(profileId, p.id, remote)
    removeRecord(it.id)
  }

  const startEdit = (it: RecItem) => {
    setEditing(it)
    setFormKey((k) => k + 1)
    setTab('add')
  }

  const finishForm = () => {
    setEditing(null)
    setFormKey((k) => k + 1)
  }

  const byCat = (cat: RecCat) => scorable.filter((x) => x.s!.rule.cat === cat)
  const recent = records.slice(0, 3)

  return (
    <div>
      <h1 className="h-display">成长经历</h1>
      <p className="muted mt8">
        大学里做过的事、拿过的奖、参加过的活动，一件一件记在这里。
        想回看的时候翻一翻，要填综测、报名表、评奖材料的时候，从这里拿就好。
      </p>


      <div className="rec-tabs mt14">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`rec-tab ${tab === t.id ? 'on' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ─────────── 添加成长记录 ─────────── */}
      {tab === 'add' && (
        <div className="mt14">
          {!editing && (
            <p className="tiny" style={{ marginTop: 0 }}>
              已经记了 {records.length} 件。照片、截图都可以一起存进来。
            </p>
          )}
          <ItemForm key={formKey} init={editing ?? undefined} onDone={finishForm} />

          {recent.length > 0 && (
            <div className="card mt14">
              <div className="row between">
                <b>最近记的</b>
                <button className="btn ghost sm" onClick={() => setTab('mine')}>
                  看全部
                </button>
              </div>
              <ul className="rec-simple mt8">
                {recent.map((r) => (
                  <li key={r.id}>
                    <span>{r.title}</span>
                    <span className="tiny">{r.year}</span>
                    <button className="tiny link-btn" onClick={() => startEdit(r)}>
                      改
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* ─────────── 我的记录（走马灯） ─────────── */}
      {tab === 'mine' && (
        <div className="mt14">
          <Carousel items={records} onEdit={startEdit} onDelete={dropRecord} />
        </div>
      )}

      {/* ─────────── 综测 ─────────── */}
      {tab === 'score' && (
        <div className="mt14">
          <div className="card">
            <h2 className="h-section" style={{ marginTop: 0 }}>
              按细则先算一遍
            </h2>
            <p className="tiny">
              用你记下的内容算给你看，方便对着综测表填。正式结果以学院测评小组复核和公示为准。
            </p>
            <div className="rec-stats mt10">
              <div className="rec-stat big">
                <b>{z.F}</b>
                <span>综测总分 F</span>
                <i>F1×10% + F2×75% + F3×15%</i>
              </div>
              <div className="rec-stat">
                <b>{z.F1}</b>
                <span>F1 基本素质</span>
                <i>基准 20×5，按减分算</i>
              </div>
              <div className="rec-stat">
                <b>{z.F2}</b>
                <span>F2 课程成绩</span>
                <i>{z.f2.must.length} 门必修计入</i>
              </div>
              <div className="rec-stat">
                <b>{z.F3}</b>
                <span>F3 实践与创新</span>
                <i>{scorable.length} 件计入表格</i>
              </div>
            </div>
          </div>

          <div className="card mt14">
            <h2 className="h-section" style={{ marginTop: 0 }}>
              能填进综测表的记录
            </h2>
            <p className="tiny">
              按细则的栏目分好了类，每一条写着依据哪张表、多少分、怎么算，右边是照片。照着填就行。
            </p>

            {z.f3.blocks.map((b) => (
              <div className="rec-block" key={b.cat}>
                <div className="rec-block-h">
                  <b>{b.name}</b>
                  <span className={`rec-block-n ${b.got >= b.cap ? 'full' : ''}`}>
                    {b.got} / {b.cap}
                  </span>
                </div>
                {b.cut > 0 && <p className="tiny">这一栏填到上限 {b.cap} 分，超出的部分填不进去。</p>}
                {b.items.length === 0 ? (
                  <p className="muted tiny">{b.empty}</p>
                ) : (
                  <ul className="rec-list">
                    {b.items.map((s) => (
                      <li key={s.item.id}>
                        <div className="rec-li-main">
                          <div className="rec-li-t">
                            <b>{s.item.title}</b>
                            <span className="chip line">{s.item.year}</span>
                            <span className="rec-src">{s.rule.src}</span>
                          </div>
                          {s.steps.map((line, i) => (
                            <p key={i} className="rec-expr">
                              {line}
                            </p>
                          ))}
                          {s.item.note && <p className="tiny">{s.item.note}</p>}
                        </div>
                        <div className="rec-li-side">
                          <div className="rec-li-score">+{s.score}</div>
                          <div className="row" style={{ gap: 6 }}>
                            {(s.item.photos ?? []).map((p) => (
                              <Thumb key={p.id} photo={p} size={44} />
                            ))}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {scorable.length === 0 && (
              <p className="muted mt10">记下比赛、论文、荣誉、证书以后，这里会按栏目列出来。</p>
            )}
          </div>

          <details className="card rec-fold mt14">
            <summary>
              <span>课程成绩（算 F2）</span>
              <em>B1 {z.f2.B1} · B2 {z.f2.B2}</em>
            </summary>
            <div className="rec-fold-body">
              <div className="row between">
                <p className="tiny" style={{ marginTop: 0 }}>
                  分数这么查：打开智慧珞珈，首页搜索框搜「可信电子凭证」，查到的成绩照抄进来。
                  同一门课一年内考过多次的，按测评学年度第一次的成绩算。
                </p>
              </div>
              <div className="row wrap mt8" style={{ gap: 8 }}>
                <button className="btn ghost sm" onClick={importFromPlan}>
                  从培养方案带出已修课
                </button>
                <button className="btn ghost sm" onClick={addBlankCourse}>
                  ＋ 加一门
                </button>
              </div>

              {courses.length === 0 ? (
                <p className="muted mt12">
                  先在「培养方案」里勾上修过的课，再回来一键带出课程名和学分，只填分数。
                </p>
              ) : (
                <table className="rec-table mt12">
                  <thead>
                    <tr>
                      <th>课程</th>
                      <th>学分</th>
                      <th>成绩</th>
                      <th>类别</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {courses.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <input
                            className="rec-cell wide"
                            value={c.name}
                            placeholder="课程名"
                            onChange={(e) => updateCourse(c.id, { name: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="rec-cell"
                            inputMode="decimal"
                            value={c.credit || ''}
                            onChange={(e) =>
                              updateCourse(c.id, {
                                credit: Number(e.target.value.replace(/[^\d.]/g, '')),
                              })
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="rec-cell"
                            inputMode="decimal"
                            value={c.score || ''}
                            placeholder="0"
                            onChange={(e) =>
                              updateCourse(c.id, {
                                score: Number(e.target.value.replace(/[^\d.]/g, '')),
                              })
                            }
                          />
                        </td>
                        <td>
                          <select
                            className="rec-cell"
                            value={c.kind}
                            onChange={(e) =>
                              updateCourse(c.id, { kind: e.target.value as RecCourse['kind'] })
                            }
                          >
                            <option>必修</option>
                            <option>选修</option>
                            <option>辅修</option>
                          </select>
                        </td>
                        <td>
                          <button className="rec-x" onClick={() => removeCourse(c.id)} aria-label="删掉">
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="rec-two mt14">
                <div>
                  <b>B1 = {z.f2.B1}</b>
                  <p className="tiny">必修 {z.f2.must.length} 门，按学分加权</p>
                </div>
                <div>
                  <b>B2 = {z.f2.B2}</b>
                  <p className="tiny">选修、辅修 {z.f2.opt.length} 门计入（最多 8 门）</p>
                </div>
              </div>
              {z.f2.skipped.length > 0 && (
                <p className="tiny mt8">
                  有 {z.f2.skipped.length} 门还没填成绩或学分，填上以后自动算进来。
                </p>
              )}
            </div>
          </details>

          <details className="card rec-fold mt14">
            <summary>
              <span>基本素质（算 F1）</span>
              <em>{z.F1} / 100</em>
            </summary>
            <div className="rec-fold-body">
              <p className="tiny" style={{ marginTop: 0 }}>
                五项各基准 20 分，只在有减分项的时候往下减。没有减分就不用动。
              </p>
              {(['A1', 'A2', 'A3', 'A4', 'A5'] as BasicPart[]).map((part) => {
                const info = PART_INFO[part]
                const mine = deducts.filter(
                  (d) => DEDUCT_RULES.find((r) => r.id === d.item)?.part === part,
                )
                const used = mine.reduce((a, d) => {
                  const rule = DEDUCT_RULES.find((r) => r.id === d.item)!
                  return a + rule.per * d.times
                }, 0)
                const got = Math.max(0, 20 - Math.min(20, used))
                return (
                  <details className="rec-part-box" key={part}>
                    <summary>
                      <span className="rec-part-k">{part}</span>
                      <b>{info.name}</b>
                      <i>{info.full}</i>
                      <em>
                        {got} / 20
                      </em>
                    </summary>
                    <div className="rec-part-body">
                      {DEDUCT_RULES.filter((r) => r.part === part).map((r: DeductRule) => {
                        const hit = mine.find((d) => d.item === r.id)
                        return (
                          <label className="rec-deduct" key={r.id}>
                            <input
                              type="checkbox"
                              checked={!!hit}
                              onChange={(e) => setDeduct(r.id, e.target.checked ? 1 : 0)}
                            />
                            <span className="rec-deduct-t">{r.label}</span>
                            <span className="rec-deduct-p">减 {r.per} 分 / 次</span>
                            {hit && (
                              <span className="rec-deduct-n">
                                <input
                                  className="rec-cell"
                                  inputMode="numeric"
                                  value={hit.times}
                                  onChange={(e) =>
                                    setDeduct(r.id, Number(e.target.value.replace(/[^\d]/g, '')) || 1)
                                  }
                                />
                                次
                              </span>
                            )}
                          </label>
                        )
                      })}
                    </div>
                  </details>
                )
              })}
            </div>
          </details>

          <div className="card mt14">
            <h2 className="h-section" style={{ marginTop: 0 }}>
              材料备齐，填的时候顺手
            </h2>
            <ol className="info-steps mt8">
              <li>综测每年 9 月填，申请和材料提交只有一个截止时间，通知下来先看这一条。</li>
              <li>每一项都要有证明：论文首页或检索报告、获奖证书、任职证明、结业证书、志愿时长记录。</li>
              <li>
                奖状还没打印的：打开智慧珞珈，在首页搜索框搜「证书证明打印」，进去申请打印。
                党校结业证书、优秀学员荣誉证书：同样在智慧珞珈搜这几个字，找到对应的应用就能获取。
                搜一次记住位置，以后照着点。
              </li>
              <li>同一件事只填最高那一档，不同项目可以累加。</li>
              <li>分数只是自己先算一遍，最终以学院测评小组复核和公示结果为准。</li>
            </ol>
          </div>
        </div>
      )}

      {/* ─────────── 导出 ─────────── */}
      {tab === 'export' && (
        <div className="mt14">
          <div className="card">
            <h2 className="h-section" style={{ marginTop: 0 }}>
              奖项与荣誉清单
            </h2>
            <p className="tiny">
              填报名表、申请表、评奖材料时最常要的就是这一串。一行一条，带年度，粘进 Word 后自己再调格式。
            </p>

            <div className="row wrap mt10" style={{ gap: 12 }}>
              <label className="rec-opt">
                <input type="checkbox" checked={withYear} onChange={(e) => setWithYear(e.target.checked)} />
                带年度
              </label>
              <label className="rec-opt">
                <input type="checkbox" checked={newest} onChange={(e) => setNewest(e.target.checked)} />
                新的在前
              </label>
              <label className="rec-opt">
                <input type="checkbox" checked={withAct} onChange={(e) => setWithAct(e.target.checked)} />
                连活动经历也算上
              </label>
            </div>

            <textarea
              className="rec-export mt10"
              readOnly
              value={honourText}
              placeholder="先记几件，这里会自动排好。"
              rows={Math.min(16, Math.max(4, honourList.length + 1))}
            />

            <div className="row wrap mt10" style={{ gap: 10 }}>
              <button className="btn sm" onClick={copyHonours}>
                复制全部
              </button>
              <button className="btn ghost sm" onClick={downloadHonours}>
                下载 .txt
              </button>
              <span className="tiny">共 {honourList.length} 条</span>
            </div>
          </div>

          <div className="card mt14">
            <h2 className="h-section" style={{ marginTop: 0 }}>
              综测填报对照表
            </h2>
            <p className="tiny">
              填的时候按这个顺序抄：先看属于哪一栏，再看多少分，最后附上对应截图。
            </p>
            <ul className="rec-list mt8">
              {scorable.length === 0 && (
                <li className="muted tiny">记下比赛、论文、荣誉、证书以后，这里会把每一条列出来。</li>
              )}
              {scorable.map(({ r, s }) => (
                <li key={r.id}>
                  <div className="rec-li-main">
                    <div className="rec-li-t">
                      <b>{r.title}</b>
                      <span className="chip line">{s!.rule.cat}</span>
                      <span className="chip line">{r.year}</span>
                    </div>
                    <p className="rec-expr">{s!.pick}</p>
                  </div>
                  <div className="rec-li-side">
                    <div className="rec-li-score">+{s!.score}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
