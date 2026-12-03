import { router } from 'expo-router';

import { DiscoverScreen } from '@/features/discover/screens/DiscoverScreen';

export default function DiscoverRoute() {
  return (
    <DiscoverScreen
      onOpenClub={(id) => router.push({ pathname: '/club/[id]', params: { id } })}
      onOpenPerson={(id) => router.push({ pathname: '/person/[id]', params: { id } })}
      onJoinSession={(id, session) => router.push({ pathname: '/club/[id]/room', params: { id, session } })}
      onCreateClub={() => router.push('/club/new')}
      onOpenProfile={() => router.navigate('/profile')}
      onOpenPrivateClub={(id) => router.push({ pathname: '/premium/private/[id]', params: { id } })}
      onWatchAd={() => router.push('/premium/reward')}
      onSeePlans={() => router.push('/premium')}
    />
  );
}
