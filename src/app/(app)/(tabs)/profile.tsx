import { router } from 'expo-router';

import { MyProfileScreen } from '@/features/profile/screens/MyProfileScreen';

export default function MyProfileRoute() {
  return (
    <MyProfileScreen
      onEditProfile={() => router.push('/edit-profile')}
      onEditRatings={() => router.push('/my-ratings')}
      onOpenClubs={() => router.navigate('/clubs')}
      onOpenPremium={() => router.push('/premium')}
      onManageMembership={() => router.push('/premium/manage')}
      onSendFeedback={() => router.push('/feedback')}
      onDeleteAccount={() => router.push('/delete-account')}
    />
  );
}
