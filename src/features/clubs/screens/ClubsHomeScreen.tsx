import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Badge, Button, Screen } from '@/components/ui';
import { signOut } from '@/features/auth/api';
import { useMyProfile } from '@/features/profile/queries';
import { toUserMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme';

import type { MyClub } from '../api';
import { describeCompatibility } from '../compatibility';
import { useMyClub } from '../queries';

export function ClubsHomeScreen() {
  const profile = useMyProfile();
  const club = useMyClub();

  return (
    <Screen scroll footer={<Button title="Çıkış yap" variant="ghost" onPress={() => void signOut()} />}>
      <View style={styles.header}>
        <AppText variant="overline" tone="accent">
          {club.data ? 'Kulübün' : 'Kulüplerim'}
        </AppText>
        <AppText variant="title">Merhaba, {profile.data?.display_name ?? 'kafadar'}</AppText>
      </View>

      {club.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loader} />
      ) : club.isError ? (
        <View style={styles.card}>
          <AppText tone="danger">{toUserMessage(club.error)}</AppText>
          <Button title="Tekrar dene" variant="secondary" onPress={() => void club.refetch()} />
        </View>
      ) : club.data ? (
        <ClubDetails club={club.data} />
      ) : (
        <View style={styles.card}>
          <Ionicons name="hourglass-outline" size={28} color={colors.accent} />
          <AppText variant="heading">Kulübün hazırlanıyor</AppText>
          <AppText tone="muted">
            Zevkine en yakın 3–5 kişiyi arıyoruz. Kulübün kurulduğunda üyeleri ve ilk oturumun takvimi burada görünecek.
          </AppText>
          <Button
            title="Tekrar kontrol et"
            variant="secondary"
            loading={club.isFetching}
            onPress={() => void club.refetch()}
          />
        </View>
      )}
    </Screen>
  );
}

function ClubDetails({ club }: { club: MyClub }) {
  return (
    <>
      <View style={styles.card}>
        <AppText variant="title">{club.name}</AppText>
        <View style={styles.metaRow}>
          <Badge label={describeCompatibility(club.similarity)} />
          <AppText variant="caption" tone="muted">
            {club.members.length} üye
          </AppText>
        </View>
        <AppText tone="muted">
          Ortak izlediğiniz filmlere verdiğiniz puanlar en çok birbirine benzeyen kişilerle bir aradasın. Kulübün adı,
          hepinizin en sevdiği ortak filmden geliyor.
        </AppText>
      </View>

      <View style={styles.card}>
        <AppText variant="overline" tone="muted">
          Üyeler
        </AppText>
        {club.members.map((member) => {
          const name = member.displayName ?? member.username ?? 'Kafadar';
          return (
            <View key={member.userId} style={styles.memberRow}>
              <Avatar name={name} seed={member.userId} />
              <View style={styles.memberText}>
                <AppText variant="bodyStrong">{name}</AppText>
                {member.username ? (
                  <AppText variant="caption" tone="muted">
                    @{member.username}
                  </AppText>
                ) : null}
              </View>
              {member.isMe ? <Badge label="Sen" tone="muted" /> : null}
            </View>
          );
        })}
      </View>

      <View style={[styles.card, styles.upcoming]}>
        <Ionicons name="chatbubbles-outline" size={22} color={colors.accent} />
        <AppText variant="bodyStrong">Sırada: kulüp sohbeti ve ilk oturum</AppText>
        <AppText variant="caption" tone="muted">
          Yazılı sohbet ve 45–60 dakikalık sesli oturumlar sonraki adımda bu ekrana eklenecek.
        </AppText>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
    paddingTop: spacing.lg,
  },
  loader: {
    marginTop: spacing.xxl,
  },
  card: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  memberText: {
    flex: 1,
  },
  upcoming: {
    borderStyle: 'dashed',
  },
});
