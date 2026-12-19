import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { Card, PrimaryButton } from '@/src/components/ui';
import { RADIUS } from '@/src/theme/tokens';

const GENDERS = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Other', value: 'other' },
];

export default function SignupScreen() {
  const { theme } = useCareTheme();
  const { signup } = useAuth();
  const params = useLocalSearchParams<{ redirect?: string }>();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async () => {
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await signup({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        gender: gender || undefined,
        blood_group: bloodGroup.trim() || undefined,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (params.redirect) {
        router.replace(params.redirect as never);
      } else {
        router.replace('/(tabs)');
      }
    } catch (err: any) {
      setError(err?.message || 'Could not create account.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <LinearGradient colors={theme.heroGradient} style={styles.hero}>
            <View style={styles.heroTop}>
              <Text style={styles.brandText}>CarePulse Patient</Text>
              <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#ffffff" />
              </Pressable>
            </View>
            <Text style={styles.heroTitle}>Create Your Account</Text>
            <Text style={styles.heroSub}>
              Book doctor slots instantly, get turn-by-turn routes, digital PDF prescriptions, and follow-up reminders.
            </Text>
          </LinearGradient>

          <View style={styles.body}>
            <Card style={{ padding: 18 }}>
              {error ? (
                <View style={[styles.errorBox, { backgroundColor: theme.dangerSoft }]}>
                  <Ionicons name="alert-circle" size={18} color={theme.danger} />
                  <Text style={{ flex: 1, color: theme.danger, fontSize: 13, fontWeight: '600' }}>
                    {error}
                  </Text>
                </View>
              ) : null}

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Full Name *</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Aarav Sharma"
                placeholderTextColor={theme.muted}
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Email Address *</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={theme.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Mobile / WhatsApp Number</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+91 9876543210"
                placeholderTextColor={theme.muted}
                keyboardType="phone-pad"
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Password (min 8 chars) *</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Create a strong password"
                placeholderTextColor={theme.muted}
                secureTextEntry
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Gender (optional)</Text>
              <View style={styles.chipRow}>
                {GENDERS.map((g) => {
                  const active = gender === g.value;
                  return (
                    <Pressable
                      key={g.value}
                      onPress={() => setGender(active ? '' : g.value)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceRaised,
                          borderColor: active ? theme.primary : theme.borderStrong,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#fff' : theme.inkSecondary, fontWeight: '700', fontSize: 13 }}>
                        {g.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Blood Group (optional)</Text>
              <TextInput
                value={bloodGroup}
                onChangeText={setBloodGroup}
                placeholder="e.g. O+, B+, AB-"
                placeholderTextColor={theme.muted}
                autoCapitalize="characters"
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <PrimaryButton
                title="Create Account"
                onPress={handleSignup}
                loading={submitting}
                icon="person-add-outline"
                style={{ marginTop: 18 }}
              />

              <View style={styles.footerRow}>
                <Text style={{ color: theme.muted, fontSize: 13.5 }}>Already have an account?</Text>
                <Pressable
                  onPress={() =>
                    router.replace({
                      pathname: '/login',
                      params: params.redirect ? { redirect: params.redirect } : undefined,
                    })
                  }
                >
                  <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13.5 }}>Sign In</Text>
                </Pressable>
              </View>
            </Card>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  brandText: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#ffffff', fontSize: 24, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 13, marginTop: 6, lineHeight: 19 },
  body: { padding: 18, marginTop: -12 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: RADIUS.sm,
    marginBottom: 8,
  },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  chipRow: { flexDirection: 'row', gap: 10 },
  chip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  footerRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 18 },
});
