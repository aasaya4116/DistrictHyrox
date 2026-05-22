import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { COLORS, WORKOUT_TYPE_COLORS, WORKOUT_TYPE_LABELS } from '../constants/hyrox';

const PHASE_LABELS: Record<string, string> = {
  running_base: 'Running Base',
  build: 'Build Phase',
  hyrox_specific: 'Hyrox Specific',
  taper: 'Race Taper',
};

const PHASE_COLORS: Record<string, string> = {
  running_base: '#34C759',
  build: '#FF9500',
  hyrox_specific: COLORS.primary,
  taper: '#5AC8FA',
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function TrainingPlanScreen({ onWorkoutPress }: { onWorkoutPress: (w: any) => void }) {
  const insets = useSafeAreaInsets();
  const [workouts, setWorkouts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWeek, setSelectedWeek] = useState(getCurrentWeekNumber());
  const [totalWeeks, setTotalWeeks] = useState(20);

  function getCurrentWeekNumber(): number {
    // Returns 1 for the first week after plan start — simplified
    return 1;
  }

  useEffect(() => { loadWorkouts(); }, []);

  async function loadWorkouts() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('workouts')
      .select('*')
      .eq('user_id', user.id)
      .order('week_number')
      .order('day_of_week');

    if (data) {
      setWorkouts(data);
      const maxWeek = Math.max(...data.map((w: any) => w.week_number), 20);
      setTotalWeeks(maxWeek);

      // Set current week based on today
      const today = new Date().toISOString().split('T')[0];
      const todayWorkout = data.find((w: any) => w.scheduled_date === today);
      if (todayWorkout) setSelectedWeek(todayWorkout.week_number);
    }
    setLoading(false);
  }

  const weekWorkouts = workouts.filter((w: any) => w.week_number === selectedWeek);
  const currentPhase = weekWorkouts[0]?.phase;

  const workoutDoneIds = new Set<string>(); // In a real app, cross-reference workout_logs

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Week selector */}
      <View style={[styles.weekHeader, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          onPress={() => setSelectedWeek(w => Math.max(1, w - 1))}
          style={styles.weekNav}
        >
          <Text style={styles.weekNavText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.weekInfo}>
          <Text style={styles.weekNum}>Week {selectedWeek}</Text>
          {currentPhase && (
            <View style={[styles.phaseBadge, { backgroundColor: PHASE_COLORS[currentPhase] + '22' }]}>
              <Text style={[styles.phaseText, { color: PHASE_COLORS[currentPhase] }]}>
                {PHASE_LABELS[currentPhase]}
              </Text>
            </View>
          )}
        </View>
        <TouchableOpacity
          onPress={() => setSelectedWeek(w => Math.min(totalWeeks, w + 1))}
          style={styles.weekNav}
        >
          <Text style={styles.weekNavText}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Phase timeline */}
      <View style={styles.phaseRow}>
        {Object.entries(PHASE_LABELS).map(([key, label]) => {
          const isActive = currentPhase === key;
          return (
            <View key={key} style={[styles.phaseSegment, { backgroundColor: PHASE_COLORS[key] + (isActive ? '33' : '15') }]}>
              <Text style={[styles.phaseSegText, { color: PHASE_COLORS[key] }]} numberOfLines={1}>
                {label.split(' ')[0]}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Week workouts */}
      <ScrollView style={styles.scroll}>
        {DAY_LABELS.map((dayLabel, i) => {
          const dayOfWeek = i === 0 ? 0 : i;
          const workout = weekWorkouts.find((w: any) => w.day_of_week === dayOfWeek);
          const isToday = new Date().getDay() === dayOfWeek;

          return (
            <TouchableOpacity
              key={i}
              style={[styles.dayRow, isToday && styles.dayRowToday]}
              onPress={() => workout && onWorkoutPress(workout)}
              disabled={!workout}
              activeOpacity={0.75}
            >
              <View style={[styles.dayLabel, isToday && styles.dayLabelToday]}>
                <Text style={[styles.dayText, isToday && styles.dayTextToday]}>{dayLabel}</Text>
              </View>
              {workout ? (
                <View style={styles.workoutRow}>
                  <View style={[styles.colorBar, { backgroundColor: WORKOUT_TYPE_COLORS[workout.workout_type] }]} />
                  <View style={styles.workoutInfo}>
                    <Text style={styles.workoutTitle}>{workout.title}</Text>
                    <Text style={styles.workoutMeta}>
                      {WORKOUT_TYPE_LABELS[workout.workout_type]}
                      {workout.duration_minutes > 0 ? ` · ${workout.duration_minutes} min` : ''}
                      {workout.distance_km ? ` · ${workout.distance_km}km` : ''}
                    </Text>
                  </View>
                  {workout.is_partner_session && (
                    <View style={styles.partnerTag}>
                      <Text style={styles.partnerTagText}>Partner</Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.emptyDay}>
                  <Text style={styles.emptyText}>—</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}

        {/* Phase summary */}
        {currentPhase && (
          <View style={styles.phaseSummary}>
            <Text style={styles.phaseSummaryTitle}>About This Phase</Text>
            <Text style={styles.phaseSummaryBody}>{PHASE_DESCRIPTIONS[currentPhase]}</Text>
          </View>
        )}

        <View style={styles.bottomPad} />
      </ScrollView>
    </View>
  );
}

const PHASE_DESCRIPTIONS: Record<string, string> = {
  running_base: 'Weeks 1-6. Building your aerobic engine. All workouts are run-focused. Resist the urge to do more — consistency now pays dividends in Phase 3.',
  build: 'Weeks 7-12. Running volume stays high while we introduce Hyrox stations. Learn correct form before adding weight or speed.',
  hyrox_specific: 'Weeks 13-18. Full Hyrox training. Race simulations, partner sessions, and peak conditioning. This is where you earn your finish time.',
  taper: 'Weeks 19-20. Reduce volume, maintain sharpness. Trust your training. No heroics — you\'re ready.',
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },
  loadingContainer: { flex: 1, backgroundColor: COLORS.dark, justifyContent: 'center', alignItems: 'center' },
  weekHeader: {
    flexDirection: 'row', alignItems: 'center', padding: 20, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: COLORS.lightGray,
  },
  weekNav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  weekNavText: { color: COLORS.white, fontSize: 28, fontWeight: '300' },
  weekInfo: { flex: 1, alignItems: 'center', gap: 6 },
  weekNum: { fontSize: 20, fontWeight: '800', color: COLORS.white },
  phaseBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 },
  phaseText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  phaseRow: { flexDirection: 'row', gap: 3, paddingHorizontal: 20, paddingVertical: 10 },
  phaseSegment: { flex: 1, paddingVertical: 4, borderRadius: 4, alignItems: 'center' },
  phaseSegText: { fontSize: 9, fontWeight: '700' },
  scroll: { flex: 1 },
  dayRow: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.lightGray + '60',
  },
  dayRowToday: { backgroundColor: COLORS.darkCard },
  dayLabel: { width: 44, alignItems: 'center' },
  dayLabelToday: {},
  dayText: { fontSize: 13, fontWeight: '600', color: COLORS.gray },
  dayTextToday: { color: COLORS.primary },
  workoutRow: { flex: 1, flexDirection: 'row', alignItems: 'center', marginLeft: 12, gap: 10 },
  colorBar: { width: 3, height: 36, borderRadius: 2 },
  workoutInfo: { flex: 1 },
  workoutTitle: { fontSize: 15, fontWeight: '700', color: COLORS.white },
  workoutMeta: { fontSize: 12, color: COLORS.gray, marginTop: 1 },
  partnerTag: { backgroundColor: '#1F2200', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  partnerTagText: { fontSize: 10, color: COLORS.primary, fontWeight: '700' },
  emptyDay: { flex: 1, marginLeft: 12 },
  emptyText: { color: COLORS.lightGray, fontSize: 16 },
  phaseSummary: {
    margin: 20, backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 16, gap: 6,
  },
  phaseSummaryTitle: { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 1 },
  phaseSummaryBody: { fontSize: 13, color: COLORS.white, lineHeight: 20 },
  bottomPad: { height: 32 },
});
