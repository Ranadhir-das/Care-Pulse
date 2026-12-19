import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCareTheme } from '@/src/context/ThemeContext';
import { careApi } from '@/src/lib/api';
import { formatCurrency } from '@/src/lib/format';
import { Card, EmptyState, OutlineButton, PrimaryButton, SectionHeader, StatusPill } from '@/src/components/ui';
import type { PublicClinic } from '@/src/types';

export default function ClinicDetailScreen() {
  const { theme } = useCareTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clinicId = Number(id);

  const [clinic, setClinic] = useState<PublicClinic | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    careApi
      .getClinics()
      .then((list) => {
        setClinic(list.find((c) => c.id === clinicId) || null);
      })
      .catch(() => setClinic(null))
      .finally(() => setLoading(false));
  }, [clinicId]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.canvas }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!clinic) {
    return (
      <View style={[styles.center, { backgroundColor: theme.canvas, padding: 20 }]}>
        <EmptyState
          icon="business-outline"
          title="Clinic not found"
          message="This clinic may be inactive or unavailable."
          actionTitle="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.canvas }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
    >
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <Text style={[styles.title, { color: theme.ink }]}>{clinic.name}</Text>
          <StatusPill label={clinic.clinic_type || 'Clinic'} tone="primary" />
        </View>
        {clinic.rx_tagline ? (
          <Text style={{ color: theme.primary, fontWeight: '600', fontSize: 13 }}>{clinic.rx_tagline}</Text>
        ) : null}
        <View style={styles.row}>
          <Ionicons name="location-outline" size={16} color={theme.muted} />
          <Text style={{ flex: 1, color: theme.inkSecondary, fontSize: 13.5 }}>
            {clinic.address}
            {clinic.city ? `, ${clinic.city}` : ''}
            {clinic.pincode ? ` - ${clinic.pincode}` : ''}
          </Text>
        </View>
        <View style={styles.row}>
          <Ionicons name="time-outline" size={16} color={theme.muted} />
          <Text style={{ color: theme.inkSecondary, fontSize: 13.5 }}>
            {clinic.opening_hours || 'Open daily'}
          </Text>
        </View>
        <View style={styles.row}>
          <Ionicons name="call-outline" size={16} color={theme.muted} />
          <Text style={{ color: theme.inkSecondary, fontSize: 13.5 }}>{clinic.phone}</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          {clinic.directions_url ? (
            <PrimaryButton
              title="Directions Route"
              icon="navigate"
              compact
              onPress={() => Linking.openURL(clinic.directions_url)}
              style={{ flex: 1 }}
            />
          ) : null}
          <OutlineButton
            title="Call"
            icon="call-outline"
            compact
            onPress={() => Linking.openURL(`tel:${clinic.phone}`)}
          />
        </View>
      </Card>

      <SectionHeader
        title={`Visiting Doctors (${clinic.doctors.length})`}
        subtitle="Doctors consulting across separate chambers at this clinic"
      />

      {clinic.doctors.length === 0 ? (
        <EmptyState
          icon="medkit-outline"
          title="No active doctors listed"
          message="Check back soon for updated doctor visiting schedules."
        />
      ) : (
        clinic.doctors.map((d) => (
          <Card key={d.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: theme.ink }}>Dr. {d.name}</Text>
              <StatusPill label={d.room_label || 'Chamber 1'} tone="primary" />
            </View>
            <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
              {d.specialization} · {d.qualification}
            </Text>
            <Text style={{ color: theme.inkSecondary, fontSize: 12.5 }}>
              {d.available_days} · {d.time_range}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: theme.ink }}>
                  {formatCurrency(d.consultation_fee)}
                </Text>
                <Text style={{ fontSize: 11.5, color: theme.success, fontWeight: '700' }}>
                  Book {formatCurrency(d.booking_fee)}
                </Text>
              </View>
              <PrimaryButton
                title="Book Slot"
                icon="calendar"
                compact
                onPress={() => router.push(`/book/${d.id}`)}
              />
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 19, fontWeight: '800', flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
});
