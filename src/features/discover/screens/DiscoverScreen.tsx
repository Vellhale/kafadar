import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, View } from 'react-native';

import {
  Appear,
  AppText,
  Avatar,
  Button,
  CardSkeleton,
  PressableScale,
  Screen,
  ScreenHeader,
  SectionHeader,
  useTabBarInset,
} from '@/components/ui';
import { ClubFeedCard } from '@/features/clubs/components/ClubFeedCard';
import { useClubRecommendations, useJoinClub, useMyClubs } from '@/features/clubs/queries';
import { PersonBubble } from '@/features/people/components/PersonBubble';
import { useSimilarPeople } from '@/features/people/queries';
import { PRIVATE_CLUBS } from '@/features/premium/catalog';
import { ClubLimitNotice } from '@/features/premium/components/ClubLimitNotice';
import { PrivateClubCard } from '@/features/premium/components/PrivateClubCard';
import { useEntitlements } from '@/features/premium/queries';
import { useMyProfile } from '@/features/profile/queries';
import { NextSessionHero } from '@/features/sessions/components/NextSessionHero';
import { useMyNextSession } from '@/features/sessions/queries';
import { avatarUrl } from '@/lib/avatars';
import { isErrorKey, toUserMessage } from '@/lib/errors';
import { firstName } from '@/lib/text';
import { makeStyles, radius, spacing, useColors } from '@/theme';

type DiscoverScreenProps = {
  onOpenClub: (clubId: string) => void;
  onOpenPerson: (userId: string) => void;
  onJoinSession: (clubId: string, sessionId: string) => void;
  onCreateClub: () => void;
  onOpenProfile: () => void;
  onOpenPrivateClub: (clubId: string) => void;
  onWatchAd: () => void;
  onSeePlans: () => void;
};

/** Keşfet akışı: sana benzeyen kafadarlar (hikâye balonları), uyuma göre sıralı kulüp kartları ve özel kulüpler. */
export function DiscoverScreen({
  onOpenClub,
  onOpenPerson,
  onJoinSession,
  onCreateClub,
  onOpenProfile,
  onOpenPrivateClub,
  onWatchAd,
  onSeePlans,
}: DiscoverScreenProps) {
  const tabBarInset = useTabBarInset();
  const colors = useColors();
  const styles = useStyles();
  const profile = useMyProfile();
  const clubs = useClubRecommendations();
  const people = useSimilarPeople();
  const join = useJoinClub();
  const entitlements = useEntitlements();
  const myClubs = useMyClubs();
  const nextSession = useMyNextSession(myClubs.data?.map((club) => club.id));
  const upcoming = nextSession.data;
  const me = profile.data;

  const refresh = () => {
    void clubs.refetch();
    void people.refetch();
    // Kulübü olmayan kullanıcıda bu sorgu kapalıdır; kapalı sorgu yeniden çağrılmaz
    if (myClubs.data?.length) void nextSession.refetch();
  };

  return (
    <View style={styles.root}>
      <Screen
        scroll
        edges={['top']}
        contentStyle={[styles.content, { paddingBottom: tabBarInset }]}
        refreshing={clubs.isRefetching || people.isRefetching}
        onRefresh={refresh}>
        <ScreenHeader
          title="Keşfet"
          eyebrow={me ? `Merhaba, ${firstName(me.display_name, me.username)}` : undefined}
          trailing={
            <>
              <PressableScale
                onPress={onCreateClub}
                accessibilityRole="button"
                accessibilityLabel="Kulüp kur"
                hitSlop={4}
                style={styles.headerButton}>
                <Ionicons name="add" size={24} color={colors.accentText} />
              </PressableScale>
              {me ? (
                <PressableScale
                  onPress={onOpenProfile}
                  accessibilityRole="button"
                  accessibilityLabel="Profilim"
                  hitSlop={4}>
                  <Avatar
                    name={me.display_name ?? me.username ?? '?'}
                    seed={me.id}
                    uri={avatarUrl(me.avatar_path)}
                    size={38}
                  />
                </PressableScale>
              ) : null}
            </>
          }
        />

        {upcoming ? (
          <Appear>
            <NextSessionHero
              session={upcoming}
              onJoin={() => onJoinSession(upcoming.clubId, upcoming.id)}
              onOpenClub={() => onOpenClub(upcoming.clubId)}
            />
          </Appear>
        ) : null}

        {people.data && people.data.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="Sana benzeyen kafadarlar" caption="Film puanlarınız en çok bu kişilerle örtüşüyor" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.stories}>
              {people.data.map((person, index) => (
                <Appear key={person.id} index={index}>
                  <PersonBubble person={person} onPress={() => onOpenPerson(person.id)} />
                </Appear>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeader
            title="Senin için kulüpler"
            caption="Uyum, üyelerle ortak izlediğiniz filmlere verdiğiniz puanlardan hesaplanır"
          />
          {isErrorKey(join.error, 'CLUB_LIMIT_REACHED') ? (
            // Reklamdan ya da planlardan dönünce eski hata uyarıyı açık tutmasın
            <ClubLimitNotice
              onWatchAd={() => {
                join.reset();
                onWatchAd();
              }}
              onSeePlans={() => {
                join.reset();
                onSeePlans();
              }}
            />
          ) : join.error ? (
            <AppText tone="danger">{toUserMessage(join.error)}</AppText>
          ) : null}

          {clubs.isPending ? (
            <>
              <CardSkeleton />
              <CardSkeleton />
            </>
          ) : clubs.isError ? (
            <View style={styles.empty}>
              <AppText tone="danger">{toUserMessage(clubs.error)}</AppText>
              <Button title="Tekrar dene" variant="secondary" onPress={() => void clubs.refetch()} />
            </View>
          ) : clubs.data.length === 0 ? (
            <View style={styles.empty}>
              <AppText variant="heading">Katılabileceğin kulüp yok</AppText>
              <AppText tone="muted">İlk kulübü sen kur; zevkine uyan kafadarlar akışlarında görsün.</AppText>
              <Button title="Kulüp kur" onPress={onCreateClub} />
            </View>
          ) : (
            clubs.data.map((club, index) => (
              <Appear key={club.id} index={index}>
                <ClubFeedCard
                  club={club}
                  onPress={() => onOpenClub(club.id)}
                  joining={join.isPending && join.variables === club.id}
                  onJoin={() =>
                    join.mutate(club.id, {
                      onSuccess: () => onOpenClub(club.id),
                    })
                  }
                />
              </Appear>
            ))
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Özel kulüpler"
            caption="Konuklu ve moderatörlü kulüpler, ücretli katılım · Faz 2’de açılacak, şimdilik örnek"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.stories}>
            {PRIVATE_CLUBS.map((club) => (
              <PrivateClubCard
                key={club.id}
                club={club}
                joined={Boolean(entitlements.data?.privateClubs[club.id])}
                onPress={() => onOpenPrivateClub(club.id)}
              />
            ))}
          </ScrollView>
        </View>
      </Screen>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  // Son kart yüzen sekme çubuğunun arkasında kalmasın; bölümler arası boşluk, bölüm içinden belirgin büyük
  content: {
    gap: spacing.xxl,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  section: {
    gap: spacing.lg,
  },
  bleed: {
    marginHorizontal: -spacing.xl,
  },
  stories: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  empty: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
}));
