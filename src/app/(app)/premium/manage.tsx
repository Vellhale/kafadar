import { router } from 'expo-router';

import { ManageMembershipScreen } from '@/features/premium/screens/ManageMembershipScreen';

export default function ManageMembershipRoute() {
  return <ManageMembershipScreen onChangePlan={() => router.push('/premium')} />;
}
