import { EXERCISE_MAP } from './exercises'

// Build a routine item, falling back to the exercise's defaults.
const it = (exerciseId, sets, repsOrSeconds, restSeconds) => {
  const e = EXERCISE_MAP[exerciseId]
  if (!e) throw new Error(`Unknown exercise: ${exerciseId}`)
  return {
    exerciseId,
    sets: sets ?? e.defaultSets,
    repsOrSeconds: repsOrSeconds ?? e.defaultRepsOrSeconds,
    restSeconds: restSeconds ?? e.defaultRestSeconds,
  }
}

const w = (id, title, category, subcategory, difficulty, description, exercises, extra = {}) => ({
  id, title, category, subcategory, difficulty, description, exercises, builtIn: true, ...extra,
})

export const BUILT_IN_WORKOUTS = [
  // ---------- Calisthenics ----------
  w('cal-push', 'Calisthenics Push Day', 'Calisthenics', 'Push/Pull/Legs', 'Intermediate',
    'Chest, shoulders and triceps using nothing but your bodyweight.',
    [it('push-up', 4, 15), it('pike-push-up'), it('diamond-push-up'), it('bench-dip', 3, 15), it('plank', 3, 45)]),
  w('cal-pull', 'Calisthenics Pull Day', 'Calisthenics', 'Push/Pull/Legs', 'Intermediate',
    'Back and biceps built on the pull-up bar.',
    [it('scap-pull'), it('pull-up'), it('chin-up'), it('negative-pull-up', 3, 4), it('hanging-knee-raise'), it('dead-hang', 2, 40)]),
  w('cal-legs', 'Calisthenics Leg Day', 'Calisthenics', 'Push/Pull/Legs', 'Intermediate',
    'Unilateral leg strength and explosive power, no weights needed.',
    [it('bodyweight-squat', 3, 25), it('bulgarian-split-squat'), it('walking-lunge'), it('jump-squat', 3, 12), it('glute-bridge', 3, 20)]),
  w('cal-core', 'Calisthenics Core Control', 'Calisthenics', 'Core', 'Beginner',
    'Anti-extension and anti-rotation work for a bulletproof midsection.',
    [it('dead-bug'), it('hollow-hold', 3, 25), it('side-plank'), it('glute-bridge'), it('plank', 3, 40)]),
  w('cal-pullup-dip', 'Pull-Up & Dip Progression', 'Calisthenics', 'Progressions', 'Advanced',
    'High-skill vertical pulling and dipping volume. Muscle-up ready.',
    [it('scap-pull', 2, 10), it('muscle-up'), it('pull-up', 4, 8), it('dip', 4, 12), it('archer-push-up'), it('l-sit')]),
  w('cal-zero-equip', 'Zero-Equipment Full Body', 'Calisthenics', 'Zero-Equipment', 'Beginner',
    'A complete beginner session you can do in a hotel room.',
    [it('incline-push-up'), it('bodyweight-squat'), it('glute-bridge'), it('bench-dip'), it('walking-lunge', 2, 16), it('plank', 3, 30)]),

  // ---------- Weight Training ----------
  w('wt-upper', 'Upper Body Strength', 'Weights', 'Upper/Lower', 'Intermediate',
    'Heavy pressing and rowing for upper body strength.',
    [it('bench-press'), it('barbell-row'), it('overhead-press'), it('lat-pulldown'), it('db-curl'), it('db-skullcrusher')]),
  w('wt-lower', 'Lower Body Strength', 'Weights', 'Upper/Lower', 'Intermediate',
    'Squat-focused lower day with posterior chain accessories.',
    [it('barbell-back-squat'), it('romanian-deadlift', 4, 8), it('leg-press'), it('db-walking-lunge'), it('glute-bridge', 3, 15), it('plank', 3, 45)]),
  w('wt-full-strength', 'Full Body Strength', 'Weights', 'Full Body', 'Advanced',
    'The big three plus a row. Low reps, long rests, heavy weight.',
    [it('deadlift'), it('barbell-back-squat', 3, 5), it('bench-press', 3, 5), it('barbell-row', 3, 6), it('overhead-press', 3, 5)]),
  w('wt-db-hypertrophy', 'Dumbbell Hypertrophy', 'Weights', 'Dumbbell', 'Intermediate',
    'Moderate weight, high volume, chasing the pump with just dumbbells.',
    [it('db-incline-press', 4, 12), it('db-row', 4, 12), it('db-shoulder-press', 3, 12), it('db-lateral-raise'), it('db-curl'), it('db-skullcrusher')]),
  w('wt-db-full', 'Dumbbell Full Body Starter', 'Weights', 'Dumbbell', 'Beginner',
    'A simple, effective full body session for anyone with a pair of dumbbells.',
    [it('goblet-squat'), it('db-bench-press'), it('db-row'), it('db-rdl'), it('db-shoulder-press'), it('farmer-carry', 2, 40)]),

  // ---------- Military & Tactical ----------
  w('mil-pt-test', 'PT Test Prep', 'Military', 'PT Test Prep', 'Intermediate',
    'Push-ups, sit-ups, pull-ups and sprints. Train the test events.',
    [it('hand-release-push-up', 4, 20), it('sit-up', 4, 30), it('pull-up', 3, 8), it('dead-hang', 2, 45), it('shuttle-run', 6, 30, 45)]),
  w('mil-grit', 'High-Rep Grit Circuit', 'Military', 'High-Rep Grit', 'Advanced',
    'Relentless bodyweight volume with short rests. Embrace the suck.',
    [it('eight-count-bodybuilder', 5, 12, 45), it('burpee', 5, 15, 45), it('flutter-kick', 4, 45, 20), it('jump-squat', 4, 20, 45), it('bear-crawl', 4, 40, 30)]),
  w('mil-endurance', 'Bodyweight Endurance', 'Military', 'Endurance', 'Beginner',
    'Build the work capacity to keep going when others stop.',
    [it('push-up', 4, 12, 45), it('step-up', 3, 20), it('mountain-climber', 3, 40), it('sit-up', 3, 20), it('jumping-jack', 3, 60)]),
  w('mil-ruck', 'Rucking & Stamina', 'Military', 'Rucking', 'Intermediate',
    'Loaded march intervals plus carries for real-world stamina.',
    [it('ruck-march', 4, 300, 60), it('farmer-carry', 3, 60), it('step-up', 3, 20), it('bear-crawl', 3, 30)]),

  // ---------- Cardio ----------
  w('card-hiit-sprint', 'HIIT Sprint Intervals', 'Cardio', 'HIIT', 'Intermediate',
    'All-out sprints with walk-back rests, plus fast footwork drills. Big engine, short session.',
    [it('high-knees', 2, 30, 15), it('sprint-interval', 8, 20, 40), it('lateral-shuffle', 3, 30, 20), it('fast-feet', 3, 20, 20), it('butt-kicks', 2, 30, 15)]),
  w('card-jump-rope', 'Jump Rope & Conditioning', 'Cardio', 'Jump Rope', 'Intermediate',
    'Rope rounds broken up with bodyweight conditioning. Bring a jump rope.',
    [it('jump-rope', 3, 60, 30), it('squat-thrust', 3, 10, 30), it('jump-rope-alt-foot', 3, 45, 30), it('mountain-climber', 3, 30, 20), it('jump-rope', 2, 90, 45)]),
  w('card-low-impact', 'Low-Impact Endurance', 'Cardio', 'Low Impact', 'Beginner',
    'No jumping, easy on the joints, still gets your heart rate up. Great for beginners and active recovery.',
    [it('march-in-place', 3, 60, 15), it('step-jack', 3, 45, 15), it('standing-knee-drive', 2, 40, 15), it('shadow-boxing', 3, 60, 20), it('step-up', 3, 20, 30), it('march-in-place', 1, 90, 0)]),
  w('card-bw-burn', 'Bodyweight Cardio Burn', 'Cardio', 'Bodyweight', 'Intermediate',
    'A sweaty no-equipment circuit that keeps you moving the whole time.',
    [it('jumping-jack', 3, 45, 15), it('burpee', 3, 10, 30), it('power-skip', 3, 30, 20), it('mountain-climber', 3, 40, 20), it('shadow-boxing', 2, 60, 20), it('tuck-jump', 2, 8, 45)]),
  w('card-engine', 'Advanced Engine Builder', 'Cardio', 'HIIT', 'Advanced',
    'Double unders, tuck jumps and sprints with short rests. For when you want to empty the tank.',
    [it('jump-rope', 2, 60, 20), it('jump-rope-double-under', 4, 20, 40), it('tuck-jump', 4, 10, 40), it('stair-sprint', 4, 30, 30), it('sprint-interval', 6, 20, 30)]),

  // ---------- Other Useful Workouts ----------
  w('oth-hiit', 'HIIT Fat Burn', 'Other', 'HIIT', 'Intermediate',
    'Short, sharp intervals to spike your heart rate and torch calories.',
    [it('jumping-jack', 3, 40, 15), it('high-knees', 3, 30, 15), it('burpee', 3, 10, 30), it('skater-jump', 3, 30, 20), it('mountain-climber', 3, 30, 20)]),
  w('oth-core', 'Core & Abs', 'Other', 'Core', 'Beginner',
    'A focused ab session hitting every angle of the core.',
    [it('dead-bug'), it('russian-twist'), it('plank', 3, 45), it('side-plank'), it('v-up', 3, 10), it('flutter-kick', 3, 30)]),
  w('oth-mobility', 'Mobility & Joint Health', 'Other', 'Mobility', 'Beginner',
    'Controlled joint rotations and deep holds to keep you moving well.',
    [it('cars-shoulder'), it('cat-cow', 2, 45), it('ankle-rocks'), it('deep-squat-hold'), it('worlds-greatest-stretch', 2, 60), it('pigeon-pose', 1, 60)]),
  w('oth-express', '15-Min Express', 'Other', 'Express', 'Beginner',
    'Short on time? A full-body hit in about 15 minutes.',
    [it('push-up', 2, 12, 30), it('bodyweight-squat', 2, 20, 30), it('mountain-climber', 2, 30, 20), it('glute-bridge', 2, 15, 20), it('plank', 2, 30, 20)]),

  // ---------- Warmups ----------
  w('wu-upper', 'Dynamic Upper Body Warmup', 'Warmup', 'Dynamic Warmup', 'Beginner',
    'Prime shoulders, chest and back before pressing or pulling.',
    [it('jog-in-place', 1, 60), it('arm-circles', 1, 40), it('band-pull-apart', 1, 40), it('cat-cow', 1, 40), it('inchworm', 1, 6), it('cars-shoulder', 1, 5, 0)]),
  w('wu-lower', 'Dynamic Lower Body Warmup', 'Warmup', 'Dynamic Warmup', 'Beginner',
    'Open the hips and wake up the legs before squats, runs or rucks.',
    [it('jog-in-place', 1, 60), it('leg-swings', 1, 60), it('hip-circles', 1, 40), it('bodyweight-good-morning', 1, 12), it('bodyweight-squat', 1, 15, 0), it('ankle-rocks', 1, 10, 0)]),
  w('wu-full', 'Dynamic Full Body Warmup', 'Warmup', 'Dynamic Warmup', 'Beginner',
    'A general warmup that prepares every joint for training.',
    [it('jumping-jack', 1, 60, 0), it('arm-circles'), it('leg-swings'), it('hip-circles'), it('worlds-greatest-stretch'), it('inchworm')]),
  w('wu-quick10', 'Quick 10-Min Warmup', 'Warmup', 'Dynamic Warmup', 'Beginner',
    'A thorough 10-minute warmup for any session.',
    [it('jog-in-place', 1, 90), it('jumping-jack', 1, 60, 0), it('arm-circles', 1, 45), it('leg-swings', 1, 60), it('hip-circles', 1, 45), it('cat-cow', 1, 45), it('worlds-greatest-stretch', 1, 90), it('inchworm', 1, 8), it('bodyweight-squat', 1, 15, 0), it('high-knees', 1, 30, 0)]),
  w('wu-5min', '5-Minute Dynamic Warmup', 'Warmup', 'Dynamic Warmup', 'Beginner',
    'A quick primer you can attach to the start of any workout.',
    [it('jumping-jack', 1, 45, 0), it('arm-circles', 1, 30), it('leg-swings', 1, 40), it('hip-circles', 1, 30), it('worlds-greatest-stretch', 1, 60), it('inchworm', 1, 5)], { attachable: 'warmup' }),

  // ---------- Band tension warmups ----------
  w('wu-band-upper', 'Upper Body Band Activation', 'Warmup', 'Band Tension', 'Beginner',
    'Wake up the shoulders, rotator cuff and upper back with a light resistance band before pressing or pulling.',
    [it('arm-circles', 1, 30), it('band-pull-apart-real', 2, 15), it('band-dislocate', 1, 10), it('band-face-pull', 1, 15), it('band-external-rotation', 1, 12), it('band-row', 1, 15)],
    { style: 'band', focus: 'upper' }),
  w('wu-band-lower', 'Lower Body Band Activation', 'Warmup', 'Band Tension', 'Beginner',
    'Turn on the glutes and hips with a mini band before squats, deadlifts, runs or rucks.',
    [it('leg-swings', 1, 40), it('band-glute-bridge', 2, 15), it('band-lateral-walk', 1, 40), it('band-monster-walk', 1, 40), it('band-clamshell', 1, 15), it('band-squat', 1, 12)],
    { style: 'band', focus: 'lower' }),
  w('wu-band-full', 'Full Body Band Prep', 'Warmup', 'Band Tension', 'Beginner',
    'A head-to-toe band warmup that preps shoulders, hips and legs in one go.',
    [it('jumping-jack', 1, 45, 0), it('band-pull-apart-real', 1, 15), it('band-dislocate', 1, 10), it('band-glute-bridge', 1, 15), it('band-lateral-walk', 1, 40), it('band-good-morning', 1, 12), it('band-overhead-press', 1, 12)],
    { style: 'band', focus: 'full' }),

  // ---------- Stretches ----------
  w('st-post-full', 'Full Body Stretch', 'Stretch', 'Post-Workout', 'Beginner',
    'A head-to-toe static stretch routine for recovery days or after training.',
    [it('childs-pose'), it('cat-cow', 1, 40), it('hamstring-stretch'), it('quad-stretch'), it('hip-flexor-stretch'), it('figure-four'), it('doorway-chest-stretch'), it('cross-body-shoulder'), it('triceps-stretch'), it('calf-stretch')]),
  w('st-hips', 'Tight Hips Relief', 'Stretch', 'Mobility', 'Beginner',
    'Undo hours of sitting. Deep hip openers held long.',
    [it('hip-flexor-stretch', 1, 90), it('pigeon-pose', 1, 90), it('butterfly-stretch', 1, 60), it('figure-four', 1, 60), it('deep-squat-hold', 1, 60, 0)]),
  w('st-back', 'Lower Back Relief', 'Stretch', 'Mobility', 'Beginner',
    'Gentle decompression and rotation for a stiff or tight back.',
    [it('cat-cow', 1, 60), it('childs-pose', 1, 60), it('knees-to-chest', 1, 60), it('seated-spinal-twist', 1, 60), it('cobra-stretch', 1, 30), it('figure-four', 1, 60)]),
  w('st-upper', 'Upper Body Stretch', 'Stretch', 'Post-Workout', 'Beginner',
    'Release chest, shoulders and arms after pushing or pulling.',
    [it('doorway-chest-stretch', 1, 60), it('cross-body-shoulder', 1, 45), it('triceps-stretch', 1, 45), it('childs-pose', 1, 45), it('cobra-stretch', 1, 30)]),
  w('st-5min', '5-Minute Cooldown Stretch', 'Stretch', 'Post-Workout', 'Beginner',
    'A quick cooldown you can attach to the end of any workout.',
    [it('hamstring-stretch', 1, 40), it('quad-stretch', 1, 40), it('hip-flexor-stretch', 1, 40), it('doorway-chest-stretch', 1, 40), it('childs-pose', 1, 45), it('cross-body-shoulder', 1, 30)], { attachable: 'cooldown' }),

  // ---------- Yoga ----------
  w('yoga-post', 'Post-Workout Yoga Flow', 'Stretch', 'Yoga', 'Beginner',
    'A calm flow of classic poses to cool down and lengthen everything you just trained.',
    [it('yoga-childs-pose', 1, 45), it('yoga-cat-cow', 1, 45), it('downward-dog', 1, 45), it('low-lunge', 1, 60), it('yoga-pigeon', 1, 60), it('yoga-cobra', 1, 30), it('supine-twist', 1, 60)],
    { style: 'yoga', focus: 'full' }),
  w('yoga-upper', 'Upper Body Yoga Release', 'Stretch', 'Yoga', 'Beginner',
    'Open the chest, shoulders and upper back after pushing and pulling.',
    [it('puppy-pose', 1, 45), it('thread-the-needle', 1, 60), it('yoga-cat-cow', 1, 45), it('upward-dog', 1, 30), it('downward-dog', 1, 45), it('yoga-childs-pose', 1, 45)],
    { style: 'yoga', focus: 'upper' }),
  w('yoga-morning', 'Morning Yoga Mobility', 'Stretch', 'Yoga', 'Beginner',
    'Gentle movement to shake off stiffness. Perfect for rest days or first thing in the morning.',
    [it('yoga-cat-cow', 1, 60), it('downward-dog', 1, 45), it('standing-forward-fold', 1, 45), it('low-lunge', 1, 60), it('warrior-two', 1, 60), it('triangle-pose', 1, 60), it('upward-dog', 1, 30)],
    { style: 'yoga', focus: 'full' }),
  w('yoga-hips', 'Deep Hip & Back Yoga Release', 'Stretch', 'Yoga', 'Intermediate',
    'Long holds that melt tight hips, glutes and a cranky lower back.',
    [it('yoga-childs-pose', 1, 60), it('lizard-lunge', 1, 90), it('yoga-pigeon', 1, 120), it('happy-baby', 1, 60), it('sphinx-pose', 1, 45), it('supine-twist', 1, 90)],
    { style: 'yoga', focus: 'lower' }),
]

export const WARMUP_5_ID = 'wu-5min'
export const COOLDOWN_5_ID = 'st-5min'
export const QUICK_WARMUP_ID = 'wu-quick10'
export const FULL_STRETCH_ID = 'st-post-full'
