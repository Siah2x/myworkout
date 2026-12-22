// Meal photos, shrunk and kept in IndexedDB.
let db;
const open = () => db ??= new Promise((ok, no) => {
  const r = indexedDB.open('myworkout', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); };
});
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('photos', mode), q = f(t.objectStore('photos')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const putPhoto = (id, p) => run('readwrite', s => s.put(p, id));
export const getPhoto = id => run('readonly', s => s.get(id));
export const delPhoto = id => run('readwrite', s => s.delete(id));
export const clearPhotos = () => run('readwrite', s => s.clear());
export const photoIds = () => run('readonly', s => s.getAllKeys());

const loadImg = file => new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('unreadable')); }; i.src = u; });
const jpeg = async (cv, q) => { const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', q)); if (!b) throw new Error('no image'); return b.arrayBuffer(); };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });

/** { full, thumb } as JPEG bytes and 192x192 views for the model. Redrawing drops the location data. */
export async function readPhoto(file) {
  const i = await loadImg(file), w = i.naturalWidth, h = i.naturalHeight, k = Math.min(1, 1280 / Math.max(w, h)), s = Math.min(w, h);
  const full = canvas(w * k, h * k), th = canvas(200, 200); full.getContext('2d').drawImage(i, 0, 0, full.width, full.height);
  th.getContext('2d').drawImage(i, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 200, 200);
  const view = f => { const c = canvas(192, 192), x = c.getContext('2d', { willReadFrequently: true }), z = s * f; x.imageSmoothingQuality = 'high'; x.drawImage(i, (w - z) / 2, (h - z) / 2, z, z, 0, 0, 192, 192); return x.getImageData(0, 0, 192, 192).data; };
  return { full: await jpeg(full, .82), thumb: await jpeg(th, .8), views: [view(1), view(.72)] };
}
const urls = new Map();
/** Object URL for a stored photo, or ''. */
export async function photoUrl(id, size = 'full') {
  const k = id + size; if (urls.has(k)) return urls.get(k);
  try { const p = await getPhoto(id); if (!p) return ''; const u = URL.createObjectURL(new Blob([p[size]], { type: 'image/jpeg' })); urls.set(k, u); return u; } catch { return ''; }
}
export const forget = id => { for (const s of ['full', 'thumb']) { const u = urls.get(id + s); if (u) URL.revokeObjectURL(u); urls.delete(id + s); } };
/** Fills every <img data-photo> under root. */
export function fillPhotos(root) { root.querySelectorAll('img[data-photo]').forEach(async el => { const u = await photoUrl(Number(el.dataset.photo), el.dataset.size ?? 'thumb'); if (u) el.src = u; else el.replaceWith(Object.assign(document.createElement('span'), { className: el.className, textContent: '🍽️' })); }); }
