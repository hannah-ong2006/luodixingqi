/**
 * 认字：用 tesseract.js 在浏览器里跑，中文模型放在 public/ocr/ 里，
 * 全程不连外面的服务，图片也不会发到别处。
 *
 * 第一次用的时候要把模型读进内存（几 MB），所以会慢一点；之后就快了。
 */
import type { Worker } from 'tesseract.js'

export interface OcrText {
  /** 整段识别结果，保留换行 */
  text: string
  /** 按行拆开、去掉空行 */
  lines: string[]
  /** 0—100，整图平均置信度 */
  conf: number
}

export type OcrProgress = (percent: number, what: string) => void

let workerPromise: Promise<Worker> | null = null
let onProgress: OcrProgress | null = null

/** public/ocr 的绝对地址：dev、服务器、exe 三种跑法都能用 */
function ocrDir() {
  const base = new URL(import.meta.env.BASE_URL || './', window.location.href)
  return new URL('ocr/', base).href.replace(/\/$/, '')
}

function pickWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM } = await import('tesseract.js')
      const dir = ocrDir()
      return createWorker('chi_sim', OEM.LSTM_ONLY, {
        workerPath: `${dir}/worker.min.js`,
        corePath: dir,
        langPath: dir,
        gzip: true,
        logger: (m) => {
          if (!onProgress) return
          if (m.status === 'recognizing text') {
            onProgress(Math.round(m.progress * 100), '认字')
          } else if (m.status.includes('language') || m.status.includes('core')) {
            onProgress(Math.round(m.progress * 100), '读模型')
          }
        },
      })
    })()
    workerPromise.catch(() => {
      workerPromise = null
    })
  }
  return workerPromise
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片打不开'))
    img.src = src
  })
}

/**
 * 认字之前先处理一下：转灰、轻微拉对比、太小的图放大。
 * 奖状底纹花、照片偏暗的时候，这一步差别挺大。
 */
export async function prepImage(src: string, maxW = 1800): Promise<string> {
  const img = await loadImage(src)
  const w0 = img.naturalWidth || img.width
  const h0 = img.naturalHeight || img.height
  if (!w0 || !h0) return src

  // 宽了缩小，窄了放大，让字落在 1000—1800 px 这段
  let scale = 1
  if (w0 > maxW) scale = maxW / w0
  else if (w0 < 1000) scale = Math.min(2, 1100 / w0)
  const w = Math.max(1, Math.round(w0 * scale))
  const h = Math.max(1, Math.round(h0 * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')
  if (!g) return src
  g.drawImage(img, 0, 0, w, h)

  try {
    const data = g.getImageData(0, 0, w, h)
    const px = data.data
    for (let i = 0; i < px.length; i += 4) {
      const v = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
      // 把 90—190 拉满，深处压黑、浅处提白，中间保层次
      const n = v <= 90 ? 0 : v >= 190 ? 255 : Math.round(((v - 90) * 255) / 100)
      px[i] = px[i + 1] = px[i + 2] = n
    }
    g.putImageData(data, 0, 0)
  } catch {
    /* 跨域图拿不到像素就用原图，不影响识别 */
    return src
  }
  return canvas.toDataURL('image/png')
}

/** 认一张图 */
export async function readImage(src: string, progress?: OcrProgress): Promise<OcrText> {
  onProgress = progress ?? null
  const worker = await pickWorker()
  const prepared = await prepImage(src)
  const { data } = await worker.recognize(prepared)
  const text = (data.text || '').replace(/\r/g, '')
  const lines = text
    .split('\n')
    .map((l) => l.replace(/[ \t　]+/g, ' ').trim())
    .filter((l) => l.length > 0)
  return { text, lines, conf: Math.round(data.confidence || 0) }
}

/**
 * 一次认几张，挑最像证件的那张。
 * signal 由调用方给：认出来的字里有多少「奖状味」，越多越优先。
 */
export async function readBest(
  sources: string[],
  signal: (r: OcrText) => number,
  progress?: (percent: number, what: string, index: number) => void,
): Promise<OcrText | null> {
  let best: OcrText | null = null
  let bestScore = -1
  const list = sources.filter(Boolean).slice(0, 3)

  for (let i = 0; i < list.length; i++) {
    const r = await readImage(list[i], (p, what) => progress?.(p, what, i))
    const s = signal(r)
    if (s > bestScore) {
      best = r
      bestScore = s
    }
    // 已经很确定了就不再看后面的图，省时间
    if (s >= 6) break
  }
  return best
}

/** 页面关掉时把 worker 收了，别一直占内存 */
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (workerPromise) {
      workerPromise.then((w) => w.terminate()).catch(() => {})
      workerPromise = null
    }
  })
}
