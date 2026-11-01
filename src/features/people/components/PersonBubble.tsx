import { Pressable, StyleSheet } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { compatibilityPercent } from '@/features/taste/compatibility';
import { avatarUrl } from '@/lib/avatars';
import { firstName } from '@/lib/text';
import { spacing } from '@/theme';

import type { SimilarPerson } from '../api';

type PersonBubbleProps = {
  person: SimilarPerson;
  onPress: () => void;
};

/** Hikâye tarzı kişi balonu: halkalı avatar, ad ve uyum yüzdesi */
export function PersonBubble({ person, onPress }: PersonBubbleProps) {
  const name = firstName(person.displayName, person.username);
  const percent = compatibilityPercent(person.compatibility);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, %${percent} uyum`}
      style={({ pressed }) => [styles.bubble, pressed && styles.pressed]}>
      <Avatar
        name={person.displayName ?? person.username ?? '?'}
        seed={person.id}
        uri={avatarUrl(person.avatarPath)}
        size={60}
        ring
      />
      <AppText variant="caption" numberOfLines={1} style={styles.name}>
        {name}
      </AppText>
      <AppText variant="caption" tone="accent" style={styles.percent}>
        %{percent}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignItems: 'center',
    width: 76,
    gap: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  name: {
    marginTop: spacing.xs,
    maxWidth: 76,
  },
  percent: {
    fontWeight: '700',
  },
});
