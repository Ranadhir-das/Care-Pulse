import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCareTheme } from '@/src/context/ThemeContext';
import { careApi } from '@/src/lib/api';
import { formatCurrency } from '@/src/lib/format';
import { Card, EmptyState, StatusPill } from './ui';
import type { ClinicDoctor } from '@/src/types';

export function ClinicDoctorsView() {
  const { theme } = useCareTheme();
  const [doctors, setDoctors] = useState<ClinicDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await careApi.getClinicDoctors();
      setDoctors(list);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.ink }]}>Visiting Doctors</Text>
        <Text style={{ fontSize: 13, color: theme.muted, marginTop: 2 }}>
          Simultaneous chambers & visiting schedules at your clinic
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={doctors}
          keyExtractor={(d) => String(d.id)}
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
              icon="medkit-outline"
              title="No doctors configured yet"
              message="Add visiting doctors and chamber schedules from your CarePulse Web Clinic Portal."
            />
          }
          renderItem={({ item }) => (
            <Card style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: theme.ink, flex: 1 }}>
                  Dr. {item.name}
                </Text>
                <StatusPill label={item.room_label || 'Chamber 1'} tone="primary" />
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.primary }}>
                {item.specialization} · {item.qualification}
              </Text>
              <View style={styles.inlineRow}>
                <Ionicons name="calendar-outline" size={14} color={theme.muted} />
                <Text style={{ fontSize: 12.5, color: theme.inkSecondary }}>
                  {item.available_days} · {item.time_range}
                </Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.ink }}>
                  Fee {formatCurrency(item.consultation_fee)}{' '}
                  <Text style={{ fontSize: 12, color: theme.success, fontWeight: '700' }}>
                    (Book {formatCurrency(item.booking_fee)})
                  </Text>
                </Text>
                <StatusPill
                  label={`${item.active_bookings || 0} active`}
                  tone={item.active_bookings ? 'warning' : 'muted'}
                />
              </View>
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1 },
  title: { fontSize: 22, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
