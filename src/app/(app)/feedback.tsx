import { router } from 'expo-router';

import { FeedbackScreen } from '@/features/feedback/screens/FeedbackScreen';

export default function FeedbackRoute() {
  return <FeedbackScreen onDone={() => router.back()} />;
}
