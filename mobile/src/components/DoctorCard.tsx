import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCareTheme } from '@/src/context/ThemeContext';
import type { DoctorCardItem } from '@/src/types';
import { formatCurrency, formatDateShort, formatDistanceKm } from '@/src/lib/format';
import { Card, OutlineButton, PrimaryButton, StatusPill } from './ui';
import { RADIUS } from '@/src/theme/tokens';

export function DoctorCard({
  doctor,
  onBook,
  onOpenClinic,
}: {
  doctor: DoctorCardItem;
  onBook: () => void;
  onOpenClinic?: () => void;
}) {
  const { theme } = useCareTheme();
  const distText = formatDistanceKm(doctor.distance_km);

  return (
    <Card style={styles.card}>
      <View style={styles.topRow}>
        <View style={[styles.avatar, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder }]}>
          <Ionicons name="medical" size={22} color={theme.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: theme.ink }]} numberOfLines={1}>
              Dr. {doctor.name}
            </Text>
            {doctor.rating_count > 0 || doctor.rating_avg > 0 ? (
              <View style={[styles.ratingPill, { backgroundColor: theme.warningSoft }]}>
                <Ionicons name="star" size={12} color={theme.warning} />
                <Text style={[styles.ratingText, { color: theme.warning }]}>
                  {doctor.rating_avg.toFixed(1)}
                  {doctor.rating_count > 0 ? ` (${doctor.rating_count})` : ''}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.spec, { color: theme.primary }]} numberOfLines={1}>
            {doctor.specialization} · {doctor.qualification}
          </Text>
          <Text style={[styles.exp, { color: theme.muted }]}>
            {doctor.experience_years} yrs exp · {doctor.room_label}
          </Text>
        </View>
      </View>

      {/* Clinic & Distance */}
      <Pressable
        onPress={onOpenClinic}
        disabled={!onOpenClinic}
        style={[
          styles.clinicStrip,
          { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
        ]}
      >
        <View style={{ flex: 1 }}>
          <View style={styles.inlineRow}>
            <Ionicons name="business-outline" size={14} color={theme.primary} />
            <Text style={[styles.clinicName, { color: theme.ink }]} numberOfLines={1}>
              {doctor.clinic_name}
            </Text>
          </View>
          <Text style={[styles.clinicAddr, { color: theme.muted }]} numberOfLines={1}>
            {doctor.clinic_address}
            {doctor.city ? `, ${doctor.city}` : ''}
          </Text>
        </View>
        {distText ? <StatusPill label={distText} tone="success" /> : null}
      </Pressable>

      {/* Schedule & Next Visit */}
      <View style={styles.metaGrid}>
        <View style={styles.inlineRow}>
          <Ionicons name="time-outline" size={14} color={theme.accent} />
          <Text style={[styles.metaText, { color: theme.inkSecondary }]}>{doctor.time_range}</Text>
        </View>
        <View style={styles.inlineRow}>
          <Ionicons name="calendar-outline" size={14} color={theme.accent} />
          <Text style={[styles.metaText, { color: theme.inkSecondary }]} numberOfLines={1}>
            {doctor.next_available_date
              ? `Next: ${formatDateShort(doctor.next_available_date.date)}`
              : doctor.available_days || 'Check schedule'}
          </Text>
        </View>
      </View>

      {/* Diseases / Symptoms Chips */}
      {doctor.diseases && doctor.diseases.length > 0 ? (
        <View style={styles.tagsWrap}>
          {doctor.diseases.slice(0, 4).map((d) => (
            <View
              key={d}
              style={[styles.tag, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}
            >
              <Text style={[styles.tagText, { color: theme.inkSecondary }]}>{d}</Text>
            </View>
          ))}
          {doctor.diseases.length > 4 ? (
            <Text style={[styles.moreTag, { color: theme.muted }]}>+{doctor.diseases.length - 4}</Text>
          ) : null}
        </View>
      ) : null}

      {/* Fee + CTA */}
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <View>
          <Text style={[styles.feeLabel, { color: theme.muted }]}>Consultation</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={[styles.feeVal, { color: theme.ink }]}>
              {formatCurrency(doctor.consultation_fee)}
            </Text>
            <Text style={[styles.bookFee, { color: theme.success }]}>
              Book {formatCurrency(doctor.booking_fee)}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          {doctor.directions_url ? (
            <OutlineButton
              title="Route"
              icon="navigate-outline"
              compact
              onPress={() => Linking.openURL(doctor.directions_url)}
            />
          ) : null}
          <PrimaryButton title="Book Slot" icon="calendar" compact onPress={onBook} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 15, gap: 11 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 16, fontWeight: '800', flex: 1 },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  ratingText: { fontSize: 11.5, fontWeight: '800' },
  spec: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  exp: { fontSize: 12, marginTop: 2 },
  clinicStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  clinicName: { fontSize: 13.5, fontWeight: '700', flex: 1 },
  clinicAddr: { fontSize: 12, marginTop: 2 },
  metaGrid: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  metaText: { fontSize: 12.5, fontWeight: '600' },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  tagText: { fontSize: 11.5, fontWeight: '600' },
  moreTag: { fontSize: 11.5, fontWeight: '700' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  feeLabel: { fontSize: 11, fontWeight: '600' },
  feeVal: { fontSize: 17, fontWeight: '800' },
  bookFee: { fontSize: 11.5, fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
