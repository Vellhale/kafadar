import { router } from 'expo-router';

import { MyClubsScreen } from '@/features/clubs/screens/MyClubsScreen';

export default function MyClubsRoute() {
  return (
    <MyClubsScreen
      onOpenClub={(id) => router.push({ pathname: '/club/[id]', params: { id } })}
      onDiscover={() => router.navigate('/')}
      onCreateClub={() => router.push('/club/new')}
      onWatchAd={() => router.push('/premium/reward')}
      onSeePlans={() => router.push('/premium')}
    />
  );
}
