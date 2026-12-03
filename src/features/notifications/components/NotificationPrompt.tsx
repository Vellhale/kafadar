import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Linking, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { pushSupported } from '../push';
import { usePushPermission, usePushRegistration, useRequestPushPermission } from '../queries';

/** Kulüp sayfasında üyelere: bildirimler kapalıysa oturum hatırlatmalarını açtırır */
export function NotificationPrompt() {
  const permission = usePushPermission();
  const registration = usePushRegistration();
  const request = useRequestPushPermission();

  if (!pushSupported || permission.data === undefined) return null;

  if (permission.data === 'granted') {
    if (!registration.isError) return null;
    return (
      <PromptCard
        icon="notifications-off-outline"
        title="Bildirimler açılamadı"
        text={toUserMessage(registration.error, 'Bu telefon bildirimlere kaydedilemedi.')}
        action="Tekrar dene"
        loading={registration.isFetching}
        onPress={() => void registration.refetch()}
      />
    );
  }

  if (permission.data === 'blocked') {
    return (
      <PromptCard
        icon="notifications-off-outline"
        title="Bildirimler kapalı"
        text="Oturum hatırlatmaları için telefonun ayarlarından Kafadar’ın bildirimlerini aç."
        action="Ayarları aç"
        onPress={() => void Linking.openSettings()}
      />
    );
  }

  return (
    <PromptCard
      icon="notifications-outline"
      title="Oturumları kaçırma"
      text="Yeni oturum planlandığında ve sesli oda açıldığında haber verelim."
      action="Bildirimleri aç"
      loading={request.isPending}
      onPress={() => request.mutate()}
    />
  );
}

type PromptCardProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text: string;
  action: string;
  loading?: boolean;
  onPress: () => void;
};

function PromptCard({ icon, title, text, action, loading, onPress }: PromptCardProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Ionicons name={icon} size={20} color={colors.accentText} />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="caption" tone="muted">
            {text}
          </AppText>
        </View>
      </View>
      <Button title={action} variant="secondary" size="sm" loading={loading} onPress={onPress} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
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
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  text: {
    flex: 1,
    gap: 2,
  },
}));
