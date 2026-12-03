import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Screen, TextField } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { makeStyles, radius, spacing } from '@/theme';

import { requestPasswordReset, signOutLocally, updatePassword, verifyRecoveryCode } from '../api';
import { useAuth } from '../AuthProvider';
import { credentialsSchema, passwordResetSchema, RECOVERY_CODE_LENGTH, type PasswordReset } from '../schema';

type ForgotPasswordScreenProps = {
  /** Giriş ekranında yazılmış e-posta */
  initialEmail?: string;
  onCancel: () => void;
};

/**
 * Şifre sıfırlama: e-postaya gelen 6 haneli kod ve yeni şifre. Bağlantı yerine kod kullanılır;
 * geliştirme sürümünde ve yerel Supabase'de de çalışır. Yeni şifre kaydedilince kullanıcı
 * giriş yapmış olur ve kök yönlendirici onu uygulamaya götürür.
 */
export function ForgotPasswordScreen({ initialEmail = '', onCancel }: ForgotPasswordScreenProps) {
  const styles = useStyles();
  const { passwordRecovery } = useAuth();
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [errors, setErrors] = useState<Partial<Record<keyof PasswordReset, string>>>({});

  const request = useMutation({
    mutationFn: requestPasswordReset,
    onSuccess: (_result, address) => setSentTo(address),
  });
  const reset = useMutation({
    mutationFn: async ({ address, values }: { address: string; values: PasswordReset }) => {
      // Kod bir kez kullanılır: doğrulanmışsa (yeni şifre reddedildiyse) yalnızca şifre yeniden denenir
      if (!passwordRecovery) await verifyRecoveryCode(address, values.code);
      await updatePassword(values.password);
    },
  });

  const sendCode = () => {
    const parsed = credentialsSchema.shape.email.safeParse(email);
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message);
      return;
    }
    setEmailError(undefined);
    request.mutate(parsed.data);
  };

  const submitReset = () => {
    if (!sentTo) return;
    const parsed = passwordResetSchema.safeParse({ code, password });
    if (!parsed.success) {
      setErrors(fieldErrors<keyof PasswordReset>(parsed.error));
      return;
    }
    setErrors({});
    reset.mutate({ address: sentTo, values: parsed.data });
  };

  // Kod doğrulandıysa açılan kurtarma oturumu kapatılır; kullanıcı şifresini bilmeden içeride kalmasın
  const cancel = async () => {
    if (passwordRecovery) await signOutLocally();
    onCancel();
  };

  if (!sentTo) {
    return (
      <Screen
        scroll
        edges={['bottom']}
        footer={
          <>
            <Button title="Kod gönder" loading={request.isPending} onPress={sendCode} />
            <Button title="Girişe dön" variant="ghost" onPress={onCancel} />
          </>
        }>
        <View style={styles.header}>
          <AppText variant="title">Şifreni sıfırla</AppText>
          <AppText tone="muted">
            Hesabının e-posta adresini yaz; şifreni sıfırlaman için {RECOVERY_CODE_LENGTH} haneli bir kod gönderelim.
          </AppText>
        </View>
        <TextField
          label="E-posta"
          value={email}
          onChangeText={setEmail}
          error={emailError}
          placeholder="ornek@eposta.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={sendCode}
        />
        {request.error ? <ErrorBox message={toUserMessage(request.error)} /> : null}
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        <>
          <Button title="Şifreyi değiştir" loading={reset.isPending} onPress={submitReset} />
          <Button title="Vazgeç" variant="ghost" onPress={() => void cancel()} />
        </>
      }>
      <View style={styles.header}>
        <AppText variant="title">Kodu gir</AppText>
        <AppText tone="muted">
          {sentTo} adresiyle bir hesap varsa {RECOVERY_CODE_LENGTH} haneli kodu oraya gönderdik. Kodu ve yeni şifreni yaz.
        </AppText>
      </View>
      <TextField
        label="Kod"
        value={code}
        onChangeText={setCode}
        error={errors.code}
        placeholder={'0'.repeat(RECOVERY_CODE_LENGTH)}
        keyboardType="number-pad"
        maxLength={RECOVERY_CODE_LENGTH}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        editable={!passwordRecovery}
      />
      <TextField
        label="Yeni şifre"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="En az 8 karakter"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submitReset}
      />
      {reset.error ? <ErrorBox message={toUserMessage(reset.error)} /> : null}
      {request.error ? <ErrorBox message={toUserMessage(request.error)} /> : null}

      {passwordRecovery ? null : (
        <View style={styles.links}>
          <Button
            title="Kodu yeniden gönder"
            variant="ghost"
            size="sm"
            loading={request.isPending}
            onPress={() => request.mutate(sentTo)}
          />
          <Button
            title="Farklı e-posta"
            variant="ghost"
            size="sm"
            onPress={() => {
              setSentTo(null);
              setCode('');
              reset.reset();
            }}
          />
        </View>
      )}
    </Screen>
  );
}

function ErrorBox({ message }: { message: string }) {
  const styles = useStyles();
  return (
    <View style={styles.errorBox}>
      <AppText variant="caption" tone="danger">
        {message}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
  },
}));
