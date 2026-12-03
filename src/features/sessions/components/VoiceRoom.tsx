import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AndroidAudioTypePresets,
  AudioSession,
  LiveKitRoom,
  registerGlobals,
  useConnectionState,
  useIsSpeaking,
  useLocalParticipant,
  useParticipants,
} from '@livekit/react-native';
import { ConnectionState, type Participant } from 'livekit-client';
import { useEffect, useState } from 'react';
import { ActivityIndicator, PermissionsAndroid, Platform, Pressable, ScrollView, View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { firstName } from '@/lib/text';
import { useNow } from '@/lib/useNow';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { VoiceAccess } from '../api';
import { formatRemaining } from '../format';

// LiveKit'in WebRTC bağlantılarını kurar. Bu dosya Expo Go'da hiç yüklenmez (yerel modül yok):
// VoiceRoomScreen onu yalnızca geliştirme sürümünde, odaya girilirken tembel yükler.
registerGlobals();

type VoiceRoomProps = {
  access: VoiceAccess;
  /** Kulüp üyelerinin profil fotoğrafları, kullanıcı kimliğine göre (katılımcının kimliği de odur) */
  avatars: Record<string, string | null>;
  onLeave: () => void;
  onEnded: () => void;
};

export default function VoiceRoom({ access, avatars, onLeave, onEnded }: VoiceRoomProps) {
  const colors = useColors();
  const styles = useStyles();
  const [ready, setReady] = useState(false);
  const [micAllowed, setMicAllowed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const prepare = async () => {
      const granted =
        Platform.OS !== 'android' ||
        (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
          title: 'Mikrofon izni',
          message: 'Kulüp oturumunda konuşabilmen için mikrofonuna erişmemiz gerekiyor.',
          buttonPositive: 'İzin ver',
          buttonNegative: 'Şimdi değil',
        })) === PermissionsAndroid.RESULTS.GRANTED;

      // Grup sohbeti: ses ahizeden değil hoparlörden gelsin
      await AudioSession.configureAudio({
        android: { preferredOutputList: ['speaker'], audioTypeOptions: AndroidAudioTypePresets.communication },
      });
      await AudioSession.startAudioSession();
      if (active) {
        setMicAllowed(granted);
        setReady(true);
      }
    };
    void prepare();
    return () => {
      active = false;
      void AudioSession.stopAudioSession();
    };
  }, []);

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accentText} />
        <AppText tone="muted">Ses hazırlanıyor…</AppText>
      </View>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={access.serverUrl}
      token={access.token}
      connect
      audio={micAllowed}
      video={false}
      onError={() => setError('Sesli odaya bağlanırken bir sorun oldu.')}
      onMediaDeviceFailure={() => setError('Mikrofona erişilemedi; yalnızca dinliyorsun.')}>
      <RoomView
        access={access}
        avatars={avatars}
        micAllowed={micAllowed}
        error={error}
        onLeave={onLeave}
        onEnded={onEnded}
      />
    </LiveKitRoom>
  );
}

type RoomViewProps = {
  access: VoiceAccess;
  avatars: Record<string, string | null>;
  micAllowed: boolean;
  error: string | null;
  onLeave: () => void;
  onEnded: () => void;
};

function RoomView({ access, avatars, micAllowed, error, onLeave, onEnded }: RoomViewProps) {
  const colors = useColors();
  const styles = useStyles();
  const now = useNow(1000);
  const connection = useConnectionState();
  const participants = useParticipants();
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const ended = now >= access.endsAt;

  useEffect(() => {
    if (ended) onEnded();
  }, [ended, onEnded]);

  const toggleMicrophone = () => {
    void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  };

  return (
    <View style={styles.room}>
      <View style={styles.status}>
        <ConnectionBadge state={connection} />
        <AppText variant="caption" tone="muted">
          {formatRemaining(access.endsAt, now)} kaldı · {participants.length} kişi
        </AppText>
      </View>

      <ScrollView contentContainerStyle={styles.grid}>
        {participants.map((participant) => (
          <ParticipantTile
            key={participant.identity}
            participant={participant}
            avatar={avatars[participant.identity] ?? null}
            isLocal={participant.identity === localParticipant.identity}
          />
        ))}
      </ScrollView>

      {error ? (
        <AppText variant="caption" tone="danger" align="center">
          {error}
        </AppText>
      ) : !micAllowed ? (
        <AppText variant="caption" tone="muted" align="center">
          Mikrofon izni verilmedi; yalnızca dinliyorsun.
        </AppText>
      ) : null}

      <View style={styles.controls}>
        <Pressable
          onPress={toggleMicrophone}
          disabled={!micAllowed}
          accessibilityRole="button"
          accessibilityLabel={isMicrophoneEnabled ? 'Mikrofonu kapat' : 'Mikrofonu aç'}
          style={({ pressed }) => [
            styles.control,
            isMicrophoneEnabled ? styles.micOn : styles.micOff,
            !micAllowed && styles.disabled,
            pressed && styles.pressed,
          ]}>
          <Ionicons name={isMicrophoneEnabled ? 'mic' : 'mic-off'} size={28} color={isMicrophoneEnabled ? colors.onAccent : colors.text} />
        </Pressable>
        <Pressable
          onPress={onLeave}
          accessibilityRole="button"
          accessibilityLabel="Odadan ayrıl"
          style={({ pressed }) => [styles.control, styles.leave, pressed && styles.pressed]}>
          <Ionicons name="exit-outline" size={26} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

type ParticipantTileProps = {
  participant: Participant;
  avatar: string | null;
  isLocal: boolean;
};

function ParticipantTile({ participant, avatar, isLocal }: ParticipantTileProps) {
  const colors = useColors();
  const styles = useStyles();
  const speaking = useIsSpeaking(participant);
  const name = participant.name || 'Kafadar';
  const label = firstName(name, null);

  return (
    <View style={styles.tile}>
      <View style={[styles.ring, speaking && styles.ringSpeaking]}>
        <Avatar name={name} seed={participant.identity} uri={avatar} size={76} />
        {participant.isMicrophoneEnabled ? null : (
          <View style={styles.mutedBadge}>
            <Ionicons name="mic-off" size={14} color={colors.text} />
          </View>
        )}
      </View>
      <AppText variant="bodyStrong" numberOfLines={1} align="center">
        {isLocal ? `${label} (sen)` : label}
      </AppText>
    </View>
  );
}

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  [ConnectionState.Connecting]: 'Bağlanıyor…',
  [ConnectionState.Connected]: 'Bağlandı',
  [ConnectionState.Reconnecting]: 'Yeniden bağlanıyor…',
  [ConnectionState.SignalReconnecting]: 'Yeniden bağlanıyor…',
  [ConnectionState.Disconnected]: 'Bağlantı kesildi',
};

function ConnectionBadge({ state }: { state: ConnectionState }) {
  const colors = useColors();
  const styles = useStyles();
  const connected = state === ConnectionState.Connected;
  return (
    <View style={styles.badge}>
      <View style={[styles.dot, { backgroundColor: connected ? colors.success : colors.accent }]} />
      <AppText variant="caption" style={styles.badgeText}>
        {CONNECTION_LABELS[state]}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  room: {
    flex: 1,
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badgeText: {
    fontWeight: '700',
    color: colors.text,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  tile: {
    width: 96,
    alignItems: 'center',
    gap: spacing.sm,
  },
  ring: {
    padding: 4,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  ringSpeaking: {
    borderColor: colors.success,
  },
  mutedBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
    backgroundColor: colors.danger,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xxl,
  },
  control: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micOn: {
    backgroundColor: colors.accent,
  },
  micOff: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  leave: {
    backgroundColor: colors.danger,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.8,
  },
}));
