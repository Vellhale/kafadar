import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, Screen } from '@/components/ui';
import { ClubFeedCard } from '@/features/clubs/components/ClubFeedCard';
import { useClubRecommendations, useJoinClub } from '@/features/clubs/queries';
import { PersonBubble } from '@/features/people/components/PersonBubble';
import { useSimilarPeople } from '@/features/people/queries';
import { PRIVATE_CLUBS } from '@/features/premium/catalog';
import { ClubLimitNotice } from '@/features/premium/components/ClubLimitNotice';
import { PrivateClubCard } from '@/features/premium/components/PrivateClubCard';
import { useEntitlements } from '@/features/premium/queries';
import { useMyProfile } from '@/features/profile/queries';
import { avatarUrl } from '@/lib/avatars';
import { isErrorKey, toUserMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme';

type DiscoverScreenProps = {
  onOpenClub: (clubId: string) => void;
  onOpenPerson: (userId: string) => void;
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
  onCreateClub,
  onOpenProfile,
  onOpenPrivateClub,
  onWatchAd,
  onSeePlans,
}: DiscoverScreenProps) {
  const profile = useMyProfile();
  const clubs = useClubRecommendations();
  const people = useSimilarPeople();
  const join = useJoinClub();
  const entitlements = useEntitlements();
  const me = profile.data;

  const refresh = () => {
    void clubs.refetch();
    void people.refetch();
  };

  return (
    <View style={styles.root}>
      <Screen
        scroll
        edges={['top']}
        contentStyle={styles.content}
        refreshing={clubs.isRefetching || people.isRefetching}
        onRefresh={refresh}>
        <View style={styles.topBar}>
          <AppText variant="title">
            kafadar
            <AppText variant="title" tone="accent">
              .
            </AppText>
          </AppText>
          {me ? (
            <Pressable onPress={onOpenProfile} accessibilityRole="button" accessibilityLabel="Profilim">
              <Avatar name={me.display_name ?? me.username ?? '?'} seed={me.id} uri={avatarUrl(me.avatar_path)} size={36} />
            </Pressable>
          ) : null}
        </View>

        {people.data && people.data.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="Sana benzeyen kafadarlar" caption="Film puanlarınız en çok bu kişilerle örtüşüyor" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.stories}>
              {people.data.map((person) => (
                <PersonBubble key={person.id} person={person} onPress={() => onOpenPerson(person.id)} />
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
            <ActivityIndicator color={colors.accent} style={styles.loader} />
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
            clubs.data.map((club) => (
              <ClubFeedCard
                key={club.id}
                club={club}
                onPress={() => onOpenClub(club.id)}
                joining={join.isPending && join.variables === club.id}
                onJoin={() => join.mutate(club.id, { onSuccess: () => onOpenClub(club.id) })}
              />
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

      <Pressable
        onPress={onCreateClub}
        accessibilityRole="button"
        accessibilityLabel="Kulüp kur"
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
        <Ionicons name="add" size={28} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

function SectionHeader({ title, caption }: { title: string; caption: string }) {
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="caption" tone="muted">
        {caption}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  // Son kart "Kulüp kur" butonunun arkasında kalmasın
  content: {
    paddingBottom: 96,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    gap: 2,
  },
  bleed: {
    marginHorizontal: -spacing.xl,
  },
  stories: {
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  loader: {
    marginTop: spacing.xl,
  },
  empty: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  fabPressed: {
    backgroundColor: colors.accentPressed,
  },
});
