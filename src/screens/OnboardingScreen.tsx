import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { COLORS, FITNESS_TIERS } from '../constants/hyrox';
import { FitnessTier, Sex } from '../types';
import { tierFromFiveK, tierFromSelfAssessment, generatePlan } from '../utils/planGenerator';

const TOTAL_STEPS = 4;
const RACE_DATE = '2026-09-01'; // DC Hyrox — update when confirmed

export default function OnboardingScreen({ userId, userName, onComplete }: { userId: string; userName: string; onComplete: () => void }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step 1 — Basic info
  const [name, setName] = useState(userName || '');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<Sex | null>(null);

  // Step 2 — Fitness assessment
  const [knows5k, setKnows5k] = useState<boolean | null>(null);
  const [fiveKMin, setFiveKMin] = useState('');
  const [fiveKSec, setFiveKSec] = useState('');
  const [selfLevel, setSelfLevel] = useState('');

  // Step 3 — Group
  const [groupAction, setGroupAction] = useState<'create' | 'join' | 'skip' | null>(null);
  const [groupName, setGroupName] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  // Step 4 — Division
  const [division] = useState('doubles_open'); // Pre-selected for this group

  function computeTier(): FitnessTier {
    if (knows5k && fiveKMin) {
      const seconds = parseInt(fiveKMin) * 60 + (parseInt(fiveKSec) || 0);
      return tierFromFiveK(seconds);
    }
    return tierFromSelfAssessment(selfLevel || 'moderate');
  }

  async function handleFinish() {
    setLoading(true);
    try {
      const tier = computeTier();
      const planId = `plan-${userId}-${Date.now()}`;
      const startDate = new Date();

      // 1. Save profile
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: userId,
        name,
        age: age ? parseInt(age) : null,
        sex,
        fitness_tier: tier,
        current_5k_seconds: knows5k && fiveKMin ? parseInt(fiveKMin) * 60 + (parseInt(fiveKSec) || 0) : null,
        division,
        onboarding_complete: true,
      });
      if (profileError) throw profileError;

      // 2. Save training plan
      const { error: planError } = await supabase.from('training_plans').insert({
        id: planId,
        user_id: userId,
        fitness_tier: tier,
        race_date: RACE_DATE,
        start_date: startDate.toISOString().split('T')[0],
        total_weeks: 20,
      });
      if (planError) throw planError;

      // 3. Generate and save workouts
      const workouts = generatePlan(userId, planId, tier, startDate, 20);
      const workoutRows = workouts.map(w => ({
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

      // Insert in batches of 50 to avoid limits
      for (let i = 0; i < workoutRows.length; i += 50) {
        const batch = workoutRows.slice(i, i + 50);
        const { error } = await supabase.from('workouts').insert(batch);
        if (error) throw error;
      }

      // 4. Handle group
      if (groupAction === 'create' && groupName) {
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();
        const { data: group, error: groupError } = await supabase
          .from('groups').insert({ name: groupName, invite_code: code, created_by: userId, race_date: RACE_DATE })
          .select().single();
        if (groupError) throw groupError;
        await supabase.from('group_members').insert({ group_id: group.id, user_id: userId });
        await supabase.from('profiles').update({ group_id: group.id }).eq('id', userId);
      } else if (groupAction === 'join' && inviteCode) {
        const { data: group } = await supabase
          .from('groups').select().eq('invite_code', inviteCode.toUpperCase()).single();
        if (group) {
          await supabase.from('group_members').insert({ group_id: group.id, user_id: userId });
          await supabase.from('profiles').update({ group_id: group.id }).eq('id', userId);
        } else {
          Alert.alert('Invalid Code', 'No group found with that code. You can join later from the Group tab.');
        }
      }
      console.log('Onboarding complete! Navigating...');
      onComplete();
    } catch (e: any) {
      console.error('ONBOARDING ERROR:', JSON.stringify(e));
      Alert.alert('Setup Error', e.message || e.code || JSON.stringify(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Progress bar */}
      <View style={styles.progressRow}>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <View key={i} style={[styles.progressDot, i < step && styles.progressDotActive]} />
        ))}
      </View>

      {/* ── Step 1: Basic Info ── */}
      {step === 1 && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepLabel}>Step 1 of {TOTAL_STEPS}</Text>
          <Text style={styles.title}>Let's set up your profile</Text>

          <Text style={styles.label}>Your name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="First name" placeholderTextColor={COLORS.gray} />

          <Text style={styles.label}>Age</Text>
          <TextInput style={styles.input} value={age} onChangeText={setAge} placeholder="e.g. 32" placeholderTextColor={COLORS.gray} keyboardType="number-pad" />

          <Text style={styles.label}>Sex (used for race weight standards)</Text>
          <View style={styles.optionRow}>
            {(['male', 'female'] as Sex[]).map(s => (
              <TouchableOpacity
                key={s}
                style={[styles.optionBtn, sex === s && styles.optionBtnActive]}
                onPress={() => setSex(s)}
              >
                <Text style={[styles.optionText, sex === s && styles.optionTextActive]}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.nextBtn, (!name || !sex) && styles.nextBtnDisabled]}
            onPress={() => setStep(2)}
            disabled={!name || !sex}
          >
            <Text style={styles.nextText}>Next →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Step 2: Fitness Assessment ── */}
      {step === 2 && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepLabel}>Step 2 of {TOTAL_STEPS}</Text>
          <Text style={styles.title}>What's your running base?</Text>
          <Text style={styles.body}>This builds your personalized 20-week plan. Be honest — the program adapts to you.</Text>

          <Text style={styles.label}>Do you know your 5K time?</Text>
          <View style={styles.optionRow}>
            <TouchableOpacity style={[styles.optionBtn, knows5k === true && styles.optionBtnActive]} onPress={() => setKnows5k(true)}>
              <Text style={[styles.optionText, knows5k === true && styles.optionTextActive]}>Yes</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.optionBtn, knows5k === false && styles.optionBtnActive]} onPress={() => setKnows5k(false)}>
              <Text style={[styles.optionText, knows5k === false && styles.optionTextActive]}>No / I don't run much</Text>
            </TouchableOpacity>
          </View>

          {knows5k === true && (
            <>
              <Text style={styles.label}>5K time</Text>
              <View style={styles.timeRow}>
                <TextInput style={[styles.input, styles.timeInput]} value={fiveKMin} onChangeText={setFiveKMin} placeholder="Min" placeholderTextColor={COLORS.gray} keyboardType="number-pad" />
                <Text style={styles.timeSep}>:</Text>
                <TextInput style={[styles.input, styles.timeInput]} value={fiveKSec} onChangeText={setFiveKSec} placeholder="Sec" placeholderTextColor={COLORS.gray} keyboardType="number-pad" />
              </View>
            </>
          )}

          {knows5k === false && (
            <>
              <Text style={styles.label}>How would you describe your fitness?</Text>
              {[
                {
                  key: 'beginner',
                  label: 'Active Beginner',
                  sub: 'I exercise regularly but don\'t run much',
                  tier: 1,
                  fiveK: '>35 min',
                  targetFinish: 85,
                  weeklyKm: '8–25km',
                  planFocus: 'Shorter runs, lots of walk breaks early, stations introduced slowly',
                },
                {
                  key: 'moderate',
                  label: 'Moderately Active',
                  sub: 'I run occasionally or play sports regularly',
                  tier: 2,
                  fiveK: '28–35 min',
                  targetFinish: 70,
                  weeklyKm: '15–35km',
                  planFocus: 'Building a consistent running base, stations from Week 7',
                },
                {
                  key: 'athletic',
                  label: 'Athletic',
                  sub: 'I run regularly and have a solid aerobic base',
                  tier: 3,
                  fiveK: '22–28 min',
                  targetFinish: 60,
                  weeklyKm: '20–45km',
                  planFocus: 'Higher volume runs, intervals, full station circuits from Week 8',
                },
                {
                  key: 'competitive',
                  label: 'Competitive',
                  sub: 'I do endurance sports or races',
                  tier: 4,
                  fiveK: '<22 min',
                  targetFinish: 50,
                  weeklyKm: '25–55km',
                  planFocus: 'Peak volume, race simulations, aggressive station loading',
                },
              ].map(opt => (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.levelCard, selfLevel === opt.key && styles.levelCardActive]}
                  onPress={() => setSelfLevel(opt.key)}
                >
                  <View style={styles.levelCardHeader}>
                    <View>
                      <Text style={[styles.levelLabel, selfLevel === opt.key && styles.levelLabelActive]}>{opt.label}</Text>
                      <Text style={styles.levelSub}>{opt.sub}</Text>
                    </View>
                    <View style={[styles.tierPill, selfLevel === opt.key && styles.tierPillActive]}>
                      <Text style={[styles.tierPillText, selfLevel === opt.key && styles.tierPillTextActive]}>T{opt.tier}</Text>
                    </View>
                  </View>

                  {selfLevel === opt.key && (
                    <View style={styles.levelDetail}>
                      <View style={styles.levelDetailRow}>
                        <Text style={styles.levelDetailLabel}>Estimated 5K</Text>
                        <Text style={styles.levelDetailValue}>{opt.fiveK}</Text>
                      </View>
                      <View style={styles.levelDetailRow}>
                        <Text style={styles.levelDetailLabel}>Starting target finish</Text>
                        <Text style={styles.levelDetailValue}>~{opt.targetFinish} min</Text>
                      </View>
                      <View style={styles.levelDetailRow}>
                        <Text style={styles.levelDetailLabel}>Peak weekly running</Text>
                        <Text style={styles.levelDetailValue}>{opt.weeklyKm}</Text>
                      </View>
                      <Text style={styles.levelDetailNote}>{opt.planFocus}</Text>
                      <Text style={styles.levelDetailHint}>You can update your target finish time on your profile at any time.</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </>
          )}

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)}>
              <Text style={styles.backText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextBtn, styles.nextBtnSmall, (knows5k === null || (knows5k === false && !selfLevel)) && styles.nextBtnDisabled]}
              onPress={() => setStep(3)}
              disabled={knows5k === null || (knows5k === false && !selfLevel)}
            >
              <Text style={styles.nextText}>Next →</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Step 3: Group ── */}
      {step === 3 && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepLabel}>Step 3 of {TOTAL_STEPS}</Text>
          <Text style={styles.title}>Join your training group</Text>
          <Text style={styles.body}>Groups let you train together, share progress, and keep each other accountable.</Text>

          <View style={styles.optionColumn}>
            {[
              { key: 'create', label: 'Create a group', sub: 'You\'re the first one — invite your training partners' },
              { key: 'join', label: 'Join with a code', sub: 'Someone already created a group — enter their code' },
              { key: 'skip', label: 'Skip for now', sub: 'You can join or create a group later' },
            ].map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.levelCard, groupAction === opt.key && styles.levelCardActive]}
                onPress={() => setGroupAction(opt.key as any)}
              >
                <Text style={[styles.levelLabel, groupAction === opt.key && styles.levelLabelActive]}>{opt.label}</Text>
                <Text style={styles.levelSub}>{opt.sub}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {groupAction === 'create' && (
            <>
              <Text style={styles.label}>Group name</Text>
              <TextInput style={styles.input} value={groupName} onChangeText={setGroupName} placeholder="e.g. DC Hyrox Crew" placeholderTextColor={COLORS.gray} />
            </>
          )}

          {groupAction === 'join' && (
            <>
              <Text style={styles.label}>Invite code (6 characters)</Text>
              <TextInput style={styles.input} value={inviteCode} onChangeText={setInviteCode} placeholder="e.g. ABC123" placeholderTextColor={COLORS.gray} autoCapitalize="characters" maxLength={6} />
            </>
          )}

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(2)}>
              <Text style={styles.backText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextBtn, styles.nextBtnSmall, !groupAction && styles.nextBtnDisabled]}
              onPress={() => setStep(4)}
              disabled={!groupAction}
            >
              <Text style={styles.nextText}>Next →</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Step 4: Confirm & Generate ── */}
      {step === 4 && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepLabel}>Step 4 of {TOTAL_STEPS}</Text>
          <Text style={styles.title}>You're ready.</Text>

          {/* Summary card */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Your Profile</Text>
            <SummaryRow label="Name" value={name} />
            <SummaryRow label="Division" value="Doubles Open" />
            <SummaryRow label="Fitness Level" value={FITNESS_TIERS[computeTier()].label} />
            <SummaryRow label="Target Finish" value={`~${FITNESS_TIERS[computeTier()].targetFinishMin} min`} />
            <SummaryRow label="Race Date" value="September 2026 — DC" />
          </View>

          <View style={styles.planPreview}>
            <Text style={styles.planPreviewTitle}>Your 20-Week Plan</Text>
            <Text style={styles.planPhase}>Weeks 1-6 · Running Base</Text>
            <Text style={styles.planPhase}>Weeks 7-12 · Running + Stations</Text>
            <Text style={styles.planPhase}>Weeks 13-18 · Full Hyrox Training</Text>
            <Text style={styles.planPhase}>Weeks 19-20 · Race Taper</Text>
          </View>

          <TouchableOpacity style={styles.generateBtn} onPress={handleFinish} disabled={loading}>
            {loading ? (
              <ActivityIndicator color={COLORS.dark} />
            ) : (
              <Text style={styles.generateText}>Generate My Plan</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.backBtn} onPress={() => setStep(3)}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },
  content: { padding: 24, paddingBottom: 48 },
  progressRow: { flexDirection: 'row', gap: 8, marginBottom: 32, justifyContent: 'center' },
  progressDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.darkSurface },
  progressDotActive: { backgroundColor: COLORS.primary, width: 24 },
  stepContainer: { gap: 16 },
  stepLabel: { fontSize: 12, color: COLORS.gray, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.white, lineHeight: 34 },
  body: { fontSize: 14, color: COLORS.gray, lineHeight: 20 },
  label: { fontSize: 13, color: COLORS.gray, fontWeight: '600', marginTop: 8 },
  input: { backgroundColor: COLORS.darkSurface, borderRadius: 12, padding: 16, color: COLORS.white, fontSize: 16 },
  optionRow: { flexDirection: 'row', gap: 10 },
  optionColumn: { gap: 10 },
  optionBtn: { flex: 1, backgroundColor: COLORS.darkSurface, borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  optionBtnActive: { borderColor: COLORS.primary, backgroundColor: '#1F2200' },
  optionText: { color: COLORS.gray, fontWeight: '600', fontSize: 14 },
  optionTextActive: { color: COLORS.primary },
  levelCard: { backgroundColor: COLORS.darkSurface, borderRadius: 12, padding: 16, borderWidth: 2, borderColor: 'transparent', gap: 12 },
  levelCardActive: { borderColor: COLORS.primary, backgroundColor: '#1F2200' },
  levelCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  levelLabel: { fontSize: 16, fontWeight: '700', color: COLORS.white },
  levelLabelActive: { color: COLORS.primary },
  levelSub: { fontSize: 13, color: COLORS.gray, marginTop: 2 },
  tierPill: { backgroundColor: COLORS.darkSurface, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: COLORS.lightGray },
  tierPillActive: { backgroundColor: COLORS.primary + '22', borderColor: COLORS.primary },
  tierPillText: { fontSize: 11, fontWeight: '800', color: COLORS.gray },
  tierPillTextActive: { color: COLORS.primary },
  levelDetail: { gap: 8, borderTopWidth: 1, borderTopColor: COLORS.primary + '30', paddingTop: 12 },
  levelDetailRow: { flexDirection: 'row', justifyContent: 'space-between' },
  levelDetailLabel: { fontSize: 13, color: COLORS.gray },
  levelDetailValue: { fontSize: 13, fontWeight: '700', color: COLORS.white },
  levelDetailNote: { fontSize: 12, color: COLORS.gray, lineHeight: 18, fontStyle: 'italic' },
  levelDetailHint: { fontSize: 11, color: COLORS.primary + 'AA', lineHeight: 16 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeInput: { flex: 1 },
  timeSep: { color: COLORS.white, fontSize: 24, fontWeight: '700' },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  nextBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 18, alignItems: 'center', marginTop: 8 },
  nextBtnSmall: { flex: 1, marginLeft: 12 },
  nextBtnDisabled: { opacity: 0.4 },
  nextText: { fontSize: 16, fontWeight: '800', color: COLORS.dark },
  backBtn: { paddingVertical: 12 },
  backText: { color: COLORS.gray, fontSize: 15 },
  summaryCard: { backgroundColor: COLORS.darkCard, borderRadius: 16, padding: 20, gap: 12 },
  summaryTitle: { fontSize: 12, color: COLORS.gray, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { color: COLORS.gray, fontSize: 14 },
  summaryValue: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  planPreview: { backgroundColor: COLORS.darkCard, borderRadius: 16, padding: 20, gap: 10 },
  planPreviewTitle: { fontSize: 14, fontWeight: '700', color: COLORS.primary, marginBottom: 4 },
  planPhase: { fontSize: 14, color: COLORS.white },
  generateBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 20, alignItems: 'center' },
  generateText: { fontSize: 17, fontWeight: '900', color: COLORS.dark, letterSpacing: 0.5 },
});
