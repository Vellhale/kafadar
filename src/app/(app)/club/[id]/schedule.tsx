import { router, useLocalSearchParams } from 'expo-router';

import { ScheduleSessionScreen } from '@/features/sessions/screens/ScheduleSessionScreen';

export default function ScheduleSessionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ScheduleSessionScreen
      clubId={id}
      onScheduled={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/club/[id]', params: { id } }))}
    />
  );
}
