// Exercise library: key poses for the figure and the planner's data.
//
// World units are roughly centimetres. Floor is y = 0, y points up, the figure faces right (+x).
// A pose: p = pelvis, t = torso angle (degrees from straight up, clockwise), h = head tilt, hN/hF = near/far wrist targets,
// fN/fF = near/far ankle targets, aN/aF = foot angles, eb/kb = elbow/knee bend direction. Limbs are solved with two-bone IK.
// Check new poses by opening tools/poses.html through the preview server.

const STAND = { p: [0, 94], t: 0, h: 0, hN: [4, 91], hF: [0, 91], fN: [4, 7], fF: [-3, 7], aN: 90, aF: 90, eb: -1, kb: 1 };
const HIPS = { ...STAND, hN: [8, 96], hF: [4, 96] };
const PT = { p: [17.5, 41.5], t: 67.7, h: 0, hN: [60, 5], hF: [57, 5], fN: [-63, 8.5], fF: [-63, 8.5], aN: 120, aF: 120, eb: -1, kb: 1 };
const PB = { ...PT, p: [23.4, 18.6], t: 83.3 };
const SQB = { p: [-14, 50], t: 40, h: -30, hN: [68, 92], hF: [64, 90], fN: [4, 7], fF: [-3, 7], aN: 90, aF: 90, eb: -1, kb: 1 };
const GB = { p: [6, 12], t: -90, h: 0, hN: [14, 5], hF: [11, 5], fN: [50, 7], fF: [47, 7], aN: 90, aF: 90, eb: 1, kb: 1 };
const JC = { p: [0, 94], t: 0, h: 0, hN: [23, 86], hF: [-23, 86], fN: [9, 7], fF: [-9, 7], aN: 100, aF: -100, eb: 1, kb: 1 };
const JO = { p: [0, 89], t: 0, h: 0, hN: [12, 189], hF: [-12, 189], fN: [36, 7], fF: [-36, 7], aN: 115, aF: -115, eb: 1, kb: 1 };
const PL = { p: [-5.2, 25.2], t: 79, h: 0, hN: [67, 5], hF: [64, 5], fN: [-90.5, 8.5], fF: [-90.5, 8.5], aN: 120, aF: 120, eb: -1, kb: 1 };
const BC = { p: [6, 12], t: -65, h: 15, hN: [-55, 50], hF: [-58, 48], fN: [58, 44], fF: [55, 42], aN: 90, aF: 90, eb: -1, kb: 1 };
const BP1 = { p: [-14, 40], t: 65, h: -20, hN: [40, 5], hF: [37, 5], fN: [4, 7], fF: [-3, 7], aN: 90, aF: 90, eb: -1, kb: 1 };
const BP2 = { p: [-2.5, 41.5], t: 67.7, h: 0, hN: [40, 5], hF: [37, 5], fN: [-83, 8.5], fF: [-83, 8.5], aN: 120, aF: 120, eb: -1, kb: 1 };
const BP4 = { p: [2, 112], t: -3, h: 0, hN: [8, 212], hF: [2, 210], fN: [4, 26], fF: [-2, 26], aN: 150, aF: 150, eb: -1, kb: 1 };
const PIKE = { p: [-8, 80], t: 125, h: 0, hN: [50, 5], hF: [47, 5], fN: [-55, 8.5], fF: [-55, 8.5], aN: 122, aF: 122, eb: -1, kb: 1 };
const DIP = { p: [0, 22], t: -35, h: 30, hN: [-32, 5], hF: [-35, 5], fN: [45, 7], fF: [42, 7], aN: 90, aF: 90, eb: -1, kb: 1 };
const HK = { p: [0, 94], t: 0, h: 0, hN: [-18, 108], hF: [24, 118], fN: [39, 51], fF: [-2, 7], aN: 120, aF: 90, eb: -1, kb: 1 };
const AIR = { p: [2, 110], t: -2, h: 0, hN: [-14, 104], hF: [-18, 106], fN: [5, 24], fF: [-1, 24], aN: 150, aF: 150, eb: -1, kb: 1 };
const LR = { p: [6, 12], t: -90, h: 0, hN: [14, 5], hF: [11, 5], fN: [93, 14], fF: [90, 14], aN: 30, aF: 30, eb: 1, kb: 1 };
const SUP = { p: [0, 12], t: 90, h: 0, hN: [100, 7], hF: [97, 7], fN: [-87, 8], fF: [-84, 8], aN: -90, aF: -90, eb: -1, kb: 1 };
const AC = { p: [0, 94], t: 0, h: 0, fN: [12, 7], fF: [-12, 7], aN: 100, aF: -100, eb: 1, kb: 1 };
const CH = { p: [-12, 31], t: 100, h: 25, hN: [88, 5], hF: [85, 5], fN: [-18, 7], fF: [-21, 7], aN: -90, aF: -90, eb: 1, kb: 1 };
const CO = { p: [0, 12], t: 75, h: -10, hN: [38, 5], hF: [35, 5], fN: [-87, 8], fF: [-84, 8], aN: -90, aF: -90, eb: -1, kb: 1 };

const knob = (key, label, min, max, step) => ({ key, label, min, max, step });
const TEMPO3 = [knob('down', 'Down', 0.5, 4, 0.5), knob('hold', 'Hold', 0, 3, 0.5), knob('up', 'Up', 0.5, 3, 0.5)];
const UHD = [knob('up', 'Up', 0.5, 3, 0.5), knob('hold', 'Hold', 0, 4, 0.5), knob('down', 'Down', 0.5, 4, 0.5)];
const DHU = (cueDown = 'Down', cueUp = 'Up') => [
  { to: 1, k: 'down', cue: cueDown }, { to: 1, k: 'hold', cue: 'Hold' }, { to: 0, k: 'up', cue: cueUp, rep: true }];
const UHDs = (cueUp, cueHold, cueDown) => [
  { to: 1, k: 'up', cue: cueUp }, { to: 1, k: 'hold', cue: cueHold }, { to: 0, k: 'down', cue: cueDown, rep: true }];
const BREATH = [{ to: 1, k: 'breath', f: 0.5, cue: 'Breathe in' }, { to: 0, k: 'breath', f: 0.5, cue: 'Breathe out' }];

// New poses
const PLD = { ...PT, p: [84.5, 41.5], hN: [127, 5], hF: [124, 5], fN: [4, 8.5], fF: [2, 8.5] };
const FOLD = { ...STAND, p: [-13, 90], t: 158, h: 0, hN: [18, 6], hF: [15, 6] };
const KP = { p: [22.8, 32], t: 54, h: 0, hN: [62, 5], hF: [59, 5], fN: [-54, 12], fF: [-54, 12], aN: -60, aF: -60, eb: -1, kb: 1 };
const WP = { p: [-7.5, 91], t: 15, h: 0, hN: [56, 128], hF: [56, 126], fN: [-30, 7], fF: [-33, 7], aN: 90, aF: 90, eb: -1, kb: 1 };
const QD = { p: [0, 51], t: 86, h: -8, hN: [48, 5], hF: [45, 5], fN: [-42, 8], fF: [-42, 8], aN: -90, aF: -90, eb: -1, kb: 1 };
const DB0 = { p: [6, 12], t: -90, h: 0, hN: [-38, 66], hF: [-41, 66], fN: [49, 54], fF: [46, 54], aN: 60, aF: 60, eb: 1, kb: 1 };
const CR = { p: [6, 12], t: -87, h: 8, hN: [-58, 26], hF: [-60, 25], fN: [50, 7], fF: [47, 7], aN: 90, aF: 90, eb: -1, kb: 1 };
const SS = { p: [0, 82], t: 0, h: 0, hN: [8, 84], hF: [4, 84], fN: [36, 7], fF: [-36, 12], aN: 90, aF: 125, eb: -1, kb: 1 };
const BX = { p: [0, 88], t: 4, h: 0, hN: [27, 142], hF: [23, 144], fN: [20, 7], fF: [-20, 8], aN: 90, aF: 105, eb: -1, kb: 1 };
const SL = { p: [0, 90], t: 0, h: 0, hN: [6, 116], hF: [-6, 116], fN: [22, 7], fF: [-22, 7], aN: 100, aF: -100, eb: 1, kb: 1 };
const HG = { ...STAND, p: [-16, 90], t: 78, h: -18, hN: [2, 82], hF: [-2, 82] };
const ROW = { ...STAND, p: [-16, 82], t: 62, h: -12, hN: [28, 50], hF: [25, 50], fN: [6, 7], fF: [0, 7] };

const MORE = [
  // easier versions
  { id: 'halfsquat', name: 'Half squats', muscles: 'Quads · glutes', hi: ['thigh', 'glute'], view: 'side', kind: 'reps',
    keys: [STAND, { ...SQB, p: [-9, 70], t: 26, h: -16, hN: [58, 118], hF: [54, 116] }], seg: DHU(), tempo: { down: 1.5, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Go only as low as feels comfortable.', 'Sit back, chest up, heels down.', 'Hold a chair or counter if you need balance.'] },
  { id: 'wallpushup', name: 'Wall push-ups', muscles: 'Chest · triceps · shoulders', hi: ['chest', 'uarm', 'farm'], view: 'side', kind: 'reps', pivot: [-30, 7], prop: { wall: 60 },
    keys: [WP, { ...WP, p: [12.5, 82.9], t: 29 }], seg: DHU('In', 'Push'), tempo: { down: 2, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Stand an arm’s length from a wall, hands at chest height.', 'Keep your body in one straight line.', 'Step further back to make it harder.'] },
  { id: 'kneepushup', name: 'Knee push-ups', muscles: 'Chest · triceps · shoulders', hi: ['chest', 'uarm', 'farm'], view: 'side', kind: 'reps', pivot: [-12.8, 6.1],
    keys: [KP, { ...KP, p: [30.1, 15.6], t: 77.5 }], seg: DHU('Down', 'Push'), tempo: { down: 2, hold: 0, up: 1 }, knobs: TEMPO3,
    tips: ['Straight line from knees to head; don’t let your hips lag behind.', 'Elbows about 45° from your body.', 'Put a towel under your knees.'] },
  { id: 'revlunge', name: 'Reverse lunges', muscles: 'Quads · glutes · balance', hi: ['thigh', 'glute'], view: 'side', kind: 'reps', rpc: 2,
    keys: [HIPS, { p: [-39, 56], t: 5, h: -5, hN: [-31, 58], hF: [-35, 58], fN: [4, 7], aN: 90, fF: [-82, 12], aF: 130, eb: -1, kb: 1 },
           { p: [-39, 56], t: 5, h: -5, hN: [-31, 58], hF: [-35, 58], fF: [4, 7], aF: 90, fN: [-82, 12], aN: 130, eb: -1, kb: 1 }],
    seg: [{ to: 1, k: 'down', cue: 'Step back and lower' }, { to: 1, k: 'hold', cue: 'Hold' }, { to: 0, k: 'up', cue: 'Push up', rep: true },
          { to: 2, k: 'down', cue: 'Other leg' }, { to: 2, k: 'hold', cue: 'Hold' }, { to: 0, k: 'up', cue: 'Push up', rep: true }],
    tempo: { down: 1.5, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Stepping back is kinder to the knees than stepping forward.', 'Keep your weight on the front heel.', 'Reps count both legs.'] },
  { id: 'splitsquat', name: 'Split squats', muscles: 'Quads · glutes', hi: ['thigh', 'glute'], view: 'side', kind: 'reps',
    keys: [SS, { ...SS, p: [0, 54], hN: [8, 56], hF: [4, 56] }], seg: DHU(), tempo: { down: 2, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Feet stay where they are; move straight up and down.', 'Switch legs halfway through the reps.', 'Front knee stays over the ankle.'] },
  { id: 'calf', name: 'Calf raises', muscles: 'Calves', hi: ['shin'], view: 'side', kind: 'reps',
    keys: [HIPS, { ...HIPS, p: [3, 104], hN: [11, 106], hF: [7, 106], fN: [4, 17], fF: [-3, 17], aN: 128, aF: 128 }], seg: UHDs('Up', 'Hold', 'Lower'), tempo: { up: 1, hold: 1, down: 1.5 }, knobs: UHD,
    tips: ['Rise onto the balls of your feet.', 'Lower slowly all the way.', 'Touch a wall for balance.'] },
  { id: 'wallsit', name: 'Wall sit', muscles: 'Quads · glutes', hi: ['thigh', 'glute'], view: 'side', kind: 'time', prop: { wall: -17 },
    keys: [{ p: [0, 51], t: 0, h: 0, hN: [24, 62], hF: [21, 62], fN: [44, 7], fF: [41, 7], aN: 90, aF: 90, eb: -1, kb: 1 }, { p: [0, 52], t: 0, h: 0, hN: [24, 63], hF: [21, 63], fN: [44, 7], fF: [41, 7], aN: 90, aF: 90, eb: -1, kb: 1 }],
    seg: BREATH, tempo: { breath: 4 }, knobs: [knob('breath', 'Breath', 2, 8, 0.5)],
    tips: ['Back flat on the wall, knees over ankles.', 'Slide higher up the wall to make it easier.', 'Keep breathing.'] },
  // quiet cardio
  { id: 'march', name: 'March in place', muscles: 'Hips · easy cardio', hi: ['thigh'], view: 'side', kind: 'time',
    keys: [{ ...HK, fN: [34, 40] }, { ...HK, hN: [24, 118], hF: [-18, 108], fN: [2, 7], fF: [34, 40], aN: 90, aF: 120 }],
    seg: [{ to: 1, k: 'rep', f: 0.5 }, { to: 0, k: 'rep', f: 0.5, rep: true }], tempo: { rep: 1.2 }, knobs: [knob('rep', 'Both legs', 0.8, 2, 0.1)], fast: true, cue: 'Lift the knees',
    tips: ['One foot stays on the floor, so it’s quiet and easy on joints.', 'Swing your arms.'] },
  { id: 'stepjack', name: 'Step jacks', muscles: 'Full body · low-impact cardio', hi: ['uarm', 'shin'], view: 'front', kind: 'time',
    keys: [JC, { ...JC, p: [11, 91], hN: [24, 187], hF: [-2, 187], fN: [40, 7], fF: [-9, 7], aN: 115 }, { ...JC, p: [-11, 91], hN: [2, 187], hF: [-24, 187], fN: [9, 7], fF: [-40, 7], aF: -115 }],
    seg: [{ to: 1, k: 'rep', f: 0.25 }, { to: 0, k: 'rep', f: 0.25 }, { to: 2, k: 'rep', f: 0.25 }, { to: 0, k: 'rep', f: 0.25, rep: true }],
    tempo: { rep: 2 }, knobs: [knob('rep', 'Both sides', 1.2, 4, 0.2)], fast: true, cue: 'Step out, arms up',
    tips: ['Jumping jacks without the jump: step one foot out at a time.', 'Reach all the way up.'] },
  { id: 'buttkick', name: 'Butt kicks', muscles: 'Hamstrings · cardio', hi: ['shin'], view: 'side', kind: 'time',
    keys: [{ ...HK, fN: [-34, 40], fF: [-2, 7], aN: 200 }, { ...HK, hN: [24, 118], hF: [-18, 108], fN: [2, 7], fF: [-34, 40], aN: 90, aF: 200 }],
    seg: [{ to: 1, k: 'rep', f: 0.5, hop: 3 }, { to: 0, k: 'rep', f: 0.5, hop: 3, rep: true }], tempo: { rep: 0.8 }, knobs: [knob('rep', 'Both legs', 0.5, 1.5, 0.1)], fast: true, cue: 'Heels to glutes',
    tips: ['Stay light on the balls of your feet.', 'Knees point at the floor.'] },
  { id: 'punches', name: 'Shadow boxing', muscles: 'Shoulders · arms · cardio', hi: ['uarm', 'farm'], view: 'side', kind: 'time',
    keys: [BX, { ...BX, p: [4, 88], t: 8, hN: [62, 136] }, { ...BX, p: [4, 88], t: 8, hF: [62, 134] }],
    seg: [{ to: 1, k: 'rep', f: 0.25, e: 'out' }, { to: 0, k: 'rep', f: 0.25 }, { to: 2, k: 'rep', f: 0.25, e: 'out' }, { to: 0, k: 'rep', f: 0.25, rep: true }],
    tempo: { rep: 1.4 }, knobs: [knob('rep', 'Both arms', 0.8, 3, 0.1)], fast: true, cue: 'Punch and return',
    tips: ['Knees soft, hands back to your face after each punch.', 'Turn your hips a little with every punch.', 'Don’t lock the elbow.'] },
  { id: 'skater', name: 'Skater hops', muscles: 'Glutes · balance · cardio', hi: ['thigh', 'glute'], view: 'front', kind: 'time',
    keys: [{ ...SL, p: [-30, 76], t: 4, hN: [-8, 98], hF: [-64, 116], fF: [-42, 7], fN: [18, 11], aN: 130 }, { ...SL, p: [30, 76], t: -4, hF: [8, 98], hN: [64, 116], fN: [42, 7], fF: [-18, 11], aF: -130 }],
    seg: [{ to: 1, k: 'rep', f: 0.5, hop: 9 }, { to: 0, k: 'rep', f: 0.5, hop: 9, rep: true }], tempo: { rep: 1.8 }, knobs: [knob('rep', 'Both sides', 1.2, 3, 0.1)], fast: true, cue: 'Hop side to side',
    tips: ['Push off sideways and land softly on one leg.', 'Step instead of hopping to keep it quiet.'] },
  // legs and glutes
  { id: 'sumosquat', name: 'Sumo squats', muscles: 'Inner thighs · glutes', hi: ['thigh', 'glute'], view: 'front', kind: 'reps',
    keys: [{ ...SL, p: [0, 88], fN: [34, 7], fF: [-34, 7], aN: 115, aF: -115 }, { ...SL, p: [0, 56], hN: [6, 84], hF: [-6, 84], fN: [34, 7], fF: [-34, 7], aN: 115, aF: -115 }], seg: DHU(), tempo: { down: 2, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Feet wide, toes turned out.', 'Knees push out over your toes.', 'Keep your chest up.'] },
  { id: 'sidelunge', name: 'Side lunges', muscles: 'Inner thighs · glutes', hi: ['thigh', 'glute'], view: 'front', kind: 'reps', rpc: 2,
    keys: [{ ...SL, p: [0, 80], hN: [6, 106], hF: [-6, 106], fN: [42, 7], fF: [-42, 7] }, { ...SL, p: [-26, 58], t: 3, hN: [-16, 84], hF: [-28, 84], fN: [42, 7], fF: [-42, 7] }, { ...SL, p: [26, 58], t: -3, hN: [28, 84], hF: [16, 84], fN: [42, 7], fF: [-42, 7] }],
    seg: [{ to: 1, k: 'down', cue: 'Sit to one side' }, { to: 0, k: 'up', cue: 'Back to center', rep: true }, { to: 2, k: 'down', cue: 'Other side' }, { to: 0, k: 'up', cue: 'Back to center', rep: true }],
    tempo: { down: 1.5, up: 1 }, knobs: [TEMPO3[0], TEMPO3[2]],
    tips: ['Sit your hips back and to the side.', 'The other leg stays straight.', 'Reps count both sides.'] },
  { id: 'hinge', name: 'Hip hinges', muscles: 'Hamstrings · glutes · lower back', hi: ['glute', 'thigh'], view: 'side', kind: 'reps',
    keys: [HIPS, HG], seg: DHU('Hinge', 'Stand tall'), tempo: { down: 2, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Push your hips straight back, knees soft.', 'Keep your back flat, not rounded.', 'Squeeze your glutes to stand up.'] },
  { id: 'singlebridge', name: 'Single-leg bridges', muscles: 'Glutes · hamstrings', hi: ['glute', 'thigh'], view: 'side', kind: 'reps', pivot: [-40, 12],
    keys: [{ ...GB, fF: [86, 40], aF: 50 }, { ...GB, p: [-9, 46], t: -137.6, h: 47.6, fF: [74, 62], aF: 50 }],
    seg: UHDs('Lift', 'Squeeze', 'Lower'), tempo: { up: 1, hold: 1, down: 2 }, knobs: UHD,
    tips: ['One leg stays out straight.', 'Keep your hips level.', 'Switch legs halfway through the reps.'] },
  { id: 'donkey', name: 'Donkey kicks', muscles: 'Glutes', hi: ['glute', 'thigh'], view: 'side', kind: 'reps', rpc: 2,
    keys: [QD, { ...QD, fN: [-46, 92], aN: -20 }, { ...QD, fF: [-46, 92], aF: -20 }],
    seg: [{ to: 1, k: 'up', cue: 'Kick up', rep: true }, { to: 0, k: 'down', cue: 'Lower' }, { to: 2, k: 'up', cue: 'Other leg', rep: true }, { to: 0, k: 'down', cue: 'Lower' }],
    tempo: { up: 1, down: 1 }, knobs: [UHD[0], UHD[2]],
    tips: ['Push your heel toward the ceiling, knee bent.', 'Don’t arch your lower back.', 'Reps count both legs.'] },
  // core and back
  { id: 'crunch', name: 'Crunches', muscles: 'Abs', hi: ['torso'], view: 'side', kind: 'reps',
    keys: [CR, { ...CR, t: -62, h: 14, hN: [-54, 54], hF: [-57, 52] }], seg: UHDs('Curl up', 'Squeeze', 'Lower'), tempo: { up: 1, hold: 0.5, down: 1.5 }, knobs: UHD,
    tips: ['Lift your shoulder blades, not your whole back.', 'Hands only support your head; don’t pull.', 'Breathe out as you lift.'] },
  { id: 'toetouch', name: 'Toe-touch crunches', muscles: 'Upper abs', hi: ['torso'], view: 'side', kind: 'reps',
    keys: [{ ...LR, hN: [-32, 67], hF: [-35, 67], fN: [14, 98], fF: [11, 98], aN: -60, aF: -60 }, { ...LR, t: -58, h: 10, hN: [8, 78], hF: [5, 78], fN: [14, 98], fF: [11, 98], aN: -60, aF: -60 }],
    seg: UHDs('Reach', 'Hold', 'Lower'), tempo: { up: 1, hold: 0.5, down: 1.5 }, knobs: UHD,
    tips: ['Legs up, reach for your toes.', 'Lower slowly.', 'Bend your knees if your hamstrings are tight.'] },
  { id: 'deadbug', name: 'Dead bugs', muscles: 'Deep core · lower back friendly', hi: ['torso'], view: 'side', kind: 'reps', rpc: 2,
    keys: [DB0, { ...DB0, hF: [-90, 22], fN: [90, 20], aN: 40 }, { ...DB0, hN: [-88, 22], fF: [88, 20], aF: 40 }],
    seg: [{ to: 1, k: 'out', cue: 'Reach out' }, { to: 0, k: 'in', cue: 'Back in', rep: true }, { to: 2, k: 'out', cue: 'Other side' }, { to: 0, k: 'in', cue: 'Back in', rep: true }],
    tempo: { out: 1.5, in: 1 }, knobs: [knob('out', 'Out', 0.5, 4, 0.5), knob('in', 'In', 0.5, 3, 0.5)],
    tips: ['Opposite arm and leg move together.', 'Lower back stays pressed into the floor the whole time.', 'Reps count both sides.'] },
  { id: 'birddog', name: 'Bird dogs', muscles: 'Lower back · core · balance', hi: ['torso', 'glute'], view: 'side', kind: 'reps', rpc: 2,
    keys: [QD, { ...QD, hN: [101, 62], fF: [-84, 56] }, { ...QD, hF: [101, 60], fN: [-84, 56] }],
    seg: [{ to: 1, k: 'out', cue: 'Reach long' }, { to: 1, k: 'hold', cue: 'Hold' }, { to: 0, k: 'in', cue: 'Back in', rep: true }, { to: 2, k: 'out', cue: 'Other side' }, { to: 2, k: 'hold', cue: 'Hold' }, { to: 0, k: 'in', cue: 'Back in', rep: true }],
    tempo: { out: 1, hold: 1, in: 1 }, knobs: [knob('out', 'Reach', 0.5, 3, 0.5), knob('hold', 'Hold', 0, 5, 0.5), knob('in', 'Return', 0.5, 3, 0.5)],
    tips: ['Reach opposite arm and leg away from each other.', 'Keep your hips level.', 'Reps count both sides.'] },
  { id: 'hollow', name: 'Hollow hold', muscles: 'Core', hi: ['torso'], view: 'side', kind: 'time',
    keys: [{ ...LR, t: -78, h: 8, hN: [-88, 42], hF: [-91, 41], fN: [90, 28], fF: [87, 28], aN: 50, aF: 50 }, { ...LR, t: -76, h: 8, hN: [-87, 45], hF: [-90, 44], fN: [90, 31], fF: [87, 31], aN: 50, aF: 50 }],
    seg: BREATH, tempo: { breath: 4 }, knobs: [knob('breath', 'Breath', 2, 8, 0.5)],
    tips: ['Lower back pressed down, shoulders and legs off the floor.', 'Bend your knees or lift your legs higher to make it easier.'] },
  { id: 'flutter', name: 'Flutter kicks', muscles: 'Lower abs · hips', hi: ['torso', 'thigh'], view: 'side', kind: 'time',
    keys: [{ ...LR, fN: [90, 34], fF: [92, 14] }, { ...LR, fN: [92, 14], fF: [90, 34] }],
    seg: [{ to: 1, k: 'rep', f: 0.5 }, { to: 0, k: 'rep', f: 0.5, rep: true }], tempo: { rep: 0.8 }, knobs: [knob('rep', 'Both legs', 0.5, 2, 0.1)], fast: true, cue: 'Small quick kicks',
    tips: ['Hands under your hips if your back lifts off the floor.', 'Keep the kicks small.'] },
  { id: 'bearhold', name: 'Bear plank', muscles: 'Core · shoulders · quads', hi: ['torso', 'thigh'], view: 'side', kind: 'time',
    keys: [{ ...QD, p: [2, 64], t: 92, fN: [-29, 10], fF: [-32, 10], aN: 125, aF: 125 }, { ...QD, p: [2, 65.5], t: 92, fN: [-29, 10], fF: [-32, 10], aN: 125, aF: 125 }],
    seg: BREATH, tempo: { breath: 4 }, knobs: [knob('breath', 'Breath', 2, 8, 0.5)],
    tips: ['On hands and toes with your knees just off the floor.', 'Back flat like a table.'] },
  { id: 'walkout', name: 'Walkouts', muscles: 'Full body · core · arms', hi: ['uarm', 'torso'], view: 'side', kind: 'reps',
    keys: [STAND, FOLD, { ...FOLD, p: [30, 76], t: 125, hN: [78, 5], hF: [75, 5], fN: [4, 8.5], fF: [2, 8.5], aN: 115, aF: 115 }, { ...PLD, aN: 120, aF: 120 }],
    seg: [{ to: 1, k: 'move', cue: 'Fold down' }, { to: 2, k: 'move', cue: 'Walk hands out' }, { to: 3, k: 'move', cue: 'To a plank' }, { to: 2, k: 'move', cue: 'Walk back' }, { to: 1, k: 'move', cue: 'Hands to feet' }, { to: 0, k: 'move', cue: 'Stand up', rep: true }],
    tempo: { move: 0.9 }, knobs: [knob('move', 'Per move', 0.5, 2, 0.1)],
    tips: ['Bend your knees as much as you need.', 'Stop with your hands under your shoulders.', 'Keep your hips from sagging.'] },
  // stretches
  { id: 'fold', name: 'Forward fold', muscles: 'Hamstrings · back · stretch', hi: ['thigh'], view: 'side', kind: 'time',
    keys: [{ ...FOLD, hN: [24, 34], hF: [21, 34], t: 128 }, { ...FOLD, hN: [22, 22], hF: [19, 22], t: 138 }], seg: BREATH, tempo: { breath: 6 }, knobs: [knob('breath', 'Breath', 3, 8, 0.5)],
    tips: ['Soft knees, let your head hang.', 'Never bounce; breathe out and sink a little deeper.'] },
  { id: 'lowlunge', name: 'Low lunge stretch', muscles: 'Hip flexors · stretch', hi: ['thigh'], view: 'side', kind: 'time',
    keys: [{ p: [38, 48], t: 0, h: 0, hN: [66, 58], hF: [62, 58], fN: [78, 7], fF: [-42, 8], aN: 90, aF: -90, eb: -1, kb: 1 }, { p: [44, 43], t: -4, h: 0, hN: [70, 56], hF: [66, 56], fN: [78, 7], fF: [-40, 8], aN: 90, aF: -90, eb: -1, kb: 1 }],
    seg: BREATH, tempo: { breath: 6 }, knobs: [knob('breath', 'Breath', 3, 8, 0.5)],
    tips: ['Back knee on the floor, sink your hips forward.', 'Switch legs halfway.'] },
  { id: 'reach', name: 'Reach and breathe', muscles: 'Shoulders · sides · stretch', hi: ['uarm'], view: 'front', kind: 'time',
    keys: [{ ...AC, hN: [24, 86], hF: [-24, 86] }, { ...AC, p: [0, 95], hN: [14, 194], hF: [-14, 194] }],
    seg: [{ to: 1, k: 'breath', f: 0.5, cue: 'Reach up, breathe in' }, { to: 0, k: 'breath', f: 0.5, cue: 'Arms down, breathe out' }], tempo: { breath: 6 }, knobs: [knob('breath', 'Breath', 3, 8, 0.5)],
    tips: ['Grow tall as you reach.', 'Slow breaths, relaxed shoulders on the way down.'] },
  // with dumbbells (or filled water bottles)
  { id: 'dbcurl', name: 'Dumbbell curls', muscles: 'Biceps', hi: ['uarm', 'farm'], view: 'side', kind: 'reps', prop: { db: 1 },
    keys: [{ ...STAND, hN: [6, 85], hF: [2, 85] }, { ...STAND, hN: [20, 130], hF: [16, 130] }], seg: UHDs('Curl', 'Squeeze', 'Lower slowly'), tempo: { up: 1, hold: 0.5, down: 2 }, knobs: UHD,
    tips: ['Elbows stay by your sides.', 'Don’t swing; lower slowly.', 'Filled water bottles work too.'] },
  { id: 'dbrow', name: 'Bent-over rows', muscles: 'Upper back · biceps', hi: ['uarm', 'torso'], view: 'side', kind: 'reps', prop: { db: 1 },
    keys: [ROW, { ...ROW, hN: [8, 74], hF: [5, 74] }], seg: UHDs('Pull', 'Squeeze', 'Lower'), tempo: { up: 1, hold: 0.5, down: 1.5 }, knobs: UHD,
    tips: ['Flat back, hips pushed back.', 'Pull your elbows toward your hips.', 'Squeeze your shoulder blades together.'] },
  { id: 'dbpress', name: 'Overhead press', muscles: 'Shoulders · triceps', hi: ['uarm', 'farm'], view: 'side', kind: 'reps', prop: { db: 1 },
    keys: [{ ...STAND, hN: [16, 148], hF: [12, 148], eb: -1 }, { ...STAND, hN: [6, 194], hF: [2, 194], eb: -1 }], seg: UHDs('Press', 'Hold', 'Lower'), tempo: { up: 1, hold: 0.5, down: 2 }, knobs: UHD,
    tips: ['Squeeze your glutes; don’t lean back.', 'Press straight up, biceps near your ears.'] },
  { id: 'dblateral', name: 'Lateral raises', muscles: 'Side shoulders', hi: ['uarm'], view: 'front', kind: 'reps', prop: { db: 1 },
    keys: [{ ...AC, hN: [24, 86], hF: [-24, 86] }, { ...AC, hN: [69, 138], hF: [-69, 138] }], seg: UHDs('Raise', 'Hold', 'Lower slowly'), tempo: { up: 1, hold: 0.5, down: 2 }, knobs: UHD,
    tips: ['Stop at shoulder height.', 'Use light weights and don’t swing.'] },
  { id: 'dbfloor', name: 'Floor press', muscles: 'Chest · triceps', hi: ['uarm', 'farm', 'chest'], view: 'side', kind: 'reps', prop: { db: 1 },
    keys: [{ ...GB, hN: [-40, 42], hF: [-43, 42], eb: 1 }, { ...GB, hN: [-38, 67], hF: [-41, 67], eb: 1 }], seg: UHDs('Press', 'Hold', 'Lower'), tempo: { up: 1, hold: 0.5, down: 2 }, knobs: UHD,
    tips: ['Lie on your back, knees bent.', 'Lower until your elbows touch the floor, then press.'] },
  { id: 'dbkickback', name: 'Triceps kickbacks', muscles: 'Triceps', hi: ['uarm', 'farm'], view: 'side', kind: 'reps', prop: { db: 1 },
    keys: [{ ...ROW, hN: [7, 71], hF: [4, 71] }, { ...ROW, hN: [-28, 100], hF: [-31, 99] }], seg: UHDs('Extend', 'Squeeze', 'Bend'), tempo: { up: 1, hold: 0.5, down: 1.5 }, knobs: UHD,
    tips: ['Upper arms stay still beside your body.', 'Straighten your arms fully behind you.'] },
  { id: 'goblet', name: 'Goblet squats', muscles: 'Quads · glutes · core', hi: ['thigh', 'glute'], view: 'side', kind: 'reps', prop: { db: 1 },
    keys: [{ ...STAND, hN: [20, 122], hF: [18, 122] }, { ...SQB, hN: [38, 74], hF: [36, 74], t: 32 }], seg: DHU(), tempo: { down: 2, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Hold one weight against your chest.', 'Elbows inside your knees at the bottom.', 'Chest up.'] },
  { id: 'dbrdl', name: 'Romanian deadlifts', muscles: 'Hamstrings · glutes · back', hi: ['glute', 'thigh'], view: 'side', kind: 'reps', prop: { db: 1 },
    keys: [{ ...STAND, hN: [14, 88], hF: [10, 88] }, { ...HG, p: [-20, 86], t: 72, hN: [20, 46], hF: [16, 46] }], seg: DHU('Hinge', 'Stand tall'), tempo: { down: 2, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Slide the weights down your legs, hips back.', 'Flat back the whole time.', 'Stop when you feel your hamstrings stretch.'] },
];

const X = [
  { id: 'jacks', name: 'Jumping jacks', muscles: 'Full body · cardio', hi: ['uarm', 'shin'], view: 'front', kind: 'time',
    keys: [JC, JO], seg: [{ to: 1, k: 'rep', f: 0.5, hop: 9, cue: 'Out' }, { to: 0, k: 'rep', f: 0.5, hop: 9, cue: 'In', rep: true }],
    tempo: { rep: 1 }, knobs: [knob('rep', 'Per jack', 0.6, 2, 0.1)], fast: true,
    tips: ['Land softly on the balls of your feet.', 'Arms fully overhead, then back to your sides.'] },
  { id: 'armcircles', name: 'Arm circles', muscles: 'Shoulders · warm-up', hi: ['uarm'], view: 'front', kind: 'time',
    keys: [{ ...AC, hN: [69.5, 147.5], hF: [-69.5, 147.5] }, { ...AC, hN: [66, 140], hF: [-66, 140] },
           { ...AC, hN: [69.5, 132.5], hF: [-69.5, 132.5] }, { ...AC, hN: [71, 140], hF: [-71, 140] }],
    seg: [{ to: 1, k: 'rep', f: 0.25, e: 'lin' }, { to: 2, k: 'rep', f: 0.25, e: 'lin' }, { to: 3, k: 'rep', f: 0.25, e: 'lin' }, { to: 0, k: 'rep', f: 0.25, e: 'lin', rep: true }],
    tempo: { rep: 1 }, knobs: [knob('rep', 'Per circle', 0.5, 2, 0.1)], fast: true, cue: 'Small circles',
    tips: ['Arms straight out at shoulder height.', 'Switch direction halfway if you like.'] },
  { id: 'highknees', name: 'High knees', muscles: 'Hip flexors · cardio', hi: ['thigh'], view: 'side', kind: 'time',
    keys: [HK, { ...HK, hN: [24, 118], hF: [-18, 108], fN: [2, 7], fF: [39, 51], aN: 90, aF: 120 }],
    seg: [{ to: 1, k: 'rep', f: 0.5, hop: 4 }, { to: 0, k: 'rep', f: 0.5, hop: 4, rep: true }],
    tempo: { rep: 0.7 }, knobs: [knob('rep', 'Both legs', 0.5, 1.5, 0.1)], fast: true, cue: 'Knees to hip height',
    tips: ['Stay on the balls of your feet.', 'Pump your arms with the opposite knee.'] },
  { id: 'squat', name: 'Squats', muscles: 'Quads · glutes', hi: ['thigh', 'glute'], view: 'side', kind: 'reps',
    keys: [STAND, SQB], seg: DHU(), tempo: { down: 2, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Sit back as if onto a chair; chest up.', 'Knees track over your toes.', 'Push through your heels to stand.'] },
  { id: 'squatjump', name: 'Squat jumps', muscles: 'Quads · glutes · power', hi: ['thigh', 'glute'], view: 'side', kind: 'reps',
    keys: [SQB, AIR],
    seg: [{ to: 1, k: 'rep', f: 0.32, e: 'out', cue: 'Jump' }, { to: 0, k: 'rep', f: 0.33, e: 'in', cue: 'Land soft' }, { to: 0, k: 'rep', f: 0.35, cue: 'Load', rep: true }],
    tempo: { rep: 2 }, knobs: [knob('rep', 'Per jump', 1.2, 4, 0.2)],
    tips: ['Land quietly and sink straight into the next squat.', 'Swing your arms to help the jump.'] },
  { id: 'lunge', name: 'Lunges', muscles: 'Quads · glutes · balance', hi: ['thigh', 'glute'], view: 'side', kind: 'reps', rpc: 2,
    keys: [HIPS, { p: [45, 56], t: 5, h: -5, hN: [53, 58], hF: [49, 58], fN: [88, 7], aN: 90, fF: [2, 12], aF: 130, eb: -1, kb: 1 },
           { p: [45, 56], t: 5, h: -5, hN: [53, 58], hF: [49, 58], fF: [88, 7], aF: 90, fN: [2, 12], aN: 130, eb: -1, kb: 1 }],
    seg: [{ to: 1, k: 'down', cue: 'Step and lower' }, { to: 1, k: 'hold', cue: 'Hold' }, { to: 0, k: 'up', cue: 'Push back', rep: true },
          { to: 2, k: 'down', cue: 'Other leg' }, { to: 2, k: 'hold', cue: 'Hold' }, { to: 0, k: 'up', cue: 'Push back', rep: true }],
    tempo: { down: 1.5, hold: 0.5, up: 1 }, knobs: TEMPO3,
    tips: ['Front knee stays over the ankle.', 'Back knee drops toward the floor.', 'Reps count both legs.'] },
  { id: 'bridge', name: 'Glute bridges', muscles: 'Glutes · hamstrings', hi: ['glute', 'thigh'], view: 'side', kind: 'reps', pivot: [-40, 12],
    keys: [GB, { ...GB, p: [-9, 46], t: -137.6, h: 47.6 }],
    seg: UHDs('Lift', 'Squeeze', 'Lower'), tempo: { up: 1, hold: 2, down: 2 }, knobs: UHD,
    tips: ['Drive through your heels.', 'Squeeze your glutes hard at the top.', "Don't arch your lower back."] },
  { id: 'pushup', name: 'Push-ups', muscles: 'Chest · triceps · shoulders', hi: ['chest', 'uarm', 'farm'], view: 'side', kind: 'reps', pivot: [-63, 8.5],
    keys: [PT, PB], seg: DHU('Down', 'Push'), tempo: { down: 2, hold: 0, up: 1 }, knobs: TEMPO3,
    tips: ['Body in one straight line, core tight.', 'Elbows about 45° from your body.', 'Chest close to the floor each rep.'] },
  { id: 'diamond', name: 'Diamond push-ups', muscles: 'Triceps · chest', hi: ['uarm', 'farm', 'chest'], view: 'side', kind: 'reps', pivot: [-63, 8.5],
    keys: [{ ...PT, hN: [50, 5], hF: [48, 5] }, { ...PB, hN: [50, 5], hF: [48, 5] }], seg: DHU('Down', 'Push'), tempo: { down: 2, hold: 0, up: 1 }, knobs: TEMPO3,
    tips: ['Hands together under your chest, thumbs and index fingers touching.', 'Keep elbows tucked close to your ribs.', 'Drop to your knees if form breaks.'] },
  { id: 'pike', name: 'Pike push-ups', muscles: 'Shoulders · triceps', hi: ['uarm', 'farm'], view: 'side', kind: 'reps',
    keys: [PIKE, { ...PIKE, p: [-6, 80], t: 145 }], seg: DHU('Down', 'Press'), tempo: { down: 2, hold: 0, up: 1 }, knobs: TEMPO3,
    tips: ['Hips high in an upside-down V.', 'Lower the top of your head toward the floor.', 'Press back up through your shoulders.'] },
  { id: 'dips', name: 'Floor triceps dips', muscles: 'Triceps · shoulders', hi: ['uarm', 'farm'], view: 'side', kind: 'reps',
    keys: [DIP, { ...DIP, p: [-4, 12], t: -45, h: 35 }], seg: DHU('Bend', 'Press'), tempo: { down: 1.5, hold: 0, up: 1 }, knobs: TEMPO3,
    tips: ['Hands behind you, fingers pointing toward your feet.', 'Bend the elbows straight back, not out.', 'Hips hover just off the floor.'] },
  { id: 'updown', name: 'Plank up-downs', muscles: 'Triceps · shoulders · core', hi: ['uarm', 'farm', 'torso'], view: 'side', kind: 'reps', pivot: [-90.5, 8.5],
    keys: [PL, { ...PL, p: [-7.2, 33.7], t: 73.2, hN: [37, 5], hF: [64, 5] }, { ...PL, p: [-10, 41.5], t: 67.7, hN: [33, 5], hF: [30, 5] },
           { ...PL, p: [-7.2, 33.7], t: 73.2, hN: [67, 5], hF: [34, 5] }],
    seg: [{ to: 1, k: 'move', cue: 'Hand up' }, { to: 2, k: 'move', cue: 'Other hand' }, { to: 3, k: 'move', cue: 'Elbow down' }, { to: 0, k: 'move', cue: 'Other elbow', rep: true }],
    tempo: { move: 0.8 }, knobs: [knob('move', 'Per move', 0.4, 2, 0.1)],
    tips: ['Keep your hips level, no rocking.', 'Lead with a different arm each rep if you can.'] },
  { id: 'taps', name: 'Plank shoulder taps', muscles: 'Core · shoulders', hi: ['torso', 'uarm'], view: 'side', kind: 'reps', rpc: 2,
    keys: [PT, { ...PT, hN: [63, 58] }, { ...PT, hF: [63, 58] }],
    seg: [{ to: 1, k: 'tap', cue: 'Tap', rep: true }, { to: 0, k: 'tap', cue: 'Hand down' }, { to: 2, k: 'tap', cue: 'Tap', rep: true }, { to: 0, k: 'tap', cue: 'Hand down' }],
    tempo: { tap: 0.5 }, knobs: [knob('tap', 'Per move', 0.3, 1.5, 0.1)],
    tips: ['Feet wide for balance.', 'Touch the opposite shoulder without twisting your hips.'] },
  { id: 'climber', name: 'Mountain climbers', muscles: 'Core · hip flexors · cardio', hi: ['torso', 'thigh'], view: 'side', kind: 'time',
    keys: [PT, { ...PT, p: [17, 44], t: 71, fN: [10, 20], aN: 160 }, { ...PT, p: [17, 44], t: 71, fF: [10, 20], aF: 160 }],
    seg: [{ to: 1, k: 'rep', f: 0.25 }, { to: 0, k: 'rep', f: 0.25 }, { to: 2, k: 'rep', f: 0.25 }, { to: 0, k: 'rep', f: 0.25, rep: true }],
    tempo: { rep: 1.2 }, knobs: [knob('rep', 'Both legs', 0.6, 3, 0.1)], fast: true, cue: 'Drive the knees',
    tips: ['Shoulders stay over your hands.', 'Keep your hips low and steady.'] },
  { id: 'bicycle', name: 'Bicycle crunches', muscles: 'Abs · obliques', hi: ['torso'], view: 'side', kind: 'reps', rpc: 2,
    keys: [BC, { ...BC, t: -58, hN: [-50, 54], hF: [-54, 52], fN: [34, 48], aN: 100, fF: [92, 26], aF: 100 },
           { ...BC, t: -58, hN: [-54, 52], hF: [-50, 54], fF: [34, 48], aF: 100, fN: [92, 26], aN: 100 }],
    seg: [{ to: 1, k: 'side', cue: 'Twist', rep: true }, { to: 0, k: 'side', cue: 'Center' }, { to: 2, k: 'side', cue: 'Twist', rep: true }, { to: 0, k: 'side', cue: 'Center' }],
    tempo: { side: 0.8 }, knobs: [knob('side', 'Per move', 0.4, 2, 0.1)],
    tips: ['Elbow toward the opposite knee.', 'Lower back stays pressed into the floor.', 'Reps count both sides.'] },
  { id: 'legraise', name: 'Leg raises', muscles: 'Lower abs', hi: ['torso'], view: 'side', kind: 'reps',
    keys: [LR, { ...LR, fN: [10, 99], fF: [7, 99], aN: -70, aF: -70 }],
    seg: UHDs('Raise', 'Hold', 'Lower slowly'), tempo: { up: 1.5, hold: 0.5, down: 2 }, knobs: UHD,
    tips: ['Press your lower back into the floor.', "Lower slowly and stop just before your heels touch."] },
  { id: 'superman', name: 'Superman', muscles: 'Lower back · glutes', hi: ['torso', 'glute'], view: 'side', kind: 'reps',
    keys: [SUP, { ...SUP, t: 78, h: -10, hN: [98, 30], hF: [95, 30], fN: [-84, 26], fF: [-81, 26], aN: -100, aF: -100 }],
    seg: UHDs('Lift', 'Hold', 'Lower'), tempo: { up: 1, hold: 1.5, down: 1.5 }, knobs: UHD,
    tips: ['Lift arms, chest and legs together.', 'Look at the floor to keep your neck long.'] },
  { id: 'burpee', name: 'Burpees', muscles: 'Full body · cardio', hi: ['thigh', 'chest', 'uarm'], view: 'side', kind: 'reps',
    keys: [STAND, BP1, BP2, BP4],
    seg: [{ to: 1, k: 'rep', f: 0.18, cue: 'Squat' }, { to: 2, k: 'rep', f: 0.14, hop: 6, cue: 'Jump back' }, { to: 2, k: 'rep', f: 0.08, cue: 'Plank' },
          { to: 1, k: 'rep', f: 0.14, hop: 6, cue: 'Jump in' }, { to: 3, k: 'rep', f: 0.2, e: 'out', cue: 'Jump' }, { to: 0, k: 'rep', f: 0.26, e: 'in', cue: 'Land', rep: true }],
    tempo: { rep: 3.2 }, knobs: [knob('rep', 'Per burpee', 2, 6, 0.2)],
    tips: ['Hands down, jump the feet back to a plank.', 'Jump in, then explode up.', 'Step instead of jumping to make it easier.'] },
  { id: 'plank', name: 'Forearm plank', muscles: 'Core · shoulders', hi: ['torso', 'uarm'], view: 'side', kind: 'time',
    keys: [PL, { ...PL, p: [-5.2, 27], t: 78 }], seg: BREATH, tempo: { breath: 4 }, knobs: [knob('breath', 'Breath', 2, 8, 0.5)],
    tips: ['Elbows under shoulders.', 'Squeeze glutes and brace your stomach.', "Don't let your hips sag."] },
  { id: 'child', name: "Child's pose", muscles: 'Back · hips · stretch', hi: ['torso'], view: 'side', kind: 'time',
    keys: [CH, { ...CH, p: [-14, 29], t: 102 }], seg: BREATH, tempo: { breath: 5 }, knobs: [knob('breath', 'Breath', 3, 8, 0.5)],
    tips: ['Sit your hips back toward your heels.', 'Reach your arms long and relax your neck.'] },
  { id: 'cobra', name: 'Cobra stretch', muscles: 'Abs · lower back · stretch', hi: ['torso'], view: 'side', kind: 'time',
    keys: [CO, { ...CO, t: 45, h: -25 }],
    seg: [{ to: 1, k: 'breath', f: 0.5, cue: 'Lift and breathe in' }, { to: 0, k: 'breath', f: 0.5, cue: 'Lower and breathe out' }],
    tempo: { breath: 5 }, knobs: [knob('breath', 'Breath', 3, 8, 0.5)],
    tips: ['Hips stay on the floor.', 'Lift only as high as feels comfortable.'] },
  ...MORE,
];

// What the planner needs to know
// pat: movement pattern · lv: 1 easy, 2 medium, 3 hard · amt: base reps (or seconds) for an intermediate · met: effort for calorie estimates
// no: reasons to leave it out (jump, knees, wrists, back) · area: body areas for the focus setting
const M = (pat, lv, amt, met, area, no = '', db = false) => ({ pat, lv, amt, met, area: area.split(' '), no: no ? no.split(' ') : [], db });
const META = {
  jacks: M('cardio', 1, 40, 8, 'cardio', 'jump'), armcircles: M('warm', 1, 30, 3, 'arms'), highknees: M('cardio', 2, 40, 8, 'cardio', 'jump knees'),
  squat: M('squat', 2, 15, 5, 'legs'), squatjump: M('squat', 3, 10, 8, 'legs cardio', 'jump knees'), lunge: M('lunge', 2, 14, 5, 'legs', 'knees'),
  bridge: M('hinge', 1, 15, 3.5, 'glutes'), pushup: M('push', 2, 12, 5, 'chest arms', 'wrists'), diamond: M('triceps', 3, 10, 5, 'arms chest', 'wrists'),
  pike: M('shoulder', 3, 8, 5, 'arms', 'wrists'), dips: M('triceps', 2, 12, 4, 'arms', 'wrists'), updown: M('triceps', 3, 8, 5, 'arms core', 'wrists'),
  taps: M('coreplank', 2, 20, 4, 'core arms', 'wrists'), climber: M('cardio', 2, 40, 8, 'cardio core', 'wrists'), bicycle: M('coreflex', 2, 20, 4, 'core', 'back'),
  legraise: M('coreflex', 2, 12, 4, 'core', 'back'), superman: M('back', 1, 12, 3, 'back', 'back'), burpee: M('cardio', 3, 8, 9, 'cardio', 'jump wrists knees'),
  plank: M('coreplank', 2, 45, 3.5, 'core'), child: M('stretch', 1, 40, 2, 'back', 'knees'), cobra: M('stretch', 1, 30, 2, 'back', 'back'),
  halfsquat: M('squat', 1, 14, 4, 'legs'), wallpushup: M('push', 1, 14, 3.5, 'chest arms'), kneepushup: M('push', 1, 12, 4, 'chest arms', 'wrists knees'),
  revlunge: M('lunge', 1, 12, 5, 'legs glutes'), splitsquat: M('lunge', 2, 14, 5, 'legs', 'knees'), calf: M('calf', 1, 18, 3, 'legs'), wallsit: M('squat', 2, 35, 4, 'legs', 'knees'),
  march: M('cardiolow', 1, 40, 4, 'cardio'), stepjack: M('cardiolow', 1, 40, 5, 'cardio'), buttkick: M('cardio', 1, 40, 7, 'cardio', 'jump'), punches: M('cardiolow', 1, 40, 6, 'cardio arms'),
  skater: M('cardio', 2, 40, 7.5, 'cardio glutes', 'jump knees'), sumosquat: M('squat', 1, 15, 5, 'legs glutes'), sidelunge: M('lunge', 2, 12, 5, 'legs glutes', 'knees'),
  hinge: M('hinge', 1, 14, 3.5, 'glutes back', 'back'), singlebridge: M('hinge', 2, 16, 4, 'glutes'), donkey: M('glute', 1, 20, 3.5, 'glutes', 'wrists knees'),
  crunch: M('coreflex', 1, 15, 3.5, 'core', 'back'), toetouch: M('coreflex', 2, 12, 4, 'core', 'back'), deadbug: M('coreflex', 1, 14, 3.5, 'core back'), birddog: M('back', 1, 12, 3.5, 'back core', 'knees'),
  hollow: M('coreplank', 3, 25, 4, 'core', 'back'), flutter: M('coreflex', 2, 30, 4, 'core', 'back'), bearhold: M('coreplank', 2, 30, 4, 'core', 'wrists'), walkout: M('full', 2, 8, 5, 'arms core', 'wrists'),
  reach: M('stretch', 1, 30, 2, 'arms'), fold: M('stretch', 1, 30, 2, 'legs', 'back'), lowlunge: M('stretch', 1, 40, 2, 'legs', 'knees'),
  dbcurl: M('biceps', 1, 12, 4, 'arms', '', true), dbrow: M('pull', 2, 12, 4.5, 'back arms', 'back', true), dbpress: M('shoulder', 2, 10, 4.5, 'arms', '', true), dblateral: M('shoulder', 1, 12, 4, 'arms', '', true),
  dbfloor: M('push', 1, 12, 4, 'chest arms', '', true), dbkickback: M('triceps', 1, 12, 4, 'arms', 'back', true), goblet: M('squat', 2, 12, 5.5, 'legs', '', true), dbrdl: M('hinge', 2, 12, 5, 'glutes back', 'back', true),
};

for (const x of X) {
  x.rpc ??= 1; x.fast ??= false; x.cue ??= ''; x.pivot ??= null; x.prop ??= null;
  x.seg = x.seg.map(s => ({ f: 1, cue: '', rep: false, hop: 0, e: 'io', ...s }));
  x.meta = META[x.id];
}
export const EXERCISES = X;
export const EX = Object.fromEntries(X.map(x => [x.id, x]));
