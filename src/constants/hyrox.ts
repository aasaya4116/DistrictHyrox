import { Sex } from '../types';

// ─── Race Standards ───────────────────────────────────────────────────────────

export const HYROX_STATIONS = [
  {
    order: 1,
    name: 'SkiErg',
    distance: '1000m',
    weight: null,
    notes: 'Pull handles down to hips, full extension overhead',
    introduced: 7, // week number when this station is introduced in training
  },
  {
    order: 2,
    name: 'Sled Push',
    distance: '50m',
    weightMale: '+102kg (Open)',
    weightFemale: '+72kg (Open)',
    notes: 'Low hips, drive through legs, short quick steps',
    introduced: 9,
  },
  {
    order: 3,
    name: 'Sled Pull',
    distance: '50m',
    weightMale: '+78kg (Open)',
    weightFemale: '+56kg (Open)',
    notes: 'Rope hand-over-hand, brace core, walk backwards',
    introduced: 9,
  },
  {
    order: 4,
    name: 'Burpee Broad Jumps',
    distance: '80m',
    weight: null,
    notes: 'Full chest-to-floor burpee, jump forward as far as possible',
    introduced: 7,
  },
  {
    order: 5,
    name: 'Rowing',
    distance: '1000m',
    weight: null,
    notes: 'Legs-body-arms drive sequence, target 2:00-2:10/500m pace for Open',
    introduced: 7,
  },
  {
    order: 6,
    name: 'Farmers Carry',
    distance: '200m',
    weightMale: '2x24kg (Open)',
    weightFemale: '2x16kg (Open)',
    notes: 'Tall posture, shoulders back, controlled pace',
    introduced: 11,
  },
  {
    order: 7,
    name: 'Sandbag Lunges',
    distance: '100m',
    weightMale: '20kg (Open)',
    weightFemale: '10kg (Open)',
    notes: 'Bag on shoulder or hugged to chest, knee to floor each rep',
    introduced: 11,
  },
  {
    order: 8,
    name: 'Wall Balls',
    reps: 100,
    weightMale: '6kg (Open)',
    weightFemale: '4kg (Open)',
    notes: 'Full squat below parallel, hit target above 9ft mark, unbroken sets early',
    introduced: 8,
  },
];

// ─── Doubles Format ───────────────────────────────────────────────────────────

export const DOUBLES_FORMAT = {
  running: 'Both athletes run each 1km segment together — 8 x 1km = 8km total (same as individual)',
  stations: 'Split all station work however you choose — alternate reps, split distance, one works while one rests',
  strategy: 'Common split: stronger athlete takes more of the sled work, faster athlete leads the running pace',
};

// ─── Fitness Tier Benchmarks ──────────────────────────────────────────────────

export const FITNESS_TIERS = {
  1: {
    label: 'Active Beginner',
    description: 'Exercise regularly but not running-focused',
    fiveKSeconds: 35 * 60, // > 35 min 5K
    easyPaceMinPerKm: 8.5,
    tempoPaceMinPerKm: 7.5,
    weeklyRunKm: { start: 8, peak: 25 },
    targetFinishMin: 85, // Doubles finish time target (minutes)
  },
  2: {
    label: 'Moderately Active',
    description: 'Occasional runner, solid fitness base',
    fiveKSeconds: 30 * 60, // ~30 min 5K
    easyPaceMinPerKm: 7.0,
    tempoPaceMinPerKm: 6.0,
    weeklyRunKm: { start: 15, peak: 35 },
    targetFinishMin: 70,
  },
  3: {
    label: 'Athletic',
    description: 'Regular runner with solid aerobic base',
    fiveKSeconds: 25 * 60, // ~25 min 5K
    easyPaceMinPerKm: 6.0,
    tempoPaceMinPerKm: 5.0,
    weeklyRunKm: { start: 20, peak: 45 },
    targetFinishMin: 60,
  },
  4: {
    label: 'Competitive',
    description: 'Endurance athlete, strong runner',
    fiveKSeconds: 22 * 60, // < 22 min 5K
    easyPaceMinPerKm: 5.5,
    tempoPaceMinPerKm: 4.5,
    weeklyRunKm: { start: 25, peak: 55 },
    targetFinishMin: 50,
  },
};

// ─── Nutrition Targets ────────────────────────────────────────────────────────

export const NUTRITION = {
  proteinPerKgBodyweight: 2.0, // grams per kg — endurance + strength hybrid
  trainingDayCarbs: 'Higher — aim for rice, oats, sweet potato with meals',
  restDayCarbs: 'Moderate — reduce portions, prioritize protein and veg',
  preWorkout: '2-3 hours before: carbs + protein (oats, banana, eggs)',
  postWorkout: 'Within 45 min: protein shake or chicken/rice — muscle repair is critical',
  hydration: 'Minimum 2.5L water/day. Add electrolytes on long runs and station sessions.',
  raceWeek: 'Increase carbs 2 days before race. No new foods. Stay hydrated.',
};

// ─── Colors ───────────────────────────────────────────────────────────────────

export const COLORS = {
  primary: '#E8FF59',       // Hyrox yellow-green
  dark: '#1A1A1A',          // Near black background
  darkCard: '#242424',      // Card background
  darkSurface: '#2D2D2D',   // Input/surface background
  accent: '#FF3B30',        // Red for high intensity
  success: '#34C759',       // Green for completed
  warning: '#FF9500',       // Orange for moderate
  white: '#FFFFFF',
  gray: '#8E8E93',
  lightGray: '#3A3A3C',
};

// ─── Workout Type Labels ──────────────────────────────────────────────────────

export const WORKOUT_TYPE_LABELS: Record<string, string> = {
  easy_run: 'Easy Run',
  tempo_run: 'Tempo Run',
  long_run: 'Long Run',
  intervals: 'Intervals',
  station_circuit: 'Station Circuit',
  full_simulation: 'Race Simulation',
  partner_session: 'Partner Session',
  hyrox_mini: 'Hyrox Mini',
  strength: 'Strength',
  active_recovery: 'Active Recovery',
  rest: 'Rest Day',
};

export const WORKOUT_TYPE_COLORS: Record<string, string> = {
  easy_run: '#34C759',
  tempo_run: '#FF9500',
  long_run: '#007AFF',
  intervals: '#FF3B30',
  station_circuit: '#AF52DE',
  full_simulation: '#E8FF59',
  partner_session: '#E8FF59',
  hyrox_mini: '#FF6B35',
  strength: '#5AC8FA',
  active_recovery: '#34C759',
  rest: '#3A3A3C',
};
