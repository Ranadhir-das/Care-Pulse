import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { careApi } from '@/src/lib/api';
import { computeCountdown, formatCurrency, formatDateNice, getStatusLabel } from '@/src/lib/format';
import { Card, EmptyState, OutlineButton, PrimaryButton, StatusPill } from '@/src/components/ui';
import type { Appointment } from '@/src/types';
import { RADIUS } from '@/src/theme/tokens';

const FILTERS = [
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
];

export default function BookingsTab() {
  const { theme } = useCareTheme();
  const { user, refreshNotifications } = useAuth();

  const [items, setItems] = useState<Appointment[]>([]);
  const [filter, setFilter] = useState<'upcoming' | 'completed' | 'cancelled'>('upcoming');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [, setTick] = useState(0);

  // Star rating modal state
  const [reviewAppt, setReviewAppt] = useState<Appointment | null>(null);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    try {
      const data = await careApi.getMyAppointments();
      setItems(data);
      refreshNotifications();
    } catch {
      // keep previous
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, refreshNotifications]);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh live countdown labels every 30s
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const handleCancel = (appt: Appointment) => {
    Alert.alert(
      'Cancel Appointment?',
      `Cancel Token #${appt.token_number} with Dr. ${appt.doctor_name}? Your slot will be reopened and booking fee marked refunded.`,
      [
        { text: 'Keep Booking', style: 'cancel' },
        {
          text: 'Cancel Slot',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await careApi.cancelAppointment(appt.id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              Alert.alert('Cancelled', res.message);
              load();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Could not cancel booking.');
            }
          },
        },
      ]
    );
  };

  const openReview = (appt: Appointment) => {
    setReviewAppt(appt);
    setStars(appt.my_rating || 5);
    setComment(appt.my_review || '');
  };

  const handleSubmitReview = async () => {
    if (!reviewAppt) return;
    setSavingReview(true);
    try {
      const res = await careApi.submitReview(reviewAppt.id, stars, comment.trim());
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setReviewAppt(null);
      Alert.alert('Thank You!', res.message);
      load();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not submit review.');
    } finally {
      setSavingReview(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
        <View style={styles.centerPad}>
          <EmptyState
            icon="calendar-outline"
            title="Track Your Bookings"
            message="Sign in to view your confirmed appointment tokens, live countdown timers, directions, and consultation ratings."
            actionTitle="Sign In"
            onAction={() => router.push('/login')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const filtered = items.filter((a) => {
    if (filter === 'upcoming') return a.status === 'confirmed' || a.status === 'checked_in';
    if (filter === 'completed') return a.status === 'completed';
    return a.status === 'cancelled' || a.status === 'no_show';
  });

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.ink }]}>My Appointments</Text>
        <View style={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = filter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setFilter(f.value as typeof filter)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? theme.primary : theme.surfaceRaised,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="calendar-clear-outline"
              title={`No ${filter} appointments`}
              message={
                filter === 'upcoming'
                  ? 'Find a specialist nearby and reserve your slot in seconds.'
                  : `You have no ${filter} visits yet.`
              }
              actionTitle={filter === 'upcoming' ? 'Find Doctors' : undefined}
              onAction={filter === 'upcoming' ? () => router.push('/(tabs)/doctors') : undefined}
            />
          }
          renderItem={({ item }) => {
            const st = getStatusLabel(item.status);
            const isActive = item.status === 'confirmed' || item.status === 'checked_in';
            const countdown = isActive
              ? computeCountdown(item.appointment_date, item.slot_start_time)
              : null;

            return (
              <Card style={{ gap: 10 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <StatusPill label={`Token #${item.token_number}`} tone="primary" />
                    <Text style={{ fontSize: 12, color: theme.muted, fontWeight: '700' }}>
                      {item.booking_code}
                    </Text>
                  </View>
                  <StatusPill label={st.label} tone={st.tone} />
                </View>

                <View>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: theme.ink }}>
                    Dr. {item.doctor_name}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.primary, marginTop: 2 }}>
                    {item.specialization} · {item.room_label}
                  </Text>
                </View>

                <View style={[styles.infoBox, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
                  <View style={styles.rowBetween}>
                    <View style={styles.inlineRow}>
                      <Ionicons name="calendar-outline" size={14} color={theme.accent} />
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.ink }}>
                        {formatDateNice(item.appointment_date)}
                      </Text>
                    </View>
                    {countdown ? (
                      <StatusPill
                        label={countdown.label}
                        tone={countdown.isSoon ? 'warning' : 'success'}
                      />
                    ) : null}
                  </View>
                  <View style={styles.inlineRow}>
                    <Ionicons name="time-outline" size={14} color={theme.accent} />
                    <Text style={{ fontSize: 13, color: theme.inkSecondary, fontWeight: '600' }}>
                      {item.slot_label}
                    </Text>
                  </View>
                  <View style={styles.inlineRow}>
                    <Ionicons name="location-outline" size={14} color={theme.muted} />
                    <Text style={{ fontSize: 12.5, color: theme.muted, flex: 1 }} numberOfLines={2}>
                      {item.clinic_name} — {item.clinic_address}
                    </Text>
                  </View>
                </View>

                <View style={styles.rowBetween}>
                  <Text style={{ fontSize: 12.5, color: theme.muted }}>
                    Paid: <Text style={{ fontWeight: '800', color: theme.success }}>{formatCurrency(item.booking_fee_paid)}</Text>
                  </Text>
                  <Text style={{ fontSize: 12.5, color: theme.muted }}>
                    Due at Clinic: <Text style={{ fontWeight: '800', color: theme.ink }}>{formatCurrency(item.due_at_clinic)}</Text>
                  </Text>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionsWrap}>
                  {item.directions_url ? (
                    <PrimaryButton
                      title="Directions"
                      icon="navigate"
                      compact
                      onPress={() => Linking.openURL(item.directions_url)}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                  {item.clinic_phone ? (
                    <OutlineButton
                      title="Call"
                      icon="call-outline"
                      compact
                      tone="neutral"
                      onPress={() => Linking.openURL(`tel:${item.clinic_phone}`)}
                    />
                  ) : null}
                  {item.rx_number ? (
                    <OutlineButton
                      title="View Rx"
                      icon="document-text-outline"
                      compact
                      tone="success"
                      onPress={() => router.push('/(tabs)/records')}
                    />
                  ) : null}
                  {item.status !== 'cancelled' && item.status !== 'no_show' ? (
                    <OutlineButton
                      title={item.my_rating ? `Rated ${item.my_rating}★` : 'Rate Doctor'}
                      icon="star-outline"
                      compact
                      onPress={() => openReview(item)}
                    />
                  ) : null}
                  {item.status === 'confirmed' ? (
                    <OutlineButton
                      title="Cancel"
                      icon="close-circle-outline"
                      tone="danger"
                      compact
                      onPress={() => handleCancel(item)}
                    />
                  ) : null}
                </View>
              </Card>
            );
          }}
        />
      )}

      {/* Doctor Rating & Review Modal */}
      <Modal visible={Boolean(reviewAppt)} transparent animationType="fade" onRequestClose={() => setReviewAppt(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.rowBetween}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: theme.ink }}>
                Rate Dr. {reviewAppt?.doctor_name}
              </Text>
              <Pressable onPress={() => setReviewAppt(null)} hitSlop={8}>
                <Ionicons name="close" size={22} color={theme.muted} />
              </Pressable>
            </View>
            <Text style={{ fontSize: 13, color: theme.muted }}>
              Your review helps other patients pick the right specialist.
            </Text>

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => {
                    setStars(n);
                    Haptics.selectionAsync().catch(() => {});
                  }}
                  style={{ padding: 6 }}
                >
                  <Ionicons
                    name={n <= stars ? 'star' : 'star-outline'}
                    size={34}
                    color={n <= stars ? theme.warning : theme.borderStrong}
                  />
                </Pressable>
              ))}
            </View>

            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="Share your consultation experience (optional)..."
              placeholderTextColor={theme.muted}
              multiline
              numberOfLines={3}
              style={[
                styles.reviewInput,
                {
                  backgroundColor: theme.surfaceRaised,
                  borderColor: theme.borderStrong,
                  color: theme.ink,
                },
              ]}
            />

            <PrimaryButton
              title="Submit Rating"
              icon="star"
              loading={savingReview}
              onPress={handleSubmitReview}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  centerPad: { flex: 1, justifyContent: 'center', padding: 20 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  title: { fontSize: 22, fontWeight: '800' },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoBox: {
    padding: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 6,
  },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 4, paddingVertical: 4 },
  reviewInput: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    minHeight: 82,
    textAlignVertical: 'top',
    fontSize: 14.5,
  },
});
