// Photos of prescriptions and reports, downscaled and kept in IndexedDB on the phone.
const DB = 'sara-images', STORE = 'img'

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((res, rej) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => res(req.result)
    req.onerror = () => rej(req.error)
  })
}

export const putImage = (key: string, blob: Blob) => tx('readwrite', s => s.put(blob, key))
export const getImage = (key: string) => tx<Blob | undefined>('readonly', s => s.get(key))
export const deleteImage = (key: string) => tx('readwrite', s => s.delete(key))
export const clearImages = () => tx('readwrite', s => s.clear())

/** Downscale a photo to at most `max` px on the long side. Returns the JPEG blob and its base64 (for the AI reader). */
export async function preparePhoto(file: Blob, max = 1600): Promise<{ blob: Blob; base64: string; mime: string }> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  const blob = await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.85))
  const base64 = await new Promise<string>(res => {
    const fr = new FileReader()
    fr.onload = () => res(String(fr.result).split(',')[1] ?? '')
    fr.readAsDataURL(blob)
  })
  return { blob, base64, mime: 'image/jpeg' }
}
