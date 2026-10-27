import { router, useLocalSearchParams } from 'expo-router';

import { CsvImportScreen } from '@/features/taste/screens/CsvImportScreen';

export default function ImportRoute() {
  const { source } = useLocalSearchParams<{ source?: string }>();
  return (
    <CsvImportScreen
      source={source === 'netflix' ? 'netflix' : 'letterboxd'}
      // Yeterli puan geldiyse "tamamla", gelmediyse "puanla" adımına geçilir.
      onContinue={() => router.replace('/onboarding')}
    />
  );
}
