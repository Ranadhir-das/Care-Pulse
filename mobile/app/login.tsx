import React, { useEffect, useState } from 'react';
import {
  Alert,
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
import { careApi, getActiveApiBaseUrl } from '@/src/lib/api';
import { Card, PrimaryButton, ServerConfigModal } from '@/src/components/ui';
import { RADIUS } from '@/src/theme/tokens';

export default function LoginScreen() {
  const { theme } = useCareTheme();
  const { login } = useAuth();
  const params = useLocalSearchParams<{ redirect?: string }>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverModal, setServerModal] = useState(false);
  const [apiState, setApiState] = useState<'checking' | 'online' | 'offline'>('checking');
  const [apiUrl, setApiUrl] = useState('');

  const checkServer = async () => {
    setApiState('checking');
    const url = await getActiveApiBaseUrl();
    setApiUrl(url);
    try {
      await careApi.health();
      setApiState('online');
    } catch {
      setApiState('offline');
    }
  };

  useEffect(() => {
    checkServer();
  }, []);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (signedIn.role === 'admin') {
        Alert.alert(
          'Admin Signed In',
          'Full Admin controls are on the CarePulse Web Portal. You can still browse doctors and appointments here.'
        );
      }
      if (params.redirect && signedIn.role !== 'clinic') {
        router.replace(params.redirect as never);
      } else {
        router.replace('/(tabs)');
      }
    } catch (err: any) {
      setError(err?.message || 'Sign in failed. Please verify your credentials.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <LinearGradient colors={theme.heroGradient} style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.brandRow}>
                <View style={styles.brandIcon}>
                  <Ionicons name="pulse" size={22} color="#2563eb" />
                </View>
                <Text style={styles.brandText}>CarePulse</Text>
              </View>
              <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#ffffff" />
              </Pressable>
            </View>
            <Text style={styles.heroTitle}>Welcome Back</Text>
            <Text style={styles.heroSub}>
              Sign in as a Patient to book slots & view PDF prescriptions, or as a Clinic for fast queue check-in.
            </Text>
          </LinearGradient>

          <View style={styles.body}>
            <Pressable
              onPress={() => setServerModal(true)}
              style={[
                styles.serverBar,
                {
                  backgroundColor: theme.surface,
                  borderColor: apiState === 'offline' ? theme.danger : theme.border,
                },
              ]}
            >
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor:
                      apiState === 'online'
                        ? theme.success
                        : apiState === 'offline'
                          ? theme.danger
                          : theme.warning,
                  },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.serverTitle, { color: theme.ink }]}>
                  {apiState === 'online'
                    ? 'Server Connected'
                    : apiState === 'offline'
                      ? 'Server Unreachable — Tap to configure'
                      : 'Checking CarePulse server...'}
                </Text>
                <Text style={{ fontSize: 11.5, color: theme.muted }} numberOfLines={1}>
                  {apiUrl}
                </Text>
              </View>
              <Ionicons name="settings-outline" size={18} color={theme.primary} />
            </Pressable>

            <Card style={styles.formCard}>
              <Text style={[styles.quickLabel, { color: theme.muted }]}>Quick Demo Fill</Text>
              <View style={styles.demoRow}>
                <Pressable
                  onPress={() => fillDemo('user1@gmail.com', 'Patient@1234')}
                  style={[styles.demoChip, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder }]}
                >
                  <Ionicons name="person" size={14} color={theme.primary} />
                  <Text style={[styles.demoText, { color: theme.primary }]}>Patient Demo</Text>
                </Pressable>
                <Pressable
                  onPress={() => fillDemo('store1@gmail.com', 'Clinic@1234')}
                  style={[styles.demoChip, { backgroundColor: theme.successSoft, borderColor: theme.successSoft }]}
                >
                  <Ionicons name="business" size={14} color={theme.success} />
                  <Text style={[styles.demoText, { color: theme.success }]}>Clinic Mode Demo</Text>
                </Pressable>
              </View>

              {error ? (
                <View style={[styles.errorBox, { backgroundColor: theme.dangerSoft }]}>
                  <Ionicons name="alert-circle" size={18} color={theme.danger} />
                  <Text style={{ flex: 1, color: theme.danger, fontSize: 13, fontWeight: '600' }}>
                    {error}
                  </Text>
                </View>
              ) : null}

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={theme.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <Text style={[styles.label, { color: theme.inkSecondary }]}>Password</Text>
              <View style={[styles.passwordWrap, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong }]}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter password"
                  placeholderTextColor={theme.muted}
                  secureTextEntry={!showPass}
                  style={[styles.passwordInput, { color: theme.ink }]}
                />
                <Pressable onPress={() => setShowPass((p) => !p)} hitSlop={8}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={theme.muted} />
                </Pressable>
              </View>

              <PrimaryButton
                title="Sign In"
                onPress={handleLogin}
                loading={submitting}
                icon="log-in-outline"
                style={{ marginTop: 18 }}
              />

              <View style={styles.footerRow}>
                <Text style={{ color: theme.muted, fontSize: 13.5 }}>New patient?</Text>
                <Pressable
                  onPress={() =>
                    router.replace({
                      pathname: '/signup',
                      params: params.redirect ? { redirect: params.redirect } : undefined,
                    })
                  }
                >
                  <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13.5 }}>
                    Create Patient Account
                  </Text>
                </Pressable>
              </View>
            </Card>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ServerConfigModal
        visible={serverModal}
        onClose={() => {
          setServerModal(false);
          checkServer();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 30,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#ffffff', fontSize: 26, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 13.5, marginTop: 6, lineHeight: 20 },
  body: { padding: 18, gap: 14, marginTop: -12 },
  serverBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  serverTitle: { fontSize: 13, fontWeight: '700' },
  formCard: { padding: 18 },
  quickLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  demoRow: { flexDirection: 'row', gap: 10, marginTop: 8, marginBottom: 14 },
  demoChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  demoText: { fontSize: 12.5, fontWeight: '700' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: RADIUS.sm,
    marginBottom: 10,
  },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
  },
  passwordInput: { flex: 1, paddingVertical: 12, fontSize: 15 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
  },
});
