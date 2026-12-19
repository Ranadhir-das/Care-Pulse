import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { careApi } from '@/src/lib/api';
import { Card, EmptyState, OutlineButton } from '@/src/components/ui';
import type { NotificationItem } from '@/src/types';
import { RADIUS } from '@/src/theme/tokens';

function getNotificationIcon(type: string): keyof typeof Ionicons.glyphMap {
  if (type.includes('follow_up')) return 'alarm';
  if (type.includes('prescription')) return 'document-text';
  if (type.includes('booking')) return 'calendar';
  if (type.includes('review')) return 'star';
  return 'notifications';
}

export default function NotificationsScreen() {
  const { theme } = useCareTheme();
  const { user, isClinic, refreshNotifications } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    try {
      const data = await careApi.getNotifications();
      setItems(data.items || []);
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

  const handleMarkAll = async () => {
    try {
      await careApi.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      refreshNotifications();
    } catch {
      // ignore
    }
  };

  const handleOpen = async (item: NotificationItem) => {
    if (!item.is_read) {
      careApi.markNotificationRead(item.id).then(() => refreshNotifications()).catch(() => {});
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
    }
    if (isClinic) {
      router.replace('/(tabs)');
    } else if (item.type.includes('prescription') || item.type.includes('follow_up')) {
      router.replace('/(tabs)/records');
    } else if (item.type.includes('booking') || item.type.includes('visit')) {
      router.replace('/(tabs)/bookings');
    }
  };

  if (!user) {
    return (
      <View style={[styles.center, { backgroundColor: theme.canvas, padding: 20 }]}>
        <EmptyState
          icon="notifications-outline"
          title="Sign in for live alerts"
          message="Receive instant booking confirmations, digital prescriptions, and doctor follow-up reminders."
          actionTitle="Sign In"
          onAction={() => router.push('/login')}
        />
      </View>
    );
  }

  const unread = items.filter((n) => !n.is_read).length;

  return (
    <View style={[styles.root, { backgroundColor: theme.canvas }]}>
      {unread > 0 ? (
        <View style={[styles.topBar, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
          <Text style={{ color: theme.inkSecondary, fontWeight: '700', fontSize: 13.5 }}>
            {unread} unread notification{unread > 1 ? 's' : ''}
          </Text>
          <OutlineButton title="Mark all read" onPress={handleMarkAll} compact />
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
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
              icon="checkmark-done-circle-outline"
              title="All caught up"
              message="Your appointment updates, prescriptions, and follow-up check-up reminders will appear here."
            />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => handleOpen(item)}>
              <Card
                style={[
                  styles.itemCard,
                  !item.is_read && {
                    backgroundColor: theme.surfaceSoft,
                    borderColor: theme.primaryBorder,
                  },
                ]}
              >
                <View style={[styles.iconWrap, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name={getNotificationIcon(item.type)} size={20} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.itemTitle, { color: theme.ink }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {!item.is_read ? <View style={[styles.unreadDot, { backgroundColor: theme.primary }]} /> : null}
                  </View>
                  <Text style={[styles.itemMsg, { color: theme.inkSecondary }]}>{item.message}</Text>
                  <Text style={[styles.itemTime, { color: theme.muted }]}>
                    {new Date(item.created_at).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              </Card>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: 14.5, fontWeight: '800', flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  itemMsg: { fontSize: 13, marginTop: 3, lineHeight: 18 },
  itemTime: { fontSize: 11.5, marginTop: 6 },
});
