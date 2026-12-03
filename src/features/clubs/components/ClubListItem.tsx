import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, PressableScale } from '@/components/ui';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { ClubCover } from './ClubCover';

type ClubListItemProps = {
  name: string;
  subtitle: string;
  trailing?: ReactNode;
  /** Okunmamış mesaj sayısı; 0 ise rozet çizilmez */
  unread?: number;
  onPress: () => void;
};

export function ClubListItem({ name, subtitle, trailing, unread = 0, onPress }: ClubListItemProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${subtitle}${unread > 0 ? `, ${unread} okunmamış mesaj` : ''}`}
      style={styles.row}>
      <ClubCover name={name} height={64} style={styles.thumb} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="subhead" tone="muted" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      {unread > 0 ? (
        <View style={styles.unread}>
          <AppText variant="caption2" style={styles.unreadText}>
            {unread > 99 ? '99+' : unread}
          </AppText>
        </View>
      ) : (
        trailing
      )}
      <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
    </PressableScale>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.lg + 4,
    backgroundColor: colors.surface,
  },
  thumb: {
    width: 64,
    // Satırla eş merkezli: 24 − 8
    borderRadius: radius.lg - 4,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  unread: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  unreadText: {
    color: colors.onAccent,
    fontWeight: '800',
  },
}));
