import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useCareTheme } from '@/src/context/ThemeContext';
import { EmptyState } from '@/src/components/ui';

export default function NotFoundScreen() {
  const { theme } = useCareTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Not Found' }} />
      <View style={[styles.container, { backgroundColor: theme.canvas }]}>
        <EmptyState
          icon="compass-outline"
          title="Screen Not Found"
          message="The page you tried to open does not exist in CarePulse."
          actionTitle="Go Home"
          onAction={() => router.replace('/(tabs)')}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
});
