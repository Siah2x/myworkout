// Activities people can log, extra gear, and calorie estimates for both.
import { EXERCISES, EX } from './exercises.js';
import { cycle, repsPerCycle } from './rig.js';
import { words, stem, score } from './search.js';

export const CATS = { cardio: 'Cardio', gym: 'Weights', body: 'No equipment', class: 'Classes', sport: 'Sports', out: 'Outdoors & home' };
export const EFFORT = ['Easy', 'Moderate', 'Hard'];

// id, name, other search words, category, icon, tracks (s: sets and reps, t: time, d: time and distance),
// effort in METs for easy/moderate/hard, options
// Options: v = usual km/h, for when there's only a distance. by = effort from speed. seat = the body is supported, so worn weight hardly matters.
// rep = seconds for one rep, where that's far from the usual 3.5.
// METs are from the 2024 Compendium of Physical Activities, or the nearest listed activity.
const LIST = [
  ['walk', 'Walking', 'walk stroll steps', 'cardio', '🚶', 'd', [3, 3.8, 5.5], { v: [4, 5, 6.5], by: 'walk' }],
  ['run', 'Running', 'run jog jogging', 'cardio', '🏃', 'd', [7.5, 9.3, 11], { v: [7.5, 9.5, 11.5], by: 'run' }],
  ['treadwalk', 'Treadmill walk', 'incline treadmill 12 3 30', 'cardio', '🚶', 'd', [3, 4.8, 7], { v: [4, 5, 5] }],
  ['treadrun', 'Treadmill run', 'treadmill jog', 'cardio', '🏃', 'd', [7.5, 9.3, 11], { v: [7.5, 9.5, 11.5], by: 'run' }],
  ['bike', 'Cycling', 'bike bicycle biking ride road', 'cardio', '🚴', 'd', [5.8, 8, 10], { v: [15, 20, 25], by: 'bike' }],
  ['mtb', 'Mountain biking', 'bike bmx trail', 'cardio', '🚵', 'd', [7, 8.5, 14], { v: [10, 14, 18] }],
  ['gymbike', 'Exercise bike', 'stationary cycle indoor bike peloton', 'cardio', '🚲', 'd', [4, 6.8, 10.3], { v: [18, 24, 30], seat: true }],
  ['spin', 'Spin class', 'cycling indoor peloton', 'class', '🚲', 't', [6.8, 9, 11], { seat: true }],
  ['swim', 'Swimming', 'swim laps pool freestyle', 'cardio', '🏊', 'd', [5.8, 8, 9.8], { v: [1.6, 2.4, 3.4], seat: true, short: true }],
  ['rower', 'Rowing machine', 'row erg ergometer concept2', 'cardio', '🚣', 'd', [5, 7.3, 11], { v: [8, 10.5, 13], seat: true, short: true }],
  ['elliptical', 'Elliptical', 'cross trainer', 'cardio', '🏃', 't', [4, 5, 9]],
  ['stairs', 'Stair climbing', 'stairs steps', 'cardio', '🪜', 't', [4.5, 6.8, 9.3]],
  ['stepmill', 'Stair machine', 'stairmaster stepper stepmill', 'cardio', '🪜', 't', [6.8, 9.3, 11]],
  ['rope', 'Jump rope', 'skipping rope', 'cardio', '🪢', 't', [8.3, 11.8, 12.3]],
  ['hike', 'Hiking', 'hike trek trail mountain', 'cardio', '🥾', 'd', [3.8, 5.3, 6], { v: [3, 4, 5] }],
  ['ruck', 'Rucking', 'ruck backpack weighted walk march', 'cardio', '🎒', 'd', [3.8, 4.8, 6], { v: [4.5, 5.5, 6.5] }],
  ['hiit', 'HIIT', 'intervals tabata interval training', 'cardio', '🔥', 't', [5, 7, 11]],
  ['circuit', 'Circuit training', 'crossfit wod bootcamp hyrox', 'cardio', '🔥', 't', [3.5, 6, 7.5]],

  ['weights', 'Weight training', 'gym lifting weights strength session', 'gym', '🏋️', 't', [3.5, 5, 6]],
  ['bench', 'Bench press', 'barbell chest', 'gym', '🏋️', 's', [3.5, 5, 6], { seat: true }],
  ['incline', 'Incline press', 'bench chest dumbbell', 'gym', '🏋️', 's', [3.5, 5, 6], { seat: true }],
  ['chestpress', 'Chest press machine', 'bench', 'gym', '🏋️', 's', [3, 3.5, 5], { seat: true }],
  ['fly', 'Chest fly', 'pec deck cable flye', 'gym', '🏋️', 's', [3, 3.5, 5], { seat: true }],
  ['ohp', 'Barbell overhead press', 'shoulder military ohp', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['facepull', 'Face pull', 'rear delt cable', 'gym', '💪', 's', [3, 3.5, 5]],
  ['bbsquat', 'Barbell squat', 'back squat front squat legs', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['hacksquat', 'Hack squat', 'machine legs', 'gym', '🏋️', 's', [3.5, 5, 6], { seat: true }],
  ['smith', 'Smith machine squat', 'legs', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['legpress', 'Leg press', 'machine legs', 'gym', '🏋️', 's', [3.5, 5, 6], { seat: true }],
  ['legext', 'Leg extension', 'quads machine', 'gym', '🦵', 's', [3, 3.5, 5], { seat: true }],
  ['legcurl', 'Leg curl', 'hamstring machine', 'gym', '🦵', 's', [3, 3.5, 5], { seat: true }],
  ['abductor', 'Hip abduction', 'abductor adductor machine glutes', 'gym', '🦵', 's', [3, 3.5, 5], { seat: true }],
  ['hipthrust', 'Hip thrust', 'glute barbell', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['cablekick', 'Cable kickback', 'glute', 'gym', '🦵', 's', [3, 3.5, 5]],
  ['deadlift', 'Deadlift', 'sumo conventional trap bar', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['rdl', 'Barbell Romanian deadlift', 'rdl stiff leg hamstring', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['bulgarian', 'Bulgarian split squat', 'rear foot elevated lunge', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['walklunge', 'Walking lunges', 'lunge dumbbell', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['stepup', 'Step-ups', 'box bench', 'gym', '🏋️', 's', [3.5, 5, 7]],
  ['calfmachine', 'Calf raise machine', 'calves', 'gym', '🦵', 's', [3, 3.5, 5]],
  ['bbrow', 'Barbell row', 'bent over back', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['cablerow', 'Seated cable row', 'back machine', 'gym', '🏋️', 's', [3, 3.5, 5], { seat: true }],
  ['pulldown', 'Lat pulldown', 'back cable machine', 'gym', '🏋️', 's', [3, 3.5, 5], { seat: true }],
  ['pullup', 'Pull-ups', 'pullup chin up chinup bar', 'gym', '💪', 's', [3.8, 6, 7.5], { cont: true }],
  ['dip', 'Parallel bar dips', 'dip triceps chest', 'gym', '💪', 's', [3.8, 6, 7.5], { cont: true }],
  ['curl', 'Biceps curl', 'barbell cable preacher hammer', 'gym', '💪', 's', [3, 3.5, 5]],
  ['pushdown', 'Triceps pushdown', 'cable rope extension skull crusher', 'gym', '💪', 's', [3, 3.5, 5]],
  ['shrug', 'Shrugs', 'traps', 'gym', '💪', 's', [3, 3.5, 5]],
  ['cleanjerk', 'Clean & jerk, snatch', 'power clean olympic lifting weightlifting', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['situp', 'Sit-ups', 'sit up abs core', 'body', '💪', 's', [2.8, 3.8, 7.5], { cont: true }],
  ['hangraise', 'Hanging leg raise', 'abs core knee', 'gym', '💪', 's', [3, 3.8, 6], { cont: true }],
  ['abwheel', 'Ab wheel', 'rollout core', 'gym', '💪', 's', [3, 3.8, 6], { cont: true }],
  ['cablecrunch', 'Cable crunch', 'abs core', 'gym', '💪', 's', [3, 3.5, 5]],
  ['kbswing', 'Kettlebell swings', 'kettlebell swing', 'gym', '🏋️', 's', [7.5, 9.8, 11], { cont: true }],
  ['carry', 'Farmer’s carry', 'farmer walk loaded', 'gym', '🏋️', 'd', [4, 6, 7.5], { v: [3, 4, 5], short: true }],
  ['sled', 'Sled push', 'prowler pull', 'gym', '🏋️', 'd', [6, 8, 11], { v: [2, 3, 4], short: true }],

  // movements for timed workouts
  ['thruster', 'Thrusters', 'barbell front squat press crossfit', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['frontsquat', 'Front squat', 'barbell legs', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['ohs', 'Overhead squat', 'barbell legs', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['pushpress', 'Push press', 'push jerk barbell shoulder', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['cj', 'Clean & jerk', 'clean and jerk barbell olympic weightlifting', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['powerclean', 'Power clean', 'hang squat clean barbell olympic weightlifting', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['snatch', 'Snatch', 'power hang barbell olympic weightlifting', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['sdhp', 'Sumo deadlift high pull', 'sdhp barbell', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['dbsnatch', 'Dumbbell snatch', 'one arm', 'gym', '🏋️', 's', [3.5, 5, 6]],
  ['wallball', 'Wall balls', 'wall ball shot medicine ball crossfit', 'gym', '🏐', 's', [3.8, 6, 7.5], { cont: true }],
  ['boxjump', 'Box jumps', 'jump over plyo', 'body', '📦', 's', [3.8, 6, 7.5], { cont: true }],
  ['ttb', 'Toes-to-bar', 'toes to bar knees to elbows hanging abs', 'gym', '💪', 's', [3.8, 6, 7.5], { cont: true }],
  ['muscleup', 'Muscle-ups', 'ring bar', 'gym', '💪', 's', [3.8, 6, 7.5], { cont: true }],
  ['ringdip', 'Ring dips', 'triceps chest', 'gym', '💪', 's', [3.8, 6, 7.5], { cont: true }],
  ['ringrow', 'Ring rows', 'back inverted row', 'gym', '💪', 's', [3, 3.8, 6], { cont: true }],
  ['ropeclimb', 'Rope climbs', 'legless', 'gym', '🪢', 's', [3.8, 6, 7.5], { cont: true }],
  ['hspu', 'Handstand push-ups', 'hspu wall shoulder', 'body', '🤸', 's', [3.8, 6, 7.5], { cont: true }],
  ['hswalk', 'Handstand walk', '', 'body', '🤸', 'd', [3.8, 6, 7.5], { v: [1, 1.5, 2], short: true }],
  ['pistol', 'Pistol squats', 'single leg one legged', 'body', '🦵', 's', [3.8, 6, 7.5], { cont: true }],
  ['ghd', 'GHD sit-ups', 'abs core', 'gym', '💪', 's', [2.8, 3.8, 7.5], { cont: true }],
  ['backext', 'Back extensions', 'ghd hyperextension lower back', 'gym', '💪', 's', [2.8, 3.8, 6], { cont: true }],
  ['dubs', 'Double-unders', 'double under jump rope skipping', 'cardio', '🪢', 's', [8.3, 11.8, 12.3], { cont: true, rep: .6 }],
  ['airbike', 'Air bike', 'assault echo fan bike', 'cardio', '🚲', 'd', [4, 6.8, 10.3], { v: [18, 24, 30], seat: true }],
  ['skierg', 'Ski machine', 'ski erg', 'cardio', '🎿', 'd', [5, 7.3, 11], { v: [8, 10.5, 13], short: true }],

  ['yoga', 'Yoga', 'hatha vinyasa flow yin', 'class', '🧘', 't', [2.3, 3, 4]],
  ['poweryoga', 'Power yoga', 'hot yoga bikram ashtanga', 'class', '🧘', 't', [3, 4, 6]],
  ['pilates', 'Pilates', 'mat', 'class', '🧘', 't', [1.8, 2.8, 4]],
  ['reformer', 'Reformer Pilates', 'pilates machine', 'class', '🧘', 't', [2.8, 3.8, 5]],
  ['barre', 'Barre', 'ballet class', 'class', '🩰', 't', [2.8, 3.8, 5]],
  ['stretching', 'Stretching', 'stretch mobility foam roll flexibility', 'class', '🤸', 't', [2, 2.3, 2.8]],
  ['aerobics', 'Aerobics', 'aerobic class', 'class', '🤸', 't', [4.8, 6.5, 8]],
  ['step', 'Step class', 'step aerobics', 'class', '🤸', 't', [5.5, 7.3, 9]],
  ['zumba', 'Zumba', 'dance fitness', 'class', '💃', 't', [5.5, 6.5, 8]],
  ['dance', 'Dancing', 'dance hip hop salsa ballroom ballet jazz club', 'class', '💃', 't', [3, 5, 7]],
  ['taichi', 'Tai chi', 'qigong', 'class', '🧘', 't', [1.5, 3, 3.3]],
  ['aqua', 'Water aerobics', 'aqua fit pool class', 'class', '🏊', 't', [4, 5.5, 7.5], { seat: true }],
  ['boxbag', 'Boxing', 'punching bag heavy bag boxercise', 'class', '🥊', 't', [5.8, 7.8, 10]],
  ['kickbox', 'Kickboxing', 'muay thai cardio', 'class', '🥊', 't', [5.3, 7.3, 10.3]],
  ['martial', 'Martial arts', 'karate judo taekwondo jiu jitsu bjj mma', 'class', '🥋', 't', [5.3, 7.3, 10.3]],

  ['basketball', 'Basketball', 'hoops', 'sport', '🏀', 't', [5, 7.5, 8]],
  ['soccer', 'Soccer', 'football futsal', 'sport', '⚽', 't', [5, 7, 9.5]],
  ['tennis', 'Tennis', 'racket', 'sport', '🎾', 't', [5, 6.8, 8]],
  ['padel', 'Padel', 'racket paddle', 'sport', '🎾', 't', [5, 6, 8]],
  ['pickleball', 'Pickleball', 'racket paddle', 'sport', '🏓', 't', [4, 5, 6]],
  ['badminton', 'Badminton', 'racket shuttlecock', 'sport', '🏸', 't', [5.5, 7, 9]],
  ['tabletennis', 'Table tennis', 'ping pong', 'sport', '🏓', 't', [3, 4, 5]],
  ['squash', 'Squash', 'racket racquetball', 'sport', '🎾', 't', [5.5, 7.3, 10]],
  ['volleyball', 'Volleyball', 'beach', 'sport', '🏐', 't', [3, 6, 8]],
  ['amfootball', 'Football (US)', 'american flag touch', 'sport', '🏈', 't', [4, 8, 8.5]],
  ['rugby', 'Rugby', 'league union', 'sport', '🏉', 't', [5, 6.3, 8.3]],
  ['baseball', 'Baseball & softball', '', 'sport', '⚾', 't', [4, 5, 6]],
  ['cricket', 'Cricket', '', 'sport', '🏏', 't', [4, 4.8, 6]],
  ['hockey', 'Hockey', 'ice field', 'sport', '🏒', 't', [6, 8, 10]],
  ['golf', 'Golf', 'driving range', 'sport', '⛳', 't', [3.5, 4.3, 4.5]],
  ['bowling', 'Bowling', '', 'sport', '🎳', 't', [3, 3.8, 3.8]],
  ['ultimate', 'Ultimate frisbee', 'disc', 'sport', '🥏', 't', [5, 8, 9]],
  ['frisbee', 'Frisbee & disc golf', 'throwing', 'sport', '🥏', 't', [3, 3.8, 5]],
  ['lacrosse', 'Lacrosse', '', 'sport', '🥍', 't', [6, 8, 9]],
  ['handball', 'Handball', 'team', 'sport', '🤾', 't', [6, 8, 12]],
  ['climb', 'Climbing', 'bouldering rock wall', 'sport', '🧗', 't', [5.8, 7.3, 10.5]],
  ['wrestling', 'Wrestling', '', 'sport', '🤼', 't', [5, 6, 8]],
  ['gymnastics', 'Gymnastics', 'tumbling cheer', 'sport', '🤸', 't', [3, 3.8, 5]],

  ['trampoline', 'Trampoline', 'rebounder bouncing', 'cardio', '🤸', 't', [4, 6.3, 10.3]],
  ['hoop', 'Hula hoop', 'hooping', 'cardio', '⭕', 't', [4, 5.8, 7]],

  ['skate', 'Skateboarding', 'skate', 'out', '🛹', 't', [4, 5, 6]],
  ['inline', 'Rollerblading', 'inline roller skating', 'out', '🛼', 't', [5.5, 7.5, 9.8]],
  ['iceskate', 'Ice skating', '', 'out', '⛸️', 't', [5.5, 7, 9]],
  ['ski', 'Skiing', 'downhill alpine', 'out', '⛷️', 't', [4.3, 6.3, 8]],
  ['xcski', 'Cross-country skiing', 'nordic', 'out', '🎿', 't', [6.8, 8.5, 11.3]],
  ['snowboard', 'Snowboarding', '', 'out', '🏂', 't', [4.3, 7.5, 8]],
  ['surf', 'Surfing', 'surf bodyboard', 'out', '🏄', 't', [3, 4, 5], { seat: true }],
  ['sup', 'Paddle boarding', 'sup stand up', 'out', '🏄', 't', [4, 6.5, 8]],
  ['kayak', 'Kayaking', 'canoe paddling rowing', 'out', '🛶', 't', [3.5, 5, 8], { seat: true }],
  ['horse', 'Horse riding', 'horseback', 'out', '🏇', 't', [3.8, 5.5, 7.3], { seat: true }],
  ['dogwalk', 'Walking the dog', 'dog walk', 'out', '🐕', 'd', [2.5, 3, 4], { v: [3, 4, 5] }],
  ['stroller', 'Walk with a stroller', 'pram buggy pushchair baby', 'out', '👶', 'd', [3, 3.8, 5], { v: [3.5, 4.5, 5.5] }],
  ['kids', 'Playing with kids', 'children park tag', 'out', '🧒', 't', [2.8, 3.5, 5.8]],
  ['garden', 'Gardening', 'yard work digging weeding', 'out', '🌱', 't', [2, 3.8, 5]],
  ['mow', 'Mowing the lawn', 'grass yard', 'out', '🌱', 't', [4.5, 5.5, 6]],
  ['snow', 'Shoveling snow', 'shovelling', 'out', '❄️', 't', [4.5, 5.3, 7.5]],
  ['clean', 'Housework', 'cleaning house vacuum mopping chores', 'out', '🧹', 't', [2.5, 3.3, 5]],
  ['boxes', 'Moving boxes', 'furniture lifting carrying', 'out', '📦', 't', [4, 5.8, 9]],
];

// Added with the animated figures. NEW has the same columns as LIST. FIGURE: activities that borrow another one's figure.
const NEW = [
  ['airbike', 'Air bike', 'assault echo fan bike', 'cardio', '🚲', 't', [6.8, 8.8, 11], { seat: true }],
  ['skierg', 'Ski machine', 'ski erg nordic', 'cardio', '🎿', 't', [6.8, 8.5, 10.5]],
  ['battlerope', 'Battle ropes', 'rope waves slams', 'cardio', '🪢', 't', [3.8, 7.5, 9]],
  ['calisthenics', 'Calisthenics', 'bodyweight workout home', 'body', '🤸', 't', [2.8, 3.8, 7.5]],
  ['kbwork', 'Kettlebell workout', 'girya', 'gym', '🏋️', 't', [5, 7.5, 9.8]],
  ['bandwork', 'Resistance band workout', 'elastic bands tubes', 'gym', '💪', 't', [2.8, 3.5, 5]],
  ['mobility', 'Mobility', 'joints warm up flexibility', 'class', '🤸', 't', [2, 2.3, 2.8]],
];
const FIGURE = {
  mtb: 'bike', spin: 'gymbike', hike: 'ruck', hiit: 'burpee', circuit: 'kbswing', weights: 'deadlift', smith: 'bbsquat', yoga: 'downdog', poweryoga: 'warrior2', pilates: 'hundred', barre: 'plie',
  stretching: 'seatfold', step: 'stepup', kickbox: 'frontkick', calisthenics: 'pushup', kbwork: 'kbgoblet', bandwork: 'bandrow', mobility: 'greatstretch', cleanjerk: 'cj',
};
// other names people search for
const ALSO = {
  ttb: 't2b knees to elbows', cj: 'and olympic weightlifting', cleanjerk: 'and', spin: 'bike', gymbike: 'spin', stepmill: 'stair master', stretching: 'foam rolling roller', kbwork: 'turkish get up', muscleup: 'ring bar', kbswing: 'kb', snatch: 'olympic weightlifting', powerclean: 'olympic weightlifting', dubs: 'du jump rope skipping', rower: 'row', hspu: 'hspu', sdhp: 'sdhp', rdl: 'rdl', dbrdl: 'rdl', kbgoblet: 'goblet squat', dbsnatch: 'snatch',
  pistol: 'single leg squat', invrow: 'australian pull up bodyweight row', chinup: 'chinup', deadhang: 'dead hang grip', skull: 'skull crusher', pullover: 'lat', cablekick: 'glute', goodmorning: 'hinge', downdog: 'downward facing dog', updog: 'upward facing dog', savasana: 'corpse pose relax', sunflow: 'sun salutation surya namaskar vinyasa', lowplank: 'chaturanga', seatfold: 'paschimottanasana', deepsquat: 'malasana', kneehug: 'apanasana', greatstretch: 'world greatest stretch spiderman',
  jab: 'shadow boxing punch', hook: 'boxing punch', uppercut: 'boxing punch', slip: 'boxing bob weave', kneestrike: 'kickboxing muay thai', frontkick: 'kickboxing teep', hundred: 'pilates', rollup: 'pilates', singleleg: 'pilates', doubleleg: 'pilates', scissors: 'pilates', legcircle: 'pilates', plie: 'barre ballet', pliereleve: 'barre ballet', arabesque: 'barre ballet', catcow: 'cat cow spine', bandwalk: 'monster walk lateral',
};
const WITH = { bb: 'barbell', db: 'dumbbell db', kb: 'kettlebell kb', band: 'resistance band', cable: 'cable machine gym', machine: 'machine gym', pull: 'bar', bars: 'bar', rings: 'gymnastic rings', box: 'bench box' };

const known = new Map([...LIST, ...NEW.filter(n => !LIST.some(l => l[0] === n[0]))].map(([id, name, alt, cat, icon, t, met, o]) => [id, { id, name, alt, cat, icon, t, met, ...o }]));
for (const x of EXERCISES) {
  const have = known.get(x.id); if (have) { have.ex = x.id; continue; } // keeps its own numbers and gets the figure
  const m = x.meta.met, still = x.meta.pat === 'stretch', gear = x.meta.gear;
  known.set(x.id, { id: x.id, name: x.name, alt: `${x.muscles} ${x.meta.area.join(' ')} ${gear.map(g => WITH[g] ?? '').join(' ') || 'bodyweight'}`, cat: gear.length ? 'gym' : 'body', icon: '', ex: x.id, t: 's', hold: x.kind === 'time', met: still ? [m, m, m] : [m * .85, m, m * 1.2], cont: true });
}
for (const id in FIGURE) known.get(id).ex = FIGURE[id];
for (const id in ALSO) known.get(id).alt += ` ${ALSO[id]}`;
let mine = () => [];
/** Tells this file where people's own activities are kept. */
export const useMine = f => { mine = f; };
export const move = id => known.get(id) ?? mine().find(m => m.id === id);
export const allMoves = () => [...mine(), ...known.values()];
// Joined forms too, so “pushup” finds Push-ups.
const joined = s => (s.match(/\w+(-\w+)+/g) ?? []).map(w => w.replaceAll('-', '')).join(' ');
const index = [...known.values()].map(m => ({ m, name: words(m.name), alt: words(`${m.alt ?? ''} ${joined(m.name)}`) }));

// Everyday activities rank above others that contain the same word.
const COMMON = new Set(['walk', 'run', 'bike', 'swim', 'weights', 'yoga', 'hike', 'soccer', 'pullup', 'bench', 'deadlift', 'curl']);
export function searchMoves(q, max = 40) {
  const qs = words(q).map(stem); if (!qs.length) return [];
  const own = mine().map(m => ({ m, name: words(m.name), alt: [] })), out = [];
  for (const { m, name, alt } of [...own, ...index]) { const v = score(qs, name, alt); if (v) out.push([v - name.length * .15 + (m.mine ? 1.5 : 0) + (COMMON.has(m.id) ? 6 : 0) + (name.map(stem).join() === qs.join() ? 9 : 0), m]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}

// Extra gear. Worn weight is moved with the body, so it counts like body weight. Held or lifted weight doesn't.
export const GEAR = {
  vest: { name: 'Weighted vest', worn: true, lb: 10, kg: 5 }, ankle: { name: 'Ankle weights', hint: 'both together', worn: true, lb: 5, kg: 2 },
  wrist: { name: 'Wrist weights', hint: 'both together', worn: true, lb: 2, kg: 1 }, pack: { name: 'Backpack', worn: true, lb: 15, kg: 7 },
  db: { name: 'Dumbbells', hint: 'each', lb: 10, kg: 5 }, kb: { name: 'Kettlebell', lb: 25, kg: 12 }, bar: { name: 'Barbell', hint: 'total', lb: 45, kg: 20 },
  ball: { name: 'Medicine ball', lb: 10, kg: 5 }, band: { name: 'Resistance band', none: true },
};
export const gearName = g => g.name || GEAR[g.g]?.name || 'Gear';
export const isWorn = g => GEAR[g.g] ? !!GEAR[g.g].worn : g.worn === true;
export const wornKg = gear => (gear ?? []).reduce((a, g) => a + (isWorn(g) ? g.kg || 0 : 0), 0);

// Effort at a given speed in km/h
const CURVE = {
  walk: [[2, 2], [3.2, 2.8], [4, 3], [5, 3.8], [6, 4.8], [6.8, 5.5], [8, 7]],
  run: [[5, 5], [6.5, 6.5], [8.2, 8.5], [9.9, 9.3], [11.3, 11], [12.9, 12], [16, 14.5], [19.3, 19]],
  bike: [[9, 3.5], [13, 4.5], [17.7, 6.8], [20.8, 8], [24, 10], [28, 12], [35, 16]],
};
const TOP = { walk: 11, run: 26, bike: 65 };
const along = (c, v) => { if (v <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (v <= c[i][0]) { const [a, x] = c[i - 1], [b, y] = c[i]; return x + (y - x) * (v - a) / (b - a); } return c.at(-1)[1]; };

const RESTING = 2.5, FALLBACK = { t: 't', met: [3, 5, 7] };
const repSecs = m => m.rep ?? (m.ex && !m.hold ? cycle(EX[m.ex], EX[m.ex].tempo) / repsPerCycle(EX[m.ex]) : 3.5);
export const setWork = (m, s) => s.s || (s.r || 0) * repSecs(m);

/**
 * Time and calories for one entry at a body weight in kg.
 * secs is the time used, guess says it was worked out from sets or distance, and bySpeed says the pace set the effort.
 */
export function burn(e, kg, m = move(e.id) ?? { ...FALLBACK, met: e.met ?? FALLBACK.met }) {
  const load = m.seat ? 0 : wornKg(e.gear), eff = e.eff ?? 1, sets = (e.sets ?? []).filter(s => s.r || s.s), work = sets.reduce((a, s) => a + setWork(m, s), 0);
  let met = m.met[eff], secs = e.secs || 0, guess = false, bySpeed = false, odd = false;
  if (e.m && secs && m.by) {
    const v = e.m / secs * 3.6;
    if (v <= TOP[m.by]) { met = along(CURVE[m.by], v); bySpeed = true; } else odd = true;
  }
  if (!secs && e.m && m.v) { secs = e.m / 1000 / m.v[eff] * 3600; guess = true; }
  if (!secs && work) { secs = work + (sets.length - 1) * (m.cont ? 45 : 75); guess = true; }
  // For continuous moves the rest between sets is easier than the sets themselves. Gym values already include it.
  const active = m.cont && work ? Math.min(work, secs) : secs, met_h = (active * met + (secs - active) * RESTING) / 3600;
  const auto = Math.round(met_h * (kg + load));
  return { secs: Math.round(secs), guess, bySpeed, odd, met, load, auto, kcal: e.own > 0 ? Math.round(e.own) : auto };
}

/** Totals for a whole workout. A typed total time adds rest, or scales the guesses down. */
export function totals(d, kg) {
  const parts = d.items.map(e => ({ e, ...burn(e, kg) })), sum = parts.reduce((a, p) => a + p.secs, 0), load = wornKg(d.gear);
  let secs = sum, auto = parts.reduce((a, p) => a + p.kcal, 0);
  if (d.total) {
    if (d.total > sum) auto += (d.total - sum) / 3600 * RESTING * (kg + load);
    else if (sum) auto = parts.reduce((a, p) => a + (p.e.own ? p.kcal : p.kcal * d.total / sum), 0);
    secs = d.total;
  }
  auto = Math.round(auto);
  return { secs, sum, guess: !d.total && parts.some(p => p.guess), auto, kcal: d.own > 0 ? Math.round(d.own) : auto, parts };
}
/** Weight lifted: reps times weight, over every set. */
export const volume = items => (items ?? []).reduce((a, e) => a + (e.sets ?? []).reduce((b, s) => b + (s.r || 0) * (s.kg || 0), 0), 0);

// Text. u = { load: 'kg' | 'lb', dist: 'km' | 'mi' }
const LB = 2.20462, MI = 1609.344, YD = .9144;
export const toLoad = (kg, u) => +(u.load === 'lb' ? kg * LB : kg).toFixed(1), fromLoad = (v, u) => u.load === 'lb' ? v / LB : v;
export const distUnit = (m, u) => m?.short ? (u.dist === 'mi' ? 'yd' : 'm') : u.dist;
export const toDist = (v, unit) => +(unit === 'mi' ? v / MI : unit === 'yd' ? v / YD : unit === 'km' ? v / 1000 : v).toFixed(unit === 'mi' || unit === 'km' ? 2 : 0);
export const fromDist = (v, unit) => unit === 'mi' ? v * MI : unit === 'yd' ? v * YD : unit === 'km' ? v * 1000 : v;
export const loadText = (kg, u) => `${toLoad(kg, u)} ${u.load}`;
export function timeText(s) {
  s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : m ? `${m} min${r ? ` ${r} s` : ''}` : `${r} s`;
}
const same = a => a.every(x => x === a[0]);
export function setsText(sets, u) {
  const l = (sets ?? []).filter(s => s.r || s.s || s.kg); if (!l.length) return '';
  const amount = l.map(s => s.r ? `${s.r}` : s.s ? `${s.s} s` : '–'), kgs = l.map(s => s.kg || 0), w = Math.max(...kgs) ? same(kgs) ? loadText(kgs[0], u) : `${toLoad(Math.min(...kgs), u)}–${loadText(Math.max(...kgs), u)}` : '';
  const what = same(amount) && amount[0] === '–' ? `${l.length} ${l.length === 1 ? 'set' : 'sets'}` : same(amount) ? (l.length > 1 ? `${l.length} × ${amount[0]}` : l[0].r ? `${amount[0]} reps` : amount[0]) : amount.join(', ');
  return w ? `${what} · ${w}` : what;
}
export const gearText = (gear, u) => (gear ?? []).map(g => g.kg ? `${gearName(g).toLowerCase()} ${loadText(g.kg, u)}` : gearName(g).toLowerCase()).join(', ');
export function paceText(e, m, u) {
  if (!e.m || !e.secs || !m) return '';
  if (m.short) return m.id === 'swim' ? `${clockText(e.secs / (e.m / (u.dist === 'mi' ? 91.44 : 100)))} per 100 ${u.dist === 'mi' ? 'yd' : 'm'}` : m.id === 'rower' ? `${clockText(e.secs / (e.m / 500))} per 500 m` : '';
  const per = u.dist === 'mi' ? MI : 1000;
  return m.by === 'bike' || m.id === 'mtb' || m.id === 'gymbike' ? `${(e.m / per / (e.secs / 3600)).toFixed(1)} ${u.dist === 'mi' ? 'mph' : 'km/h'}` : `${clockText(e.secs / (e.m / per))} per ${u.dist}`;
}
const clockText = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** One-line summary of an entry, such as "3 × 12 · 45 lb · weighted vest 20 lb". */
export function entryText(e, u, m = move(e.id)) {
  const unit = distUnit(m, u);
  return [setsText(e.sets, u), e.secs ? timeText(e.secs) : '', e.m ? `${toDist(e.m, unit).toLocaleString()} ${unit}` : '', e.cal ? `${e.cal} cal` : '', gearText(e.gear, u)].filter(Boolean).join(' · ');
}
/** A name for a workout from what's in it. */
export const autoName = items => !items.length ? 'Workout' : items.length === 1 ? items[0].name : items.length === 2 ? `${items[0].name} + ${items[1].name}` : `${items[0].name} + ${items.length - 1} more`;
