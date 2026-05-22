import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Alert, Share, ActivityIndicator, RefreshControl, TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { COLORS, FITNESS_TIERS } from '../constants/hyrox';

interface GroupMember {
  userId: string;
  name: string;
  fitnessTier: number;
  sex: string;
}

interface GroupInfo {
  id: string;
  name: string;
  inviteCode: string;
  raceDate: string;
  memberCount: number;
}

export default function GroupScreen() {
  const insets = useSafeAreaInsets();
  const [group, setGroup] = useState<GroupInfo | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [mode, setMode] = useState<'none' | 'create' | 'join'>('none');

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase.from('profiles').select('group_id').eq('id', user.id).single();

    if (profile?.group_id) {
      const [{ data: groupData }, { data: memberData }] = await Promise.all([
        supabase.from('groups').select('*').eq('id', profile.group_id).single(),
        supabase.from('group_members')
          .select('user_id, profiles(name, fitness_tier, sex)')
          .eq('group_id', profile.group_id),
      ]);

      if (groupData) {
        setGroup({
          id: groupData.id,
          name: groupData.name,
          inviteCode: groupData.invite_code,
          raceDate: groupData.race_date,
          memberCount: memberData?.length || 0,
        });
      }
      if (memberData) {
        setMembers(memberData.map((m: any) => ({
          userId: m.user_id,
          name: m.profiles?.name || 'Unknown',
          fitnessTier: m.profiles?.fitness_tier || 2,
          sex: m.profiles?.sex || 'male',
        })));
      }
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleShare() {
    if (!group) return;
    await Share.share({
      message: `Join my Hyrox training group "${group.name}"!\n\nDownload the Hyrox Readiness app and enter code: ${group.inviteCode}\n\nSee you at DC Hyrox! 💪`,
    });
  }

  async function handleCreate() {
    if (!groupName.trim()) return;
    setCreating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const { data: newGroup, error } = await supabase.from('groups').insert({
        name: groupName.trim(),
        invite_code: code,
        created_by: user.id,
        race_date: '2026-09-01',
      }).select().single();
      if (error) throw error;
      await supabase.from('group_members').insert({ group_id: newGroup.id, user_id: user.id });
      await supabase.from('profiles').update({ group_id: newGroup.id }).eq('id', user.id);
      load();
      setMode('none');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleJoin() {
    if (!joinCode.trim()) return;
    setCreating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: foundGroup } = await supabase
        .from('groups').select('*').eq('invite_code', joinCode.toUpperCase().trim()).single();
      if (!foundGroup) {
        Alert.alert('Not Found', 'No group with that code. Double-check and try again.');
        return;
      }
      await supabase.from('group_members').insert({ group_id: foundGroup.id, user_id: user.id });
      await supabase.from('profiles').update({ group_id: foundGroup.id }).eq('id', user.id);
      load();
      setMode('none');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return <View style={styles.loadingContainer}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  }

  // No group yet
  if (!group) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>Training Group</Text>
        <Text style={styles.subtitle}>Train together, stay accountable.</Text>

        {mode === 'none' && (
          <View style={styles.optionCards}>
            <TouchableOpacity style={styles.optionCard} onPress={() => setMode('create')}>
              <Text style={styles.optionIcon}>＋</Text>
              <Text style={styles.optionTitle}>Create a Group</Text>
              <Text style={styles.optionSub}>You're the first — invite your crew</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.optionCard} onPress={() => setMode('join')}>
              <Text style={styles.optionIcon}>→</Text>
              <Text style={styles.optionTitle}>Join with Code</Text>
              <Text style={styles.optionSub}>Enter a 6-character invite code</Text>
            </TouchableOpacity>
          </View>
        )}

        {mode === 'create' && (
          <View style={styles.formCard}>
            <Text style={styles.formLabel}>Group name</Text>
            <TextInput
              style={styles.input}
              value={groupName}
              onChangeText={setGroupName}
              placeholder="e.g. DC Hyrox Crew"
              placeholderTextColor={COLORS.gray}
            />
            <TouchableOpacity style={styles.actionBtn} onPress={handleCreate} disabled={creating || !groupName.trim()}>
              {creating ? <ActivityIndicator color={COLORS.dark} /> : <Text style={styles.actionBtnText}>Create Group</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode('none')}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        {mode === 'join' && (
          <View style={styles.formCard}>
            <Text style={styles.formLabel}>Invite code</Text>
            <TextInput
              style={styles.input}
              value={joinCode}
              onChangeText={setJoinCode}
              placeholder="ABC123"
              placeholderTextColor={COLORS.gray}
              autoCapitalize="characters"
              maxLength={6}
            />
            <TouchableOpacity style={styles.actionBtn} onPress={handleJoin} disabled={creating || !joinCode.trim()}>
              {creating ? <ActivityIndicator color={COLORS.dark} /> : <Text style={styles.actionBtnText}>Join Group</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode('none')}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 8 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.primary} />}
    >
      {/* Group Card */}
      <View style={styles.groupCard}>
        <Text style={styles.groupName}>{group.name}</Text>
        <Text style={styles.groupSub}>{group.memberCount} member{group.memberCount !== 1 ? 's' : ''} · DC Hyrox Sep 2026</Text>

        <View style={styles.inviteRow}>
          <View style={styles.codeBox}>
            <Text style={styles.codeLabel}>INVITE CODE</Text>
            <Text style={styles.codeValue}>{group.inviteCode}</Text>
          </View>
          <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
            <Text style={styles.shareBtnText}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Members */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>MEMBERS</Text>
        {members.map((member, i) => {
          const tier = FITNESS_TIERS[member.fitnessTier as 1 | 2 | 3 | 4];
          return (
            <View key={member.userId} style={styles.memberCard}>
              <View style={styles.memberAvatar}>
                <Text style={styles.memberAvatarText}>{member.name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{member.name}</Text>
                <Text style={styles.memberTier}>{tier?.label} · {member.sex === 'male' ? 'M' : 'F'}</Text>
              </View>
              <View style={styles.memberTarget}>
                <Text style={styles.memberTargetValue}>{tier?.targetFinishMin}</Text>
                <Text style={styles.memberTargetLabel}>min target</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Doubles Pairings Hint */}
      {members.length >= 2 && (
        <View style={styles.pairingsCard}>
          <Text style={styles.pairingsTitle}>Doubles Pairings</Text>
          <Text style={styles.pairingsBody}>
            For best results, pair athletes of similar fitness tiers. The group has {members.length} members —
            that's {Math.floor(members.length / 2)} potential Doubles team{Math.floor(members.length / 2) !== 1 ? 's' : ''}.
            Training as a consistent pair builds race-day chemistry.
          </Text>
        </View>
      )}

      <View style={styles.bottomPad} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },
  loadingContainer: { flex: 1, backgroundColor: COLORS.dark, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 24, gap: 20 },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.white },
  subtitle: { fontSize: 14, color: COLORS.gray },
  optionCards: { gap: 12, marginTop: 8 },
  optionCard: {
    backgroundColor: COLORS.darkCard, borderRadius: 16, padding: 20, gap: 6,
    borderWidth: 1, borderColor: COLORS.lightGray,
  },
  optionIcon: { fontSize: 28, color: COLORS.primary, fontWeight: '300' },
  optionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.white },
  optionSub: { fontSize: 13, color: COLORS.gray },
  formCard: { backgroundColor: COLORS.darkCard, borderRadius: 16, padding: 20, gap: 12 },
  formLabel: { fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  input: { backgroundColor: COLORS.darkSurface, borderRadius: 12, padding: 16, color: COLORS.white, fontSize: 16 },
  actionBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  actionBtnText: { fontSize: 15, fontWeight: '800', color: COLORS.dark },
  cancelText: { color: COLORS.gray, fontSize: 14, textAlign: 'center', paddingVertical: 4 },
  groupCard: { margin: 20, backgroundColor: COLORS.darkCard, borderRadius: 20, padding: 20, gap: 10 },
  groupName: { fontSize: 26, fontWeight: '900', color: COLORS.white },
  groupSub: { fontSize: 13, color: COLORS.gray },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  codeBox: { flex: 1, backgroundColor: COLORS.darkSurface, borderRadius: 12, padding: 12 },
  codeLabel: { fontSize: 9, color: COLORS.gray, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  codeValue: { fontSize: 24, fontWeight: '900', color: COLORS.primary, letterSpacing: 4 },
  shareBtn: { backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 14 },
  shareBtnText: { fontSize: 14, fontWeight: '800', color: COLORS.dark },
  section: { paddingHorizontal: 20, gap: 10 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: COLORS.gray, letterSpacing: 1.5 },
  memberCard: {
    backgroundColor: COLORS.darkCard, borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  memberAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.primary + '22', alignItems: 'center', justifyContent: 'center',
  },
  memberAvatarText: { color: COLORS.primary, fontWeight: '800', fontSize: 16 },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 15, fontWeight: '700', color: COLORS.white },
  memberTier: { fontSize: 12, color: COLORS.gray, marginTop: 1 },
  memberTarget: { alignItems: 'center' },
  memberTargetValue: { fontSize: 20, fontWeight: '900', color: COLORS.white },
  memberTargetLabel: { fontSize: 10, color: COLORS.gray },
  pairingsCard: { margin: 20, backgroundColor: '#1F2200', borderRadius: 14, padding: 16, gap: 6, borderWidth: 1, borderColor: COLORS.primary + '30' },
  pairingsTitle: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  pairingsBody: { fontSize: 13, color: COLORS.gray, lineHeight: 19 },
  bottomPad: { height: 32 },
});
