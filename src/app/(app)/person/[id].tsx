import { router, useLocalSearchParams } from 'expo-router';

import { PersonScreen } from '@/features/people/screens/PersonScreen';

export default function PersonRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PersonScreen
      personId={id}
      onOpenClub={(clubId) => router.push({ pathname: '/club/[id]', params: { id: clubId } })}
    />
  );
}
