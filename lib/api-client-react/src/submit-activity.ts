import { useMutation } from '@tanstack/react-query';
import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';

import { customFetch } from './custom-fetch';
import type { ActivitySummary } from './generated/api.schemas';

export const submitActivity = async (
  id: string,
  options?: Parameters<typeof customFetch>[1],
): Promise<ActivitySummary> => {
  return customFetch<ActivitySummary>(`/api/activities/${id}/submit`, {
    ...options,
    method: 'POST',
  });
};

export function useSubmitActivity(
  options?: {
    mutation?: UseMutationOptions<ActivitySummary, unknown, string>;
  },
): UseMutationResult<ActivitySummary, unknown, string> {
  return useMutation({
    mutationFn: (id) => submitActivity(id),
    ...options?.mutation,
  });
}
