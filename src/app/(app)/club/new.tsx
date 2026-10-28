import { router } from 'expo-router';

import { CreateClubScreen } from '@/features/clubs/screens/CreateClubScreen';

export default function CreateClubRoute() {
  return <CreateClubScreen onCreated={(id) => router.replace({ pathname: '/club/[id]', params: { id } })} />;
}
