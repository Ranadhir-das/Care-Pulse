import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { useUserLocation } from '@/src/context/LocationContext';
import { careApi } from '@/src/lib/api';
import { computeCountdown, formatDateNice, formatDateShort } from '@/src/lib/format';
import { Card, OutlineButton, PrimaryButton, SectionHeader, StatusPill } from './ui';
import type { Appointment, FollowUp, OverviewStats, PublicClinic } from '@/src/types';
import { RADIUS } from '@/src/theme/tokens';

const QUICK_SYMPTOMS = ['Fever', 'Diabetes', 'Skin Rash', 'Chest Pain', 'Child Care', 'Thyroid'];

export function PatientHomeView() {
  const { theme, isDark, toggleTheme } = useCareTheme();
  const { user, unreadCount, refreshNotifications } = useAuth();
  const { coords, label: gpsLabel, loading: gpsLoading, requestLocation } = useUserLocation();

  const [query, setQuery] = useState('');
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [clinics, setClinics] = useState<PublicClinic[]>([]);
  const [nextBooking, setNextBooking] = useState<Appointment | null>(null);
  const [upcomingFollowUp, setUpcomingFollowUp] = useState<FollowUp | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [ov, cl] = await Promise.all([careApi.getOverview(), careApi.getClinics()]);
      setOverview(ov);
      setClinics(cl);

      if (user) {
        const [appts, fups] = await Promise.all([
          careApi.getMyAppointments().catch(() => []),
          careApi.getMyFollowUps().catch(() => []),
        ]);
        const upcoming = appts
          .filter((a) => a.status === 'confirmed' || a.status === 'checked_in')
          .sort((a, b) => `${a.appointment_date} ${a.slot_start_time}`.localeCompare(`${b.appointment_date} ${b.slot_start_time}`));
        setNextBooking(upcoming[0] || null);
        setUpcomingFollowUp(fups.find((f) => f.status === 'upcoming') || null);
        refreshNotifications();
      } else {
        setNextBooking(null);
        setUpcomingFollowUp(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load CarePulse data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, refreshNotifications]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const goSearch = (searchQuery?: string, specialty?: string) => {
    router.push({
      pathname: '/(tabs)/doctors',
      params: {
        ...(searchQuery ? { q: searchQuery } : {}),
        ...(specialty ? { specialty } : {}),
      },
    });
  };

  const countdown = nextBooking
    ? computeCountdown(nextBooking.appointment_date, nextBooking.slot_start_time)
    : null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={theme.primary}
          />
        }
      >
        {/* Light-blue Gradient Hero Header */}
        <LinearGradient colors={theme.heroGradient} style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>
                {user ? `Hi, ${user.name.split(' ')[0]}` : 'Welcome to CarePulse'}
              </Text>
              <Text style={styles.heroSub}>Find doctors, compare clinics & book slots</Text>
            </View>

            <View style={styles.heroIcons}>
              <Pressable onPress={toggleTheme} style={styles.iconGlass} accessibilityLabel="Toggle theme">
                <Ionicons name={isDark ? 'sunny' : 'moon'} size={19} color="#ffffff" />
              </Pressable>

              <Pressable
                onPress={() => router.push('/notifications')}
                style={styles.iconGlass}
                accessibilityLabel="Notifications"
              >
                <Ionicons name="notifications-outline" size={20} color="#ffffff" />
                {unreadCount > 0 ? (
                  <View style={[styles.notifBadge, { backgroundColor: '#ef4444' }]}>
                    <Text style={styles.notifBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          </View>

          {/* Search Input */}
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color="#64748b" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search disease, doctor, or clinic..."
              placeholderTextColor="#64748b"
              returnKeyType="search"
              onSubmitEditing={() => goSearch(query.trim())}
              style={styles.searchInput}
            />
            <Pressable
              onPress={() => goSearch(query.trim())}
              style={[styles.searchBtn, { backgroundColor: '#2563eb' }]}
            >
              <Text style={styles.searchBtnText}>Find</Text>
            </Pressable>
          </View>

          {/* Quick GPS Pill */}
          <Pressable onPress={requestLocation} style={styles.gpsStrip}>
            <Ionicons
              name={coords ? 'location' : 'locate-outline'}
              size={15}
              color="#ffffff"
            />
            <Text style={styles.gpsText} numberOfLines={1}>
              {gpsLoading
                ? 'Detecting your GPS location...'
                : coords
                  ? `Near ${gpsLabel || 'your GPS location'}`
                  : 'Tap to enable GPS & sort clinics by distance'}
            </Text>
            <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.85)" />
          </Pressable>
        </LinearGradient>

        <View style={styles.body}>
          {/* Guest Sign-In Prompt */}
          {!user ? (
            <Card style={[styles.guestCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.primaryBorder }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.guestTitle, { color: theme.ink }]}>Sign in for instant booking & Rx</Text>
                <Text style={{ fontSize: 12.5, color: theme.muted, marginTop: 2 }}>
                  Sync appointments, PDF prescriptions & follow-up alerts with your web dashboard.
                </Text>
              </View>
              <PrimaryButton title="Sign In" compact onPress={() => router.push('/login')} />
            </Card>
          ) : null}

          {error ? (
            <Card style={{ backgroundColor: theme.dangerSoft, borderColor: theme.danger }}>
              <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 13.5 }}>{error}</Text>
              <OutlineButton
                title="Retry Connection"
                tone="danger"
                compact
                onPress={loadData}
                style={{ marginTop: 10 }}
              />
            </Card>
          ) : null}

          {/* Doctor Follow-Up Reminder Banner */}
          {upcomingFollowUp ? (
            <Card style={[styles.followUpCard, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}>
              <View style={styles.inlineRow}>
                <Ionicons name="alarm" size={18} color={theme.warning} />
                <Text style={[styles.followUpBadge, { color: theme.warning }]}>
                  FOLLOW-UP CHECK-UP REMINDER
                </Text>
              </View>
              <Text style={[styles.followUpTitle, { color: theme.ink }]}>
                Dr. {upcomingFollowUp.doctor_name} called you on {formatDateNice(upcomingFollowUp.follow_up_date)}
              </Text>
              <Text style={{ fontSize: 13, color: theme.inkSecondary, marginTop: 2 }}>
                {upcomingFollowUp.reason} · {upcomingFollowUp.clinic_name}
                {upcomingFollowUp.days_until !== null
                  ? upcomingFollowUp.days_until === 0
                    ? ' (Today!)'
                    : upcomingFollowUp.days_until > 0
                      ? ` (In ${upcomingFollowUp.days_until} days)`
                      : ` (${Math.abs(upcomingFollowUp.days_until)}d overdue)`
                  : ''}
              </Text>
              <View style={styles.rowBtns}>
                <PrimaryButton
                  title="Book Follow-Up Slot"
                  icon="calendar"
                  compact
                  onPress={() => router.push(`/book/${upcomingFollowUp.doctor_id}`)}
                  style={{ flex: 1 }}
                />
                <OutlineButton
                  title="All Care"
                  compact
                  tone="neutral"
                  onPress={() => router.push('/(tabs)/records')}
                />
              </View>
            </Card>
          ) : null}

          {/* Next Upcoming Appointment Card */}
          {nextBooking ? (
            <View>
              <SectionHeader
                title="Next Appointment"
                actionLabel="View All"
                onAction={() => router.push('/(tabs)/bookings')}
              />
              <Card style={[styles.nextCard, { borderColor: theme.primaryBorder }]}>
                <View style={styles.nextHead}>
                  <StatusPill label={`Token #${nextBooking.token_number}`} tone="primary" />
                  {countdown ? (
                    <StatusPill
                      label={countdown.label}
                      tone={countdown.isSoon ? 'warning' : 'success'}
                    />
                  ) : null}
                </View>
                <Text style={[styles.nextDoc, { color: theme.ink }]}>
                  Dr. {nextBooking.doctor_name}
                </Text>
                <Text style={{ fontSize: 13, color: theme.primary, fontWeight: '700' }}>
                  {nextBooking.specialization} · {nextBooking.room_label}
                </Text>
                <Text style={{ fontSize: 13, color: theme.inkSecondary, marginTop: 6 }}>
                  {formatDateShort(nextBooking.appointment_date)} · {nextBooking.slot_label}
                </Text>
                <Text style={{ fontSize: 12.5, color: theme.muted, marginTop: 2 }}>
                  {nextBooking.clinic_name} — {nextBooking.clinic_address}
                </Text>
                <View style={styles.rowBtns}>
                  {nextBooking.directions_url ? (
                    <PrimaryButton
                      title="Get Directions"
                      icon="navigate"
                      compact
                      onPress={() => Linking.openURL(nextBooking.directions_url)}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                  <OutlineButton
                    title="Call Clinic"
                    icon="call-outline"
                    compact
                    onPress={() => Linking.openURL(`tel:${nextBooking.clinic_phone}`)}
                  />
                </View>
              </Card>
            </View>
          ) : null}

          {/* Common Symptoms Quick Chips */}
          <View>
            <SectionHeader title="Search by Symptom" subtitle="Tap a common symptom to see matching doctors" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipStrip}>
              {QUICK_SYMPTOMS.map((sym) => (
                <Pressable
                  key={sym}
                  onPress={() => goSearch(sym)}
                  style={[
                    styles.symptomChip,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Ionicons name="fitness-outline" size={14} color={theme.primary} />
                  <Text style={[styles.symptomText, { color: theme.ink }]}>{sym}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Platform Stats */}
          {overview ? (
            <View style={styles.statsRow}>
              <Card style={styles.statTile}>
                <Text style={[styles.statNum, { color: theme.primary }]}>{overview.counts.clinics}</Text>
                <Text style={[styles.statLbl, { color: theme.muted }]}>Clinics</Text>
              </Card>
              <Card style={styles.statTile}>
                <Text style={[styles.statNum, { color: theme.accent }]}>{overview.counts.doctors}</Text>
                <Text style={[styles.statLbl, { color: theme.muted }]}>Doctors</Text>
              </Card>
              <Card style={styles.statTile}>
                <Text style={[styles.statNum, { color: theme.success }]}>{overview.counts.bookings}</Text>
                <Text style={[styles.statLbl, { color: theme.muted }]}>Visits</Text>
              </Card>
            </View>
          ) : null}

          {/* Specialties */}
          {overview && overview.specialties.length > 0 ? (
            <View>
              <SectionHeader
                title="Specialties"
                actionLabel="Browse All"
                onAction={() => router.push('/(tabs)/doctors')}
              />
              <View style={styles.specGrid}>
                {overview.specialties.slice(0, 6).map((s) => (
                  <Pressable
                    key={s.specialization}
                    onPress={() => goSearch(undefined, s.specialization)}
                    style={[
                      styles.specCard,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <View style={[styles.specIcon, { backgroundColor: theme.primarySoft }]}>
                      <Ionicons name="medkit-outline" size={18} color={theme.primary} />
                    </View>
                    <Text style={[styles.specTitle, { color: theme.ink }]} numberOfLines={1}>
                      {s.specialization}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: theme.muted }}>
                      {s.doctor_count} doctor{s.doctor_count > 1 ? 's' : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {/* Clinics & Pharmacies Directory */}
          <View>
            <SectionHeader
              title="Clinics & Pharmacies"
              subtitle="Multiple specialists available per clinic"
            />
            {loading ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 24 }} />
            ) : (
              <View style={{ gap: 10 }}>
                {clinics.map((c) => (
                  <Pressable key={c.id} onPress={() => router.push(`/clinic/${c.id}`)}>
                    <Card style={styles.clinicCard}>
                      <View style={styles.clinicHead}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.clinicName, { color: theme.ink }]}>{c.name}</Text>
                          <Text style={{ fontSize: 12.5, color: theme.muted, marginTop: 2 }} numberOfLines={2}>
                            {c.address}
                            {c.city ? `, ${c.city}` : ''}
                          </Text>
                        </View>
                        <StatusPill label={`${c.doctors.length} Drs`} tone="primary" />
                      </View>
                      <View style={styles.clinicFoot}>
                        <View style={styles.inlineRow}>
                          <Ionicons name="time-outline" size={14} color={theme.accent} />
                          <Text style={{ fontSize: 12, color: theme.inkSecondary }}>
                            {c.opening_hours || 'Open daily'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.primary }}>
                          View Doctors →
                        </Text>
                      </View>
                    </Card>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: 28 },
  hero: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: 14,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  greeting: { color: '#ffffff', fontSize: 22, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.88)', fontSize: 13, marginTop: 2 },
  heroIcons: { flexDirection: 'row', gap: 8 },
  iconGlass: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: RADIUS.lg,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14.5, color: '#0f172a', paddingVertical: 6 },
  searchBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: RADIUS.md },
  searchBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 13.5 },
  gpsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  gpsText: { color: '#ffffff', fontSize: 12.5, fontWeight: '600', flex: 1 },
  body: { padding: 16, gap: 16 },
  guestCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  guestTitle: { fontSize: 14.5, fontWeight: '800' },
  followUpCard: { gap: 6, padding: 15 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  followUpBadge: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  followUpTitle: { fontSize: 15.5, fontWeight: '800', marginTop: 2 },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 10 },
  nextCard: { padding: 15 },
  nextHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  nextDoc: { fontSize: 17, fontWeight: '800' },
  chipStrip: { gap: 8, paddingVertical: 2 },
  symptomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  symptomText: { fontSize: 13, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statTile: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8 },
  statNum: { fontSize: 22, fontWeight: '800' },
  statLbl: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  specCard: {
    width: '48%',
    flexGrow: 1,
    padding: 13,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    gap: 4,
  },
  specIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  specTitle: { fontSize: 14, fontWeight: '800' },
  clinicCard: { padding: 14, gap: 10 },
  clinicHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  clinicName: { fontSize: 15.5, fontWeight: '800' },
  clinicFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
