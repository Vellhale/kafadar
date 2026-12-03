import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { AppText, Chip, PressableScale } from '@/components/ui';
import { ClubCover } from '@/features/clubs/components/ClubCover';
import { Poster } from '@/features/taste/components/Poster';
import { formatClock } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { radius, spacing } from '@/theme';

import type { MyNextSession } from '../api';
import { formatSessionCountdown, formatSessionDay, sessionPhase } from '../format';

type NextSessionHeroProps = {
  session: MyNextSession;
  /** Oda açıkken (başlamadan az önce ve sürerken) doğrudan odaya, yoksa kulüp sayfasına götürür */
  onJoin: () => void;
  onOpenClub: () => void;
};

/**
 * Keşfet'in başındaki kart: üyesi olunan kulüplerdeki en yakın oturum. Kulübün kendi kapak rengini
 * taşır; oda açıldığında kartın tamamı "odaya gir" düğmesine dönüşür.
 */
export function NextSessionHero({ session, onJoin, onOpenClub }: NextSessionHeroProps) {
  const now = useNow(15_000);
  const phase = sessionPhase(session.startsAt, session.durationMinutes, now);
  if (phase === 'ended') return null;

  const open = phase === 'soon' || phase === 'live';
  const when = `${formatSessionDay(session.startsAt, now)} · ${formatClock(session.startsAt)}`;
  const countdown = formatSessionCountdown(session.startsAt, session.durationMinutes, now);
  const subject = session.film?.title ?? session.topic;

  return (
    <PressableScale
      onPress={open ? onJoin : onOpenClub}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${session.clubName}, ${when}, ${countdown}. ${open ? 'Sesli odaya gir' : 'Kulübü aç'}`}>
      <ClubCover name={session.clubName} height={176} style={styles.card}>
        <View style={styles.top}>
          <Chip
            label={phase === 'live' ? 'Şimdi canlı' : countdown}
            icon={phase === 'live' ? 'radio' : 'time-outline'}
            tone="onMediaStrong"
          />
          <AppText variant="caption" tone="inkMuted" style={styles.when}>
            {when}
          </AppText>
        </View>

        <View style={styles.bottom}>
          {session.film ? <Poster title={session.film} width={56} /> : null}
          <View style={styles.text}>
            <AppText variant="overline" tone="inkMuted" numberOfLines={1}>
              {session.clubName}
            </AppText>
            <AppText variant="heading" tone="ink" numberOfLines={2}>
              {subject ?? 'Sıradaki oturum'}
            </AppText>
          </View>
          <View style={[styles.action, open && styles.actionOpen]}>
            <Ionicons name={open ? 'mic' : 'chevron-forward'} size={open ? 22 : 20} color="#1C1C1E" />
          </View>
        </View>
      </ClubCover>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  when: {
    fontWeight: '700',
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  action: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  // Oda açıkken eylem belirginleşir
  actionOpen: {
    width: 52,
    height: 52,
    backgroundColor: '#FFFFFF',
  },
});
