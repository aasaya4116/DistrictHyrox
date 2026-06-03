import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  Image, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../lib/supabase';
import { COLORS } from '../constants/hyrox';

const { width, height } = Dimensions.get('window');

// Hero image — athlete competing in Hyrox (wall balls station)
const HERO_IMAGE = 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800&q=80';

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!email || !password) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signup') {
        if (!name) { Alert.alert('Missing name', 'Please enter your name.'); return; }
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        Alert.alert('Check your email', 'We sent you a confirmation link. Click it to activate your account.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      {/* Hero Image */}
      <Image
        source={{ uri: HERO_IMAGE }}
        style={styles.heroImage}
        resizeMode="cover"
      />

      {/* Dark gradient overlay */}
      <LinearGradient
        colors={['transparent', 'rgba(26,26,26,0.6)', COLORS.dark]}
        locations={[0, 0.45, 0.75]}
        style={styles.gradient}
      />

      {/* Logo overlay on image */}
      <View style={styles.logoOverlay}>
        <Text style={styles.logo}>DISTRICT ROXSTAR</Text>
        <Text style={styles.tagline}>Built for Hyrox. Built for you.</Text>
      </View>

      {/* Form sheet */}
      <KeyboardAvoidingView
        style={styles.sheet}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Mode Toggle */}
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, mode === 'login' && styles.toggleActive]}
            onPress={() => setMode('login')}
          >
            <Text style={[styles.toggleText, mode === 'login' && styles.toggleTextActive]}>Log In</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, mode === 'signup' && styles.toggleActive]}
            onPress={() => setMode('signup')}
          >
            <Text style={[styles.toggleText, mode === 'signup' && styles.toggleTextActive]}>Sign Up</Text>
          </TouchableOpacity>
        </View>

        {/* Form */}
        <View style={styles.form}>
          {mode === 'signup' && (
            <TextInput
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor={COLORS.gray}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor={COLORS.gray}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={COLORS.gray}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color={COLORS.dark} />
            ) : (
              <Text style={styles.submitText}>{mode === 'login' ? 'Log In' : 'Create Account'}</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <Text style={styles.footerLink} onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}>
            {mode === 'login' ? 'Sign Up' : 'Log In'}
          </Text>
        </Text>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.dark },

  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width,
    height: height * 0.58,
  },

  gradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    width,
    height: height * 0.72,
  },

  logoOverlay: {
    position: 'absolute',
    top: height * 0.12,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  logo: {
    fontSize: 36,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: 6,
  },
  tagline: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    letterSpacing: 1.5,
    marginTop: 6,
    fontWeight: '500',
  },

  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.dark,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 28,
    paddingBottom: 48,
    gap: 16,
  },

  toggleRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.darkSurface,
    borderRadius: 14,
    padding: 4,
  },
  toggleBtn: { flex: 1, paddingVertical: 11, alignItems: 'center', borderRadius: 11 },
  toggleActive: { backgroundColor: COLORS.primary },
  toggleText: { fontSize: 14, fontWeight: '700', color: COLORS.gray },
  toggleTextActive: { color: COLORS.dark },

  form: { gap: 12 },
  input: {
    backgroundColor: COLORS.darkSurface,
    borderRadius: 14,
    padding: 16,
    color: COLORS.white,
    fontSize: 16,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: { fontSize: 16, fontWeight: '900', color: COLORS.dark, letterSpacing: 0.5 },

  footerText: { textAlign: 'center', color: COLORS.gray, fontSize: 14 },
  footerLink: { color: COLORS.primary, fontWeight: '700' },
});
