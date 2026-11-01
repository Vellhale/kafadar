import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen, TextField } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { spacing } from '@/theme';

import { AvatarEditor } from '../components/AvatarEditor';
import { useMyProfile, useUpdateProfile } from '../queries';
import { profileFormSchema, type ProfileFormValues } from '../schema';

type ProfileSetupScreenProps = {
  onSaved: () => void;
  /** Onboarding'deki tanıtım başlığı; düzenleme ekranında navigasyon başlığı yeterli olduğu için null */
  heading?: { title: string; subtitle: string } | null;
  submitLabel?: string;
};

const ONBOARDING_HEADING = {
  title: 'Seni nasıl tanıyalım?',
  subtitle: 'Kulüp arkadaşların ve kafadarlar seni bu bilgilerle görecek.',
};

export function ProfileSetupScreen({
  onSaved,
  heading = ONBOARDING_HEADING,
  submitLabel = 'Kaydet ve devam et',
}: ProfileSetupScreenProps) {
  const profile = useMyProfile();
  const update = useUpdateProfile();
  const [values, setValues] = useState<ProfileFormValues>(() => ({
    displayName: profile.data?.display_name ?? '',
    username: profile.data?.username ?? '',
    bio: profile.data?.bio ?? '',
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileFormValues, string>>>({});

  const setField = (field: keyof ProfileFormValues) => (text: string) => {
    setValues((current) => ({ ...current, [field]: text }));
  };

  const handleSave = () => {
    const parsed = profileFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof ProfileFormValues>(parsed.error));
      return;
    }
    setErrors({});
    update.mutate(parsed.data, { onSuccess: onSaved });
  };

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={<Button title={submitLabel} loading={update.isPending} onPress={handleSave} />}>
      {heading ? (
        <View style={styles.header}>
          <AppText variant="title">{heading.title}</AppText>
          <AppText tone="muted">{heading.subtitle}</AppText>
        </View>
      ) : null}

      <AvatarEditor name={values.displayName || values.username || 'Kafadar'} />

      <TextField
        label="Görünen ad"
        value={values.displayName}
        onChangeText={setField('displayName')}
        error={errors.displayName}
        placeholder="Ada"
        autoComplete="name"
        maxLength={40}
      />
      <TextField
        label="Kullanıcı adı"
        value={values.username}
        onChangeText={setField('username')}
        error={errors.username}
        hint="Küçük harf, rakam, nokta ve alt çizgi. Örn. ada.sinema"
        placeholder="ada.sinema"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        maxLength={20}
      />
      <TextField
        label="Kısa bio (isteğe bağlı)"
        value={values.bio}
        onChangeText={setField('bio')}
        error={errors.bio}
        hint={`${values.bio.length}/160`}
        placeholder="En sevdiğin yönetmen, son izlediğin film…"
        multiline
        maxLength={160}
        style={styles.bio}
      />

      {update.error ? <AppText tone="danger">{toUserMessage(update.error)}</AppText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  bio: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
});
