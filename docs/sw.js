// Offline copy of the app. tools/release.mjs fills in the version and file list.
const VERSION = 'fade679f5a', FILES = ["./","css/app.css","fonts/barlowcondensed_bold.ttf","fonts/barlowcondensed_semibold.ttf","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-mask.png","js/barcode.js","js/body.js","js/coach.js","js/dates.js","js/ex-cardio.js","js/ex-floor.js","js/ex-gym.js","js/exercises.js","js/food.js","js/foods-data.js","js/foods.js","js/friends.js","js/glass.js","js/log.js","js/main.js","js/moves.js","js/nav.js","js/net.js","js/photos.js","js/planner.js","js/player.js","js/poses.js","js/progress.js","js/props.js","js/qr-read.js","js/qr.js","js/rig.js","js/search.js","js/settings.js","js/share-code.js","js/share.js","js/store.js","js/timed.js","js/ui.js","js/vision-worker.js","js/vision.js","js/wod.js","js/workouts.js","manifest.webmanifest","model/labels.json"];
const CACHE = 'myworkout-' + VERSION, MODEL = 'myworkout-model-1';
addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(CACHE); await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); await skipWaiting(); })()));
addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('myworkout-') && k !== CACHE && k !== MODEL) await caches.delete(k);
  await clients.claim();
  // the food model is big, so fetch it last
  const m = await caches.open(MODEL); if (!await m.match('model/food.bin')) await m.add('model/food.bin').catch(() => {});
})()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    const page = e.request.mode === 'navigate', hit = page ? await (await caches.open(CACHE)).match('./') : await caches.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && u.pathname.endsWith('/model/food.bin')) (await caches.open(MODEL)).put('model/food.bin', r.clone());
    return r;
  })());
});
