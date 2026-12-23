// Borrador del editor en IndexedDB: admite fotos y audios sin el límite de localStorage
const abrir = () => new Promise<IDBDatabase>((ok, mal) => {
  const p = indexedDB.open('regalo', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('borrador');
  p.onsuccess = () => ok(p.result);
  p.onerror = () => mal(p.error);
});

async function usar<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir();
  return new Promise<T>((ok, mal) => {
    const t = db.transaction('borrador', modo);
    const r = f(t.objectStore('borrador'));
    t.oncomplete = () => { db.close(); ok(r.result as T); };
    t.onerror = t.onabort = () => { db.close(); mal(t.error); };
  });
}

export const leerBorrador = <T,>() => usar<T | undefined>('readonly', s => s.get('actual'));
export const guardarBorrador = (d: unknown) => usar<void>('readwrite', s => s.put(d, 'actual'));
export const borrarBorrador = () => usar<void>('readwrite', s => s.delete('actual'));

export const aDataUrl = (f: File) => new Promise<string>((ok, mal) => {
  const l = new FileReader();
  l.onload = () => ok(String(l.result));
  l.onerror = () => mal(l.error);
  l.readAsDataURL(f);
});

// Safari reproduce mejor un blob que un data URL
export function aBlobUrl(datos: string): string {
  if (!datos.startsWith('data:')) return datos;
  const [cab, b64] = datos.split(',');
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: cab.slice(5).split(';')[0] }));
}

export const normalizar = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
