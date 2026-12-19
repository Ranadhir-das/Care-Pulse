import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { careApi } from '@/src/lib/api';
import { buildWhatsAppRxText, buildWhatsAppUrl, formatDateNice } from '@/src/lib/format';
import { printPrescriptionDirect, sharePrescriptionPdf } from '@/src/lib/pdfRx';
import { Card, EmptyState, OutlineButton, PrimaryButton, StatusPill } from '@/src/components/ui';
import type { FollowUp, Prescription } from '@/src/types';
import { RADIUS } from '@/src/theme/tokens';

export default function RecordsTab() {
  const { theme } = useCareTheme();
  const { user, isClinic } = useAuth();

  const [segment, setSegment] = useState<'rx' | 'followups'>('rx');
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyRxId, setBusyRxId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setPrescriptions([]);
      setFollowUps([]);
      setLoading(false);
      return;
    }
    try {
      if (isClinic) {
        const rxList = await careApi.getClinicPrescriptions();
        setPrescriptions(rxList);
      } else {
        const [rxList, fuList] = await Promise.all([
          careApi.getMyPrescriptions(),
          careApi.getMyFollowUps(),
        ]);
        setPrescriptions(rxList);
        setFollowUps(fuList);
      }
    } catch {
      // keep previous
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, isClinic]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSharePdf = async (rx: Prescription) => {
    setBusyRxId(rx.id);
    try {
      await sharePrescriptionPdf(rx);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: any) {
      Alert.alert('PDF Export Failed', err?.message || 'Unable to generate PDF prescription.');
    } finally {
      setBusyRxId(null);
    }
  };

  const handlePrint = async (rx: Prescription) => {
    setBusyRxId(rx.id);
    try {
      await printPrescriptionDirect(rx);
    } catch (err: any) {
      Alert.alert('Print Failed', err?.message || 'Unable to open print preview.');
    } finally {
      setBusyRxId(null);
    }
  };

  const handleWhatsApp = (rx: Prescription) => {
    const text = buildWhatsAppRxText(rx);
    const targetPhone = isClinic ? rx.patient_snapshot?.phone : rx.clinic_snapshot?.phone;
    Linking.openURL(buildWhatsAppUrl(targetPhone, text)).catch(() => {
      Alert.alert('WhatsApp Unavailable', 'Could not open WhatsApp on this device.');
    });
  };

  const handleMarkFollowUp = async (fu: FollowUp, status: 'completed' | 'dismissed') => {
    try {
      await careApi.updateFollowUpStatus(fu.id, status);
      Haptics.selectionAsync().catch(() => {});
      load();
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Could not update follow-up.');
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
        <View style={styles.centerPad}>
          <EmptyState
            icon="document-text-outline"
            title="Digital Prescriptions & Follow-Ups"
            message="Sign in to access your doctor prescriptions as printable PDFs, share via WhatsApp, and track follow-up check-ups."
            actionTitle="Sign In"
            onAction={() => router.push('/login')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.ink }]}>
          {isClinic ? 'Issued PDF Prescriptions' : 'Prescriptions & Care'}
        </Text>
        {!isClinic ? (
          <View style={styles.segRow}>
            <Pressable
              onPress={() => setSegment('rx')}
              style={[
                styles.segBtn,
                {
                  backgroundColor: segment === 'rx' ? theme.primary : theme.surfaceRaised,
                  borderColor: segment === 'rx' ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={{ fontWeight: '700', fontSize: 13, color: segment === 'rx' ? '#fff' : theme.inkSecondary }}>
                Prescriptions ({prescriptions.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setSegment('followups')}
              style={[
                styles.segBtn,
                {
                  backgroundColor: segment === 'followups' ? theme.primary : theme.surfaceRaised,
                  borderColor: segment === 'followups' ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={{ fontWeight: '700', fontSize: 13, color: segment === 'followups' ? '#fff' : theme.inkSecondary }}>
                Follow-Ups ({followUps.filter((f) => f.status === 'upcoming').length})
              </Text>
            </Pressable>
          </View>
        ) : (
          <Text style={{ fontSize: 13, color: theme.muted }}>
            Export PDF, print, or send prescriptions directly to patient WhatsApp.
          </Text>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : isClinic || segment === 'rx' ? (
        <FlatList
          data={prescriptions}
          keyExtractor={(rx) => String(rx.id)}
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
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
              icon="document-text-outline"
              title="No prescriptions yet"
              message={
                isClinic
                  ? 'Prescriptions created from your Clinic Web Dashboard will sync here automatically for instant PDF/WhatsApp sharing.'
                  : 'After your doctor consultation, your digital PDF prescription will appear right here.'
              }
            />
          }
          renderItem={({ item: rx }) => {
            const vitals = Object.entries(rx.vitals || {}).filter(
              ([, v]) => v !== null && v !== undefined && String(v).trim() !== ''
            );
            const isBusy = busyRxId === rx.id;
            return (
              <Card style={{ gap: 10 }}>
                <View style={styles.rowBetween}>
                  <StatusPill label={rx.rx_number} tone="primary" />
                  <Text style={{ fontSize: 12, color: theme.muted, fontWeight: '600' }}>
                    {formatDateNice(rx.patient_snapshot?.visit_date || rx.created_at?.slice(0, 10))}
                  </Text>
                </View>

                <View>
                  <Text style={{ fontSize: 16.5, fontWeight: '800', color: theme.ink }}>
                    {isClinic
                      ? rx.patient_snapshot?.name || 'Patient'
                      : `Dr. ${rx.doctor_snapshot?.name || 'Doctor'}`}
                  </Text>
                  <Text style={{ fontSize: 13, color: theme.primary, fontWeight: '700', marginTop: 2 }}>
                    {isClinic
                      ? `Dr. ${rx.doctor_snapshot?.name || ''} · ${rx.doctor_snapshot?.specialization || ''}`
                      : `${rx.doctor_snapshot?.specialization || ''} · ${rx.clinic_snapshot?.name || ''}`}
                  </Text>
                </View>

                {rx.diagnosis ? (
                  <View style={[styles.box, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.muted }}>DIAGNOSIS</Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.ink, marginTop: 2 }}>
                      {rx.diagnosis}
                    </Text>
                  </View>
                ) : null}

                {vitals.length > 0 ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {vitals.map(([k, v]) => (
                      <View
                        key={k}
                        style={[styles.vitalPill, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.primary }}>
                          {k.toUpperCase()}: {String(v)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Medicines */}
                {rx.medications && rx.medications.length > 0 ? (
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.muted }}>
                      PRESCRIBED MEDICINES ({rx.medications.length})
                    </Text>
                    {rx.medications.map((m, idx) => (
                      <View
                        key={`${rx.id}-${idx}`}
                        style={[styles.medRow, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}
                      >
                        <Text style={{ fontSize: 14, fontWeight: '800', color: theme.ink }}>
                          {idx + 1}. {m.name} {m.dosage ? `(${m.dosage})` : ''}
                        </Text>
                        <Text style={{ fontSize: 12.5, color: theme.inkSecondary, marginTop: 2 }}>
                          {[m.frequency, m.duration, m.timing || m.instructions].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {rx.advice ? (
                  <Text style={{ fontSize: 13, color: theme.inkSecondary }}>
                    <Text style={{ fontWeight: '800', color: theme.ink }}>Advice: </Text>
                    {rx.advice}
                  </Text>
                ) : null}

                {rx.follow_up_date ? (
                  <View style={[styles.fuBanner, { backgroundColor: theme.warningSoft }]}>
                    <Ionicons name="alarm-outline" size={16} color={theme.warning} />
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.warning, flex: 1 }}>
                      Follow-up: {formatDateNice(rx.follow_up_date)}
                      {rx.follow_up_note ? ` — ${rx.follow_up_note}` : ''}
                    </Text>
                  </View>
                ) : null}

                {/* PDF, Print, WhatsApp Actions */}
                <View style={styles.actionsWrap}>
                  <PrimaryButton
                    title="PDF / Share"
                    icon="download-outline"
                    compact
                    loading={isBusy}
                    onPress={() => handleSharePdf(rx)}
                    style={{ flex: 1 }}
                  />
                  <OutlineButton
                    title="Print"
                    icon="print-outline"
                    compact
                    disabled={isBusy}
                    onPress={() => handlePrint(rx)}
                  />
                  <OutlineButton
                    title="WhatsApp"
                    icon="logo-whatsapp"
                    tone="success"
                    compact
                    onPress={() => handleWhatsApp(rx)}
                  />
                </View>
              </Card>
            );
          }}
        />
      ) : (
        <FlatList
          data={followUps}
          keyExtractor={(fu) => String(fu.id)}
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
              icon="alarm-outline"
              title="No follow-up reminders"
              message="When your doctor schedules a second check-up (e.g. 7 days later), your reminder will appear here."
            />
          }
          renderItem={({ item: fu }) => {
            const isUpcoming = fu.status === 'upcoming';
            const dayText =
              fu.days_until === null
                ? 'Scheduled'
                : fu.days_until === 0
                  ? 'Due Today'
                  : fu.days_until > 0
                    ? `In ${fu.days_until} day${fu.days_until > 1 ? 's' : ''}`
                    : `${Math.abs(fu.days_until)}d overdue`;
            return (
              <Card style={{ gap: 10 }}>
                <View style={styles.rowBetween}>
                  <StatusPill
                    label={isUpcoming ? dayText : fu.status.toUpperCase()}
                    tone={
                      !isUpcoming
                        ? 'muted'
                        : fu.days_until !== null && fu.days_until <= 2
                          ? 'warning'
                          : 'primary'
                    }
                  />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.ink }}>
                    {formatDateNice(fu.follow_up_date)}
                  </Text>
                </View>

                <View>
                  <Text style={{ fontSize: 16.5, fontWeight: '800', color: theme.ink }}>
                    Dr. {fu.doctor_name}
                  </Text>
                  <Text style={{ fontSize: 13, color: theme.primary, fontWeight: '700', marginTop: 2 }}>
                    {fu.specialization} · {fu.clinic_name}
                  </Text>
                  <Text style={{ fontSize: 13, color: theme.inkSecondary, marginTop: 4 }}>
                    Reason: {fu.reason}
                  </Text>
                </View>

                {isUpcoming ? (
                  <View style={styles.actionsWrap}>
                    <PrimaryButton
                      title="Book Follow-Up Slot"
                      icon="calendar"
                      compact
                      onPress={() => router.push(`/book/${fu.doctor_id}`)}
                      style={{ flex: 1 }}
                    />
                    {fu.directions_url ? (
                      <OutlineButton
                        title="Route"
                        icon="navigate-outline"
                        compact
                        onPress={() => Linking.openURL(fu.directions_url)}
                      />
                    ) : null}
                    <OutlineButton
                      title="Done"
                      icon="checkmark-outline"
                      tone="success"
                      compact
                      onPress={() => handleMarkFollowUp(fu, 'completed')}
                    />
                  </View>
                ) : null}
              </Card>
            );
          }}
        />
      )}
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
  segRow: { flexDirection: 'row', gap: 8 },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  box: { padding: 10, borderRadius: RADIUS.md, borderWidth: 1 },
  vitalPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  medRow: {
    padding: 10,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  fuBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: RADIUS.sm,
  },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
});
