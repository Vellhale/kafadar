import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/components/ui';
import { signOut } from '@/features/auth/api';
import { useMyProfile } from '@/features/profile/queries';
import { colors, radius, spacing } from '@/theme';

// Faz 1 yer tutucu: eşleştirme servisi ve kulüp odaları sonraki görevlerde bu ekrana bağlanacak.
export function ClubsHomeScreen() {
  const profile = useMyProfile();

  return (
    <Screen scroll footer={<Button title="Çıkış yap" variant="ghost" onPress={() => void signOut()} />}>
      <View style={styles.header}>
        <AppText variant="overline" tone="accent">
          Kulüplerim
        </AppText>
        <AppText variant="title">Merhaba, {profile.data?.display_name ?? 'kafadar'}</AppText>
      </View>

      <View style={styles.card}>
        <Ionicons name="hourglass-outline" size={28} color={colors.accent} />
        <AppText variant="heading">Kulübün hazırlanıyor</AppText>
        <AppText tone="muted">
          Zevkine en yakın 3–5 kişiyi arıyoruz. Kulübün kurulduğunda sohbet odası ve ilk oturumun takvimi burada
          görünecek.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
    paddingTop: spacing.lg,
  },
  card: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
