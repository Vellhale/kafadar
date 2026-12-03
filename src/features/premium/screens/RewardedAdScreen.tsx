import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { AppText, Button, ErrorView, LoadingView, Screen } from '@/components/ui';
import { AD_REWARD_CLUB_BONUS, BASE_CLUB_LIMIT } from '@/features/clubs/constants';
import { toUserMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { MEMBERSHIPS } from '../catalog';
import { MockRewardedAd } from '../components/MockRewardedAd';
import { useAdReward, useClaimAdReward } from '../queries';

type RewardedAdScreenProps = {
  onDone: () => void;
  onSeePlans: () => void;
};

/** Ödüllü reklam: izlenince bir kulüp hakkı (kişi başı bir kez). Faz 1'de reklam simüle edilir. */
export function RewardedAdScreen({ onDone, onSeePlans }: RewardedAdScreenProps) {
  const reward = useAdReward();
  const claim = useClaimAdReward();

  if (claim.isSuccess) {
    return (
      <Outcome
        icon="gift"
        title="+1 kulüp hakkı kazandın"
        body={`Artık ${claim.data} kulübe kadar üye olabilirsin. Daha fazlası için Plus ya da VIP’e göz atabilirsin.`}
        primary={{ label: 'Devam et', onPress: onDone }}
      />
    );
  }
  if (reward.isPending) return <LoadingView />;
  if (reward.isError) {
    return (
      <ErrorView
        message={toUserMessage(reward.error)}
        onRetry={() => void reward.refetch()}
        secondaryAction={{ label: 'Kapat', onPress: onDone }}
      />
    );
  }
  if (reward.data) {
    return (
      <Outcome
        icon="checkmark-done"
        title="Reklam ödülünü aldın"
        body={`Reklamla kazanılabilecek kulüp hakkını kullandın; ${BASE_CLUB_LIMIT + AD_REWARD_CLUB_BONUS} kulübe kadar üye olabilirsin. Plus ile ${MEMBERSHIPS.plus.clubLimit}, VIP ile sınırsız kulübe çıkabilirsin.`}
        primary={{ label: 'Plus ve VIP', onPress: onSeePlans }}
        secondary={{ label: 'Kapat', onPress: onDone }}
      />
    );
  }

  return <MockRewardedAd claiming={claim.isPending} error={claim.error} onFinished={() => claim.mutate()} onClose={onDone} />;
}

type OutcomeProps = {
  icon: 'gift' | 'checkmark-done';
  title: string;
  body: string;
  primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
};

function Outcome({ icon, title, body, primary, secondary }: OutcomeProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Screen
      contentStyle={styles.center}
      footer={
        <>
          <Button title={primary.label} onPress={primary.onPress} />
          {secondary ? <Button title={secondary.label} variant="ghost" onPress={secondary.onPress} /> : null}
        </>
      }>
      <View style={styles.icon}>
        <Ionicons name={icon} size={30} color={colors.accentText} />
      </View>
      <AppText variant="title" align="center">
        {title}
      </AppText>
      <AppText tone="muted" align="center">
        {body}
      </AppText>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    marginBottom: spacing.sm,
  },
}));
