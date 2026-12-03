import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionSheet, AppText, Badge, Button, ProgressBar } from '@/components/ui';
import { AD_REWARD_CLUB_BONUS, BASE_CLUB_LIMIT } from '@/features/clubs/constants';
import { toUserMessage } from '@/lib/errors';
import { useNow } from '@/lib/useNow';
import { makeStyles, pastels, radius, spacing, useColors } from '@/theme';

import { REWARDED_AD_SECONDS } from '../catalog';

const AD_MS = REWARDED_AD_SECONDS * 1000;

type MockRewardedAdProps = {
  claiming: boolean;
  error: unknown;
  onFinished: () => void;
  onClose: () => void;
};

// FAZ 1 MOCK — Faz 2'de AdMob ödüllü reklamı (react-native-google-mobile-ads; yeni APK derlemesi ister)
// ve ödülü sunucuda doğrulayan SSV geri çağrısı bunun yerini alır.
export function MockRewardedAd({ claiming, error, onFinished, onClose }: MockRewardedAdProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [startedAt] = useState(() => Date.now());
  const now = useNow(250);
  const [confirmingClose, setConfirmingClose] = useState(false);

  const elapsed = Math.min(AD_MS, Math.max(0, now - startedAt));
  const done = elapsed >= AD_MS;
  const remaining = Math.ceil((AD_MS - elapsed) / 1000);
  const creative = pastels[6];

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
      <View style={styles.topBar}>
        <Badge label="Reklam · Simülasyon" />
        <AppText variant="caption" tone="muted" style={styles.countdown}>
          {done ? 'Ödülün hazır' : `Ödüle ${remaining} sn`}
        </AppText>
        <Pressable
          onPress={() => (done ? onClose() : setConfirmingClose(true))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Reklamı kapat"
          style={styles.close}>
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
      </View>
      <ProgressBar value={elapsed / AD_MS} />

      <LinearGradient
        colors={[creative.from, creative.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.creative}>
        <Ionicons name="film" size={56} color={creative.ink} />
        <AppText variant="heading" align="center" style={{ color: creative.ink }}>
          Reklam alanı
        </AppText>
        <AppText align="center" style={{ color: creative.inkMuted }}>
          Faz 2’de burada AdMob ödüllü reklamı oynar. Şimdilik {REWARDED_AD_SECONDS} saniye beklemen yeterli.
        </AppText>
      </LinearGradient>

      <View style={styles.footer}>
        <AppText variant="caption" tone="muted" align="center">
          Reklam bitince bir kulüp hakkı kazanırsın ({BASE_CLUB_LIMIT} → {BASE_CLUB_LIMIT + AD_REWARD_CLUB_BONUS}).
        </AppText>
        {error ? (
          <AppText tone="danger" align="center">
            {toUserMessage(error)}
          </AppText>
        ) : null}
        <Button
          title={done ? 'Ödülünü al' : `Ödüle ${remaining} sn`}
          disabled={!done}
          loading={claiming}
          onPress={onFinished}
        />
      </View>

      <ActionSheet
        visible={confirmingClose}
        title="Reklam kapatılsın mı?"
        message="Reklamı bitirmeden kapatırsan ödül kazanamazsın."
        options={[
          {
            label: 'Reklamı kapat',
            icon: 'close-circle-outline',
            destructive: true,
            onPress: () => {
              setConfirmingClose(false);
              onClose();
            },
          },
        ]}
        onClose={() => setConfirmingClose(false)}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  countdown: {
    flex: 1,
    textAlign: 'right',
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  creative: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
  },
  footer: {
    gap: spacing.md,
  },
}));
