import { router, useLocalSearchParams } from 'expo-router';

import { VoiceRoomScreen } from '@/features/sessions/screens/VoiceRoomScreen';

export default function VoiceRoomRoute() {
  const { id, session } = useLocalSearchParams<{ id: string; session: string }>();
  return (
    <VoiceRoomScreen
      clubId={id}
      sessionId={session}
      onLeave={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/club/[id]', params: { id } }))}
    />
  );
}
