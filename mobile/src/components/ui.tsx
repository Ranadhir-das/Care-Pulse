import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCareTheme } from '@/src/context/ThemeContext';
import { RADIUS } from '@/src/theme/tokens';
import { careApi, getActiveApiBaseUrl, getDetectedApiBaseUrl, updateCustomApiUrl } from '@/src/lib/api';

export function Card({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const { theme } = useCareTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          padding: padded ? 16 : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function StatusPill({
  label,
  tone = 'primary',
}: {
  label: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'muted';
}) {
  const { theme } = useCareTheme();
  const palette = {
    primary: { bg: theme.primarySoft, fg: theme.primary, border: theme.primaryBorder },
    success: { bg: theme.successSoft, fg: theme.success, border: theme.successSoft },
    warning: { bg: theme.warningSoft, fg: theme.warning, border: theme.warningSoft },
    danger: { bg: theme.dangerSoft, fg: theme.danger, border: theme.dangerSoft },
    muted: { bg: theme.surfaceRaised, fg: theme.muted, border: theme.border },
  }[tone];

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.pillText, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  icon,
  style,
  compact = false,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const { theme } = useCareTheme();
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        { opacity: isDisabled ? 0.55 : pressed ? 0.88 : 1, borderRadius: RADIUS.md, overflow: 'hidden' },
        style,
      ]}
    >
      <LinearGradient
        colors={theme.heroGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.primaryBtn, compact && styles.compactBtn]}
      >
        {loading ? (
          <ActivityIndicator color="#ffffff" size="small" />
        ) : (
          <>
            {icon && <Ionicons name={icon} size={compact ? 15 : 18} color="#ffffff" />}
            <Text style={[styles.primaryBtnText, compact && { fontSize: 13.5 }]}>{title}</Text>
          </>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function OutlineButton({
  title,
  onPress,
  icon,
  tone = 'primary',
  disabled = false,
  compact = false,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'primary' | 'danger' | 'success' | 'neutral';
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useCareTheme();
  const color =
    tone === 'danger'
      ? theme.danger
      : tone === 'success'
        ? theme.success
        : tone === 'neutral'
          ? theme.inkSecondary
          : theme.primary;
  const borderColor =
    tone === 'danger'
      ? theme.danger
      : tone === 'success'
        ? theme.success
        : tone === 'neutral'
          ? theme.borderStrong
          : theme.primaryBorder;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.outlineBtn,
        compact && styles.compactBtn,
        {
          borderColor,
          backgroundColor: theme.surface,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={compact ? 15 : 17} color={color} />}
      <Text style={[styles.outlineBtnText, { color }, compact && { fontSize: 13 }]}>{title}</Text>
    </Pressable>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { theme } = useCareTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitle, { color: theme.ink }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.sectionSub, { color: theme.muted }]}>{subtitle}</Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={[styles.sectionAction, { color: theme.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  actionTitle,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  const { theme } = useCareTheme();
  return (
    <Card style={styles.emptyCard}>
      <View style={[styles.emptyIconWrap, { backgroundColor: theme.primarySoft }]}>
        <Ionicons name={icon} size={28} color={theme.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.ink }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: theme.muted }]}>{message}</Text>
      {actionTitle && onAction ? (
        <PrimaryButton title={actionTitle} onPress={onAction} compact style={{ marginTop: 14 }} />
      ) : null}
    </Card>
  );
}

export function ServerConfigModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { theme } = useCareTheme();
  const [urlInput, setUrlInput] = useState('');
  const [detectedUrl, setDetectedUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusOk, setStatusOk] = useState<boolean | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDetectedUrl(getDetectedApiBaseUrl());
    getActiveApiBaseUrl().then((active) => setUrlInput(active));
    setStatusMsg(null);
    setStatusOk(null);
  }, [visible]);

  const handleSaveAndTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      const active = await updateCustomApiUrl(urlInput);
      setUrlInput(active);
      const health = await careApi.health();
      setStatusOk(true);
      setStatusMsg(`Connected to CarePulse API v${health.version} (${health.database})`);
    } catch (err: any) {
      setStatusOk(false);
      setStatusMsg(err?.message || 'Could not reach server');
    } finally {
      setTesting(false);
    }
  };

  const handleResetAuto = async () => {
    const autoUrl = await updateCustomApiUrl(null);
    setUrlInput(autoUrl);
    setStatusMsg(`Reset to auto-detected URL: ${autoUrl}`);
    setStatusOk(true);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.modalTitle, { color: theme.ink }]}>API Server Connection</Text>
              <Text style={{ fontSize: 12.5, color: theme.muted, marginTop: 2 }}>
                Auto-detected over Wi-Fi: {detectedUrl}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={theme.muted} />
            </Pressable>
          </View>

          <Text style={[styles.inputLabel, { color: theme.inkSecondary }]}>CarePulse Backend API URL</Text>
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="http://10.202.179.61:5000/api"
            placeholderTextColor={theme.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[
              styles.input,
              {
                backgroundColor: theme.surfaceRaised,
                borderColor: theme.borderStrong,
                color: theme.ink,
              },
            ]}
          />

          {statusMsg ? (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: statusOk ? theme.successSoft : theme.dangerSoft,
                },
              ]}
            >
              <Ionicons
                name={statusOk ? 'checkmark-circle' : 'alert-circle'}
                size={16}
                color={statusOk ? theme.success : theme.danger}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12.5,
                  color: statusOk ? theme.success : theme.danger,
                  fontWeight: '600',
                }}
              >
                {statusMsg}
              </Text>
            </View>
          ) : null}

          <View style={styles.modalActions}>
            <OutlineButton title="Auto-Detect" onPress={handleResetAuto} compact tone="neutral" />
            <PrimaryButton
              title="Save & Test"
              onPress={handleSaveAndTest}
              loading={testing}
              compact
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  primaryBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
  },
  compactBtn: {
    minHeight: 38,
    paddingHorizontal: 13,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  outlineBtn: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  sectionSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  sectionAction: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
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
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.sm,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
