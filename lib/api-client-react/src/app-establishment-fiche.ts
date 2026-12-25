import { useMutation } from '@tanstack/react-query';
import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';

import { customFetch } from './custom-fetch';
import type { EstablishmentDetail } from './generated/api.schemas';

export type PatchAppEstablishmentFicheBody = {
  password: string;
  name?: string;
  email?: string | null;
  contacts?: string | null;
  teachingOrder?: string | null;
  recognizedCycle?: string | null;
};

export type AppEstablishmentFiche = EstablishmentDetail & {
  portalActivityAuthorized?: boolean | null;
};

export const patchAppEstablishmentFiche = async (
  id: string,
  data: PatchAppEstablishmentFicheBody,
  options?: Parameters<typeof customFetch>[1],
): Promise<AppEstablishmentFiche> => {
  return customFetch<AppEstablishmentFiche>(`/api/app/establishments/${id}`, {
    ...options,
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  });
};

export function usePatchAppEstablishmentFiche(
  options?: {
    mutation?: UseMutationOptions<
      AppEstablishmentFiche,
      unknown,
      { id: string; data: PatchAppEstablishmentFicheBody }
    >;
  },
): UseMutationResult<
  AppEstablishmentFiche,
  unknown,
  { id: string; data: PatchAppEstablishmentFicheBody }
> {
  return useMutation({
    mutationFn: ({ id, data }) => patchAppEstablishmentFiche(id, data),
    ...options?.mutation,
  });
}
