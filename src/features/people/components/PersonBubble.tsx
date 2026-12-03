import { View } from 'react-native';

import { AppText, Avatar, CountUp, PressableScale } from '@/components/ui';
import { compatibilityPercent } from '@/features/taste/compatibility';
import { avatarUrl } from '@/lib/avatars';
import { firstName } from '@/lib/text';
import { makeStyles, radius, spacing } from '@/theme';

import type { SimilarPerson } from '../api';

type PersonBubbleProps = {
  person: SimilarPerson;
  onPress: () => void;
};

/** Hikâye tarzı kişi balonu: renkli halkalı avatar, halkaya oturan uyum yüzdesi ve ad */
export function PersonBubble({ person, onPress }: PersonBubbleProps) {
  const styles = useStyles();
  const name = firstName(person.displayName, person.username);
  const percent = compatibilityPercent(person.compatibility);

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.94}
      accessibilityRole="button"
      accessibilityLabel={`${name}, %${percent} uyum`}
      style={styles.bubble}>
      <View style={styles.avatar}>
        <Avatar
          name={person.displayName ?? person.username ?? '?'}
          seed={person.id}
          uri={avatarUrl(person.avatarPath)}
          size={68}
          ring
        />
        <View style={styles.percent}>
          {percent === null ? (
            <AppText variant="caption2" style={styles.percentText}>
              Yeni
            </AppText>
          ) : (
            <CountUp value={percent} prefix="%" variant="caption2" style={styles.percentText} />
          )}
        </View>
      </View>
      <AppText variant="caption" numberOfLines={1} style={styles.name}>
        {name}
      </AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles((colors) => ({
  bubble: {
    alignItems: 'center',
    width: 84,
    gap: spacing.sm,
  },
  avatar: {
    alignItems: 'center',
    // Yüzde rozeti halkanın altına taşar
    paddingBottom: 8,
  },
  percent: {
    position: 'absolute',
    bottom: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    // Halkadan ayıran ince boşluk
    borderWidth: 2.5,
    borderColor: colors.background,
  },
  percentText: {
    color: colors.onAccent,
    fontWeight: '800',
  },
  name: {
    maxWidth: 84,
    fontWeight: '600',
  },
}));
