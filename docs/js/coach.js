// Coach notes: rules over the log, lowest rank shown first.
import { S, planned, planDone, doneDays, dayTotal, mealsOn, workout, save } from './store.js';
import { dayStr, addDays, monday, weekday, daysBetween, fmtDay } from './dates.js';
import { weightTrend, floorFor, fmtKg, suggest } from './body.js';
import { phaseOf, weekIndex } from './planner.js';
import { int, plural } from './ui.js';

const span = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));
/** Days with at least two meals logged. */
const fullDays = days => days.filter(d => mealsOn(d).filter(m => m.meal !== 'Drink').length >= 2).map(d => ({ d, ...dayTotal(d) }));

export function weekSummary(from) {
  const days = span(from, 7), done = doneDays(), hist = S.history.filter(h => h.day >= from && h.day <= days[6]), food = fullDays(days);
  const due = S.plan ? days.filter(d => d >= S.plan.made && planned(d)) : [];
  return { active: days.filter(d => done.has(d)).length, done: due.filter(planDone).length, planned: due.length, count: hist.length, burnt: hist.reduce((a, h) => a + (h.kcal || 0), 0), mins: Math.round(hist.reduce((a, h) => a + h.secs, 0) / 60), foodDays: food.length, kcal: food.length ? food.reduce((a, f) => a + f.kcal, 0) / food.length : 0, protein: food.length ? food.reduce((a, f) => a + f.p, 0) / food.length : 0, skips: days.filter(d => S.skips[d] && !done.has(d)).map(d => S.skips[d]) };
}

const TIPS = [
  ['Protein first', 'Put something with protein on the plate first: eggs, fish, chicken, tofu, beans or yogurt. It keeps you full and helps keep muscle.'],
  ['The oil counts', 'A tablespoon of cooking oil is about 120 kcal and easy to miss in a photo. Add it when you fry.'],
  ['Slow is harder', 'Taking two seconds on the way down makes any rep count for more. The figure sets the pace; follow it.'],
  ['Walk after eating', 'A 10-minute walk after a meal is an easy extra, even on rest days.'],
  ['Same time, same place', 'Workouts stick better at a fixed time of day. Settings can add a reminder to your calendar.'],
  ['Weigh in the same way', 'Same scale, in the morning, before breakfast. Day-to-day jumps are mostly water; the trend is what matters.'],
];

export function coachNotes(today = dayStr()) {
  const out = [], add = (rank, id, title, text, o = {}) => { if (!S.hidden[id]) out.push({ rank, id, title, text, ...o }); };
  const last = span(addDays(today, -7), 7), week = monday(today), done = doneDays(), trainee = S.history.length;

  // health first
  const ws = S.weights.filter(w => w.date >= addDays(today, -28)), slope = weightTrend(ws), kg = S.you.kg || 0;
  if (slope != null && ws.length >= 4 && daysBetween(ws[0].date, ws.at(-1).date) >= 10 && slope < -Math.max(.9, kg * .01)) add(1, 'fast-' + week, 'You’re losing weight quickly', `About ${fmtKg(-slope, S.you.units)} a week, which is faster than most people should. Eat closer to your target and check with your doctor.`, { warn: true });
  const eaten = fullDays(span(addDays(today, -5), 5)), low = Math.min(floorFor(S.you.sex), 1200);
  if (S.target.by !== 'off' && S.target.kcal >= 1200 && eaten.filter(f => f.kcal < low).length >= 3) add(2, 'low-' + week, 'You’ve been eating very little', `Under ${int(low)} kcal on ${eaten.filter(f => f.kcal < low).length} of the last ${eaten.length} days you logged. If some meals weren’t logged, ignore this. If they were, eat more, and check with your doctor if you feel weak or dizzy.`, { warn: true });
  const recent = Object.entries(S.skips).filter(([d]) => d >= addDays(today, -7) && d <= today && !done.has(d)).map(([d, s]) => ({ d, ...s })), ill = recent.filter(s => ['Sick', 'Sore or hurt'].includes(s.reason));
  if (ill.length) add(3, 'ill-' + ill.at(-1).d, ill.length > 2 ? 'Give it time' : 'Rest is part of the plan', `You skipped ${ill.length > 1 ? 'a few days' : fmtDay(ill[0].d, { weekday: 'long' })} because you were ${ill.at(-1).reason === 'Sick' ? 'sick' : 'sore or hurt'}. No need to make it up. Start again with Stretch & unwind, and see a doctor if it lasts or gets worse.`, { act: 'stretch', label: 'Open the stretch' });

  // last week, and the plan
  const s = weekSummary(addDays(week, -7)), ate = s.foodDays >= 3 ? `You averaged ${int(s.kcal)} kcal and ${int(s.protein)} g protein on the ${s.foodDays} days you logged food.` : '';
  if (!S.plan) {
    if (weekday(today) <= 3 && s.count) add(4, 'week-' + week, `Last week: ${S.weekGoal ? plural(s.active, 'active day') : plural(s.count, 'workout')}`, [`${plural(s.mins, 'minute')}${s.burnt ? ` and about ${int(s.burnt)} kcal burned` : ''}.`, ate, !S.weekGoal ? '' : s.active >= S.weekGoal ? `You reached your goal of ${S.weekGoal}. Same again this week.` : 'A walk counts too, on days when a full workout is too much.'].filter(Boolean).join(' '));
    if (!trainee && daysBetween(S.made, today) >= 2) add(12, 'start-' + week, 'Log your first workout', 'Anything counts: a walk, the gym, a game with friends. It takes a few taps.', { act: 'log', label: 'Log a workout' });
  } else {
    const wk = weekIndex(S.plan, today);
    if (weekday(today) <= 3 && S.plan.made < week && trainee) {
      if (s.planned) add(4, 'week-' + week, `Last week: ${s.done} of ${plural(s.planned, 'workout')}`, [`${plural(s.mins, 'minute')} of training${s.burnt ? ` and about ${int(s.burnt)} kcal burned` : ''}.`, s.active > s.done ? `Plus ${plural(s.active - s.done, 'extra day')}.` : '', ate, s.done >= s.planned ? 'Every one done. Same again this week.' : s.done >= s.planned * .6 ? 'That’s enough to make progress.' : s.skips.length ? '' : 'Pick one fixed time this week and protect it.'].filter(Boolean).join(' '));
    }
    const busy = recent.filter(s => s.reason === 'Busy').length, tired = recent.filter(s => s.reason === 'Tired').length;
    if (busy >= 2 && S.prefs.mins > 10) add(5, 'busy-' + week, 'Short on time?', 'You skipped a couple of days because you were busy. A shorter workout you do beats a long one you skip.', { act: 'plan', label: 'Make them shorter' });
    if (tired >= 2) add(6, 'tired-' + week, 'Running low', 'You’ve been tired a few times. Look at your sleep first, then whether you’re eating enough. Easier workouts are fine this week.');
    const hist = S.history.slice(-12), lv = Object.entries(S.settings.level).filter(([id]) => S.plan.workouts.some(w => w.id === id));
    if (S.prefs.exp < 3 && lv.filter(([, v]) => v >= 1.3).length >= 2) add(5, 'up-' + S.plan.seed, 'Ready for harder moves', 'Several of your workouts are now well above where they started. A new plan can bring in harder versions instead of more reps.', { act: 'harder', label: 'Make a harder plan' });
    if (S.prefs.exp > 1 && lv.filter(([, v]) => v <= .75).length >= 2) add(5, 'down-' + S.plan.seed, 'Let’s make this fit better', 'You’ve found several workouts too hard. A new plan with easier versions will build you up faster.', { act: 'easier', label: 'Make an easier plan' });
    if (wk >= 4 && hist.length >= 6) add(7, `cycle-${S.plan.seed}-${wk >> 2}`, 'You’ve finished a 4-week cycle', 'Good time for a fresh plan with different moves. Your level carries over.', { act: 'renew', label: 'Make a new plan' });
    if (phaseOf(S.plan, today).n % 4 === 0) add(9, `easy-${S.plan.seed}-${wk}`, 'Easier week', 'Everything is about 10% lighter this week so your body can catch up. Keep the pace slow and the form clean.');
  }

  // food and weight
  const f7 = fullDays(last), T = S.target;
  if (T.by !== 'off' && f7.length >= 3) {
    const p = f7.reduce((a, f) => a + f.p, 0) / f7.length, k = f7.reduce((a, f) => a + f.kcal, 0) / f7.length;
    if (T.protein && p < T.protein * .7) add(6, 'protein-' + week, 'More protein would help', `You’re averaging ${int(p)} g against a target of ${T.protein} g. One extra egg, a tin of tuna or a pot of Greek yogurt a day closes most of that.`);
    else if (T.kcal && Math.abs(k - T.kcal) < T.kcal * .07) add(10, 'ontarget-' + week, 'Right on target', `You’re averaging ${int(k)} kcal, within a few percent of your ${int(T.kcal)}.`);
  }
  if (S.goal === 'fat' && slope != null && ws.length >= 4 && daysBetween(ws[0].date, ws.at(-1).date) >= 20 && Math.abs(slope) < .1) add(7, 'plateau-' + week, 'Weight holding steady', 'Flat for three weeks happens to everyone. Before changing anything, check the easy misses: cooking oil, drinks, sauces and weekend meals.');
  if (T.by === 'app' && T.kg && kg && Math.abs(kg - T.kg) >= 3) { const s = suggest(S.you, S.goal); if (s && Math.abs(s.kcal - T.kcal) >= 50) add(6, 'retarget-' + Math.round(kg), 'Time to update your target', `You’ve gone from ${fmtKg(T.kg, S.you.units)} to ${fmtKg(kg, S.you.units)}. The suggested target is now ${int(s.kcal)} kcal (it was ${int(T.kcal)}).`, { act: 'retarget', label: `Use ${int(s.kcal)} kcal` }); }
  if (!S.weights.some(w => w.date >= addDays(today, -14)) && S.goal === 'fat' && daysBetween(S.made, today) >= 14) add(11, 'weigh-' + week, 'Weigh in when you’re ready', 'No weigh-in for two weeks. One a week is enough to see the trend.', { act: 'weigh', label: 'Add weight' });
  if (S.meals.length + trainee >= 15 && daysBetween(S.backupAt || S.made, today) >= 30) add(8, 'backup-' + today.slice(0, 7), 'Save a backup', 'Your log lives only on this device. Save a copy to Files or iCloud Drive so you don’t lose it.', { act: 'backup', label: 'Save a backup' });

  if (S.settings.sendWeekly && weekday(today) <= 3 && (S.sentAt || S.made) < week) add(5, 'send-' + week, 'Send your weekly log?', 'You asked for a reminder. You choose what goes in it, and nothing is sent until you do it.', { act: 'send', label: 'Send my log' });

  const [t, x] = TIPS[daysBetween('2026-01-01', today) % TIPS.length];
  if (!out.length) add(20, 'tip-' + today, t, x);
  return out.sort((a, b) => a.rank - b.rank);
}
export const dismiss = id => { S.hidden[id] = dayStr(); const old = addDays(dayStr(), -120); for (const k in S.hidden) if (S.hidden[k] < old) delete S.hidden[k]; save(); };
export const nameOf = id => workout(id)?.name ?? 'Workout';
