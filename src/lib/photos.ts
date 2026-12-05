/**
 * 成长经历里的截图（奖状、证书、通知）怎么存：
 *   - 连服务器时：传到服务器，跟账号走，换电脑登录还能看到
 *   - 单机（exe / 直接开文件）时：存在这台电脑的 IndexedDB 里
 *
 * 上传前先在浏览器里压一遍（长边 1600 px、JPEG），一张通常 200—400 KB。
 */

const DB_NAME = 'ljsq-photos'
const STORE = 'photos'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbPut(key: string, blob: Blob) {
  const db = await openDB()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(blob, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function idbGet(key: string): Promise<Blob | null> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(key)
    req.onsuccess = () => resolve((req.result as Blob) ?? null)
    req.onerror = () => reject(req.error)
  })
}

async function idbDel(key: string) {
  const db = await openDB()
  return new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

/** 压图：长边缩到 1600，JPEG 0.82 */
export function compressImage(file: File, max = 1600, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const w = Math.max(1, Math.round(img.width * scale))
      const h = Math.max(1, Math.round(img.height * scale))
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      const g = cv.getContext('2d')
      if (!g) {
        URL.revokeObjectURL(url)
        reject(new Error('浏览器画不了图'))
        return
      }
      g.drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(url)
      resolve(cv.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('这张图打不开，换一张试试'))
    }
    img.src = url
  })
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}

/** 存一张截图。onServer = 这次连的是服务器（跟账号走） */
export async function putPhoto(
  profileId: string | null,
  id: string,
  dataUrl: string,
  onServer: boolean,
): Promise<string | null> {
  if (onServer) {
    try {
      const res = await fetch('/api/records/photo', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, data: dataUrl }),
      })
      if (!res.ok) return '截图没传上去，稍后再试'
      return null
    } catch {
      return '截图没传上去，检查一下网络'
    }
  }
  try {
    await idbPut(localKey(profileId, id), await dataUrlToBlob(dataUrl))
    return null
  } catch {
    return '这台电脑存不下这张图了，删几张旧的再试'
  }
}

/** 拿一张图：服务器模式直接给地址，本机模式从 IndexedDB 转成临时地址 */
export async function getPhoto(
  profileId: string | null,
  id: string,
  onServer: boolean,
): Promise<string | null> {
  if (onServer) return `/api/records/photo/${encodeURIComponent(id)}`
  try {
    const blob = await idbGet(localKey(profileId, id))
    return blob ? URL.createObjectURL(blob) : null
  } catch {
    return null
  }
}

export async function delPhoto(profileId: string | null, id: string, onServer: boolean): Promise<void> {
  if (onServer) {
    try {
      await fetch(`/api/records/photo/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
    } catch {
      /* 服务器连不上就先留着，不影响这边删记录 */
    }
    return
  }
  await idbDel(localKey(profileId, id))
}

/** 同一台电脑上多个账号共用 IndexedDB，加账号前缀分开 */
const localKey = (profileId: string | null, id: string) => (profileId ? `${profileId}::${id}` : id)
