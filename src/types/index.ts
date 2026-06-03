export type FitnessTier = 1 | 2 | 3 | 4;
export type Sex = 'male' | 'female';
export type Division = 'doubles_open' | 'doubles_pro' | 'individual_open' | 'individual_pro';
export type Phase = 'running_base' | 'build' | 'hyrox_specific' | 'taper';

export type WorkoutType =
  | 'easy_run'
  | 'tempo_run'
  | 'long_run'
  | 'intervals'
  | 'station_circuit'
  | 'full_simulation'
  | 'partner_session'
  | 'hyrox_mini'
  | 'strength'
  | 'active_recovery'
  | 'rest';

export interface WorkoutDetail {
  name: string;
  sets?: number;
  reps?: number | string;
  distance?: string;
  duration?: string;
  rest?: string;
  notes?: string;
}

export interface Workout {
  id: string;
  planId: string;
  userId: string;
  weekNumber: number;
  dayOfWeek: number; // 0=Sun, 6=Sat
  scheduledDate: string; // ISO date
  phase: Phase;
  workoutType: WorkoutType;
  title: string;
  description: string;
  durationMinutes: number;
  distanceKm?: number;
  details: WorkoutDetail[];
  isPartnerSession: boolean;
  completed?: boolean;
}

export interface WorkoutLog {
  id: string;
  userId: string;
  workoutId: string;
  completedAt: string;
  actualDurationMinutes?: number;
  actualDistanceKm?: number;
  notes?: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  perceivedEffort?: 1 | 2 | 3 | 4 | 5;
}

export interface Profile {
  id: string;
  name: string;
  age?: number;
  sex: Sex;
  fitnessTier: FitnessTier;
  current5kSeconds?: number; // 5K time in seconds
  weeklyExerciseFrequency?: number;
  fitnessBackground?: string;
  division: Division;
  partnerId?: string;
  groupId?: string;
  onboardingComplete: boolean;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  inviteCode: string;
  createdBy: string;
  raceDate: string;
  memberCount?: number;
}

export interface GroupMember {
  userId: string;
  name: string;
  fitnessTier: FitnessTier;
  currentWeek?: number;
  workoutsThisWeek?: number;
}

export interface NutritionLog {
  id: string;
  userId: string;
  logDate: string;
  proteinCheck: 'yes' | 'mostly' | 'no';
  hydrationCheck: 'yes' | 'mostly' | 'no';
  overallRating?: 1 | 2 | 3 | 4 | 5;
  notes?: string;
}

export interface ReadinessData {
  score?: number; // 0-100 from Oura
  hrv?: number;
  restingHR?: number;
  sleepScore?: number;
  source: 'oura' | 'apple_health' | 'manual';
}

export interface TrainingPlan {
  id: string;
  userId: string;
  fitnessTier: FitnessTier;
  raceDate: string;
  startDate: string;
  totalWeeks: number;
  generatedAt: string;
}
