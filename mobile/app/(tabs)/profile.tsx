import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { getActiveApiBaseUrl } from '@/src/lib/api';
import { Card, OutlineButton, PrimaryButton, ServerConfigModal, StatusPill } from '@/src/components/ui';
import { RADIUS } from '@/src/theme/tokens';

export default function ProfileTab() {
  const { theme, isDark, toggleTheme } = useCareTheme();
  const { user, isClinic, unreadCount, logout, updateProfile } = useAuth();

  const [apiUrl, setApiUrl] = useState('');
  const [serverModal, setServerModal] = useState(false);
  const [editModal, setEditModal] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getActiveApiBaseUrl().then(setApiUrl);
  }, [serverModal]);

  const openEditProfile = () => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setGender(user.gender || '');
    setDob(user.dob ? String(user.dob).slice(0, 10) : '');
    setBloodGroup(user.blood_group || '');
    setAddress(user.address || '');
    setEditModal(true);
  };

  const handleSaveProfile = async () => {
    if (name.trim().length < 2) {
      Alert.alert('Name Required', 'Please enter at least 2 characters for your name.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
        gender: gender || undefined,
        dob: dob.trim() || undefined,
        blood_group: bloodGroup.trim() || undefined,
        address: address.trim() || undefined,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setEditModal(false);
      Alert.alert('Saved', 'Your health profile has been updated.');
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Sign out of CarePulse on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(tabs)');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <LinearGradient colors={theme.heroGradient} style={styles.hero}>
          <View style={styles.avatar}>
            <Ionicons name={isClinic ? 'business' : 'person'} size={28} color="#2563eb" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroName}>{user ? user.name : 'CarePulse Guest'}</Text>
            <Text style={styles.heroEmail}>
              {user ? user.email : 'Sign in to sync with your web dashboard'}
            </Text>
            {user ? (
              <View style={{ marginTop: 6 }}>
                <StatusPill
                  label={
                    user.role === 'clinic'
                      ? `Clinic Mode · ${user.clinic?.name || ''}`
                      : user.role === 'admin'
                        ? 'Admin Account'
                        : 'Patient Account'
                  }
                  tone="primary"
                />
              </View>
            ) : null}
          </View>
        </LinearGradient>

        <View style={styles.body}>
          {!user ? (
            <Card style={{ gap: 10 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: theme.ink }}>
                Access Your CarePulse Account
              </Text>
              <Text style={{ fontSize: 13.5, color: theme.muted, lineHeight: 20 }}>
                Use the same login as the CarePulse browser dashboard. Book slots, track tokens, print PDF prescriptions, or manage your clinic queue.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <PrimaryButton
                  title="Sign In"
                  icon="log-in-outline"
                  compact
                  onPress={() => router.push('/login')}
                  style={{ flex: 1 }}
                />
                <OutlineButton
                  title="Sign Up"
                  icon="person-add-outline"
                  compact
                  onPress={() => router.push('/signup')}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ) : (
            <>
              {/* Account / Clinic Details */}
              <Card style={{ gap: 10 }}>
                <View style={styles.rowBetween}>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.ink }}>
                    {isClinic ? 'Clinic Information' : 'Health Profile'}
                  </Text>
                  <Pressable onPress={openEditProfile}>
                    <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13.5 }}>Edit</Text>
                  </Pressable>
                </View>

                {isClinic && user.clinic ? (
                  <>
                    <DetailRow label="Clinic" value={user.clinic.name} />
                    <DetailRow label="Address" value={user.clinic.address} />
                    <DetailRow label="Phone" value={user.clinic.phone} />
                    <DetailRow label="Hours" value={user.clinic.opening_hours || 'Open daily'} />
                  </>
                ) : (
                  <>
                    <DetailRow label="Phone" value={user.phone || 'Not added'} />
                    <DetailRow label="Gender" value={user.gender ? user.gender.toUpperCase() : 'Not added'} />
                    <DetailRow label="Blood Group" value={user.blood_group || 'Not added'} />
                    <DetailRow label="Address" value={user.address || 'Not added'} />
                  </>
                )}
              </Card>
            </>
          )}

          {/* Preferences & Tools */}
          <Card padded={false} style={{ overflow: 'hidden' }}>
            {user ? (
              <Pressable
                onPress={() => router.push('/notifications')}
                style={[styles.menuRow, { borderBottomColor: theme.border }]}
              >
                <View style={[styles.menuIcon, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name="notifications-outline" size={19} color={theme.primary} />
                </View>
                <Text style={[styles.menuLabel, { color: theme.ink }]}>Notifications & Alerts</Text>
                {unreadCount > 0 ? <StatusPill label={`${unreadCount} new`} tone="danger" /> : null}
                <Ionicons name="chevron-forward" size={18} color={theme.muted} />
              </Pressable>
            ) : null}

            <View style={[styles.menuRow, { borderBottomColor: theme.border }]}>
              <View style={[styles.menuIcon, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name={isDark ? 'moon' : 'sunny'} size={19} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuLabel, { color: theme.ink }]}>Dark Mode</Text>
                <Text style={{ fontSize: 12, color: theme.muted }}>
                  {isDark ? 'Dark navy theme active' : 'Light blue & white theme active'}
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: theme.borderStrong, true: theme.primary }}
                thumbColor="#ffffff"
              />
            </View>

            <Pressable onPress={() => setServerModal(true)} style={[styles.menuRow, { borderBottomWidth: 0 }]}>
              <View style={[styles.menuIcon, { backgroundColor: theme.successSoft }]}>
                <Ionicons name="server-outline" size={19} color={theme.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuLabel, { color: theme.ink }]}>API Server Connection</Text>
                <Text style={{ fontSize: 12, color: theme.muted }} numberOfLines={1}>
                  {apiUrl || 'Auto-detecting Wi-Fi LAN...'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.muted} />
            </Pressable>
          </Card>

          {user ? (
            <OutlineButton
              title="Sign Out"
              icon="log-out-outline"
              tone="danger"
              onPress={handleLogout}
            />
          ) : null}
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.rowBetween, { marginBottom: 8 }]}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: theme.ink }}>Edit Profile</Text>
              <Pressable onPress={() => setEditModal(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={theme.muted} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
              <Text style={[styles.lbl, { color: theme.inkSecondary }]}>Full Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <Text style={[styles.lbl, { color: theme.inkSecondary }]}>Phone</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <Text style={[styles.lbl, { color: theme.inkSecondary }]}>Gender (male / female / other)</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['male', 'female', 'other'].map((g) => (
                  <Pressable
                    key={g}
                    onPress={() => setGender(gender === g ? '' : g)}
                    style={[
                      styles.gChip,
                      {
                        backgroundColor: gender === g ? theme.primary : theme.surfaceRaised,
                        borderColor: gender === g ? theme.primary : theme.borderStrong,
                      },
                    ]}
                  >
                    <Text style={{ color: gender === g ? '#fff' : theme.inkSecondary, fontWeight: '700', textTransform: 'capitalize' }}>
                      {g}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.lbl, { color: theme.inkSecondary }]}>DOB (YYYY-MM-DD)</Text>
                  <TextInput
                    value={dob}
                    onChangeText={setDob}
                    placeholder="1998-05-20"
                    placeholderTextColor={theme.muted}
                    style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
                  />
                </View>
                <View style={{ flex: 0.7 }}>
                  <Text style={[styles.lbl, { color: theme.inkSecondary }]}>Blood Group</Text>
                  <TextInput
                    value={bloodGroup}
                    onChangeText={setBloodGroup}
                    placeholder="O+"
                    placeholderTextColor={theme.muted}
                    autoCapitalize="characters"
                    style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
                  />
                </View>
              </View>

              <Text style={[styles.lbl, { color: theme.inkSecondary }]}>Address</Text>
              <TextInput
                value={address}
                onChangeText={setAddress}
                multiline
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top', backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />

              <PrimaryButton title="Save Changes" onPress={handleSaveProfile} loading={saving} style={{ marginTop: 8 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ServerConfigModal visible={serverModal} onClose={() => setServerModal(false)} />
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { theme } = useCareTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ fontSize: 13, color: theme.muted }}>{label}</Text>
      <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.ink, flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: 32 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  heroEmail: { color: 'rgba(255,255,255,0.88)', fontSize: 13, marginTop: 2 },
  body: { padding: 16, gap: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { fontSize: 14.5, fontWeight: '700', flex: 1 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  lbl: { fontSize: 12.5, fontWeight: '700', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  gChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
});
