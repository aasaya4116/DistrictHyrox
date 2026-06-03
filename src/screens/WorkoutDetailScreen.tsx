import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert, Modal, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { COLORS, WORKOUT_TYPE_COLORS, WORKOUT_TYPE_LABELS } from '../constants/hyrox';
import { Workout } from '../types';

// ─── Educational content per workout type ────────────────────────────────────
const WORKOUT_EDUCATION: Record<string, { why: string; science: string; hyroxLink: string }> = {
  easy_run: {
    why: 'Easy runs build your aerobic base — the engine that powers everything in Hyrox.',
    science: 'Running at a conversational pace trains your body to use fat as fuel efficiently and grows the density of mitochondria in your muscles. This is the foundation. Skipping easy runs to go harder is the #1 mistake endurance athletes make.',
    hyroxLink: 'Hyrox has 8 x 1km runs between every station. Your ability to recover between efforts depends entirely on the aerobic base you\'re building right now.',
  },
  tempo_run: {
    why: 'Tempo runs raise your lactate threshold — the point where effort becomes unsustainable.',
    science: 'At tempo pace (75-85% max HR), your body learns to clear lactate faster than it accumulates. This directly translates to being able to hold a harder pace on race day without blowing up between stations.',
    hyroxLink: 'In a Hyrox race, your 1km run pace determines everything. Doubles athletes who can hold a 5:30/km average consistently finish 15+ minutes faster than those who fade.',
  },
  long_run: {
    why: 'The long run is the single most important session of your week for Hyrox readiness.',
    science: 'Long slow distance (LSD) training increases stroke volume of your heart, trains your body to store more glycogen, and builds the mental toughness to keep moving when fatigued — exactly what miles 6-8 of a Hyrox feel like.',
    hyroxLink: 'Race day is 8km of running plus 8 stations. Your long run teaches your body what sustained effort feels like and how to keep moving through it.',
  },
  intervals: {
    why: 'Intervals develop raw speed and teach your body to recover quickly between hard efforts.',
    science: 'Short hard intervals improve your VO2 max — your body\'s maximum oxygen uptake capacity. A higher VO2 max means faster running AND faster recovery between Hyrox stations. The 60-90 second rest between reps simulates the brief "recovery" of transitioning from a station to the 1km run.',
    hyroxLink: 'Coming off a Sled Pull into a 1km run is brutal. Interval training conditions your cardiovascular system to handle exactly this kind of on/off demand.',
  },
  station_circuit: {
    why: 'Station work builds the specific strength and technique you need for the 8 Hyrox movements.',
    science: 'Hyrox stations are not traditional gym exercises — they\'re sustained efforts under fatigue. Training them in circuits after running teaches your body to perform while already aerobically stressed, which is exactly the race condition.',
    hyroxLink: 'Every Hyrox station immediately follows a 1km run. If you only train stations fresh in the gym, you\'ll be shocked at how much harder they feel on race day.',
  },
  partner_session: {
    why: 'Doubles is a team sport. Chemistry, communication, and split strategy are trained — not assumed.',
    science: 'Research on team endurance events shows that mismatched pacing between partners adds 8-12% to finish times. Training together lets you find your natural rhythm, calibrate effort cues, and develop non-verbal communication under fatigue.',
    hyroxLink: 'In Doubles, you run every kilometer together. If one partner pulls ahead instinctively, both athletes suffer. These sessions build the synchronization that saves minutes on race day.',
  },
  full_simulation: {
    why: 'Race simulations are dress rehearsals — they expose weaknesses before race day does.',
    science: 'Completing the full race format in training triggers specific physiological and psychological adaptations. Your body learns the exact sequence, your brain stops finding it novel, and your pacing becomes automatic rather than guesswork.',
    hyroxLink: 'First-time Hyrox athletes frequently go out too hard on run 1 and collapse by station 5. Race simulations teach you what your sustainable pace actually feels like under full race conditions.',
  },
  active_recovery: {
    why: 'Recovery sessions are not optional — they\'re where adaptation happens.',
    science: 'During easy movement, blood flow increases without adding muscular stress. This flushes metabolic waste from your muscles, reduces delayed onset muscle soreness (DOMS), and keeps your nervous system ready for the next hard session. Skipping recovery and doing more hard work is counterproductive.',
    hyroxLink: 'Hyrox training accumulates significant fatigue. Athletes who take recovery seriously arrive at each hard session 15-20% more ready — this compounds dramatically over 20 weeks.',
  },
  rest: {
    why: 'Rest is when your body actually gets stronger.',
    science: 'Training creates micro-damage in muscles and stress on your nervous system. Adaptation — getting fitter, stronger, faster — happens during rest when your body repairs and overcompensates. No rest means no adaptation. Sleep 7-9 hours.',
    hyroxLink: 'The athletes who show up to DC Hyrox in September strongest will not be the ones who trained the most. They\'ll be the ones who recovered the best.',
  },
  hyrox_mini: {
    why: 'Hyrox Minis hit every key movement in 30-45 minutes — the highest return-on-time training you can do.',
    science: 'Short, high-density circuits build both aerobic capacity and muscular endurance simultaneously. Repeating the Ski-Row-Burpee-Wall Ball-Run sequence trains your body to transition between modalities quickly, which is exactly what a Hyrox race demands every 1km. Two sessions per week builds a movement vocabulary your body can recall under race-day fatigue.',
    hyroxLink: 'Mini A is your standard conditioning hit. Mini B is shorter but faster — builds explosive output. Mini C leads with a 1km run then hits stations, which is the exact run→station pattern of the race. Rotate through all three so no weakness goes untrained.',
  },
  strength: {
    why: 'Functional strength supports every Hyrox station and protects you from injury.',
    science: 'Hyrox\'s sled, carry, and lunge stations require significant lower body and posterior chain strength. Strength training also increases tendon resilience, which reduces injury risk during high running volume phases.',
    hyroxLink: 'Weak glutes are the #1 reason athletes struggle with Sled Push and Sandbag Lunges. Building strength now pays off directly in those stations.',
  },
};

const RATING_EMOJIS = ['😫', '😕', '😐', '😊', '🔥'];

interface LastLog {
  completed_at: string;
  rating: number | null;
  perceived_effort: number | null;
  notes: string | null;
}

interface Props {
  workout: Workout | null;
  visible: boolean;
  onClose: () => void;
  onCompleted: () => void;
}

export default function WorkoutDetailScreen({ workout, visible, onClose, onCompleted }: Props) {
  const [logging, setLogging] = useState(false);
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [effort, setEffort] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [completing, setCompleting] = useState(false);
  const [lastLog, setLastLog] = useState<LastLog | null>(null);

  useEffect(() => {
    if (!visible || !workout) return;
    setLastLog(null);
    const workoutType = (workout as any).workout_type || workout.workoutType;

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      // Find all workouts of same type, then get most recent log for any of them
      supabase.from('workouts')
        .select('id')
        .eq('user_id', user.id)
        .eq('workout_type', workoutType)
        .neq('id', workout.id)
        .then(({ data: sameType }) => {
          if (!sameType?.length) return;
          const ids = sameType.map((w: any) => w.id);
          supabase.from('workout_logs')
            .select('completed_at, rating, perceived_effort, notes')
            .eq('user_id', user.id)
            .in('workout_id', ids)
            .order('completed_at', { ascending: false })
            .limit(1)
            .maybeSingle()
            .then(({ data }) => { if (data) setLastLog(data as LastLog); });
        });
    });
  }, [visible, workout]);

  if (!workout) return null;

  const typeColor = WORKOUT_TYPE_COLORS[workout.workoutType || (workout as any).workout_type] || COLORS.primary;
  const typeLabel = WORKOUT_TYPE_LABELS[workout.workoutType || (workout as any).workout_type] || '';
  const isRest = (workout.workoutType || (workout as any).workout_type) === 'rest';

  function resetForm() {
    setLogging(false);
    setNotes('');
    setRating(3);
    setEffort(3);
    setLastLog(null);
  }

  async function handleComplete() {
    setCompleting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('workout_logs').insert({
        user_id: user.id,
        workout_id: workout.id,
        completed_at: new Date().toISOString(),
        notes: notes || null,
        rating,
        perceived_effort: effort,
      });

      onCompleted();
      resetForm();
      onClose();
      Alert.alert('Nice work!', 'Workout logged. Keep showing up.');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setCompleting(false);
    }
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <ScrollView>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: typeColor + '30' }]}>
            <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
            <View style={[styles.badge, { backgroundColor: typeColor + '22' }]}>
              <Text style={[styles.badgeText, { color: typeColor }]}>{typeLabel}</Text>
            </View>
            <Text style={styles.title}>{workout.title}</Text>
            <Text style={styles.description}>{workout.description}</Text>

            {/* Meta */}
            <View style={styles.metaRow}>
              {(workout.durationMinutes || (workout as any).duration_minutes) > 0 && (
                <View style={styles.metaItem}>
                  <Text style={styles.metaValue}>{workout.durationMinutes || (workout as any).duration_minutes}</Text>
                  <Text style={styles.metaLabel}>min</Text>
                </View>
              )}
              {(workout.distanceKm || (workout as any).distance_km) && (
                <View style={styles.metaItem}>
                  <Text style={styles.metaValue}>{workout.distanceKm || (workout as any).distance_km}</Text>
                  <Text style={styles.metaLabel}>km</Text>
                </View>
              )}
              {(workout.isPartnerSession || (workout as any).is_partner_session) && (
                <View style={[styles.metaItem, styles.partnerMeta]}>
                  <Text style={[styles.metaValue, { color: COLORS.primary }]}>Partner</Text>
                  <Text style={styles.metaLabel}>session</Text>
                </View>
              )}
            </View>
          </View>

          {/* Workout Details */}
          {!isRest && (
            <View style={styles.detailsSection}>
              <Text style={styles.sectionTitle}>WORKOUT BREAKDOWN</Text>
              {(workout.details || (workout as any).details || []).map((detail: any, i: number) => (
                <View key={i} style={styles.detailCard}>
                  <View style={styles.detailNum}>
                    <Text style={styles.detailNumText}>{i + 1}</Text>
                  </View>
                  <View style={styles.detailContent}>
                    <Text style={styles.detailName}>{detail.name}</Text>
                    <View style={styles.detailMetaRow}>
                      {detail.sets && <Text style={styles.detailMeta}>{detail.sets} sets</Text>}
                      {detail.reps && <Text style={styles.detailMeta}>{detail.reps} reps</Text>}
                      {detail.distance && <Text style={styles.detailMeta}>{detail.distance}</Text>}
                      {detail.duration && <Text style={styles.detailMeta}>{detail.duration}</Text>}
                      {detail.rest && <Text style={styles.detailMeta}>Rest: {detail.rest}</Text>}
                    </View>
                    {detail.notes && <Text style={styles.detailNotes}>{detail.notes}</Text>}
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Why this workout? */}
          {(() => {
            const type = workout.workoutType || (workout as any).workout_type;
            const edu = WORKOUT_EDUCATION[type];
            if (!edu) return null;
            return <EducationCard edu={edu} />;
          })()}

          {/* Doubles tip */}
          {(workout.isPartnerSession || (workout as any).is_partner_session) && (
            <View style={styles.tipCard}>
              <Text style={styles.tipTitle}>Doubles Strategy Tip</Text>
              <Text style={styles.tipBody}>
                Communicate with your partner throughout. Decide splits before you start —
                don't negotiate mid-workout. The stronger runner should lead pacing cues.
              </Text>
            </View>
          )}

          {/* Log Section */}
          {!logging ? (
            <TouchableOpacity style={styles.completeBtn} onPress={() => setLogging(true)}>
              <Text style={styles.completeBtnText}>{isRest ? 'Mark Rest Day Done' : 'Log This Workout'}</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.logSection}>
              <Text style={styles.sectionTitle}>HOW DID IT GO?</Text>

              {/* Last time card */}
              {lastLog && (
                <View style={styles.lastLogCard}>
                  <Text style={styles.lastLogTitle}>Last time</Text>
                  <View style={styles.lastLogRow}>
                    <Text style={styles.lastLogDate}>
                      {new Date(lastLog.completed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </Text>
                    {lastLog.rating && (
                      <Text style={styles.lastLogEmoji}>{RATING_EMOJIS[lastLog.rating - 1]}</Text>
                    )}
                    {lastLog.perceived_effort && (
                      <Text style={styles.lastLogEffort}>Effort {lastLog.perceived_effort}/5</Text>
                    )}
                  </View>
                  {lastLog.notes ? (
                    <Text style={styles.lastLogNotes} numberOfLines={2}>{lastLog.notes}</Text>
                  ) : null}
                </View>
              )}

              <Text style={styles.logLabel}>Perceived Effort (1=Easy, 5=All Out)</Text>
              <View style={styles.ratingRow}>
                {[1, 2, 3, 4, 5].map(n => (
                  <TouchableOpacity
                    key={n}
                    style={[styles.ratingBtn, effort === n && styles.ratingBtnActive]}
                    onPress={() => setEffort(n as any)}
                  >
                    <Text style={[styles.ratingText, effort === n && styles.ratingTextActive]}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.logLabel}>Overall Rating</Text>
              <View style={styles.ratingRow}>
                {RATING_EMOJIS.map((emoji, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[styles.emojiBtn, rating === i + 1 && styles.emojiBtnActive]}
                    onPress={() => setRating((i + 1) as any)}
                  >
                    <Text style={styles.emoji}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.logLabel}>Notes (optional)</Text>
              <TextInput
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="How'd it feel? Any PRs? Partner notes..."
                placeholderTextColor={COLORS.gray}
                multiline
                numberOfLines={3}
              />

              <TouchableOpacity
                style={[styles.saveBtn, completing && styles.saveBtnDisabled]}
                onPress={handleComplete}
                disabled={completing}
              >
                <Text style={styles.saveBtnText}>Save & Complete</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setLogging(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.bottomPad} />
        </ScrollView>
      </View>
    </Modal>
  );
}

function EducationCard({ edu }: { edu: { why: string; science: string; hyroxLink: string } }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={eduStyles.card}>
      <TouchableOpacity style={eduStyles.header} onPress={() => setExpanded(e => !e)} activeOpacity={0.7}>
        <View style={eduStyles.headerLeft}>
          <Ionicons name="bulb-outline" size={16} color={COLORS.primary} />
          <Text style={eduStyles.headerText}>Why this workout?</Text>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.gray} />
      </TouchableOpacity>
      <Text style={eduStyles.why}>{edu.why}</Text>
      {expanded && (
        <>
          <View style={eduStyles.divider} />
          <Text style={eduStyles.sectionLabel}>THE SCIENCE</Text>
          <Text style={eduStyles.body}>{edu.science}</Text>
          <View style={eduStyles.divider} />
          <Text style={eduStyles.sectionLabel}>HYROX CONNECTION</Text>
          <Text style={eduStyles.body}>{edu.hyroxLink}</Text>
        </>
      )}
    </View>
  );
}

const eduStyles = StyleSheet.create({
  card: {
    margin: 20,
    marginBottom: 0,
    backgroundColor: '#1A1F00',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
    gap: 8,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  why: { fontSize: 14, color: COLORS.white, lineHeight: 20, fontWeight: '500' },
  divider: { height: 1, backgroundColor: COLORS.primary + '20' },
  sectionLabel: { fontSize: 10, fontWeight: '800', color: COLORS.primary + 'AA', letterSpacing: 1.5 },
  body: { fontSize: 13, color: COLORS.gray, lineHeight: 20 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },
  header: { padding: 24, paddingTop: 48, borderBottomWidth: 1, gap: 10 },
  closeBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.darkSurface,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  closeBtnText: { color: COLORS.gray, fontSize: 14, fontWeight: '700' },
  badge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: '900', color: COLORS.white, lineHeight: 33 },
  description: { fontSize: 14, color: COLORS.gray, lineHeight: 20 },
  metaRow: { flexDirection: 'row', gap: 16, marginTop: 4 },
  metaItem: { alignItems: 'center' },
  partnerMeta: { backgroundColor: '#1F2200', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  metaValue: { fontSize: 22, fontWeight: '900', color: COLORS.white },
  metaLabel: { fontSize: 11, color: COLORS.gray },
  detailsSection: { padding: 24, gap: 10 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: COLORS.gray, letterSpacing: 1.5, marginBottom: 4 },
  detailCard: {
    backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 14,
    flexDirection: 'row', gap: 12, alignItems: 'flex-start',
  },
  detailNum: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.darkSurface,
    alignItems: 'center', justifyContent: 'center',
  },
  detailNumText: { color: COLORS.gray, fontSize: 12, fontWeight: '700' },
  detailContent: { flex: 1, gap: 4 },
  detailName: { fontSize: 15, fontWeight: '700', color: COLORS.white },
  detailMetaRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  detailMeta: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  detailNotes: { fontSize: 12, color: COLORS.gray, lineHeight: 17 },
  tipCard: {
    margin: 20, backgroundColor: '#1F2200', borderRadius: 14, padding: 16, gap: 6,
    borderWidth: 1, borderColor: COLORS.primary + '40',
  },
  tipTitle: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  tipBody: { fontSize: 13, color: COLORS.gray, lineHeight: 19 },
  completeBtn: {
    margin: 20, backgroundColor: COLORS.primary, borderRadius: 14, padding: 18, alignItems: 'center',
  },
  completeBtnText: { fontSize: 16, fontWeight: '900', color: COLORS.dark },
  logSection: { padding: 20, gap: 12 },
  lastLogCard: {
    backgroundColor: COLORS.darkSurface, borderRadius: 12, padding: 14, gap: 6,
    borderLeftWidth: 3, borderLeftColor: COLORS.primary + '60',
  },
  lastLogTitle: { fontSize: 10, fontWeight: '700', color: COLORS.gray, letterSpacing: 1, textTransform: 'uppercase' },
  lastLogRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lastLogDate: { fontSize: 13, color: COLORS.white, fontWeight: '600' },
  lastLogEmoji: { fontSize: 16 },
  lastLogEffort: { fontSize: 12, color: COLORS.gray },
  lastLogNotes: { fontSize: 12, color: COLORS.gray, lineHeight: 17 },
  logLabel: { fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  ratingRow: { flexDirection: 'row', gap: 10 },
  ratingBtn: {
    flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 10,
    backgroundColor: COLORS.darkSurface, borderWidth: 2, borderColor: 'transparent',
  },
  ratingBtnActive: { borderColor: COLORS.primary, backgroundColor: '#1F2200' },
  ratingText: { fontSize: 16, color: COLORS.gray, fontWeight: '700' },
  ratingTextActive: { color: COLORS.primary },
  emojiBtn: {
    flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10,
    backgroundColor: COLORS.darkSurface, borderWidth: 2, borderColor: 'transparent',
  },
  emojiBtnActive: { borderColor: COLORS.primary },
  emoji: { fontSize: 22 },
  notesInput: {
    backgroundColor: COLORS.darkSurface, borderRadius: 12, padding: 14,
    color: COLORS.white, fontSize: 14, minHeight: 80, textAlignVertical: 'top',
  },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 18, alignItems: 'center' },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { fontSize: 16, fontWeight: '900', color: COLORS.dark },
  cancelText: { color: COLORS.gray, fontSize: 14, textAlign: 'center', paddingVertical: 8 },
  bottomPad: { height: 40 },
});
