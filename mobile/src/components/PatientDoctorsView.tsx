import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useCareTheme } from '@/src/context/ThemeContext';
import { useUserLocation } from '@/src/context/LocationContext';
import { careApi } from '@/src/lib/api';
import { SORT_OPTIONS, TIME_BUCKETS, WEEKDAY_OPTIONS } from '@/src/lib/format';
import { DoctorCard } from './DoctorCard';
import { EmptyState, OutlineButton, PrimaryButton } from './ui';
import type { DoctorCardItem } from '@/src/types';
import { RADIUS } from '@/src/theme/tokens';

const MAX_FEES = [
  { label: 'Any Fee', value: undefined },
  { label: '≤ ₹300', value: 300 },
  { label: '≤ ₹500', value: 500 },
  { label: '≤ ₹800', value: 800 },
  { label: '≤ ₹1200', value: 1200 },
];

const MAX_DISTANCES = [
  { label: 'Any Distance', value: undefined },
  { label: '≤ 3 km', value: 3 },
  { label: '≤ 5 km', value: 5 },
  { label: '≤ 10 km', value: 10 },
  { label: '≤ 25 km', value: 25 },
];

const MIN_RATINGS = [
  { label: 'Any Rating', value: undefined },
  { label: '4.0★ & up', value: 4 },
  { label: '4.5★ & up', value: 4.5 },
];

export function PatientDoctorsView() {
  const { theme } = useCareTheme();
  const { coords, label: gpsLabel, loading: gpsLoading, requestLocation, clearLocation } = useUserLocation();
  const params = useLocalSearchParams<{ q?: string; specialty?: string }>();

  const [query, setQuery] = useState(params.q || '');
  const [specialty, setSpecialty] = useState(params.specialty || 'all');
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [timeOfDay, setTimeOfDay] = useState('all');
  const [day, setDay] = useState('all');
  const [maxFee, setMaxFee] = useState<number | undefined>(undefined);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | undefined>(undefined);
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [sort, setSort] = useState<string>('recommended');

  const [doctors, setDoctors] = useState<DoctorCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.q !== undefined) setQuery(params.q);
    if (params.specialty !== undefined) setSpecialty(params.specialty || 'all');
  }, [params.q, params.specialty]);

  useEffect(() => {
    careApi
      .getOverview()
      .then((ov) => setSpecialties(ov.specialties.map((s) => s.specialization)))
      .catch(() => {});
  }, []);

  const fetchDoctors = useCallback(async () => {
    setError(null);
    try {
      const list = await careApi.searchDoctors({
        q: query.trim() || undefined,
        specialty: specialty !== 'all' ? specialty : undefined,
        timeOfDay: timeOfDay !== 'all' ? timeOfDay : undefined,
        day: day !== 'all' ? day : undefined,
        maxFee,
        maxDistanceKm: coords ? maxDistanceKm : undefined,
        minRating,
        lat: coords?.latitude,
        lng: coords?.longitude,
        sort,
      });
      setDoctors(list);
    } catch (err: any) {
      setError(err?.message || 'Unable to fetch doctors.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query, specialty, timeOfDay, day, maxFee, maxDistanceKm, minRating, coords, sort]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchDoctors();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchDoctors]);

  const activeFilterCount = [
    specialty !== 'all',
    timeOfDay !== 'all',
    day !== 'all',
    maxFee !== undefined,
    maxDistanceKm !== undefined,
    minRating !== undefined,
  ].filter(Boolean).length;

  const resetFilters = () => {
    setQuery('');
    setSpecialty('all');
    setTimeOfDay('all');
    setDay('all');
    setMaxFee(undefined);
    setMaxDistanceKm(undefined);
    setMinRating(undefined);
    setSort('recommended');
  };

  const handleNearMe = async () => {
    if (coords) {
      clearLocation();
      return;
    }
    const loc = await requestLocation();
    if (loc) {
      setSort('distance');
      Haptics.selectionAsync().catch(() => {});
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.canvas }]} edges={['top']}>
      {/* Sticky Search & Filter Top Area */}
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <Text style={[styles.pageTitle, { color: theme.ink }]}>Find Doctors</Text>

        <View style={[styles.searchBox, { backgroundColor: theme.surfaceRaised, borderColor: theme.borderStrong }]}>
          <Ionicons name="search" size={18} color={theme.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Disease, symptom, doctor or clinic..."
            placeholderTextColor={theme.muted}
            style={[styles.searchInput, { color: theme.ink }]}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={theme.muted} />
            </Pressable>
          ) : null}
        </View>

        {/* Action Row: GPS + Filters + Sort */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.controlsRow}>
          <Pressable
            onPress={handleNearMe}
            style={[
              styles.ctrlPill,
              {
                backgroundColor: coords ? theme.primary : theme.primarySoft,
                borderColor: coords ? theme.primary : theme.primaryBorder,
              },
            ]}
          >
            <Ionicons
              name={coords ? 'location' : 'locate-outline'}
              size={14}
              color={coords ? '#ffffff' : theme.primary}
            />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: coords ? '#ffffff' : theme.primary }}>
              {gpsLoading ? 'Locating...' : coords ? gpsLabel || 'GPS Active ×' : 'Near Me'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilterOpen(true)}
            style={[
              styles.ctrlPill,
              {
                backgroundColor: activeFilterCount > 0 ? theme.primary : theme.surfaceRaised,
                borderColor: activeFilterCount > 0 ? theme.primary : theme.borderStrong,
              },
            ]}
          >
            <Ionicons
              name="options-outline"
              size={15}
              color={activeFilterCount > 0 ? '#ffffff' : theme.inkSecondary}
            />
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '700',
                color: activeFilterCount > 0 ? '#ffffff' : theme.inkSecondary,
              }}
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Text>
          </Pressable>

          {SORT_OPTIONS.map((opt) => {
            const active = sort === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={async () => {
                  if (opt.value === 'distance' && !coords) {
                    await requestLocation();
                  }
                  setSort(opt.value);
                  Haptics.selectionAsync().catch(() => {});
                }}
                style={[
                  styles.ctrlPill,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surfaceRaised,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: active ? theme.primary : theme.muted,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={doctors}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchDoctors();
              }}
              tintColor={theme.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.resultsBar}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.muted }}>
                {doctors.length} doctor{doctors.length === 1 ? '' : 's'} matching your criteria
              </Text>
              {activeFilterCount > 0 || query.trim() ? (
                <Pressable onPress={resetFilters}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.primary }}>Clear all</Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={error ? 'Connection issue' : 'No matching doctors found'}
              message={
                error ||
                'Try clearing a filter, expanding distance, or searching a broader symptom like Fever or Checkup.'
              }
              actionTitle={error ? 'Retry' : 'Reset Filters'}
              onAction={error ? fetchDoctors : resetFilters}
            />
          }
          renderItem={({ item }) => (
            <DoctorCard
              doctor={item}
              onBook={() => router.push(`/book/${item.id}`)}
              onOpenClinic={() => router.push(`/clinic/${item.clinic_id}`)}
            />
          )}
        />
      )}

      {/* E-Commerce Filter Bottom Sheet Modal */}
      <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
        <View style={styles.sheetOverlay}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.sheetHead, { borderBottomColor: theme.border }]}>
              <Text style={[styles.sheetTitle, { color: theme.ink }]}>Filter Doctors</Text>
              <Pressable onPress={() => setFilterOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={theme.muted} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }}>
              {/* Specialty */}
              <View>
                <Text style={[styles.filterLabel, { color: theme.inkSecondary }]}>Specialty</Text>
                <View style={styles.wrapChips}>
                  {['all', ...specialties].map((sp) => {
                    const active = specialty.toLowerCase() === sp.toLowerCase();
                    return (
                      <Pressable
                        key={sp}
                        onPress={() => setSpecialty(sp)}
                        style={[
                          styles.fChip,
                          {
                            backgroundColor: active ? theme.primary : theme.surfaceRaised,
                            borderColor: active ? theme.primary : theme.borderStrong,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                          {sp === 'all' ? 'All Specialties' : sp}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Time of Day */}
              <View>
                <Text style={[styles.filterLabel, { color: theme.inkSecondary }]}>Visiting Time Slot</Text>
                <View style={styles.wrapChips}>
                  {TIME_BUCKETS.map((tb) => {
                    const active = timeOfDay === tb.value;
                    return (
                      <Pressable
                        key={tb.value}
                        onPress={() => setTimeOfDay(tb.value)}
                        style={[
                          styles.fChip,
                          {
                            backgroundColor: active ? theme.primary : theme.surfaceRaised,
                            borderColor: active ? theme.primary : theme.borderStrong,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                          {tb.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Weekday */}
              <View>
                <Text style={[styles.filterLabel, { color: theme.inkSecondary }]}>Visiting Day</Text>
                <View style={styles.wrapChips}>
                  {WEEKDAY_OPTIONS.map((wd) => {
                    const active = day === wd.value;
                    return (
                      <Pressable
                        key={wd.value}
                        onPress={() => setDay(wd.value)}
                        style={[
                          styles.fChip,
                          {
                            backgroundColor: active ? theme.primary : theme.surfaceRaised,
                            borderColor: active ? theme.primary : theme.borderStrong,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                          {wd.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Max Consultation Fee */}
              <View>
                <Text style={[styles.filterLabel, { color: theme.inkSecondary }]}>Consultation Fee</Text>
                <View style={styles.wrapChips}>
                  {MAX_FEES.map((mf) => {
                    const active = maxFee === mf.value;
                    return (
                      <Pressable
                        key={mf.label}
                        onPress={() => setMaxFee(mf.value)}
                        style={[
                          styles.fChip,
                          {
                            backgroundColor: active ? theme.primary : theme.surfaceRaised,
                            borderColor: active ? theme.primary : theme.borderStrong,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                          {mf.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Distance (uses GPS) */}
              <View>
                <Text style={[styles.filterLabel, { color: theme.inkSecondary }]}>
                  Max Distance {coords ? '(GPS Active)' : '(Enable GPS first)'}
                </Text>
                <View style={styles.wrapChips}>
                  {MAX_DISTANCES.map((md) => {
                    const active = maxDistanceKm === md.value;
                    return (
                      <Pressable
                        key={md.label}
                        onPress={async () => {
                          if (md.value && !coords) await requestLocation();
                          setMaxDistanceKm(md.value);
                        }}
                        style={[
                          styles.fChip,
                          {
                            backgroundColor: active ? theme.primary : theme.surfaceRaised,
                            borderColor: active ? theme.primary : theme.borderStrong,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                          {md.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Minimum Rating */}
              <View>
                <Text style={[styles.filterLabel, { color: theme.inkSecondary }]}>Minimum Rating</Text>
                <View style={styles.wrapChips}>
                  {MIN_RATINGS.map((mr) => {
                    const active = minRating === mr.value;
                    return (
                      <Pressable
                        key={mr.label}
                        onPress={() => setMinRating(mr.value)}
                        style={[
                          styles.fChip,
                          {
                            backgroundColor: active ? theme.primary : theme.surfaceRaised,
                            borderColor: active ? theme.primary : theme.borderStrong,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : theme.inkSecondary }}>
                          {mr.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            <View style={[styles.sheetFoot, { borderTopColor: theme.border }]}>
              <OutlineButton
                title="Reset"
                tone="neutral"
                compact
                onPress={resetFilters}
              />
              <PrimaryButton
                title={`Show ${doctors.length} Doctor${doctors.length === 1 ? '' : 's'}`}
                onPress={() => setFilterOpen(false)}
                compact
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  pageTitle: { fontSize: 22, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontSize: 14.5 },
  controlsRow: { gap: 8, paddingVertical: 2 },
  ctrlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  resultsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '84%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800' },
  filterLabel: { fontSize: 13, fontWeight: '800', marginBottom: 8 },
  wrapChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  sheetFoot: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
  },
});
