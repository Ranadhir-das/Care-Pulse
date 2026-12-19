import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCareTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';

export default function TabLayout() {
  const { theme } = useCareTheme();
  const { isClinic, unreadCount } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.muted,
        tabBarStyle: {
          backgroundColor: theme.tabBarBg,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          height: 58 + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isClinic ? 'Queue' : 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={
                isClinic
                  ? focused
                    ? 'clipboard'
                    : 'clipboard-outline'
                  : focused
                    ? 'home'
                    : 'home-outline'
              }
              size={22}
              color={typeof color === 'string' ? color : theme.muted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="doctors"
        options={{
          title: isClinic ? 'Doctors' : 'Doctors',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={
                isClinic
                  ? focused
                    ? 'medkit'
                    : 'medkit-outline'
                  : focused
                    ? 'search'
                    : 'search-outline'
              }
              size={22}
              color={typeof color === 'string' ? color : theme.muted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          href: isClinic ? null : '/bookings',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'calendar' : 'calendar-outline'}
              size={22}
              color={typeof color === 'string' ? color : theme.muted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="records"
        options={{
          title: isClinic ? 'Rx PDF' : 'Rx & Care',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'document-text' : 'document-text-outline'}
              size={22}
              color={typeof color === 'string' ? color : theme.muted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: isClinic ? 'Clinic' : 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <View>
              <Ionicons
                name={
                  isClinic
                    ? focused
                      ? 'business'
                      : 'business-outline'
                    : focused
                      ? 'person'
                      : 'person-outline'
                }
                size={22}
                color={typeof color === 'string' ? color : theme.muted}
              />
              {unreadCount > 0 ? (
                <View style={[styles.badge, { backgroundColor: theme.danger }]}>
                  <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              ) : null}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '800',
  },
});
