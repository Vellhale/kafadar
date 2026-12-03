import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/components/ui';
import { fonts, pastels, radius, spacing } from '@/theme';

// Her adımın kendi rengi var: kulüp kapaklarıyla aynı paletten
const HIGHLIGHTS = [
  {
    icon: 'star',
    palette: pastels[3],
    title: 'Zevk profilini çıkar',
    body: 'Letterboxd ya da Netflix geçmişini yükle veya 10 film puanla.',
  },
  {
    icon: 'people',
    palette: pastels[0],
    title: 'Kulübünü kendin seç',
    body: 'Uyum oranına göre önerilen 4–6 kişilik kulüplere katıl ya da kendininkini kur.',
  },
  {
    icon: 'mic',
    palette: pastels[2],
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
        <AppText style={styles.wordmark} accessibilityRole="header">
          kafadar
          <AppText style={styles.wordmark} tone="accent">
            .
          </AppText>
        </AppText>
        <AppText variant="title2" tone="muted" style={styles.tagline}>
          Filmi kendi zamanında izle. Sohbeti zevkine yakın 4–6 kişiyle yap.
        </AppText>
      </View>

      <View style={styles.highlights}>
        {HIGHLIGHTS.map((item) => (
          <View key={item.title} style={styles.highlight}>
            <LinearGradient
              colors={[item.palette.from, item.palette.to]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconWrap}>
              <Ionicons name={item.icon} size={24} color={item.palette.ink} />
            </LinearGradient>
            <View style={styles.highlightText}>
              <AppText variant="bodyStrong">{item.title}</AppText>
              <AppText variant="subhead" tone="muted">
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
  wordmark: {
    fontSize: 52,
    lineHeight: 58,
    fontFamily: fonts.display,
    letterSpacing: -1,
  },
  tagline: {},
  highlights: {
    flex: 1,
    gap: spacing.xl,
  },
  highlight: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: radius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: {
    flex: 1,
    gap: 2,
  },
});
