import { router } from 'expo-router';

import { DeleteAccountScreen } from '@/features/auth/screens/DeleteAccountScreen';

export default function DeleteAccountRoute() {
  // Hesap silinince oturum kapanır; karşılama ekranına yönlendirmeyi kök yönlendirici yapar.
  return <DeleteAccountScreen onCancel={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />;
}
