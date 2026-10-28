import { router, useLocalSearchParams } from 'expo-router';

import { ClubDetailScreen } from '@/features/clubs/screens/ClubDetailScreen';

export default function ClubRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ClubDetailScreen
      clubId={id}
      // Bağlantıyla doğrudan açıldıysa geri gidecek sayfa yoktur
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onOpenPerson={(personId) => router.push({ pathname: '/person/[id]', params: { id: personId } })}
      onOpenChat={() => router.push({ pathname: '/club/[id]/chat', params: { id } })}
      onScheduleSession={() => router.push({ pathname: '/club/[id]/schedule', params: { id } })}
      onJoinSession={(session) => router.push({ pathname: '/club/[id]/room', params: { id, session } })}
      onUpgradeClub={() => router.push({ pathname: '/premium/club/[id]', params: { id } })}
      onWatchAd={() => router.push('/premium/reward')}
      onSeePlans={() => router.push('/premium')}
    />
  );
}
