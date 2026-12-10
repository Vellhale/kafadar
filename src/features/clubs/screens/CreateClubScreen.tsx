import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Screen, TextField } from '@/components/ui';
import { ClubLimitNotice } from '@/features/premium/components/ClubLimitNotice';
import { useClubAllowance } from '@/features/premium/queries';
import { isErrorKey, toUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { ClubCover } from '../components/ClubCover';
import { JoinPolicyPicker } from '../components/JoinPolicyPicker';
import { MAX_CLUB_MEMBERS, MIN_ACTIVE_MEMBERS } from '../constants';
import { useCreateClub } from '../queries';
import { createClubSchema, type CreateClubValues } from '../schema';

type CreateClubScreenProps = {
  onCreated: (clubId: string) => void;
  onWatchAd: () => void;
  onSeePlans: () => void;
};

export function CreateClubScreen({ onCreated, onWatchAd, onSeePlans }: CreateClubScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const create = useCreateClub();
  const allowance = useClubAllowance();
  const [values, setValues] = useState<CreateClubValues>({ name: '', description: '', joinPolicy: 'approval' });
  const [errors, setErrors] = useState<Partial<Record<keyof CreateClubValues, string>>>({});
  // Sınır sunucuda da denetlenir: başka bir cihazdan katılınmışsa sunucunun hatası da aynı uyarıyı gösterir
  const limitError = isErrorKey(create.error, 'CLUB_LIMIT_REACHED');
  // Reklamdan ya da planlardan dönünce eski hata uyarıyı açık tutmasın
  const resetThen = (next: () => void) => () => {
    create.reset();
    next();
  };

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
      footer={
        <Button title="Kulübü kur" loading={create.isPending} disabled={allowance.atLimit} onPress={handleSubmit} />
      }>
      <ClubCover name={values.name.trim() || 'Yeni kulüp'} height={128} style={styles.preview}>
        <View style={styles.previewText}>
          <AppText variant="heading" tone="ink" numberOfLines={1}>
            {values.name.trim() || 'Kulübünün adı'}
          </AppText>
          <AppText variant="caption" tone="inkMuted">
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
      <JoinPolicyPicker
        value={values.joinPolicy}
        onChange={(joinPolicy) => setValues((current) => ({ ...current, joinPolicy }))}
      />

      <View style={styles.info}>
        <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
        <AppText variant="caption" tone="muted" style={styles.infoText}>
          Kulübün {MIN_ACTIVE_MEMBERS} kişiye ulaşınca aktifleşir ve en fazla {MAX_CLUB_MEMBERS} kişi olur. Zevkine
          uyan kafadarlar kulübünü keşfet akışında görür.
        </AppText>
      </View>

      {allowance.atLimit || limitError ? (
        <ClubLimitNotice onWatchAd={resetThen(onWatchAd)} onSeePlans={resetThen(onSeePlans)} />
      ) : null}
      {create.error && !limitError ? <AppText tone="danger">{toUserMessage(create.error)}</AppText> : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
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
}));
