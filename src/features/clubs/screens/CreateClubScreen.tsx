import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen, TextField } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { colors, radius, spacing } from '@/theme';

import { ClubCover } from '../components/ClubCover';
import { MAX_ACTIVE_CLUBS, MAX_CLUB_MEMBERS, MIN_ACTIVE_MEMBERS } from '../constants';
import { useCreateClub, useMyClubs } from '../queries';
import { createClubSchema, type CreateClubValues } from '../schema';

type CreateClubScreenProps = {
  onCreated: (clubId: string) => void;
};

export function CreateClubScreen({ onCreated }: CreateClubScreenProps) {
  const create = useCreateClub();
  const myClubs = useMyClubs();
  const [values, setValues] = useState<CreateClubValues>({ name: '', description: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof CreateClubValues, string>>>({});
  const atLimit = (myClubs.data?.length ?? 0) >= MAX_ACTIVE_CLUBS;

  const handleSubmit = () => {
    const parsed = createClubSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof CreateClubValues>(parsed.error));
      return;
    }
    setErrors({});
    create.mutate(parsed.data, { onSuccess: onCreated });
  };

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={<Button title="Kulübü kur" loading={create.isPending} disabled={atLimit} onPress={handleSubmit} />}>
      <ClubCover name={values.name.trim() || 'Yeni kulüp'} height={128} style={styles.preview}>
        <View style={styles.previewText}>
          <AppText variant="heading" numberOfLines={1}>
            {values.name.trim() || 'Kulübünün adı'}
          </AppText>
          <AppText variant="caption" tone="muted">
            1/{MAX_CLUB_MEMBERS} üye · kurucu sensin
          </AppText>
        </View>
      </ClubCover>

      <TextField
        label="Kulüp adı"
        value={values.name}
        onChangeText={(name) => setValues((current) => ({ ...current, name }))}
        error={errors.name}
        placeholder="Örn. Pazar Matinesi"
        maxLength={60}
      />
      <TextField
        label="Kulüp hakkında (isteğe bağlı)"
        value={values.description}
        onChangeText={(description) => setValues((current) => ({ ...current, description }))}
        error={errors.description}
        hint={`${values.description.length}/280`}
        placeholder="Hangi filmleri izleyip konuşacaksınız? Kimler katılmalı?"
        multiline
        maxLength={280}
        style={styles.description}
      />

      <View style={styles.info}>
        <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
        <AppText variant="caption" tone="muted" style={styles.infoText}>
          Kulübün {MIN_ACTIVE_MEMBERS} kişiye ulaşınca aktifleşir ve en fazla {MAX_CLUB_MEMBERS} kişi olur. Zevkine
          uyan kafadarlar kulübünü keşfet akışında görür.
        </AppText>
      </View>

      {atLimit ? (
        <AppText tone="danger">
          En fazla {MAX_ACTIVE_CLUBS} kulübe üye olabilirsin; yeni kulüp kurmak için önce birinden ayrıl.
        </AppText>
      ) : null}
      {create.error ? <AppText tone="danger">{toUserMessage(create.error)}</AppText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: {
    borderRadius: radius.lg + 4,
    justifyContent: 'flex-end',
  },
  previewText: {
    gap: 2,
    padding: spacing.lg,
  },
  description: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  info: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  infoText: {
    flex: 1,
  },
});
