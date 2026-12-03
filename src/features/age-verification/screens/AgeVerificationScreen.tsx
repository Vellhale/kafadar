import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Badge, Button, Screen } from '@/components/ui';
import { signOut } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { ageVerificationProvider } from '../provider';
import { useVerifyAge } from '../useVerifyAge';

type AgeVerificationScreenProps = {
  onVerified: () => void;
};

export function AgeVerificationScreen({ onVerified }: AgeVerificationScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const verify = useVerifyAge();
  const [rejected, setRejected] = useState(false);
  const simulated = ageVerificationProvider.isSimulated;

  const handleVerify = () => {
    verify.mutate(undefined, {
      onSuccess: (result) => {
        if (result.status === 'verified') onVerified();
        if (result.status === 'rejected') setRejected(true);
        // 'cancelled': kullanıcı e-Devlet'ten vazgeçti, ekranda kalır.
      },
    });
  };

  if (rejected) {
    return (
      <Screen edges={['bottom']} footer={<Button title="Çıkış yap" variant="secondary" onPress={() => signOut()} />}>
        <View style={styles.iconCircle}>
          <Ionicons name="hand-left-outline" size={28} color={colors.textMuted} />
        </View>
        <AppText variant="title">Kafadar 18 yaş ve üzeri içindir</AppText>
        <AppText tone="muted">
          e-Devlet doğrulamasına göre henüz 18 yaşını doldurmamışsın. 18 yaşına girdiğinde seni aramızda görmekten mutluluk
          duyarız.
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
          <Button
            title={simulated ? '18 yaşından büyüğüm' : 'e-Devlet ile doğrula'}
            loading={verify.isPending}
            onPress={handleVerify}
          />
          {verify.isPending ? (
            <AppText variant="caption" tone="muted" align="center">
              e-Devlet yanıtı bekleniyor…
            </AppText>
          ) : null}
        </>
      }>
      <View style={styles.iconCircle}>
        <Ionicons name="shield-checkmark-outline" size={28} color={colors.accentText} />
      </View>
      <View style={styles.header}>
        <AppText variant="title">Önce yaşını doğrulayalım</AppText>
        <AppText tone="muted">
          Kafadar yalnızca 18 yaş ve üzeri üyelere açık. Doğrulama e-Devlet üzerinden yapılır ve tek seferliktir.
        </AppText>
      </View>

      <InfoRow
        icon="lock-closed-outline"
        title="Yalnızca “18+” bilgisi paylaşılır"
        body="Doğum tarihin, T.C. kimlik numaran ya da başka bir kişisel verin bize iletilmez ve saklanmaz."
      />
      <InfoRow
        icon="time-outline"
        title="Bir dakikadan kısa sürer"
        body="e-Devlet'e yönlendirilir, onay verdikten sonra uygulamaya geri dönersin."
      />

      {simulated ? (
        <View style={styles.simulationCard}>
          <Badge label="Simülasyon · Faz 1" />
          <AppText variant="caption" tone="muted">
            Gerçek e-Devlet bağlantısı yayın öncesinde eklenecek. Şimdilik butona dokunduğunda doğrulanmış bir “18+”
            yanıtı üretilir.
          </AppText>
        </View>
      ) : null}

      {verify.error ? <AppText tone="danger">{toUserMessage(verify.error)}</AppText> : null}
    </Screen>
  );
}

type InfoRowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
};

function InfoRow({ icon, title, body }: InfoRowProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={20} color={colors.textMuted} style={styles.infoIcon} />
      <View style={styles.infoText}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" tone="muted">
          {body}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    gap: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  infoIcon: {
    marginTop: 2,
  },
  infoText: {
    flex: 1,
    gap: 2,
  },
  simulationCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
}));
