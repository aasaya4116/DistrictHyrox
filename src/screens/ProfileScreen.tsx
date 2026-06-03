import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { COLORS, FITNESS_TIERS, NUTRITION, HYROX_STATIONS } from '../constants/hyrox';
import { generatePlan } from '../utils/planGenerator';
import { FitnessTier } from '../types';

const RACE_DATE = new Date('2026-09-01');

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<any>(null);
  const [nutritionLog, setNutritionLog] = useState<any>(null);
  const [loggingNutrition, setLoggingNutrition] = useState(false);
  const [proteinCheck, setProteinCheck] = useState<'yes' | 'mostly' | 'no' | null>(null);
  const [hydrationCheck, setHydrationCheck] = useState<'yes' | 'mostly' | 'no' | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => { loadProfile(); }, []);

  async function loadProfile() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    if (data) setProfile(data);

    const today = new Date().toISOString().split('T')[0];
    const { data: log } = await supabase.from('nutrition_logs')
      .select('*').eq('user_id', user.id).eq('log_date', today).maybeSingle();
    if (log) setNutritionLog(log);
  }

  async function saveNutrition() {
    if (!proteinCheck || !hydrationCheck) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const today = new Date().toISOString().split('T')[0];
    await supabase.from('nutrition_logs').upsert({
      user_id: user.id,
      log_date: today,
      protein_check: proteinCheck,
      hydration_check: hydrationCheck,
    });
    setLoggingNutrition(false);
    loadProfile();
    Alert.alert('Logged!', 'Nutrition check saved.');
  }

  async function handleRegeneratePlan() {
    Alert.alert(
      'Regenerate Plan',
      'This will rebuild your full 20-week plan starting from today. Your logged workouts are kept. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          style: 'destructive',
          onPress: async () => {
            setRegenerating(true);
            try {
              const { data: { user } } = await supabase.auth.getUser();
              if (!user || !profile) return;

              const planId = `plan-${user.id}-${Date.now()}`;
              const startDate = new Date();
              const tier = profile.fitness_tier as FitnessTier;

              // Delete existing plans (cascades to workouts)
              await supabase.from('training_plans').delete().eq('user_id', user.id);

              // Insert new plan record
              const { error: planError } = await supabase.from('training_plans').insert({
                id: planId,
                user_id: user.id,
                fitness_tier: tier,
                race_date: '2026-09-01',
                start_date: startDate.toISOString().split('T')[0],
                total_weeks: 20,
              });
              if (planError) throw planError;

              // Generate and insert workouts in batches of 50
              const workouts = generatePlan(user.id, planId, tier, startDate, 20);
              const rows = workouts.map(w => ({
                id: w.id,
                plan_id: w.planId,
                user_id: w.userId,
                week_number: w.weekNumber,
                day_of_week: w.dayOfWeek,
                scheduled_date: w.scheduledDate,
                phase: w.phase,
                workout_type: w.workoutType,
                title: w.title,
                description: w.description,
                duration_minutes: w.durationMinutes,
                distance_km: w.distanceKm || null,
                details: w.details,
                is_partner_session: w.isPartnerSession,
              }));

              for (let i = 0; i < rows.length; i += 50) {
                const { error } = await supabase.from('workouts').insert(rows.slice(i, i + 50));
                if (error) throw error;
              }

              Alert.alert('Done!', 'Your 20-week plan is ready. Pull to refresh on the Home tab.');
            } catch (e: any) {
              Alert.alert('Error', e.message);
            } finally {
              setRegenerating(false);
            }
          },
        },
      ]
    );
  }

  async function handleSignOut() {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  }

  const tierData = profile ? FITNESS_TIERS[profile.fitness_tier as 1 | 2 | 3 | 4] : null;
  const daysUntil = Math.max(0, Math.ceil((RACE_DATE.getTime() - Date.now()) / 86400000));

  if (!profile) return null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: insets.top }}>
      {/* Profile Header */}
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile.name?.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.division}>Doubles Open · {profile.sex === 'male' ? 'Male' : 'Female'}</Text>
        <View style={styles.tierBadge}>
          <Text style={styles.tierBadgeText}>{tierData?.label}</Text>
        </View>
      </View>

      {/* Race Targets */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>RACE TARGETS</Text>
        <View style={styles.statsGrid}>
          <StatBox label="Target Finish" value={`${tierData?.targetFinishMin} min`} />
          <StatBox label="Days to Race" value={`${daysUntil}`} />
          <StatBox label="Running Peak" value={`${tierData?.weeklyRunKm.peak}km/wk`} />
          <StatBox label="5K Target" value={`${Math.floor((tierData?.fiveKSeconds || 1800) / 60)}:${String((tierData?.fiveKSeconds || 1800) % 60).padStart(2, '0')}`} />
        </View>
      </View>

      {/* Nutrition Check-In */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>TODAY'S NUTRITION</Text>
        {nutritionLog && !loggingNutrition ? (
          <View style={styles.nutritionDone}>
            <Text style={styles.nutritionDoneText}>Logged today</Text>
            <Text style={styles.nutritionSub}>
              Protein: {nutritionLog.protein_check} · Hydration: {nutritionLog.hydration_check}
            </Text>
            <TouchableOpacity onPress={() => setLoggingNutrition(true)}>
              <Text style={styles.editLink}>Edit</Text>
            </TouchableOpacity>
          </View>
        ) : !loggingNutrition ? (
          <TouchableOpacity style={styles.nutritionCard} onPress={() => setLoggingNutrition(true)}>
            <Text style={styles.nutritionCardTitle}>30-second check-in</Text>
            <Text style={styles.nutritionCardSub}>No calorie counting — just a quick pulse on your fuel</Text>
            <Text style={styles.nutritionCardCta}>Tap to log →</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.nutritionForm}>
            <Text style={styles.nutritionQuestion}>Did you hit your protein today?</Text>
            <Text style={styles.nutritionHint}>Target: {Math.round((profile.age ? 70 : 75) * 2.0)}g+ for training days</Text>
            <View style={styles.checkRow}>
              {(['yes', 'mostly', 'no'] as const).map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[styles.checkBtn, proteinCheck === opt && styles.checkBtnActive]}
                  onPress={() => setProteinCheck(opt)}
                >
                  <Text style={[styles.checkBtnText, proteinCheck === opt && styles.checkBtnTextActive]}>
                    {opt.charAt(0).toUpperCase() + opt.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.nutritionQuestion}>Hydration?</Text>
            <Text style={styles.nutritionHint}>Target: 2.5L+ water today</Text>
            <View style={styles.checkRow}>
              {(['yes', 'mostly', 'no'] as const).map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[styles.checkBtn, hydrationCheck === opt && styles.checkBtnActive]}
                  onPress={() => setHydrationCheck(opt)}
                >
                  <Text style={[styles.checkBtnText, hydrationCheck === opt && styles.checkBtnTextActive]}>
                    {opt.charAt(0).toUpperCase() + opt.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, (!proteinCheck || !hydrationCheck) && styles.saveBtnDisabled]}
              onPress={saveNutrition}
              disabled={!proteinCheck || !hydrationCheck}
            >
              <Text style={styles.saveBtnText}>Save Check-In</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Nutrition Guidelines */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>NUTRITION GUIDELINES</Text>
        <View style={styles.nutritionGuide}>
          <GuideRow label="Protein" value={NUTRITION.proteinPerKgBodyweight + 'g per kg bodyweight'} />
          <GuideRow label="Training Days" value={NUTRITION.trainingDayCarbs} />
          <GuideRow label="Rest Days" value={NUTRITION.restDayCarbs} />
          <GuideRow label="Pre-Workout" value={NUTRITION.preWorkout} />
          <GuideRow label="Post-Workout" value={NUTRITION.postWorkout} />
          <GuideRow label="Hydration" value={NUTRITION.hydration} />
        </View>
      </View>

      {/* Station Standards */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>YOUR RACE STANDARDS (DOUBLES OPEN)</Text>
        {HYROX_STATIONS.map((station, i) => (
          <View key={i} style={styles.stationRow}>
            <View style={styles.stationNum}>
              <Text style={styles.stationNumText}>{station.order}</Text>
            </View>
            <View style={styles.stationInfo}>
              <Text style={styles.stationName}>{station.name}</Text>
              <Text style={styles.stationDetail}>
                {station.distance || `${station.reps} reps`}
                {' · '}
                {profile.sex === 'male' ? station.weightMale || station.weight || 'Bodyweight' : station.weightFemale || station.weight || 'Bodyweight'}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Integrations — placeholders */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>INTEGRATIONS</Text>
        <View style={styles.integrationsCard}>
          {[
            { name: 'Apple Health', status: 'Coming soon', connected: false },
            { name: 'Strava', status: 'Coming soon', connected: false },
            { name: 'Oura Ring', status: 'Coming soon', connected: false },
            { name: 'Gymverse', status: 'API TBD', connected: false },
          ].map(int => (
            <View key={int.name} style={styles.integrationRow}>
              <Text style={styles.integrationName}>{int.name}</Text>
              <Text style={styles.integrationStatus}>{int.status}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Regenerate Plan */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>TRAINING PLAN</Text>
        <TouchableOpacity
          style={[styles.regenerateBtn, regenerating && styles.regenerateBtnDisabled]}
          onPress={handleRegeneratePlan}
          disabled={regenerating}
        >
          {regenerating
            ? <ActivityIndicator color={COLORS.dark} />
            : <Text style={styles.regenerateBtnText}>Regenerate 20-Week Plan</Text>
          }
        </TouchableOpacity>
        <Text style={styles.regenerateHint}>Rebuilds your full schedule from today. Logged workouts are not affected.</Text>
      </View>

      {/* Sign Out */}
      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>

      <View style={styles.bottomPad} />
    </ScrollView>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function GuideRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.guideRow}>
      <Text style={styles.guideLabel}>{label}</Text>
      <Text style={styles.guideValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },
  profileHeader: { alignItems: 'center', padding: 32, paddingTop: 20, gap: 8 },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: COLORS.primary + '33', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: COLORS.primary,
  },
  avatarText: { fontSize: 36, fontWeight: '900', color: COLORS.primary },
  name: { fontSize: 24, fontWeight: '800', color: COLORS.white },
  division: { fontSize: 13, color: COLORS.gray },
  tierBadge: { backgroundColor: '#1F2200', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4, borderWidth: 1, borderColor: COLORS.primary + '40' },
  tierBadgeText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  section: { paddingHorizontal: 20, marginBottom: 28 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: COLORS.gray, letterSpacing: 1.5, marginBottom: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: { flex: 1, minWidth: '45%', backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 14, alignItems: 'center', gap: 3 },
  statValue: { fontSize: 20, fontWeight: '900', color: COLORS.white },
  statLabel: { fontSize: 11, color: COLORS.gray, textAlign: 'center' },
  nutritionCard: { backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 18, gap: 4, borderWidth: 1, borderColor: COLORS.primary + '30' },
  nutritionCardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.white },
  nutritionCardSub: { fontSize: 13, color: COLORS.gray },
  nutritionCardCta: { fontSize: 13, color: COLORS.primary, fontWeight: '600', marginTop: 6 },
  nutritionDone: { backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 16, gap: 4 },
  nutritionDoneText: { fontSize: 15, fontWeight: '700', color: COLORS.success },
  nutritionSub: { fontSize: 13, color: COLORS.gray },
  editLink: { color: COLORS.primary, fontSize: 13, fontWeight: '600', marginTop: 4 },
  nutritionForm: { backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 18, gap: 10 },
  nutritionQuestion: { fontSize: 15, fontWeight: '700', color: COLORS.white },
  nutritionHint: { fontSize: 12, color: COLORS.gray, marginTop: -6 },
  checkRow: { flexDirection: 'row', gap: 8 },
  checkBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10, backgroundColor: COLORS.darkSurface, borderWidth: 2, borderColor: 'transparent' },
  checkBtnActive: { borderColor: COLORS.primary, backgroundColor: '#1F2200' },
  checkBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.gray },
  checkBtnTextActive: { color: COLORS.primary },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 4 },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { fontSize: 15, fontWeight: '800', color: COLORS.dark },
  nutritionGuide: { backgroundColor: COLORS.darkCard, borderRadius: 14, overflow: 'hidden' },
  guideRow: { padding: 14, borderBottomWidth: 1, borderBottomColor: COLORS.lightGray + '60', gap: 3 },
  guideLabel: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  guideValue: { fontSize: 13, color: COLORS.gray, lineHeight: 18 },
  stationRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  stationNum: { width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.primary + '22', alignItems: 'center', justifyContent: 'center' },
  stationNumText: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
  stationInfo: { flex: 1 },
  stationName: { fontSize: 14, fontWeight: '700', color: COLORS.white },
  stationDetail: { fontSize: 12, color: COLORS.gray, marginTop: 1 },
  integrationsCard: { backgroundColor: COLORS.darkCard, borderRadius: 14, overflow: 'hidden' },
  integrationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: COLORS.lightGray + '60' },
  integrationName: { fontSize: 14, fontWeight: '600', color: COLORS.white },
  integrationStatus: { fontSize: 12, color: COLORS.gray },
  regenerateBtn: {
    backgroundColor: COLORS.darkCard, borderRadius: 12, padding: 16,
    alignItems: 'center', borderWidth: 1, borderColor: COLORS.primary + '40',
  },
  regenerateBtnDisabled: { opacity: 0.5 },
  regenerateBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  regenerateHint: { fontSize: 12, color: COLORS.gray, marginTop: 8, textAlign: 'center' },
  signOutBtn: { margin: 20, padding: 16, alignItems: 'center' },
  signOutText: { fontSize: 15, color: COLORS.accent, fontWeight: '600' },
  bottomPad: { height: 32 },
});
