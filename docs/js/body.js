// Calorie and protein targets (Mifflin-St Jeor, with minimums).
export const ACTIVITY = {
  low: { name: 'Mostly sitting', hint: 'Desk job, little walking', f: 1.3 },
  light: { name: 'On my feet a bit', hint: 'Some walking most days', f: 1.45 },
  mid: { name: 'On my feet a lot', hint: 'Shop, teaching, nursing', f: 1.6 },
  high: { name: 'Physical work', hint: 'Building, farming, moving', f: 1.8 },
};
export const bmi = y => y.kg && y.cm ? y.kg / (y.cm / 100) ** 2 : 0;
export const floorFor = sex => sex === 'm' ? 1500 : sex === 'f' ? 1200 : 1350;

export function bmr({ sex, kg, cm, age }) {
  const base = 10 * kg + 6.25 * cm - 5 * age;
  return base + (sex === 'm' ? 5 : sex === 'f' ? -161 : -78); // unspecified: halfway between the two
}

/** Suggested daily target, or null if details are missing. */
export function suggest(you, goal) {
  const { kg, cm, age, sex } = you;
  if (!(kg > 0 && cm > 0 && age > 0)) return null;
  const r25 = v => Math.round(v / 25) * 25, r5 = v => Math.round(v / 5) * 5;
  const burn = bmr(you) * (ACTIVITY[you.activity]?.f ?? 1.45), b = bmi(you), notes = [];
  let kcal = burn, weekly = 0;
  if (age < 18) notes.push('Under 18, bodies are still growing, so this app doesn’t set a calorie deficit. A parent and a doctor can help with weight goals.');
  else if (you.pregnant) notes.push('During pregnancy or breastfeeding this app doesn’t set a deficit or surplus. Your doctor or midwife can give you a target.');
  else if (goal === 'fat') {
    if (b < 20) notes.push('Your weight is already on the low side for your height, so the target is set to keep it steady.');
    else {
      // About 18% under, never more than 500 kcal or roughly 0.7% of body weight a week.
      let cut = Math.min(burn * .18, 500, kg * .007 * 7700 / 7);
      if (b < 22) cut = Math.min(cut, 250);
      kcal = burn - cut;
      const fl = Math.max(floorFor(sex), 0);
      if (kcal < fl) { kcal = fl; notes.push(`Held at ${fl.toLocaleString()} kcal. Going lower should only happen with a doctor.`); }
      weekly = Math.max(0, burn - kcal) * 7 / 7700;
    }
  } else if (goal === 'muscle') kcal = burn + 200;
  const refKg = b > 27 ? 27 * (cm / 100) ** 2 : kg; // protein by a healthy reference weight
  const protein = r5(refKg * (age < 18 ? 1 : goal === 'fat' || goal === 'muscle' ? 1.6 : 1.2));
  return { kcal: r25(kcal), protein, burn: r25(burn), weekly, notes };
}

export const kgToLb = kg => kg * 2.20462, lbToKg = lb => lb / 2.20462;
export const fmtKg = (kg, units, dp = 1) => units === 'us' ? `${+kgToLb(kg).toFixed(dp)} lb` : `${+kg.toFixed(dp)} kg`;

/** Least-squares slope in kg per week, or null with too few weigh-ins. */
export function weightTrend(ws) {
  if (ws.length < 3) return null;
  const t0 = Date.parse(ws[0].date), xs = ws.map(w => (Date.parse(w.date) - t0) / 6048e5), ys = ws.map(w => w.kg);
  if (xs.at(-1) < 1) return null;
  const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return den ? xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den : null;
}
