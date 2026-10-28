import { router, useLocalSearchParams } from 'expo-router';

import { ClubChatScreen } from '@/features/chat/screens/ClubChatScreen';

export default function ClubChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ClubChatScreen
      clubId={id}
      onBack={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/club/[id]', params: { id } }))}
      onOpenPerson={(personId) => router.push({ pathname: '/person/[id]', params: { id: personId } })}
    />
  );
}
