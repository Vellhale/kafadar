import { useMutation } from '@tanstack/react-query';

import { sendFeedback } from './api';

export function useSendFeedback() {
  return useMutation({ mutationFn: sendFeedback });
}
