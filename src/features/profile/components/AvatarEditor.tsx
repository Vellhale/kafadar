import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button } from '@/components/ui';
import { avatarUrl } from '@/lib/avatars';
import { toUserMessage } from '@/lib/errors';
import { spacing, useColors } from '@/theme';

import { useChangeAvatar, useMyProfile, useRemoveAvatar } from '../queries';

const SIZE = 96;

type AvatarEditorProps = {
  /** Fotoğraf yokken baş harfleri gösterilen ad; formda yazılan ada göre anında değişir */
  name: string;
};

/** Profil fotoğrafını ekler, değiştirir ya da kaldırır. Fotoğraf seçilir seçilmez yüklenir; formun Kaydet'ini beklemez. */
export function AvatarEditor({ name }: AvatarEditorProps) {
  const colors = useColors();
  const profile = useMyProfile();
  const change = useChangeAvatar();
  const remove = useRemoveAvatar();

  if (!profile.data) return null;

  const uri = avatarUrl(profile.data.avatar_path);
  const busy = change.isPending || remove.isPending;

  const pick = () => {
    remove.reset();
    change.mutate();
  };
  const clear = () => {
    change.reset();
    remove.mutate();
  };

  return (
    <View style={styles.root}>
      <Pressable
        onPress={pick}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={uri ? 'Profil fotoğrafını değiştir' : 'Profil fotoğrafı ekle'}>
        <Avatar name={name} seed={profile.data.id} uri={uri} size={SIZE} ring />
        {busy ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.text} />
          </View>
        ) : null}
      </Pressable>

      <View style={styles.actions}>
        <Button title={uri ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'} variant="secondary" size="sm" disabled={busy} onPress={pick} />
        {uri ? <Button title="Kaldır" variant="ghost" size="sm" disabled={busy} onPress={clear} /> : null}
      </View>

      {change.error ? (
        <AppText variant="caption" tone="danger" align="center">
          {toUserMessage(change.error, 'Fotoğraf yüklenemedi, tekrar dene.')}
        </AppText>
      ) : remove.error ? (
        <AppText variant="caption" tone="danger" align="center">
          {toUserMessage(remove.error, 'Fotoğraf kaldırılamadı, tekrar dene.')}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    gap: spacing.md,
  },
  busy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: (SIZE + 8) / 2,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
