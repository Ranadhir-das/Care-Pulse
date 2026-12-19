import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { careApi } from '@/src/lib/api';
import { computeCountdown, formatCurrency, formatDateNice, formatDateShort } from '@/src/lib/format';
import { Card, OutlineButton, PrimaryButton, StatusPill } from '@/src/components/ui';
import type { Appointment, DoctorDetail, SlotsResponse, TimeSlot } from '@/src/types';
import { RADIUS } from '@/src/theme/tokens';

const PAYMENT_METHODS: { value: 'upi' | 'card' | 'netbanking' | 'counter'; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'upi', label: 'UPI', icon: 'flash-outline' },
  { value: 'card', label: 'Card', icon: 'card-outline' },
  { value: 'netbanking', label: 'NetBanking', icon: 'business-outline' },
  { value: 'counter', label: 'At Clinic', icon: 'cash-outline' },
];

const GENDERS = ['male', 'female', 'other'];

export default function BookSlotScreen() {
  const { theme } = useCareTheme();
  const { user, refreshNotifications } = useAuth();
  const { doctorId } = useLocalSearchParams<{ doctorId: string }>();
  const id = Number(doctorId);

  const [doctor, setDoctor] = useState<DoctorDetail | null>(null);
  const [loadingDoctor, setLoadingDoctor] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [slotsData, setSlotsData] = useState<SlotsResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking' | 'counter'>('upi');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Appointment | null>(null);

  useEffect(() => {
    if (user) {
      setPatientName((prev) => prev || user.name || '');
      setPatientPhone((prev) => prev || user.phone || '');
      setPatientGender((prev) => prev || user.gender || '');
    }
  }, [user]);

  const loadDoctor = useCallback(async () => {
    if (!Number.isFinite(id) || id <= 0) {
      setError('Invalid doctor selected.');
      setLoadingDoctor(false);
      return;
    }
    setLoadingDoctor(true);
    setError(null);
    try {
      const detail = await careApi.getDoctorDetail(id);
      setDoctor(detail);
      if (detail.upcoming_dates && detail.upcoming_dates.length > 0) {
        setSelectedDate(detail.upcoming_dates[0].date);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load doctor schedule.');
    } finally {
      setLoadingDoctor(false);
    }
  }, [id]);

  useEffect(() => {
    loadDoctor();
  }, [loadDoctor]);

  useEffect(() => {
    if (!selectedDate || !Number.isFinite(id)) return;
    let active = true;
    setLoadingSlots(true);
    setSelectedSlot(null);
    careApi
      .getDoctorSlots(id, selectedDate)
      .then((res) => {
        if (active) setSlotsData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Failed to load slots');
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [id, selectedDate]);

  const handleConfirmBooking = async () => {
    if (!user) {
      Alert.alert(
        'Sign In Required',
        'Please sign in to confirm your appointment slot and receive your Token #.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sign In',
            onPress: () =>
              router.push({ pathname: '/login', params: { redirect: `/book/${id}` } }),
          },
        ]
      );
      return;
    }
    if (!selectedDate || !selectedSlot) {
      Alert.alert('Select a Time Slot', 'Please choose an available visiting time slot first.');
      return;
    }
    if (patientName.trim().length < 2 || patientPhone.trim().length < 7) {
      Alert.alert('Patient Details Needed', 'Please enter patient full name and a valid mobile number.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const parsedAge = patientAge.trim() ? Number(patientAge.trim()) : null;
      const res = await careApi.bookSlot({
        doctor_id: id,
        appointment_date: selectedDate,
        slot_start_time: selectedSlot.start_time,
        patient_name: patientName.trim(),
        patient_phone: patientPhone.trim(),
        patient_age: parsedAge && Number.isFinite(parsedAge) ? parsedAge : null,
        patient_gender: patientGender || undefined,
        symptoms_note: symptoms.trim() || undefined,
        payment_method: paymentMethod,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setConfirmedBooking(res.appointment);
      refreshNotifications();
    } catch (err: any) {
      setError(err?.message || 'Could not confirm booking.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingDoctor) {
    return (
      <View style={[styles.center, { backgroundColor: theme.canvas }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!doctor) {
    return (
      <View style={[styles.center, { backgroundColor: theme.canvas, padding: 20 }]}>
        <Text style={{ color: theme.danger, fontWeight: '700', marginBottom: 12 }}>
          {error || 'Doctor not found'}
        </Text>
        <PrimaryButton title="Go Back" onPress={() => router.back()} compact />
      </View>
    );
  }

  // Confirmed Receipt View
  if (confirmedBooking) {
    const countdown = computeCountdown(
      confirmedBooking.appointment_date,
      confirmedBooking.slot_start_time
    );
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
          <LinearGradient colors={['#059669', '#10b981']} style={styles.successBanner}>
            <View style={styles.checkCircle}>
              <Ionicons name="checkmark" size={32} color="#059669" />
            </View>
            <Text style={styles.successTitle}>Booking Confirmed!</Text>
            <Text style={styles.successSub}>
              Token #{confirmedBooking.token_number} · {confirmedBooking.booking_code}
            </Text>
            <Text style={styles.successNotif}>
              Both {confirmedBooking.clinic_name} and CarePulse Admin have been notified.
            </Text>
          </LinearGradient>

          <Card style={{ gap: 10 }}>
            <View style={styles.receiptRow}>
              <Text style={{ color: theme.muted }}>Doctor</Text>
              <Text style={[styles.receiptVal, { color: theme.ink }]}>
                Dr. {confirmedBooking.doctor_name} ({confirmedBooking.room_label})
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={{ color: theme.muted }}>Clinic</Text>
              <Text style={[styles.receiptVal, { color: theme.ink }]}>{confirmedBooking.clinic_name}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={{ color: theme.muted }}>Visit Date & Time</Text>
              <Text style={[styles.receiptVal, { color: theme.primary }]}>
                {formatDateNice(confirmedBooking.appointment_date)} · {confirmedBooking.slot_label}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={{ color: theme.muted }}>Countdown</Text>
              <StatusPill label={countdown.label} tone="success" />
            </View>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <View style={styles.receiptRow}>
              <Text style={{ color: theme.muted }}>Paid Online</Text>
              <Text style={[styles.receiptVal, { color: theme.success }]}>
                {formatCurrency(confirmedBooking.booking_fee_paid)}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={{ color: theme.muted }}>Balance Due at Clinic</Text>
              <Text style={[styles.receiptVal, { color: theme.ink }]}>
                {formatCurrency(confirmedBooking.due_at_clinic)}
              </Text>
            </View>
          </Card>

          <View style={{ gap: 10 }}>
            {confirmedBooking.directions_url ? (
              <PrimaryButton
                title="Open Directions Route"
                icon="navigate"
                onPress={() => Linking.openURL(confirmedBooking.directions_url)}
              />
            ) : null}
            <OutlineButton
              title="View My Bookings"
              icon="calendar-outline"
              onPress={() => router.replace('/(tabs)/bookings')}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Doctor & Clinic Summary */}
          <Card style={{ gap: 10 }}>
            <View style={styles.docHead}>
              <View style={[styles.docAvatar, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name="medical" size={24} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.docName, { color: theme.ink }]}>Dr. {doctor.name}</Text>
                <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
                  {doctor.specialization} · {doctor.qualification}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 12.5, marginTop: 2 }}>
                  {doctor.room_label} · {doctor.experience_years} yrs exp
                  {doctor.rating_avg > 0 ? ` · ★ ${doctor.rating_avg.toFixed(1)}` : ''}
                </Text>
              </View>
            </View>

            <View style={[styles.clinicBox, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
              <Text style={{ fontWeight: '800', color: theme.ink, fontSize: 14 }}>{doctor.clinic_name}</Text>
              <Text style={{ color: theme.muted, fontSize: 12.5, marginTop: 2 }}>
                {doctor.clinic_address}
                {doctor.city ? `, ${doctor.city}` : ''}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                {doctor.directions_url ? (
                  <OutlineButton
                    title="Directions"
                    icon="navigate-outline"
                    compact
                    onPress={() => Linking.openURL(doctor.directions_url)}
                  />
                ) : null}
                <OutlineButton
                  title="Call Clinic"
                  icon="call-outline"
                  compact
                  tone="neutral"
                  onPress={() => Linking.openURL(`tel:${doctor.clinic_phone}`)}
                />
              </View>
            </View>

            <View style={styles.feeBanner}>
              <View style={styles.feeCol}>
                <Text style={{ fontSize: 11.5, color: theme.muted }}>Total Fee</Text>
                <Text style={[styles.feeStrong, { color: theme.ink }]}>
                  {formatCurrency(doctor.consultation_fee)}
                </Text>
              </View>
              <View style={styles.feeCol}>
                <Text style={{ fontSize: 11.5, color: theme.muted }}>Pay Now</Text>
                <Text style={[styles.feeStrong, { color: theme.primary }]}>
                  {formatCurrency(doctor.booking_fee)}
                </Text>
              </View>
              <View style={styles.feeCol}>
                <Text style={{ fontSize: 11.5, color: theme.muted }}>At Clinic</Text>
                <Text style={[styles.feeStrong, { color: theme.success }]}>
                  {formatCurrency(doctor.due_at_clinic)}
                </Text>
              </View>
            </View>
          </Card>

          {/* Step 1: Select Date */}
          <Card style={{ gap: 10 }}>
            <Text style={[styles.stepTitle, { color: theme.ink }]}>1. Select Visiting Date</Text>
            {doctor.upcoming_dates.length === 0 ? (
              <Text style={{ color: theme.muted }}>No upcoming dates configured for this doctor.</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {doctor.upcoming_dates.slice(0, 14).map((d) => {
                  const active = selectedDate === d.date;
                  return (
                    <Pressable
                      key={d.date}
                      onPress={() => {
                        setSelectedDate(d.date);
                        Haptics.selectionAsync().catch(() => {});
                      }}
                      style={[
                        styles.datePill,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceRaised,
                          borderColor: active ? theme.primary : theme.borderStrong,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#dbeafe' : theme.muted }}>
                        {formatDateShort(d.date).split(',')[0]}
                      </Text>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: active ? '#ffffff' : theme.ink, marginTop: 2 }}>
                        {formatDateShort(d.date).split(',')[1]?.trim() || d.date.slice(5)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </Card>

          {/* Step 2: Select Time Slot */}
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[styles.stepTitle, { color: theme.ink }]}>2. Pick Time Slot</Text>
              {slotsData?.available_count !== undefined ? (
                <StatusPill label={`${slotsData.available_count} open`} tone="success" />
              ) : null}
            </View>

            {loadingSlots ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 16 }} />
            ) : !slotsData || slotsData.slots.length === 0 ? (
              <Text style={{ color: theme.muted }}>
                {slotsData?.message || 'No slots available on this date.'}
              </Text>
            ) : (
              <View style={styles.slotGrid}>
                {slotsData.slots.map((slot) => {
                  const isPicked = selectedSlot?.start_time === slot.start_time;
                  return (
                    <Pressable
                      key={slot.start_time}
                      disabled={!slot.available}
                      onPress={() => {
                        setSelectedSlot(slot);
                        Haptics.selectionAsync().catch(() => {});
                      }}
                      style={[
                        styles.slotChip,
                        {
                          backgroundColor: !slot.available
                            ? theme.surfaceRaised
                            : isPicked
                              ? theme.primary
                              : theme.surface,
                          borderColor: !slot.available
                            ? theme.border
                            : isPicked
                              ? theme.primary
                              : theme.primaryBorder,
                          opacity: slot.available ? 1 : 0.45,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '800',
                          color: isPicked ? '#ffffff' : theme.ink,
                        }}
                      >
                        {slot.label.split('–')[0].trim()}
                      </Text>
                      <Text
                        style={{
                          fontSize: 10.5,
                          fontWeight: '700',
                          color: isPicked ? '#dbeafe' : theme.muted,
                          marginTop: 2,
                        }}
                      >
                        {slot.available ? `Token #${slot.token_preview}` : slot.reason === 'booked' ? 'Booked' : 'Past'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </Card>

          {/* Step 3: Patient Details */}
          <Card style={{ gap: 10 }}>
            <Text style={[styles.stepTitle, { color: theme.ink }]}>3. Patient Details</Text>
            <TextInput
              value={patientName}
              onChangeText={setPatientName}
              placeholder="Patient Full Name *"
              placeholderTextColor={theme.muted}
              style={[styles.input, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput
                value={patientPhone}
                onChangeText={setPatientPhone}
                placeholder="Mobile / WhatsApp *"
                placeholderTextColor={theme.muted}
                keyboardType="phone-pad"
                style={[styles.input, { flex: 1.4, backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />
              <TextInput
                value={patientAge}
                onChangeText={setPatientAge}
                placeholder="Age"
                placeholderTextColor={theme.muted}
                keyboardType="number-pad"
                style={[styles.input, { flex: 0.7, backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {GENDERS.map((g) => {
                const active = patientGender === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => setPatientGender(active ? '' : g)}
                    style={[
                      styles.miniChip,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceRaised,
                        borderColor: active ? theme.primary : theme.borderStrong,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#fff' : theme.inkSecondary, fontWeight: '700', textTransform: 'capitalize', fontSize: 12.5 }}>
                      {g}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={symptoms}
              onChangeText={setSymptoms}
              placeholder="Symptoms or reason for visit (optional)"
              placeholderTextColor={theme.muted}
              multiline
              numberOfLines={2}
              style={[styles.input, { minHeight: 68, textAlignVertical: 'top', backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong, color: theme.ink }]}
            />
          </Card>

          {/* Step 4: Payment Method */}
          <Card style={{ gap: 10 }}>
            <Text style={[styles.stepTitle, { color: theme.ink }]}>4. Booking Fee Method</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm.value;
                return (
                  <Pressable
                    key={pm.value}
                    onPress={() => setPaymentMethod(pm.value)}
                    style={[
                      styles.payChip,
                      {
                        backgroundColor: active ? theme.primarySoft : theme.surfaceRaised,
                        borderColor: active ? theme.primary : theme.borderStrong,
                      },
                    ]}
                  >
                    <Ionicons name={pm.icon} size={16} color={active ? theme.primary : theme.muted} />
                    <Text style={{ fontWeight: '700', fontSize: 13, color: active ? theme.primary : theme.inkSecondary }}>
                      {pm.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Recent Reviews */}
          {doctor.reviews && doctor.reviews.length > 0 ? (
            <Card style={{ gap: 10 }}>
              <Text style={[styles.stepTitle, { color: theme.ink }]}>
                Patient Reviews ({doctor.rating_count})
              </Text>
              {doctor.reviews.slice(0, 3).map((r) => (
                <View key={r.id} style={[styles.reviewItem, { borderTopColor: theme.border }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '700', color: theme.ink, fontSize: 13.5 }}>{r.patient_name}</Text>
                    <Text style={{ color: theme.warning, fontWeight: '800', fontSize: 12.5 }}>
                      {'★'.repeat(r.rating)}
                    </Text>
                  </View>
                  {r.comment ? (
                    <Text style={{ color: theme.inkSecondary, fontSize: 13, marginTop: 3 }}>{r.comment}</Text>
                  ) : null}
                </View>
              ))}
            </Card>
          ) : null}

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: theme.dangerSoft }]}>
              <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 13 }}>{error}</Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Sticky Checkout Footer */}
        <View style={[styles.stickyBar, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <View>
            <Text style={{ fontSize: 11.5, color: theme.muted }}>
              {selectedSlot ? `Token #${selectedSlot.token_preview} · ${selectedSlot.label.split('–')[0].trim()}` : 'Pick a time slot'}
            </Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme.ink }}>
              {formatCurrency(doctor.booking_fee)}{' '}
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted }}>
                (+{formatCurrency(doctor.due_at_clinic)} at clinic)
              </Text>
            </Text>
          </View>
          <PrimaryButton
            title={user ? 'Confirm Slot' : 'Sign In & Book'}
            onPress={handleConfirmBooking}
            loading={submitting}
            disabled={!selectedSlot}
            compact
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 16, gap: 14, paddingBottom: 24 },
  docHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docAvatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: { fontSize: 18, fontWeight: '800' },
  clinicBox: { padding: 12, borderRadius: RADIUS.md, borderWidth: 1 },
  feeBanner: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  feeCol: { alignItems: 'center', flex: 1 },
  feeStrong: { fontSize: 16, fontWeight: '800', marginTop: 2 },
  stepTitle: { fontSize: 15.5, fontWeight: '800' },
  datePill: {
    minWidth: 74,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1.2,
    alignItems: 'center',
  },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    width: '31%',
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1.2,
    alignItems: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14.5,
  },
  miniChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  payChip: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1.2,
  },
  reviewItem: { paddingTop: 10, borderTopWidth: 1 },
  errorBox: { padding: 12, borderRadius: RADIUS.md },
  stickyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  successBanner: {
    borderRadius: RADIUS.xl,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  checkCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  successTitle: { color: '#ffffff', fontSize: 22, fontWeight: '800' },
  successSub: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  successNotif: { color: 'rgba(255,255,255,0.92)', fontSize: 12.5, textAlign: 'center', marginTop: 4 },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  receiptVal: { fontWeight: '700', fontSize: 13.5, textAlign: 'right', flexShrink: 1 },
  divider: { height: 1, marginVertical: 4 },
});
