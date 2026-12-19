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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { careApi } from '@/src/lib/api';
import { addDaysISO, formatCurrency, formatDateShort, getStatusLabel } from '@/src/lib/format';
import { Card, EmptyState, OutlineButton, PrimaryButton, StatusPill } from './ui';
import type { AppointmentStatus, ClinicBooking, ClinicDashboardResponse } from '@/src/types';
import { RADIUS } from '@/src/theme/tokens';

const STATUS_TABS = [
  { label: 'All', value: 'all' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Checked In', value: 'checked_in' },
  { label: 'Completed', value: 'completed' },
];

export function ClinicQueueView() {
  const { theme, isDark, toggleTheme } = useCareTheme();
  const { unreadCount, refreshNotifications } = useAuth();

  const [dashboard, setDashboard] = useState<ClinicDashboardResponse | null>(null);
  const [bookings, setBookings] = useState<ClinicBooking[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Follow-up reminder modal state
  const [fuBooking, setFuBooking] = useState<ClinicBooking | null>(null);
  const [fuDate, setFuDate] = useState(addDaysISO(7));
  const [fuReason, setFuReason] = useState('Second check-up & progress review');
  const [fuSaving, setFuSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [dash, queue] = await Promise.all([
        careApi.getClinicDashboard(),
        careApi.getClinicBookings(statusFilter !== 'all' ? { status: statusFilter } : undefined),
      ]);
      setDashboard(dash);
      setBookings(queue);
      refreshNotifications();
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, refreshNotifications]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (booking: ClinicBooking, nextStatus: AppointmentStatus) => {
    setBusyId(booking.id);
    try {
      await careApi.updateClinicBookingStatus(booking.id, nextStatus);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await loadData();
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Could not update booking status.');
    } finally {
      setBusyId(null);
    }
  };

  const openFollowUpModal = (booking: ClinicBooking) => {
    setFuBooking(booking);
    setFuDate(booking.follow_up_date || addDaysISO(7));
    setFuReason(booking.follow_up_reason || 'Second check-up & progress review');
  };

  const handleSaveFollowUp = async () => {
    if (!fuBooking) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fuDate.trim())) {
      Alert.alert('Invalid Date', 'Please use YYYY-MM-DD format (e.g. 2026-12-27).');
      return;
    }
    setFuSaving(true);
    try {
      const res = await careApi.scheduleClinicFollowUp({
        appointment_id: fuBooking.id,
        follow_up_date: fuDate.trim(),
        reason: fuReason.trim() || 'Follow-up consultation',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFuBooking(null);
      Alert.alert('Reminder Sent', res.message);
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not schedule follow-up.');
    } finally {
      setFuSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
      {/* Clinic Gradient Header */}
      <LinearGradient colors={theme.heroGradient} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.modeTag}>CLINIC QUICK MODE</Text>
            <Text style={styles.clinicTitle} numberOfLines={1}>
              {dashboard?.clinic?.name || 'Clinic Queue'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={toggleTheme} style={styles.iconGlass}>
              <Ionicons name={isDark ? 'sunny' : 'moon'} size={19} color="#ffffff" />
            </Pressable>
            <Pressable onPress={() => router.push('/notifications')} style={styles.iconGlass}>
              <Ionicons name="notifications-outline" size={20} color="#ffffff" />
              {unreadCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        {dashboard ? (
          <View style={styles.kpiRow}>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiNum}>{dashboard.stats.todayBookings}</Text>
              <Text style={styles.kpiLbl}>Today</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiNum}>{dashboard.stats.upcomingBookings}</Text>
              <Text style={styles.kpiLbl}>Upcoming</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiNum}>{dashboard.stats.doctors}</Text>
              <Text style={styles.kpiLbl}>Doctors</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiNum}>{formatCurrency(dashboard.stats.revenue)}</Text>
              <Text style={styles.kpiLbl}>Booked</Text>
            </View>
          </View>
        ) : null}
      </LinearGradient>

      {/* Status Filter Tabs */}
      <View style={[styles.filterBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        {STATUS_TABS.map((t) => {
          const active = statusFilter === t.value;
          return (
            <Pressable
              key={t.value}
              onPress={() => setStatusFilter(t.value)}
              style={[
                styles.filterTab,
                {
                  backgroundColor: active ? theme.primary : theme.surfaceRaised,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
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
          ListEmptyComponent={
            <EmptyState
              icon="clipboard-outline"
              title="No bookings in this view"
              message="Incoming patient appointments will appear here in real time."
            />
          }
          renderItem={({ item }) => {
            const st = getStatusLabel(item.status);
            const isBusy = busyId === item.id;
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
                  <Text style={{ fontSize: 16.5, fontWeight: '800', color: theme.ink }}>
                    {item.patient_name}
                    {item.patient_age ? ` · ${item.patient_age}y` : ''}
                  </Text>
                  <Text style={{ fontSize: 13, color: theme.primary, fontWeight: '700', marginTop: 2 }}>
                    Dr. {item.doctor_name} ({item.room_label})
                  </Text>
                  <Text style={{ fontSize: 12.5, color: theme.inkSecondary, marginTop: 3 }}>
                    {formatDateShort(item.appointment_date)} · {item.slot_label}
                  </Text>
                  {item.symptoms_note ? (
                    <Text style={{ fontSize: 12.5, color: theme.muted, marginTop: 3 }}>
                      Note: {item.symptoms_note}
                    </Text>
                  ) : null}
                </View>

                <View style={[styles.feeStrip, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
                  <Text style={{ fontSize: 12, color: theme.muted }}>
                    Paid: <Text style={{ color: theme.success, fontWeight: '800' }}>{formatCurrency(item.booking_fee_paid)}</Text>
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.muted }}>
                    Due at Clinic:{' '}
                    <Text style={{ color: theme.ink, fontWeight: '800' }}>{formatCurrency(item.due_at_clinic)}</Text>
                  </Text>
                </View>

                {item.follow_up_date ? (
                  <View style={[styles.fuNote, { backgroundColor: theme.warningSoft }]}>
                    <Ionicons name="alarm-outline" size={14} color={theme.warning} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.warning, flex: 1 }}>
                      Follow-up set: {formatDateShort(item.follow_up_date)}
                    </Text>
                  </View>
                ) : null}

                {/* Quick Actions */}
                <View style={styles.actionsWrap}>
                  {item.status === 'confirmed' ? (
                    <PrimaryButton
                      title="Check In"
                      icon="enter-outline"
                      compact
                      loading={isBusy}
                      onPress={() => handleStatusChange(item, 'checked_in')}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                  {(item.status === 'confirmed' || item.status === 'checked_in') ? (
                    <OutlineButton
                      title="Complete"
                      icon="checkmark-done-outline"
                      tone="success"
                      compact
                      disabled={isBusy}
                      onPress={() => handleStatusChange(item, 'completed')}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                  {item.status !== 'cancelled' ? (
                    <OutlineButton
                      title={item.follow_up_date ? 'Edit Follow-Up' : 'Follow-Up'}
                      icon="alarm-outline"
                      compact
                      onPress={() => openFollowUpModal(item)}
                    />
                  ) : null}
                  {item.patient_phone ? (
                    <OutlineButton
                      title="Call"
                      icon="call-outline"
                      tone="neutral"
                      compact
                      onPress={() => Linking.openURL(`tel:${item.patient_phone}`)}
                    />
                  ) : null}
                </View>
              </Card>
            );
          }}
        />
      )}

      {/* Schedule Follow-Up Check-Up Modal */}
      <Modal visible={Boolean(fuBooking)} transparent animationType="fade" onRequestClose={() => setFuBooking(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.rowBetween}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: theme.ink }}>
                Schedule Follow-Up Reminder
              </Text>
              <Pressable onPress={() => setFuBooking(null)} hitSlop={8}>
                <Ionicons name="close" size={22} color={theme.muted} />
              </Pressable>
            </View>
            <Text style={{ fontSize: 13, color: theme.muted }}>
              {fuBooking?.patient_name} · Dr. {fuBooking?.doctor_name}
            </Text>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[7, 14, 30].map((days) => (
                <Pressable
                  key={days}
                  onPress={() => setFuDate(addDaysISO(days))}
                  style={[
                    styles.presetChip,
                    { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder },
                  ]}
                >
                  <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 12.5 }}>
                    +{days} Days
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.inkSecondary }}>
              Follow-Up Date (YYYY-MM-DD)
            </Text>
            <TextInput
              value={fuDate}
              onChangeText={setFuDate}
              placeholder="2026-12-27"
              placeholderTextColor={theme.muted}
              style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
            />

            <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.inkSecondary }}>
              Reminder Note for Patient
            </Text>
            <TextInput
              value={fuReason}
              onChangeText={setFuReason}
              placeholder="Second check-up & lab review"
              placeholderTextColor={theme.muted}
              style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
            />

            <PrimaryButton
              title="Send Reminder to Patient"
              icon="alarm"
              loading={fuSaving}
              onPress={handleSaveFollowUp}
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
  hero: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 14,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modeTag: { color: '#bfdbfe', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 },
  clinicTitle: { color: '#ffffff', fontSize: 21, fontWeight: '800', marginTop: 2 },
  iconGlass: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiTile: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  kpiNum: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  kpiLbl: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '600', marginTop: 2 },
  filterBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  feeStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  fuNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
    gap: 11,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14.5,
  },
});
