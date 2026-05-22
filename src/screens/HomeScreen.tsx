import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, RefreshControl, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { COLORS, WORKOUT_TYPE_COLORS, WORKOUT_TYPE_LABELS, FITNESS_TIERS } from '../constants/hyrox';
import { Workout, Profile } from '../types';

const RACE_DATE = new Date('2026-09-01');

function daysUntilRace(): number {
  const today = new Date();
  const diff = RACE_DATE.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

export default function HomeScreen({ onWorkoutPress }: { onWorkoutPress: (w: Workout) => void }) {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [todayWorkout, setTodayWorkout] = useState<Workout | null>(null);
  const [weekWorkouts, setWeekWorkouts] = useState<Workout[]>([]);
  const [completedToday, setCompletedToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data: profileData }, { data: workoutData }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('workouts')
        .select('*')
        .eq('user_id', user.id)
        .gte('scheduled_date', getMondayISO())
        .lte('scheduled_date', getSundayISO())
        .order('scheduled_date'),
    ]);

    if (profileData) setProfile(profileData as any);

    if (workoutData) {
      const today = todayISO();
      const todayW = workoutData.find((w: any) => w.scheduled_date === today) || null;
      setTodayWorkout(todayW as any);
      setWeekWorkouts(workoutData as any);

      if (todayW) {
        const { data: log } = await supabase.from('workout_logs')
          .select('id').eq('workout_id', todayW.id).eq('user_id', user.id).maybeSingle();
        setCompletedToday(!!log);
      }
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  function getMondayISO(): string {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    return d.toISOString().split('T')[0];
  }

  function getSundayISO(): string {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() + (day === 0 ? 0 : 7 - day);
    d.setDate(diff);
    return d.toISOString().split('T')[0];
  }

  async function markComplete() {
    if (!todayWorkout) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('workout_logs').insert({
      user_id: user.id,
      workout_id: todayWorkout.id,
      completed_at: new Date().toISOString(),
    });
    setCompletedToday(true);
  }

  const completedThisWeek = weekWorkouts.filter((w: any) => w.completed).length;
  const tierData = profile ? FITNESS_TIERS[profile.fitness_tier as 1 | 2 | 3 | 4] : null;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{getGreeting()}, {profile?.name?.split(' ')[0]}</Text>
          <Text style={styles.subGreeting}>{tierData?.label} · Doubles Open</Text>
        </View>
        <View style={styles.raceCountdown}>
          <Text style={styles.countdownNum}>{daysUntilRace()}</Text>
          <Text style={styles.countdownLabel}>days</Text>
        </View>
      </View>

      {/* Today's Workout */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>TODAY</Text>
        {todayWorkout ? (
          <TouchableOpacity
            style={[styles.todayCard, completedToday && styles.todayCardDone]}
            onPress={() => onWorkoutPress(todayWorkout)}
            activeOpacity={0.85}
          >
            <View style={[styles.workoutTypeBadge, { backgroundColor: WORKOUT_TYPE_COLORS[todayWorkout.workout_type] + '22' }]}>
              <Text style={[styles.workoutTypeBadgeText, { color: WORKOUT_TYPE_COLORS[todayWorkout.workout_type] }]}>
                {WORKOUT_TYPE_LABELS[todayWorkout.workout_type]}
              </Text>
            </View>
            <Text style={styles.todayTitle}>{todayWorkout.title}</Text>
            <Text style={styles.todayDesc} numberOfLines={2}>{todayWorkout.description}</Text>
            <View style={styles.todayMeta}>
              {todayWorkout.duration_minutes > 0 && (
                <Text style={styles.metaChip}>{todayWorkout.duration_minutes} min</Text>
              )}
              {todayWorkout.distance_km && (
                <Text style={styles.metaChip}>{todayWorkout.distance_km} km</Text>
              )}
              {todayWorkout.is_partner_session && (
                <Text style={[styles.metaChip, styles.partnerChip]}>Partner</Text>
              )}
            </View>

            {!completedToday ? (
              <TouchableOpacity style={styles.startBtn} onPress={() => onWorkoutPress(todayWorkout)}>
                <Text style={styles.startBtnText}>View Workout →</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.doneRow}>
                <Text style={styles.doneText}>Completed</Text>
              </View>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.restCard}>
            <Text style={styles.restEmoji}>💤</Text>
            <Text style={styles.restTitle}>Rest Day</Text>
            <Text style={styles.restBody}>Recovery is training. Sleep well, stay hydrated.</Text>
          </View>
        )}
      </View>

      {/* This Week */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>THIS WEEK</Text>
        <View style={styles.weekGrid}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => {
            const dayOfWeek = i === 6 ? 0 : i + 1;
            const workout = weekWorkouts.find((w: any) => w.day_of_week === dayOfWeek);
            const isToday = new Date().getDay() === dayOfWeek;
            return (
              <View key={i} style={[styles.weekDay, isToday && styles.weekDayToday]}>
                <Text style={[styles.weekDayLabel, isToday && styles.weekDayLabelToday]}>{day}</Text>
                <View style={[
                  styles.weekDot,
                  workout ? { backgroundColor: WORKOUT_TYPE_COLORS[workout.workout_type] } : styles.weekDotEmpty,
                ]} />
              </View>
            );
          })}
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <StatCard label="Workouts" value={`${completedThisWeek}`} sub="this week" />
        <StatCard label="Race Target" value={`${tierData?.targetFinishMin}min`} sub="Doubles Open" />
        <StatCard label="Phase" value="1" sub="Running Base" />
      </View>

      <View style={styles.bottomPad} />
    </ScrollView>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statSub}>{sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },
  loadingContainer: { flex: 1, backgroundColor: COLORS.dark, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    padding: 24, paddingTop: 16,
  },
  greeting: { fontSize: 24, fontWeight: '800', color: COLORS.white },
  subGreeting: { fontSize: 13, color: COLORS.gray, marginTop: 2 },
  raceCountdown: {
    backgroundColor: COLORS.darkCard, borderRadius: 12, padding: 12,
    alignItems: 'center', minWidth: 64,
  },
  countdownNum: { fontSize: 28, fontWeight: '900', color: COLORS.primary },
  countdownLabel: { fontSize: 11, color: COLORS.gray, fontWeight: '600' },
  section: { paddingHorizontal: 20, marginBottom: 24 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: COLORS.gray, letterSpacing: 1.5, marginBottom: 12 },
  todayCard: {
    backgroundColor: COLORS.darkCard, borderRadius: 20, padding: 20,
    borderWidth: 1, borderColor: COLORS.lightGray,
  },
  todayCardDone: { borderColor: COLORS.success + '60' },
  workoutTypeBadge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 10 },
  workoutTypeBadgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  todayTitle: { fontSize: 22, fontWeight: '800', color: COLORS.white, marginBottom: 6 },
  todayDesc: { fontSize: 13, color: COLORS.gray, lineHeight: 18, marginBottom: 14 },
  todayMeta: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  metaChip: {
    backgroundColor: COLORS.darkSurface, borderRadius: 8, paddingHorizontal: 10,
    paddingVertical: 4, fontSize: 12, color: COLORS.gray, fontWeight: '600',
  },
  partnerChip: { backgroundColor: '#1F2200', color: COLORS.primary },
  startBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 14, alignItems: 'center' },
  startBtnText: { fontSize: 15, fontWeight: '800', color: COLORS.dark },
  doneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 8 },
  doneText: { color: COLORS.success, fontWeight: '700', fontSize: 15 },
  restCard: {
    backgroundColor: COLORS.darkCard, borderRadius: 20, padding: 24,
    alignItems: 'center', gap: 8,
  },
  restEmoji: { fontSize: 36 },
  restTitle: { fontSize: 20, fontWeight: '800', color: COLORS.white },
  restBody: { fontSize: 14, color: COLORS.gray, textAlign: 'center' },
  weekGrid: { flexDirection: 'row', gap: 8 },
  weekDay: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  weekDayToday: { backgroundColor: COLORS.darkCard },
  weekDayLabel: { fontSize: 11, color: COLORS.gray, fontWeight: '600' },
  weekDayLabelToday: { color: COLORS.primary },
  weekDot: { width: 8, height: 8, borderRadius: 4 },
  weekDotEmpty: { backgroundColor: COLORS.darkSurface },
  statsRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 10, marginBottom: 8 },
  statCard: {
    flex: 1, backgroundColor: COLORS.darkCard, borderRadius: 16, padding: 14, alignItems: 'center', gap: 2,
  },
  statLabel: { fontSize: 10, color: COLORS.gray, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  statValue: { fontSize: 22, fontWeight: '900', color: COLORS.white },
  statSub: { fontSize: 10, color: COLORS.gray },
  bottomPad: { height: 32 },
});
