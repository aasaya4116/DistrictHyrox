import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { COLORS, WORKOUT_TYPE_COLORS, WORKOUT_TYPE_LABELS } from '../constants/hyrox';

const RATING_EMOJIS = ['😫', '😕', '😐', '😊', '🔥'];
const EFFORT_LABELS = ['', 'Easy', 'Light', 'Moderate', 'Hard', 'All Out'];

interface LogEntry {
  id: string;
  completed_at: string;
  rating: number | null;
  perceived_effort: number | null;
  notes: string | null;
  workouts: {
    title: string;
    workout_type: string;
    week_number: number;
  } | null;
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data, count }] = await Promise.all([
      supabase.from('workout_logs')
        .select('id, completed_at, rating, perceived_effort, notes, workouts(title, workout_type, week_number)', { count: 'exact' })
        .eq('user_id', user.id)
        .order('completed_at', { ascending: false })
        .limit(100),
    ]);

    if (data) {
      setLogs(data as any);
      setTotalCount(count || data.length);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Group logs by month
  const grouped = logs.reduce<Record<string, LogEntry[]>>((acc, log) => {
    const key = new Date(log.completed_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (!acc[key]) acc[key] = [];
    acc[key].push(log);
    return acc;
  }, {});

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
      <View style={styles.header}>
        <Text style={styles.screenTitle}>History</Text>
        <View style={styles.totalBadge}>
          <Text style={styles.totalNum}>{totalCount}</Text>
          <Text style={styles.totalLabel}>logged</Text>
        </View>
      </View>

      {logs.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📋</Text>
          <Text style={styles.emptyTitle}>No workouts logged yet</Text>
          <Text style={styles.emptyBody}>Complete your first workout and it'll show up here.</Text>
        </View>
      ) : (
        Object.entries(grouped).map(([month, monthLogs]) => (
          <View key={month} style={styles.monthGroup}>
            <Text style={styles.monthLabel}>{month}</Text>
            {monthLogs.map(log => (
              <LogCard key={log.id} log={log} />
            ))}
          </View>
        ))
      )}

      <View style={styles.bottomPad} />
    </ScrollView>
  );
}

function LogCard({ log }: { log: LogEntry }) {
  const workout = log.workouts;
  const typeColor = workout ? (WORKOUT_TYPE_COLORS[workout.workout_type] || COLORS.primary) : COLORS.gray;
  const typeLabel = workout ? (WORKOUT_TYPE_LABELS[workout.workout_type] || workout.workout_type) : 'Workout';
  const dateStr = new Date(log.completed_at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <View style={styles.logCard}>
      <View style={styles.logCardLeft}>
        <View style={[styles.typeDot, { backgroundColor: typeColor }]} />
      </View>
      <View style={styles.logCardBody}>
        <View style={styles.logCardTop}>
          <Text style={styles.logTitle} numberOfLines={1}>
            {workout?.title || 'Workout'}
          </Text>
          {log.rating && (
            <Text style={styles.logEmoji}>{RATING_EMOJIS[log.rating - 1]}</Text>
          )}
        </View>
        <View style={styles.logMeta}>
          <Text style={[styles.logTypeBadge, { color: typeColor }]}>{typeLabel}</Text>
          {workout?.week_number && (
            <Text style={styles.logWeek}>Week {workout.week_number}</Text>
          )}
          <Text style={styles.logDate}>{dateStr}</Text>
        </View>
        {log.perceived_effort && (
          <Text style={styles.logEffort}>
            {EFFORT_LABELS[log.perceived_effort]} effort
          </Text>
        )}
        {log.notes ? (
          <Text style={styles.logNotes} numberOfLines={2}>{log.notes}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },
  loadingContainer: { flex: 1, backgroundColor: COLORS.dark, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24,
  },
  screenTitle: { fontSize: 28, fontWeight: '900', color: COLORS.white },
  totalBadge: {
    backgroundColor: COLORS.darkCard, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
    alignItems: 'center',
  },
  totalNum: { fontSize: 22, fontWeight: '900', color: COLORS.primary },
  totalLabel: { fontSize: 10, color: COLORS.gray, fontWeight: '600' },
  monthGroup: { paddingHorizontal: 20, marginBottom: 28 },
  monthLabel: {
    fontSize: 11, fontWeight: '700', color: COLORS.gray,
    letterSpacing: 1.5, marginBottom: 12, textTransform: 'uppercase',
  },
  logCard: {
    backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 14,
    flexDirection: 'row', gap: 12, marginBottom: 10,
  },
  logCardLeft: { paddingTop: 4 },
  typeDot: { width: 10, height: 10, borderRadius: 5 },
  logCardBody: { flex: 1, gap: 4 },
  logCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  logTitle: { fontSize: 15, fontWeight: '700', color: COLORS.white, flex: 1, paddingRight: 8 },
  logEmoji: { fontSize: 18 },
  logMeta: { flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' },
  logTypeBadge: { fontSize: 11, fontWeight: '700' },
  logWeek: { fontSize: 11, color: COLORS.gray },
  logDate: { fontSize: 11, color: COLORS.gray },
  logEffort: { fontSize: 12, color: COLORS.gray },
  logNotes: { fontSize: 13, color: COLORS.gray, lineHeight: 18, marginTop: 2 },
  emptyState: { alignItems: 'center', paddingTop: 80, gap: 10, paddingHorizontal: 40 },
  emptyEmoji: { fontSize: 48 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: COLORS.white, textAlign: 'center' },
  emptyBody: { fontSize: 14, color: COLORS.gray, textAlign: 'center', lineHeight: 20 },
  bottomPad: { height: 40 },
});
