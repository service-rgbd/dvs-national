import { useMutation } from '@tanstack/react-query';
import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';

import { customFetch } from './custom-fetch';
import type { EstablishmentDetail } from './generated/api.schemas';

export type PatchAppEstablishmentPortalActivityBody = {
  authorized: boolean;
};

export type AppEstablishmentDetail = EstablishmentDetail & {
  portalActivityAuthorized?: boolean | null;
};

export const patchAppEstablishmentPortalActivity = async (
  id: string,
  data: PatchAppEstablishmentPortalActivityBody,
  options?: Parameters<typeof customFetch>[1],
): Promise<AppEstablishmentDetail> => {
  return customFetch<AppEstablishmentDetail>(`/api/app/establishments/${id}/portal-activity`, {
    ...options,
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  });
};

export function usePatchAppEstablishmentPortalActivity(
  options?: {
    mutation?: UseMutationOptions<
      AppEstablishmentDetail,
      unknown,
      { id: string; data: PatchAppEstablishmentPortalActivityBody }
    >;
  },
): UseMutationResult<
  AppEstablishmentDetail,
  unknown,
  { id: string; data: PatchAppEstablishmentPortalActivityBody }
> {
  return useMutation({
    mutationFn: ({ id, data }) => patchAppEstablishmentPortalActivity(id, data),
    ...options?.mutation,
  });
}
