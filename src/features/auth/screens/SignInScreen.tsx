import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Screen, TextField } from '@/components/ui';
import { profileQueryOptions } from '@/features/profile/queries';
import { toUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { makeStyles, radius, spacing } from '@/theme';

import { signInWithEmail, signUpWithEmail } from '../api';
import { credentialsSchema, type Credentials } from '../schema';

type Mode = 'sign-in' | 'sign-up';

const COPY: Record<Mode, { title: string; subtitle: string; submit: string; switchPrompt: string; switchAction: string }> = {
  'sign-up': {
    title: 'Hesap oluştur',
    subtitle: 'Birkaç adımda zevk profilini çıkar, sana uyan kulüpleri keşfet.',
    submit: 'Kayıt ol',
    switchPrompt: 'Zaten hesabın var mı?',
    switchAction: 'Giriş yap',
  },
  'sign-in': {
    title: 'Tekrar hoş geldin',
    subtitle: 'Kulübün seni bekliyor.',
    submit: 'Giriş yap',
    switchPrompt: 'Hesabın yok mu?',
    switchAction: 'Kayıt ol',
  },
};

type SignInScreenProps = {
  initialMode?: Mode;
  /** Yazılmış e-postayla şifre sıfırlamaya geçer */
  onForgotPassword: (email: string) => void;
};

export function SignInScreen({ initialMode = 'sign-in', onForgotPassword }: SignInScreenProps) {
  const styles = useStyles();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof Credentials, string>>>({});
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: async ({ email, password }: Credentials) => {
      let userId: string;
      if (mode === 'sign-up') {
        const result = await signUpWithEmail(email, password);
        if (result.needsEmailConfirmation) return { needsEmailConfirmation: true };
        userId = result.userId;
      } else {
        userId = await signInWithEmail(email, password);
      }
      // Yönlendirme profil yüklendiğinde gerçekleşir; buton o ana kadar "yükleniyor" kalsın.
      await queryClient.fetchQuery(profileQueryOptions(userId));
      return { needsEmailConfirmation: false };
    },
    onSuccess: ({ needsEmailConfirmation }, { email }) => {
      if (needsEmailConfirmation) setConfirmationSentTo(email);
    },
  });

  const copy = COPY[mode];

  const handleSubmit = () => {
    const parsed = credentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors<keyof Credentials>(parsed.error));
      return;
    }
    setErrors({});
    submit.mutate(parsed.data);
  };

  const switchMode = () => {
    setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
    setErrors({});
    submit.reset();
  };

  if (confirmationSentTo) {
    return (
      <Screen
        edges={['bottom']}
        footer={
          <Button
            title="Giriş yap"
            onPress={() => {
              setConfirmationSentTo(null);
              setMode('sign-in');
            }}
          />
        }>
        <AppText variant="title">E-postanı kontrol et</AppText>
        <AppText tone="muted">
          {confirmationSentTo} adresine bir doğrulama bağlantısı gönderdik. Bağlantıya dokunduktan sonra buradan giriş
          yapabilirsin.
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        <>
          <Button title={copy.submit} loading={submit.isPending} onPress={handleSubmit} />
          <View style={styles.switchRow}>
            <AppText variant="caption" tone="muted">
              {copy.switchPrompt}
            </AppText>
            <Button title={copy.switchAction} variant="ghost" onPress={switchMode} style={styles.switchButton} />
          </View>
        </>
      }>
      <View style={styles.header}>
        <AppText variant="title">{copy.title}</AppText>
        <AppText tone="muted">{copy.subtitle}</AppText>
      </View>

      <TextField
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="ornek@eposta.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label="Şifre"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="En az 8 karakter"
        secureTextEntry
        autoCapitalize="none"
        autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
        textContentType={mode === 'sign-up' ? 'newPassword' : 'password'}
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
      />
      {mode === 'sign-in' ? (
        <Button
          title="Şifremi unuttum"
          variant="ghost"
          size="sm"
          onPress={() => onForgotPassword(email.trim())}
          style={styles.forgot}
        />
      ) : null}

      {submit.error ? (
        <View style={styles.errorBox}>
          <AppText variant="caption" tone="danger">
            {toUserMessage(submit.error)}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchButton: {
    minHeight: 40,
    paddingHorizontal: spacing.sm,
  },
  forgot: {
    alignSelf: 'flex-end',
    marginTop: -spacing.sm,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
  },
}));
