// Cardio: walking, running, machines, ropes, jumps, and the moves from CrossFit-style workouts that aren't lifts.
import { pose, through, walk, run, make as X, M, R, G } from './poses.js';

const rad = c => c * 2 * Math.PI, sin = c => Math.sin(rad(c)), cos = c => Math.cos(rad(c)), FEET = [4, 7];
const swing = (a, b, c) => a + (b - a) * (1 - cos(c)) / 2;
const loop = (rep, fn, o = {}) => ({ kind: 'time', fast: true, rep, loop: fn, ...o });

/** Pedalling: the ankle follows the crank, toes dropping a little on the way up. */
const ride = (hip, t, hand, o = {}) => c => {
  const q = c * 360 + 90, foot = a => [17 * Math.sin(a * Math.PI / 180) - 7, 30 + 17 * Math.cos(a * Math.PI / 180) + 8], tip = a => 100 - 14 * Math.sin((a + 40) * Math.PI / 180);
  const arm = o.arms ? 9 * sin(c) : 0;
  return { ...pose(hip[0], hip[1], t, [hand[0] + arm, hand[1]], foot(q), { foot2: foot(q + 180), hand2: o.arms ? [hand[0] - arm, hand[1]] : [hand[0] - 2, hand[1]], h: o.h ?? -t * .6 }), aN: tip(q), aF: tip(q + 180), q, ...(o.road ? { g: c * 220 } : {}) };
};
// Rowing: legs, then back, then arms, and the other way round to return
const oar = c => {
  const [x, t, hx, hy] = through([[0, 10, 26, 76, 62], [.07, 7, 26, 73, 62], [.24, -28, 18, 38, 62], [.34, -36, -8, 12, 64], [.42, -37, -22, -20, 66], [.5, -37, -20, -16, 63], [.6, -36, 6, 20, 62], [.7, -30, 22, 40, 62], [.86, -4, 26, 64, 62]], c);
  const s = [x + 46 * Math.sin(t * Math.PI / 180), 38 + 46 * Math.cos(t * Math.PI / 180)], d = Math.hypot(hx - s[0], hy - s[1]), k = Math.min(1, 55.5 / d);
  return pose(x, 38, t, [s[0] + (hx - s[0]) * k, s[1] + (hy - s[1]) * k], [48, 32], { foot2: [46, 32], aN: 60, aF: 60, h: -t * .4 });
};
// Climbing: a foot rides one step down while the other goes two steps up
const climbStep = c => {
  const w = c % 1, [x, y] = w < .6 ? [40 - 52 * w, 26 - 36 * w] : through([[0, 40, 26], [.05, 37.4, 24.2], [.3, 24.4, 15.2], [.55, 11.4, 6.2], [.6, 8.8, 4.4], [.7, 2, 16], [.82, 14, 40], [.93, 37, 39]], w);
  return [x, y + 7, w > .5 && w < .8 ? 118 : 90];
};
const climb = (hands, t) => c => { const [a, b, aN] = climbStep(c), [d, e, aF] = climbStep(c + .5), s = cos(c) * 22; return { ...pose(4, 96, t, hands ?? R(182 + s, 60), [a, b], { hand2: hands ? [hands[0] - 3, hands[1]] : R(182 - s, 60), foot2: [d, e] }), aN, aF, g: c * 2 }; };
/** Skipping: turns = how often the rope passes per jump. */
const skip = (turns, high) => c => { const air = Math.max(0, cos(c)) ** .7 * high, wrist = 4 * sin(c * turns); return { p: [0, 90 + air + 2 * cos(c)], t: 0, h: 0, hN: [38 + wrist, 96 + air + wrist], hF: [-38 - wrist, 96 + air + wrist], fN: [7, 7 + air], fF: [-7, 7 + air], aN: 110 + air * 2, aF: -110 - air * 2, eb: -1, kb: 1, q: c * turns * 360 }; };
const crawl = c => {
  const paw = (c, a, b, y, up) => { c = ((c % 1) + 1) % 1; return c < .6 ? [a + (b - a) * c / .6, y] : [b + (a - b) * (c - .6) / .4, y + up * Math.sin(Math.PI * (c - .6) / .4)]; };
  return { ...pose(-4, 63, 95, paw(c, 58, 34, 5, 10), paw(c + .5, -14, -38, 10, 9), { hand2: paw(c + .5, 56, 32, 5, 10), foot2: paw(c, -16, -40, 10, 9), aN: 128, aF: 128, h: -22 }), g: c * 40 };
};
const freestyle = c => {
  const near = stroke(c), far = stroke(c + .5), kick = 9 * Math.sin(rad(3 * c));
  return pose(0, 40 + sin(2 * c) * .8, 87, near, G(-2 + kick, 8 - kick * .5), { hand2: far, foot2: G(-2 - kick, 8 + kick * .5), point: 60, g: c * 120, h: -4 });
};
// arm angle keeps growing through the stroke, so the curve is made on an unwrapped angle
const stroke = c => { const w = ((c % 1) + 1) % 1, [d, b] = through([[0, 8, 4], [.18, -20, 24], [.36, -14, 60], [.5, 0, 16], [.62, 10, 66], [.76, 18, 98], [.9, 18, 48]], w); return R(w * 360 + d, b); };

export const CARDIO = [
  X('walk', 'Walking', 'Easy cardio · legs', 'thigh shin', M('cardiolow', 1, 60, 3.8, 'cardio', '', 'road', 'only'), loop(1.1, c => walk(c), { still: .02, cue: 'Easy pace', label: 'Two steps' }),
    'Stand tall and let your arms swing.', 'Roll from heel to toe.', 'Faster or uphill makes it harder.'),
  X('run', 'Running', 'Cardio · legs', 'thigh shin', M('cardio', 2, 60, 9.3, 'cardio', 'jump knees', 'road', 'only'), loop(.72, c => run(c), { still: .36, cue: 'Light steps', label: 'Two steps' }),
    'Short, quick steps that land under your hips.', 'Relax your shoulders and hands.', 'Easy pace means you can still talk.'),
  X('treadwalk', 'Treadmill walk', 'Easy cardio · legs', 'thigh shin', M('cardiolow', 1, 60, 4.8, 'cardio', '', 'mill', 'only'), loop(1.1, c => walk(c), { prop: { mill: 1 }, still: .02, cue: 'Easy pace', label: 'Two steps' }),
    'Let go of the rails once you feel steady.', 'A small incline makes it harder than more speed.', 'Clip on the safety key.'),
  X('treadrun', 'Treadmill run', 'Cardio · legs', 'thigh shin', M('cardio', 2, 60, 9.3, 'cardio', 'jump knees', 'mill', 'only'), loop(.72, c => run(c), { prop: { mill: 1 }, still: .36, cue: 'Light steps', label: 'Two steps' }),
    'Look ahead, not at your feet.', 'Stay in the middle of the belt.', 'Slow the belt down before you step off.'),
  X('ruck', 'Rucking', 'Cardio · legs · back', 'thigh shin', M('cardiolow', 2, 60, 4.8, 'cardio legs', 'back', 'pack', 'only'), loop(1.15, c => walk(c, { t: 9 }), { prop: { pack: 1 }, still: .02, cue: 'Tall and steady', label: 'Two steps' }),
    'Pack the weight high and close to your back.', 'Start with about 10% of your body weight.', 'Stop if your back or knees hurt.'),
  X('stairs', 'Stair climbing', 'Glutes · quads · cardio', 'thigh glute', M('cardiolow', 2, 60, 6.8, 'cardio legs glutes', 'knees', 'stairs', 'only'), loop(1.4, climb(null, 12), { prop: { steps: { y: 8 } }, ground: false, still: .05, cue: 'Whole foot on the step', label: 'Two steps' }),
    'Whole foot on each step.', 'Lean forward a little from your hips.', 'Hold the rail if you need it, going down too.'),
  X('stepmill', 'Stair machine', 'Glutes · quads · cardio', 'thigh glute', M('cardiolow', 2, 60, 9.3, 'cardio legs glutes', 'knees', 'machine', 'only'), loop(1.4, climb([36, 122], 14), { prop: { steps: { y: 8, rail: 1 } }, ground: false, still: .05, cue: 'Stand tall', label: 'Two steps' }),
    'Rest your hands lightly; don’t hang on the rails.', 'Whole foot on each step.', 'Slow down before you step off.'),
  X('bike', 'Cycling', 'Quads · glutes · cardio', 'thigh shin', M('cardio', 1, 60, 8, 'cardio legs', '', 'bike', 'only'), loop(.8, ride([-20, 102], 47, [54, 102], { road: 1 }), { prop: { bike: {} }, still: .3, cue: 'Smooth circles', label: 'Per turn' }),
    'Set the saddle so your knee is almost straight at the bottom.', 'Spin smoothly rather than pushing a hard gear.', 'Wear a helmet and use lights.'),
  X('gymbike', 'Exercise bike', 'Quads · glutes · cardio', 'thigh shin', M('cardiolow', 1, 60, 6.8, 'cardio legs', '', 'machine', 'only'), loop(.8, ride([-20, 102], 30, [44, 110]), { prop: { bike: { fixed: 1 } }, still: .3, cue: 'Smooth circles', label: 'Per turn' }),
    'Set the saddle at hip height.', 'Keep your knees in line with your feet.', 'Add resistance before speed.'),
  X('airbike', 'Air bike', 'Full body · cardio', 'thigh uarm', M('cardio', 2, 40, 8.8, 'cardio legs arms', '', 'machine', 'only'), loop(.9, ride([-20, 102], 14, [32, 122], { arms: 1 }), { prop: { bike: { fixed: 1, arms: 1 } }, still: .3, cue: 'Push and pull', label: 'Per turn' }),
    'Push and pull the handles while you pedal.', 'The harder you go, the harder it gets.', 'Start slower than you think.'),
  X('rower', 'Rowing machine', 'Legs · back · cardio', 'thigh torso uarm', M('cardio', 2, 60, 7.3, 'cardio back legs', 'back', 'machine', 'only'), loop(2.4, oar, { prop: { rower: 1 }, still: .3, cue: 'Legs, back, arms', label: 'Per stroke', range: [1.7, 4] }),
    'Push with your legs first, then lean back, then pull with your arms.', 'Go back in the opposite order: arms, body, legs.', 'Strong push, slow return.'),
  X('skierg', 'Ski machine', 'Lats · core · cardio', 'uarm torso', M('cardio', 2, 40, 6.8, 'cardio back core', 'back', 'machine', 'only'), loop(1.9, c => { const u = swing(0, 1, c < .4 ? c / .8 : .5 + (c - .4) / 1.2), [x, y] = [28 - 32 * u, 178 - 108 * u]; return pose(-2 - 14 * u, 94 - 12 * u, 6 + 46 * u, [x + 12 * Math.sin(Math.PI * u), y], FEET, { h: -10 * u }); }, { prop: { ski: { x: 62 } }, still: .2, cue: 'Pull down hard', label: 'Per pull', range: [1.3, 3] }),
    'Start tall, then pull down with your whole upper body.', 'Bend at your hips as your hands pass your thighs.', 'Let your arms float back up.'),
  X('elliptical', 'Elliptical', 'Full body · cardio', 'thigh uarm', M('cardiolow', 1, 60, 5, 'cardio', '', 'machine', 'only'), loop(1.1, c => { const f = c => [2 + 22 * cos(c), 24 + 8 * sin(-c)]; const s = 13 * cos(c); return { ...pose(0, 104, 4, [32 - s, 128], f(c), { hand2: [32 + s, 128], foot2: f(c + .5) }), aN: 96, aF: 96 }; }, { prop: { glide: 1 }, still: 0, cue: 'Smooth and tall', label: 'Per turn' }),
    'Stand tall and push through your heels.', 'Use the handles to work your arms.', 'Easy on your knees.'),
  X('swim', 'Swimming', 'Full body · cardio', 'uarm torso thigh', M('cardio', 2, 60, 8, 'cardio back', '', 'pool', 'only'), loop(1.7, freestyle, { prop: { water: { x: [-116, 116], y: 46 } }, ground: false, still: .7, cue: 'Long strokes', label: 'Both arms', range: [1.2, 4] }),
    'Reach long and roll from side to side.', 'Breathe out in the water.', 'Small, quick kicks from your hips.'),
  X('rope', 'Jump rope', 'Calves · cardio', 'shin farm', M('cardio', 2, 40, 11.8, 'cardio', 'jump knees', 'rope'), loop(.55, skip(1, 7), { view: 'front', prop: { rope: 1 }, still: 0, cue: 'Small, light jumps', label: 'Per jump', range: [.4, 1] }),
    'Jump only as high as the rope needs.', 'Turn the rope with your wrists.', 'Land softly on the balls of your feet.'),
  X('dubs', 'Double-unders', 'Calves · cardio · timing', 'shin farm', M('cardio', 3, 30, 10, 'cardio', 'jump knees', 'rope', 'only'), loop(.75, skip(2, 19), { view: 'front', prop: { rope: 1 }, still: 0, cue: 'Jump higher, spin faster', label: 'Per jump', range: [.55, 1.2] }),
    'The rope passes twice under every jump.', 'Jump a little higher and flick your wrists fast.', 'Stay straight; don’t kick your feet back.'),
  X('trampoline', 'Trampoline', 'Legs · cardio', 'thigh shin', M('cardiolow', 1, 60, 6.3, 'cardio', 'jump', 'tramp', 'only'), loop(1.4, c => { const a = Math.max(-.35, cos(c)), up = a * 30; return { p: [0, 112 + up - (a < 0 ? 6 : 0)], t: 0, h: 0, rN: [150 - 60 * a, 20], rF: [150 - 60 * a, 20], fN: [9, 32 + up], fF: [-9, 32 + up], aN: 100 + 30 * Math.max(0, a), aF: -100 - 30 * Math.max(0, a), eb: -1, kb: 1 }; }, { view: 'front', prop: { tramp: 1 }, still: 0, cue: 'Bounce softly', label: 'Per jump' }),
    'Stay in the middle.', 'Knees soft when you land.', 'One person at a time.'),
  X('hoop', 'Hula hoop', 'Core · easy cardio', 'torso', M('cardiolow', 1, 60, 5.8, 'cardio core', '', 'hoop', 'only'), loop(.9, c => ({ ...pose(6 * cos(c), 92, -3 * cos(c), R(84, 40), [15, 7], { foot2: [-15, 7], aN: 100, aF: -100 }), rF: [84, 40], q: c * 360 }), { view: 'front', prop: { hoop: 1 }, still: 0, cue: 'Small hip circles', label: 'Per turn' }),
    'Push your hips in small circles.', 'Keep your knees soft.', 'A bigger, heavier hoop is easier to keep up.'),
  X('battlerope', 'Battle ropes', 'Shoulders · arms · cardio', 'uarm farm', M('cardio', 2, 30, 7.5, 'cardio arms', '', 'ropes', 'only'), loop(.7, c => { const a = 17 * cos(c); return { ...pose(-12, 74, 24, [38, 100 + a], [10, 7], { hand2: [36, 100 - a], foot2: [-6, 7], h: -12 }), q: c * 360 }; }, { prop: { battle: { x: 150 } }, still: 0, cue: 'Quick waves', label: 'Both arms' }),
    'Sit into a quarter squat with a flat back.', 'Whip one arm up as the other goes down.', 'Keep the waves going to the anchor.'),
  X('carry', 'Farmer’s carry', 'Grip · core · traps', 'farm torso', M('full', 2, 40, 6, 'arms core back', '', 'db', 'only'), loop(1.1, c => walk(c, { hand: R(178, 3), hand2: R(181, 3), t: 1 }), { prop: { db: 1 }, still: .02, cue: 'Tall and steady', label: 'Two steps' }),
    'Heavy weights by your sides, shoulders down.', 'Short, quick steps.', 'Put them down before your grip gives out.'),
  X('sled', 'Sled push', 'Legs · cardio', 'thigh glute', M('cardio', 3, 30, 8, 'cardio legs', '', 'sled', 'only'), loop(1.1, c => { const P = walk(c, { t: 56, x: -24, y: 76, hand: [58, 90], hand2: [56, 90] }), k = (f, a) => [f[0] - 34 - 6, f[1]]; return { ...P, p: [-26, 74 - 1.5 * cos(2 * c)], h: -30, fN: k(P.fN), fF: k(P.fF), aN: Math.max(P.aN, 108), aF: Math.max(P.aF, 108) }; }, { prop: { sled: { x: 60 } }, still: .1, cue: 'Drive the floor back', label: 'Two steps' }),
    'Lean in with straight arms and a flat back.', 'Drive through the balls of your feet.', 'Short, strong steps.'),
  X('bearcrawl', 'Bear crawl', 'Full body · core · shoulders', 'torso uarm thigh', M('full', 2, 25, 6, 'core arms cardio', 'wrists', ''), loop(1.4, crawl, { still: .1, cue: 'Opposite hand and foot', label: 'Per cycle', range: [.9, 3] }),
    'Knees just off the floor, back flat.', 'Opposite hand and foot move together.', 'Small steps; go forward and back if space is tight.'),
  // jumps and throws
  X('boxjump', 'Box jumps', 'Legs · power · cardio', 'thigh glute', M('cardio', 3, 10, 8, 'legs cardio glutes', 'jump knees', 'box', 'only'),
    { prop: { box: [48, 104, 50] }, still: 2, keys: [pose(-12, 60, 44, R(226, 16), FEET, { h: -24 }), pose(2, 104, 8, R(92, 30), [-4, 19], { aN: 145, aF: 145 }), pose(38, 124, 18, R(84, 20), [56, 84], { aN: 100, aF: 100 }), pose(62, 100, 32, R(80, 24), [74, 57], { h: -20 }), pose(72, 144, 0, R(180, 10), [74, 57]), pose(34, 122, 16, R(150, 30), [72, 57], { foot2: [6, 40], aF: 120 }), pose(0, 94, 4, R(180, 10), FEET)], rep: 3.4, range: [2.4, 8], moves: [[1, .11, 'Jump', { e: 'in' }], [2, .1, 'Knees up', { e: 'lin' }], [3, .09, 'Land softly', { e: 'out' }], [4, .14, 'Stand tall', { rep: true }], [5, .2, 'Step down'], [6, .16, 'Down'], [0, .2, 'Load']] },
    'Land with your whole foot on the box, knees soft.', 'Stand up fully, then step down; don’t jump down.', 'Start with a low, steady box.'),
  X('wallball', 'Wall balls', 'Legs · shoulders · cardio', 'thigh glute uarm', M('full', 2, 12, 7.5, 'legs arms cardio', 'knees', 'ball', 'only'),
    { prop: { wall: 72, ball: {}, target: [70, 252] }, still: 1, keys: [pose(-17, 46, 24, [20, 90], FEET, { h: -20, o: [27, 95] }), pose(2, 99, -2, R(14, 6), [4, 11], { aN: 108, aF: 108, o: [24, 210] }), pose(0, 94, -3, R(18, 14), FEET, { h: -20, o: [55, 252] }), pose(0, 94, -2, R(26, 30), FEET, { h: -14, o: [28, 200] }), pose(-3, 91, 4, [17, 134], FEET, { o: [27, 142] })], rep: 2.6, range: [1.9, 6], moves: [[1, .24, 'Drive up and throw', { e: 'in' }], [2, .16, 'Hit the target', { e: 'out', rep: true }], [3, .14, 'Catch', { e: 'in' }], [4, .12, 'To your chest', { e: 'lin' }], [0, .34, 'Squat', { e: 'out' }]] },
    'Hold the ball at your chest and squat.', 'Stand up fast and throw it at a spot about 3 m high.', 'Catch it and go straight into the next squat.'),
  X('ropeclimb', 'Rope climbs', 'Lats · grip · core', 'uarm farm torso', M('pull', 3, 20, 8, 'back arms', '', 'climbrope', 'only'),
    (() => { const up = 46, A = pose(0, 118, 4, [13, 212], [13, 36], { hand2: [13, 200], foot2: [13, 31], g: 0, aN: 110, aF: 110 }), B = pose(-7, 118, 14, [13, 212], [13, 36 + up], { hand2: [13, 200], foot2: [13, 31 + up], aN: 110, aF: 110 }), C = pose(0, 118, 4, [13, 212 - up], [13, 36], { hand2: [13, 200 - up], foot2: [13, 31], aN: 110, aF: 110 }); const e = u => u * u * (3 - 2 * u), m = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
      const mid = (P, Q, u, v = u) => ({ ...P, p: m(P.p, Q.p, u), t: P.t + (Q.t - P.t) * u, hN: m(P.hN, Q.hN, u), hF: m(P.hF, Q.hF, v), fN: m(P.fN, Q.fN, u), fF: m(P.fF, Q.fF, u) });
      return loop(2.8, c => c < .32 ? { ...mid(A, B, e(c / .32)), g: 0 } : c < .7 ? { ...mid(B, C, e((c - .32) / .38)), g: up * e((c - .32) / .38) } : { ...mid(C, A, e(Math.min(1, (c - .7) / .16)), e(Math.max(0, (c - .84) / .16))), g: up },
        { prop: { line: { x: 13, y: 236 } }, still: .3, range: [2, 6], label: 'Per pull', cue: 'Feet up, stand, reach' }); })(),
    'Hang, pull your knees up and pinch the rope between your feet.', 'Stand up on the rope, then reach higher.', 'Climb down hand under hand; never slide.'),
];
