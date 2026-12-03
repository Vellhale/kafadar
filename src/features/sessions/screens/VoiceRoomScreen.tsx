import Ionicons from '@expo/vector-icons/Ionicons';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { lazy, Suspense, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { useClub } from '@/features/clubs/queries';
import { avatarUrl } from '@/lib/avatars';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, spacing, useColors } from '@/theme';

import { useUpcomingSession, useVoiceAccess } from '../queries';

// LiveKit yalnızca odaya girilince yüklenir; Expo Go'da yerel WebRTC modülü olmadığı için hiç yüklenmez
const VoiceRoom = lazy(() => import('../components/VoiceRoom'));

/** Expo Go'da LiveKit'in yerel modülü yok; React Native SDK'sı web'de çalışmaz. */
const VOICE_SUPPORTED = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type VoiceRoomScreenProps = {
  clubId: string;
  sessionId: string;
  onLeave: () => void;
};

export function VoiceRoomScreen({ clubId, sessionId, onLeave }: VoiceRoomScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const club = useClub(clubId);
  const upcoming = useUpcomingSession(clubId);
  const access = useVoiceAccess(sessionId, { enabled: VOICE_SUPPORTED });
  const [ended, setEnded] = useState(false);
  const film = upcoming.data?.id === sessionId ? upcoming.data.film : null;
  const avatars = Object.fromEntries(
    (club.data?.members ?? []).map((member) => [member.userId, avatarUrl(member.avatarPath)]),
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={onLeave} hitSlop={12} accessibilityRole="button" accessibilityLabel="Geri" style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {club.data?.name ?? 'Kulüp'}
          </AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {film ? `Sesli oturum · ${film.title}` : 'Sesli oturum'}
          </AppText>
        </View>
      </View>

      {!VOICE_SUPPORTED ? (
        <Message
          icon="phone-portrait-outline"
          title="Sesli oda geliştirme sürümünde çalışır"
          text={
            Platform.OS === 'web'
              ? 'Sesli oturumlara telefondaki uygulamadan katılabilirsin.'
              : 'Expo Go sesli oda için gereken yerel modülleri içermiyor. Kafadar’ın geliştirme sürümünü kurup oradan aç.'
          }
          onBack={onLeave}
        />
      ) : ended ? (
        <Message icon="checkmark-circle-outline" title="Oturum sona erdi" text="Görüşmek üzere! Sıradaki oturumu kulüp sayfasından planlayabilirsin." onBack={onLeave} />
      ) : access.isPending ? (
        <Loading label="Odaya bağlanılıyor…" />
      ) : access.isError ? (
        <Message
          icon="alert-circle-outline"
          title="Odaya girilemedi"
          text={toUserMessage(access.error)}
          onBack={onLeave}
          onRetry={() => void access.refetch()}
        />
      ) : (
        <Suspense fallback={<Loading label="Ses hazırlanıyor…" />}>
          <VoiceRoom access={access.data} avatars={avatars} onLeave={onLeave} onEnded={() => setEnded(true)} />
        </Suspense>
      )}
    </SafeAreaView>
  );
}

function Loading({ label }: { label: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accentText} />
      <AppText tone="muted">{label}</AppText>
    </View>
  );
}

type MessageProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text: string;
  onBack: () => void;
  onRetry?: () => void;
};

function Message({ icon, title, text, onBack, onRetry }: MessageProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={36} color={colors.accentText} />
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      <AppText tone="muted" align="center">
        {text}
      </AppText>
      {onRetry ? <Button title="Tekrar dene" onPress={onRetry} /> : null}
      <Button title="Kulübe dön" variant="secondary" onPress={onBack} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  back: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
  },
}));
