import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

const HIGHLIGHTS = [
  {
    icon: 'star-half-outline',
    title: 'Zevk profilini çıkar',
    body: 'Letterboxd ya da Netflix geçmişini yükle veya 10 film puanla.',
  },
  {
    icon: 'people-outline',
    title: 'Kulübünü kendin seç',
    body: 'Uyum oranına göre önerilen 4–6 kişilik kulüplere katıl ya da kendininkini kur.',
  },
  {
    icon: 'mic-outline',
    title: 'Planlı oturumlarda buluş',
    body: 'Filmi kendi zamanında izle, 45–60 dakikalık sesli oturumda konuş.',
  },
] as const;

type WelcomeScreenProps = {
  onCreateAccount: () => void;
  onSignIn: () => void;
};

export function WelcomeScreen({ onCreateAccount, onSignIn }: WelcomeScreenProps) {
  return (
    <Screen
      scroll
      footer={
        <>
          <Button title="Hesap oluştur" onPress={onCreateAccount} />
          <Button title="Zaten hesabım var" variant="ghost" onPress={onSignIn} />
        </>
      }>
      <View style={styles.hero}>
        <AppText variant="display">
          kafadar
          <AppText variant="display" tone="accent">
            .
          </AppText>
        </AppText>
        <AppText variant="heading" tone="muted">
          Filmi kendi zamanında izle. Sohbeti zevkine yakın 4–6 kişiyle yap.
        </AppText>
      </View>

      <View style={styles.highlights}>
        {HIGHLIGHTS.map((item) => (
          <View key={item.title} style={styles.highlight}>
            <View style={styles.iconWrap}>
              <Ionicons name={item.icon} size={22} color={colors.accent} />
            </View>
            <View style={styles.highlightText}>
              <AppText variant="bodyStrong">{item.title}</AppText>
              <AppText variant="caption" tone="muted">
                {item.body}
              </AppText>
            </View>
          </View>
        ))}
      </View>

      <AppText variant="caption" tone="subtle" align="center">
        Kafadar 18 yaş ve üzeri içindir.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: spacing.md,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xl,
  },
  highlights: {
    flex: 1,
    gap: spacing.lg,
  },
  highlight: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'center',
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: {
    flex: 1,
    gap: 2,
  },
});
