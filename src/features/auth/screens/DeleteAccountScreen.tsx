import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { View } from 'react-native';

import { ActionSheet, AppText, Button, Screen, TextField } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { useDeleteAccount } from '../queries';

type DeleteAccountScreenProps = {
  onCancel: () => void;
};

type IconName = ComponentProps<typeof Ionicons>['name'];

// supabase/migrations/*_delete_account.sql, *_membership_events.sql, *_compat_snapshots.sql ve
// *_room_stays.sql ile aynı: silinenler ve kalanlar
const DELETED: { icon: IconName; text: string }[] = [
  { icon: 'person-outline', text: 'Profilin, profil fotoğrafın ve yaş doğrulama kaydın' },
  { icon: 'star-outline', text: 'Film puanların ve zevk profilin' },
  { icon: 'chatbubbles-outline', text: 'Kulüp üyeliklerin ve mesajların' },
  { icon: 'flag-outline', text: 'Gönderdiğin raporlar ve reklam ödülün' },
];

/** Hesabı kalıcı olarak silme: şifre yeniden istenir ve sunucuda doğrulanır. */
export function DeleteAccountScreen({ onCancel }: DeleteAccountScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const deleteAccount = useDeleteAccount();
  const [password, setPassword] = useState('');
  const [confirming, setConfirming] = useState(false);

  return (
    <Screen
      scroll
      edges={['bottom']}
      footer={
        <>
          <Button
            title="Hesabımı kalıcı olarak sil"
            variant="danger"
            disabled={password.length === 0}
            loading={deleteAccount.isPending}
            onPress={() => setConfirming(true)}
          />
          <Button title="Vazgeç" variant="ghost" onPress={onCancel} />
        </>
      }>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name="warning-outline" size={26} color={colors.danger} />
        </View>
        <AppText variant="title">Hesabını sil</AppText>
        <AppText tone="muted">Hesabın ve aşağıdakiler kalıcı olarak silinir; bu işlem geri alınamaz.</AppText>
      </View>

      <View style={styles.list}>
        {DELETED.map((item) => (
          <View key={item.text} style={styles.row}>
            <Ionicons name={item.icon} size={18} color={colors.textMuted} />
            <AppText style={styles.rowText}>{item.text}</AppText>
          </View>
        ))}
      </View>

      <AppText variant="caption" tone="muted">
        Kurduğun kulüpler ve planladığın oturumlar diğer üyelerle sürer; kulüpte tek üye sensen kulüp kapanır. Hakkında
        yapılan raporlar adın olmadan saklanır. Kulüplere katılma ve ayrılma zamanların, o anlardaki uyum skorların ve
        sesli odada kalma sürelerin de sana bağlanamayan rastgele bir kimlikle, yalnızca araştırma amacıyla saklanır.
      </AppText>

      <TextField
        label="Onaylamak için şifreni gir"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      {deleteAccount.error ? (
        <AppText variant="caption" tone="danger">
          {toUserMessage(deleteAccount.error)}
        </AppText>
      ) : null}

      <ActionSheet
        visible={confirming}
        title="Hesabın silinsin mi?"
        message="Profilin, puanların ve mesajların kalıcı olarak silinir."
        options={[
          {
            label: 'Hesabımı sil',
            icon: 'trash-outline',
            destructive: true,
            onPress: () => {
              setConfirming(false);
              deleteAccount.mutate(password);
            },
          },
        ]}
        onClose={() => setConfirming(false)}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    gap: spacing.sm,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  list: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
  },
}));
