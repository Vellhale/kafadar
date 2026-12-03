import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

type AvatarStackProps = {
  /** `uri`: profil fotoğrafının adresi */
  people: { id: string; name: string; uri?: string | null }[];
  size?: number;
  max?: number;
};

export function AvatarStack({ people, size = 28, max = 4 }: AvatarStackProps) {
  const styles = useStyles();
  const shown = people.slice(0, max);
  const hidden = people.length - shown.length;
  const overlap = -Math.round(size * 0.3);

  return (
    <View style={styles.row}>
      {shown.map((person, index) => (
        <View
          key={person.id}
          style={[styles.item, { borderRadius: size, marginLeft: index === 0 ? 0 : overlap, zIndex: shown.length - index }]}>
          <Avatar name={person.name} seed={person.id} uri={person.uri} size={size} />
        </View>
      ))}
      {hidden > 0 ? (
        <View style={[styles.item, styles.more, { width: size + 4, height: size + 4, borderRadius: size, marginLeft: overlap }]}>
          <AppText variant="caption2" tone="muted">
            +{hidden}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    borderWidth: 2,
    borderColor: colors.surface,
  },
  more: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
}));
