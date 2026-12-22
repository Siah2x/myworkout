// Start-up and updates.
import { S, load, save } from './store.js';
import { tempoOf } from './planner.js';
import { start, top } from './nav.js';
import { useTempo, toast } from './ui.js';
import './workouts.js';
import './log.js';
import './player.js';
import './food.js';
import './progress.js';
import './friends.js';
import { isLink } from './share.js';
import { resumeClock } from './wod.js';
import { installed } from './settings.js';
import { playing } from './player.js';

load();
useTempo(id => tempoOf(id, S.settings.tempo));
start(location.hash === '#friends' ? 'friends' : isLink(location.hash) ? 'opened' : S.ready ? 'home' : installed() ? 'hello' : 'install');
if (S.ready && location.hash !== '#friends' && top().name !== 'opened') resumeClock();
addEventListener('pagehide', save);
if (S.ready) navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('nosw')) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !playing()) toast('A new version is ready', 'Update', () => location.reload()); });
}
