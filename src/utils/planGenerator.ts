import { FitnessTier, Phase, Workout, WorkoutDetail, WorkoutType } from '../types';
import { FITNESS_TIERS } from '../constants/hyrox';

// ─── Phase Boundaries ─────────────────────────────────────────────────────────

const PHASES: { phase: Phase; weeks: [number, number] }[] = [
  { phase: 'running_base', weeks: [1, 6] },
  { phase: 'build', weeks: [7, 12] },
  { phase: 'hyrox_specific', weeks: [13, 18] },
  { phase: 'taper', weeks: [19, 20] },
];

function getPhase(weekNumber: number): Phase {
  for (const p of PHASES) {
    if (weekNumber >= p.weeks[0] && weekNumber <= p.weeks[1]) return p.phase;
  }
  return 'taper';
}

// ─── Volume Scaling ───────────────────────────────────────────────────────────

function volumeMultiplier(weekNumber: number): number {
  const progression: Record<number, number> = {
    1: 0.55, 2: 0.65, 3: 0.75, 4: 0.60, // Week 4 = deload
    5: 0.80, 6: 0.85, 7: 0.80, 8: 0.85,
    9: 0.90, 10: 0.70, 11: 0.92, 12: 0.95, // Week 10 = deload
    13: 0.90, 14: 0.95, 15: 1.00, 16: 0.75, // Week 16 = deload
    17: 1.00, 18: 0.95, 19: 0.65, 20: 0.40, // Taper
  };
  return progression[weekNumber] ?? 1.0;
}

// ─── Run Workouts ─────────────────────────────────────────────────────────────

function buildEasyRun(tier: FitnessTier, weekNumber: number): { km: number; durationMin: number; details: WorkoutDetail[] } {
  const tierData = FITNESS_TIERS[tier];
  const baseKm = tierData.weeklyRunKm.start + ((tierData.weeklyRunKm.peak - tierData.weeklyRunKm.start) * (weekNumber / 18));
  const km = Math.round((baseKm * 0.3) * volumeMultiplier(weekNumber) * 10) / 10;
  const durationMin = Math.round(km * tierData.easyPaceMinPerKm);
  return {
    km,
    durationMin,
    details: [
      { name: 'Warm-up walk', duration: '3 min' },
      { name: `Easy run at conversational pace`, distance: `${km}km`, notes: `Target pace: ${tierData.easyPaceMinPerKm.toFixed(1)} min/km` },
      { name: 'Cool-down walk', duration: '3 min' },
      { name: 'Stretch', duration: '5 min', notes: 'Calves, quads, hip flexors' },
    ],
  };
}

function buildTempoRun(tier: FitnessTier, weekNumber: number): { km: number; durationMin: number; details: WorkoutDetail[] } {
  const tierData = FITNESS_TIERS[tier];
  const km = Math.round((2 + weekNumber * 0.15) * volumeMultiplier(weekNumber) * 10) / 10;
  const durationMin = Math.round(km * tierData.tempoPaceMinPerKm + 20);
  return {
    km,
    durationMin,
    details: [
      { name: 'Warm-up easy jog', duration: '10 min' },
      { name: 'Tempo effort', distance: `${km}km`, notes: `Comfortably hard — ${tierData.tempoPaceMinPerKm.toFixed(1)} min/km, 75-85% max HR` },
      { name: 'Cool-down easy jog', duration: '10 min' },
    ],
  };
}

function buildLongRun(tier: FitnessTier, weekNumber: number): { km: number; durationMin: number; details: WorkoutDetail[] } {
  const tierData = FITNESS_TIERS[tier];
  const baseKm = tierData.weeklyRunKm.start + ((tierData.weeklyRunKm.peak - tierData.weeklyRunKm.start) * (weekNumber / 18));
  const km = Math.round((baseKm * 0.45) * volumeMultiplier(weekNumber) * 10) / 10;
  const durationMin = Math.round(km * (tierData.easyPaceMinPerKm + 0.5));
  return {
    km,
    durationMin,
    details: [
      { name: 'Long easy run', distance: `${km}km`, notes: 'Conversational pace — you should be able to speak full sentences' },
      { name: 'Hyrox pace segment (last 1km)', notes: 'Pick up pace to your target race-day running pace' },
      { name: 'Post-run stretch & refuel', duration: '10 min' },
    ],
  };
}

function buildIntervals(tier: FitnessTier, weekNumber: number): { km: number; durationMin: number; details: WorkoutDetail[] } {
  const tierData = FITNESS_TIERS[tier];
  const sets = tier <= 2 ? 4 : 6;
  const intervalDist = tier <= 2 ? '400m' : '800m';
  const restTime = tier <= 2 ? '90 sec' : '60 sec';
  return {
    km: sets * (tier <= 2 ? 0.4 : 0.8),
    durationMin: 40,
    details: [
      { name: 'Warm-up easy jog', duration: '10 min' },
      { name: `${intervalDist} intervals`, sets, reps: 1, rest: restTime, notes: `Run hard — aim for ${(tierData.tempoPaceMinPerKm - 0.5).toFixed(1)} min/km per rep` },
      { name: 'Cool-down jog', duration: '10 min' },
    ],
  };
}

// ─── Station Workouts ─────────────────────────────────────────────────────────

function buildStationCircuit(tier: FitnessTier, weekNumber: number, phase: Phase): { durationMin: number; details: WorkoutDetail[] } {
  const isEarlyBuild = weekNumber <= 9;
  const scaleFactor = tier <= 2 ? 0.6 : tier === 3 ? 0.8 : 1.0;

  const earlyStations: WorkoutDetail[] = [
    { name: 'SkiErg warm-up', distance: `${Math.round(500 * scaleFactor)}m`, notes: 'Moderate pace, focus on form' },
    { name: 'Rowing', distance: `${Math.round(500 * scaleFactor)}m`, notes: 'Legs-body-arms sequence' },
    { name: 'Burpee Broad Jumps', distance: `${Math.round(40 * scaleFactor)}m`, notes: 'Full chest-to-floor, maximum jump distance' },
    { name: 'Wall Balls', reps: Math.round(40 * scaleFactor), notes: '6kg (M) / 4kg (W), full squat depth' },
    { name: '1km run', distance: '1km', notes: 'Race pace — simulate the transition' },
  ];

  const fullStations: WorkoutDetail[] = [
    { name: 'SkiErg', distance: `${Math.round(800 * scaleFactor)}m` },
    { name: '1km run', distance: '1km' },
    { name: 'Sled Push (build up weight)', distance: '25m', notes: '+60kg (M) / +40kg (W) — build to race weight over weeks' },
    { name: '1km run', distance: '1km' },
    { name: 'Sled Pull', distance: '25m' },
    { name: '1km run', distance: '1km' },
    { name: 'Burpee Broad Jumps', distance: `${Math.round(60 * scaleFactor)}m` },
    { name: '1km run', distance: '1km' },
    { name: 'Rowing', distance: `${Math.round(800 * scaleFactor)}m` },
    { name: '1km run', distance: '1km' },
    { name: 'Farmers Carry', distance: `${Math.round(150 * scaleFactor)}m` },
    { name: '1km run', distance: '1km' },
    { name: 'Sandbag Lunges', distance: `${Math.round(80 * scaleFactor)}m` },
    { name: '1km run', distance: '1km' },
    { name: 'Wall Balls', reps: Math.round(80 * scaleFactor) },
  ];

  return {
    durationMin: isEarlyBuild ? 45 : 75,
    details: isEarlyBuild ? earlyStations : fullStations,
  };
}

function buildPartnerSession(tier: FitnessTier, weekNumber: number): { durationMin: number; details: WorkoutDetail[] } {
  return {
    durationMin: 60,
    details: [
      { name: '2km partner run', distance: '2km', notes: 'Run together at easy pace, discuss strategy' },
      { name: 'Alternating Wall Balls', reps: 60, notes: 'One works, one rests — practice your split strategy' },
      { name: 'Partner SkiErg relay', distance: '500m each', notes: 'Switch every 100m' },
      { name: 'Synced Burpee Broad Jumps', distance: '40m', notes: 'Stay together, match pace' },
      { name: '2km cool-down run', distance: '2km', notes: 'Easy pace, discuss what worked' },
    ],
  };
}

function buildRaceSimulation(tier: FitnessTier, weekNumber: number): { durationMin: number; details: WorkoutDetail[] } {
  const scaleFactor = weekNumber >= 17 ? 1.0 : 0.75;
  return {
    durationMin: Math.round(FITNESS_TIERS[tier].targetFinishMin * scaleFactor),
    details: [
      { name: '1km run', distance: '1km', notes: 'Race pace from the gun' },
      { name: 'SkiErg', distance: '1000m', notes: 'Split with partner' },
      { name: '1km run', distance: '1km' },
      { name: 'Sled Push', distance: '50m', notes: 'Race weight' },
      { name: '1km run', distance: '1km' },
      { name: 'Sled Pull', distance: '50m' },
      { name: '1km run', distance: '1km' },
      { name: 'Burpee Broad Jumps', distance: '80m', notes: 'Split with partner' },
      { name: '1km run', distance: '1km' },
      { name: 'Rowing', distance: '1000m', notes: 'Split with partner' },
      { name: '1km run', distance: '1km' },
      { name: 'Farmers Carry', distance: '200m', notes: 'One at a time or switch midway' },
      { name: '1km run', distance: '1km' },
      { name: 'Sandbag Lunges', distance: '100m', notes: 'Split with partner' },
      { name: '1km run', distance: '1km' },
      { name: 'Wall Balls', reps: 100, notes: 'Split however — plan your breaks now' },
    ],
  };
}

// ─── Hyrox Minis ─────────────────────────────────────────────────────────────
// Three rotating mini workouts hit all key Hyrox movements in ~30-45 min.
// Variant is derived from (weekNumber + dayOfWeek) % 3 so A/B/C rotate across
// both weeks and days, preventing the same mini back-to-back.

function buildHyroxMiniA(): { durationMin: number; details: WorkoutDetail[] } {
  return {
    durationMin: 45,
    details: [
      { name: '4 Rounds — Rest 1 min between rounds', notes: 'Complete all 5 movements as a circuit, then rest 1 minute' },
      { name: 'SkiErg', distance: '400m', notes: 'Steady pull, full arm extension overhead' },
      { name: 'Row', distance: '500m', notes: 'Legs-body-arms sequence, target 2:05/500m' },
      { name: 'Burpee Broad Jumps', distance: '50m', notes: 'Full chest-to-floor, jump as far as possible each rep' },
      { name: 'Wall Balls', reps: 20, notes: '6kg (M) / 4kg (W) — full squat depth, hit the target' },
      { name: 'Run', distance: '500m', notes: 'Race pace — link the stations like race day' },
    ],
  };
}

function buildHyroxMiniB(): { durationMin: number; details: WorkoutDetail[] } {
  return {
    durationMin: 35,
    details: [
      { name: '3 Rounds — Rest 2 min between rounds', notes: 'Shorter distances, push the pace — quality over quantity' },
      { name: 'SkiErg', distance: '300m', notes: 'Aggressive pace — faster than race pace' },
      { name: 'Row', distance: '300m', notes: 'Strong drive, target sub-2:00/500m pace' },
      { name: 'Burpee Broad Jumps', distance: '30m', notes: 'Explosive jumps, maintain chest-to-floor standard' },
      { name: 'Wall Balls', reps: 12, notes: '6kg (M) / 4kg (W) — unbroken if possible' },
      { name: 'Run', distance: '400m', notes: 'Hard effort — this is a speed developer' },
    ],
  };
}

function buildHyroxMiniC(): { durationMin: number; details: WorkoutDetail[] } {
  return {
    durationMin: 40,
    details: [
      { name: '3 Rounds — Rest as needed between rounds', notes: 'Run-focused mini — simulates the run→station→run pattern' },
      { name: 'Run', distance: '1km', notes: 'Race pace — lead into the stations fresh' },
      { name: 'Wall Balls', reps: 25, notes: '6kg (M) / 4kg (W) — break into sets of 10+8+7 if needed' },
      { name: 'Row', distance: '500m', notes: 'Steady effort after the run — don\'t blow up here' },
      { name: 'Sandbag Lunges / Walking Lunges', distance: '20m', notes: '20kg (M) / 10kg (W) or bodyweight — knee to floor each rep' },
      { name: 'Burpees', reps: 15, notes: 'Full chest-to-floor, jump and clap overhead — keep moving' },
    ],
  };
}

function buildHyroxMini(weekNumber: number, dayOfWeek: number): { durationMin: number; details: WorkoutDetail[]; variant: 'A' | 'B' | 'C' } {
  const v = (weekNumber + dayOfWeek) % 3;
  if (v === 0) return { ...buildHyroxMiniA(), variant: 'A' };
  if (v === 1) return { ...buildHyroxMiniB(), variant: 'B' };
  return { ...buildHyroxMiniC(), variant: 'C' };
}

// ─── Weekly Schedule Templates ────────────────────────────────────────────────
// dayOfWeek: 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
// Hyrox Minis appear 2x/week minimum across all phases.

type DayPlan = { day: number; type: WorkoutType };

function getWeekTemplate(phase: Phase, tier: FitnessTier, weekNumber: number): DayPlan[] {
  const isDeloadWeek = [4, 10, 16].includes(weekNumber);

  switch (phase) {
    case 'running_base':
      // Minis replace active_recovery — builds station exposure from week 1
      if (tier <= 2) {
        return [
          { day: 0, type: 'rest' },
          { day: 1, type: 'easy_run' },
          { day: 2, type: 'hyrox_mini' },
          { day: 3, type: isDeloadWeek ? 'easy_run' : 'tempo_run' },
          { day: 4, type: 'rest' },
          { day: 5, type: 'easy_run' },
          { day: 6, type: 'hyrox_mini' },
        ];
      }
      return [
        { day: 0, type: 'long_run' },
        { day: 1, type: 'easy_run' },
        { day: 2, type: 'hyrox_mini' },
        { day: 3, type: isDeloadWeek ? 'easy_run' : 'tempo_run' },
        { day: 4, type: 'rest' },
        { day: 5, type: isDeloadWeek ? 'easy_run' : 'intervals' },
        { day: 6, type: 'hyrox_mini' },
      ];

    case 'build':
      // Tue becomes mini (intro), Fri keeps full station circuit, Sat mini
      if (tier <= 2) {
        return [
          { day: 0, type: 'long_run' },
          { day: 1, type: 'easy_run' },
          { day: 2, type: 'hyrox_mini' },
          { day: 3, type: 'rest' },
          { day: 4, type: isDeloadWeek ? 'easy_run' : 'tempo_run' },
          { day: 5, type: 'station_circuit' },
          { day: 6, type: 'hyrox_mini' },
        ];
      }
      return [
        { day: 0, type: 'long_run' },
        { day: 1, type: 'easy_run' },
        { day: 2, type: 'hyrox_mini' },
        { day: 3, type: isDeloadWeek ? 'easy_run' : 'intervals' },
        { day: 4, type: 'partner_session' },
        { day: 5, type: 'station_circuit' },
        { day: 6, type: 'hyrox_mini' },
      ];

    case 'hyrox_specific':
      // Peak phase: full circuit + partner session + race sim + 2 minis
      return [
        { day: 0, type: isDeloadWeek ? 'easy_run' : 'full_simulation' },
        { day: 1, type: 'easy_run' },
        { day: 2, type: 'hyrox_mini' },
        { day: 3, type: isDeloadWeek ? 'active_recovery' : 'intervals' },
        { day: 4, type: 'partner_session' },
        { day: 5, type: 'station_circuit' },
        { day: 6, type: 'hyrox_mini' },
      ];

    case 'taper':
      return [
        { day: 0, type: weekNumber === 20 ? 'rest' : 'easy_run' },
        { day: 1, type: 'easy_run' },
        { day: 2, type: weekNumber === 20 ? 'rest' : 'station_circuit' },
        { day: 3, type: 'active_recovery' },
        { day: 4, type: weekNumber === 20 ? 'rest' : 'easy_run' },
        { day: 5, type: weekNumber === 20 ? 'rest' : 'active_recovery' },
        { day: 6, type: 'rest' },
      ];
  }
}

// ─── Workout Builder ──────────────────────────────────────────────────────────

function buildWorkout(
  type: WorkoutType,
  tier: FitnessTier,
  weekNumber: number,
  phase: Phase,
  dayOfWeek: number,
  scheduledDate: string,
  userId: string,
  planId: string,
): Workout {
  let title = '';
  let description = '';
  let durationMin = 30;
  let distanceKm: number | undefined;
  let details: WorkoutDetail[] = [];
  let isPartnerSession = false;

  switch (type) {
    case 'easy_run': {
      const r = buildEasyRun(tier, weekNumber);
      title = 'Easy Run';
      description = 'Conversational pace — build your aerobic base. If you can\'t speak in full sentences, slow down.';
      durationMin = r.durationMin;
      distanceKm = r.km;
      details = r.details;
      break;
    }
    case 'tempo_run': {
      const r = buildTempoRun(tier, weekNumber);
      title = 'Tempo Run';
      description = 'Comfortably hard effort — this builds your lactate threshold, key for sustaining Hyrox race pace.';
      durationMin = r.durationMin;
      distanceKm = r.km;
      details = r.details;
      break;
    }
    case 'long_run': {
      const r = buildLongRun(tier, weekNumber);
      title = 'Long Run';
      description = 'Your weekly long run builds the endurance base that carries you through 8km on race day. Keep it easy.';
      durationMin = r.durationMin;
      distanceKm = r.km;
      details = r.details;
      break;
    }
    case 'intervals': {
      const r = buildIntervals(tier, weekNumber);
      title = 'Speed Intervals';
      description = 'Short hard efforts with recovery. Builds speed and teaches your body to recover quickly between efforts — exactly what Hyrox demands.';
      durationMin = r.durationMin;
      distanceKm = r.km;
      details = r.details;
      break;
    }
    case 'station_circuit': {
      const s = buildStationCircuit(tier, weekNumber, phase);
      title = phase === 'build' ? 'Station Introduction' : 'Hyrox Circuit';
      description = phase === 'build'
        ? 'Learn the stations. Focus on form before speed — bad technique is slow AND risky.'
        : 'Full Hyrox circuit training. Push hard, track your times, beat them next session.';
      durationMin = s.durationMin;
      details = s.details;
      break;
    }
    case 'partner_session': {
      const p = buildPartnerSession(tier, weekNumber);
      title = 'Doubles Partner Session';
      description = 'Train with your race partner. Develop your split strategy, communication, and synchronization.';
      durationMin = p.durationMin;
      details = p.details;
      isPartnerSession = true;
      break;
    }
    case 'full_simulation': {
      const s = buildRaceSimulation(tier, weekNumber);
      title = 'Race Simulation';
      description = 'Full Hyrox race simulation. Dress rehearsal — practice your pacing, nutrition timing, and partner transitions.';
      durationMin = s.durationMin;
      details = s.details;
      isPartnerSession = true;
      break;
    }
    case 'hyrox_mini': {
      const m = buildHyroxMini(weekNumber, dayOfWeek);
      title = `Hyrox Mini ${m.variant}`;
      description = m.variant === 'A'
        ? '4-round circuit hitting Ski, Row, Burpee Broad Jumps, Wall Balls, and a 500m run. Short rest — keep the intensity.'
        : m.variant === 'B'
        ? '3-round speed circuit. Shorter distances, harder effort. Builds the explosive output you need between Hyrox stations.'
        : '3-round run-focused mini. 1km run into station work — exactly how race day feels. Build the run-to-station tolerance.';
      durationMin = m.durationMin;
      details = m.details;
      break;
    }
    case 'active_recovery': {
      title = 'Active Recovery';
      description = 'Easy movement to flush out soreness. Do not push — recovery is where adaptation happens.';
      durationMin = 30;
      details = [
        { name: '20-30 min walk or very easy jog', notes: 'Heart rate below 130bpm' },
        { name: 'Foam rolling', duration: '10 min', notes: 'Calves, quads, IT band, upper back' },
        { name: 'Mobility work', duration: '10 min', notes: 'Hip flexors, thoracic rotation, shoulder circles' },
      ];
      break;
    }
    case 'rest': {
      title = 'Rest Day';
      description = 'Full rest. Sleep 7-9 hours. This is not optional — rest is where your body gets stronger.';
      durationMin = 0;
      details = [
        { name: 'Sleep 7-9 hours', notes: 'Your #1 recovery tool' },
        { name: 'Stay hydrated', notes: 'Minimum 2.5L water' },
        { name: 'Light walk if restless', notes: 'Keep it under 20 min, easy pace' },
      ];
      break;
    }
  }

  return {
    id: `${planId}-w${weekNumber}-d${dayOfWeek}`,
    planId,
    userId,
    weekNumber,
    dayOfWeek,
    scheduledDate,
    phase,
    workoutType: type,
    title,
    description,
    durationMinutes: durationMin,
    distanceKm,
    details,
    isPartnerSession,
    completed: false,
  };
}

// ─── Main Generator ───────────────────────────────────────────────────────────

export function generatePlan(
  userId: string,
  planId: string,
  fitnessTier: FitnessTier,
  startDate: Date,
  totalWeeks: number = 20,
): Workout[] {
  const workouts: Workout[] = [];

  for (let week = 1; week <= totalWeeks; week++) {
    const phase = getPhase(week);
    const template = getWeekTemplate(phase, fitnessTier, week);

    for (const { day, type } of template) {
      const weekStartOffset = (week - 1) * 7;
      const dayOffset = weekStartOffset + day;
      const workoutDate = new Date(startDate);
      workoutDate.setDate(workoutDate.getDate() + dayOffset);
      const scheduledDate = workoutDate.toISOString().split('T')[0];

      const workout = buildWorkout(type, fitnessTier, week, phase, day, scheduledDate, userId, planId);
      workouts.push(workout);
    }
  }

  return workouts;
}

// ─── Helper: Fitness Tier from 5K time ───────────────────────────────────────

export function tierFromFiveK(seconds: number): FitnessTier {
  if (seconds > 35 * 60) return 1;
  if (seconds > 28 * 60) return 2;
  if (seconds > 22 * 60) return 3;
  return 4;
}

export function tierFromSelfAssessment(level: string): FitnessTier {
  const map: Record<string, FitnessTier> = {
    beginner: 1,
    moderate: 2,
    athletic: 3,
    competitive: 4,
  };
  return map[level] ?? 2;
}
