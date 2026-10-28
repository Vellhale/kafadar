import { router } from 'expo-router';

import { DiscoverScreen } from '@/features/discover/screens/DiscoverScreen';

export default function DiscoverRoute() {
  return (
    <DiscoverScreen
      onOpenClub={(id) => router.push({ pathname: '/club/[id]', params: { id } })}
      onOpenPerson={(id) => router.push({ pathname: '/person/[id]', params: { id } })}
      onCreateClub={() => router.push('/club/new')}
      onOpenProfile={() => router.navigate('/profile')}
    />
  );
}
