import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  QueryKey,
  UseMutationOptions,
  UseMutationResult,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query';

import { customFetch } from './custom-fetch';
import type { PaginationMeta } from './generated/api.schemas';

export type PublicDrenaItem = {
  id: string;
  code: string;
  name: string;
  regionId: string;
  regionName: string;
  establishmentsActive: number;
};

export type ListPublicDrenaResponse = {
  data: PublicDrenaItem[];
};

export const listPublicDrena = async (
  options?: Parameters<typeof customFetch>[1],
): Promise<ListPublicDrenaResponse> => {
  return customFetch<ListPublicDrenaResponse>('/api/drena', {
    ...options,
    method: 'GET',
  });
};

export const getListPublicDrenaQueryKey = () => ['/api/drena'] as const;

export function useListPublicDrena<TData = ListPublicDrenaResponse, TError = unknown>(options?: {
  query?: Omit<UseQueryOptions<ListPublicDrenaResponse, TError, TData>, 'queryKey' | 'queryFn'>;
}): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
  const queryKey = getListPublicDrenaQueryKey();
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => listPublicDrena({ signal }),
    ...options?.query,
  });
  return { ...query, queryKey };
}

export type OfficialEstablishmentOption = {
  id: string;
  code: string;
  name: string;
  primaryAvailable: boolean;
  secondaryAvailable: boolean;
};

export type ListDrenaEstablishmentsResponse = {
  data: OfficialEstablishmentOption[];
};

export const listDrenaEstablishments = async (
  drenaId: string,
  options?: Parameters<typeof customFetch>[1],
): Promise<ListDrenaEstablishmentsResponse> => {
  return customFetch<ListDrenaEstablishmentsResponse>(`/api/drena/${drenaId}/establishments`, {
    ...options,
    method: 'GET',
  });
};

export const getListDrenaEstablishmentsQueryKey = (drenaId: string) =>
  ['/api/drena', drenaId, 'establishments'] as const;

export function useListDrenaEstablishments<TData = ListDrenaEstablishmentsResponse, TError = unknown>(
  drenaId: string,
  options?: {
    query?: Omit<UseQueryOptions<ListDrenaEstablishmentsResponse, TError, TData>, 'queryKey' | 'queryFn'>;
  },
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
  const queryKey = getListDrenaEstablishmentsQueryKey(drenaId);
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => listDrenaEstablishments(drenaId, { signal }),
    enabled: Boolean(drenaId),
    ...options?.query,
  });
  return { ...query, queryKey };
}

export type RegisterSchoolBody = {
  fullName: string;
  email: string;
  password: string;
  establishmentName: string;
  drenaId: string;
  cycle: 'primaire' | 'secondaire';
};

export type RegisterSchoolResponse = {
  message: string;
  matched: boolean;
  drenaName: string;
  establishmentName: string;
};

export const registerSchool = async (
  data: RegisterSchoolBody,
  options?: Parameters<typeof customFetch>[1],
): Promise<RegisterSchoolResponse> => {
  return customFetch<RegisterSchoolResponse>('/api/auth/register-school', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  });
};

export function useRegisterSchool(
  options?: {
    mutation?: UseMutationOptions<RegisterSchoolResponse, unknown, { data: RegisterSchoolBody }>;
  },
): UseMutationResult<RegisterSchoolResponse, unknown, { data: RegisterSchoolBody }> {
  return useMutation({
    mutationFn: ({ data }) => registerSchool(data),
    ...options?.mutation,
  });
}

export type SchoolRegistrationSummary = {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  establishmentName: string;
  matchedEstablishmentName: string | null;
  establishmentId: string | null;
  drenaId: string;
  drenaName: string;
  cycle: string;
  status: string;
  userStatus: string;
  createdAt: string;
};

export type ListSchoolRegistrationsResponse = {
  data: SchoolRegistrationSummary[];
  pagination: PaginationMeta;
};

export const listSchoolRegistrations = async (
  params?: { page?: number; pageSize?: number },
  options?: Parameters<typeof customFetch>[1],
): Promise<ListSchoolRegistrationsResponse> => {
  const search = new URLSearchParams();
  if (params?.page !== undefined) search.set('page', String(params.page));
  if (params?.pageSize !== undefined) search.set('pageSize', String(params.pageSize));
  const qs = search.toString();
  return customFetch<ListSchoolRegistrationsResponse>(
    qs ? `/api/app/admin/school-registrations?${qs}` : '/api/app/admin/school-registrations',
    { ...options, method: 'GET' },
  );
};

export const getListSchoolRegistrationsQueryKey = (params?: { page?: number; pageSize?: number }) =>
  ['/api/app/admin/school-registrations', ...(params ? [params] : [])] as const;

export function useListSchoolRegistrations<TData = ListSchoolRegistrationsResponse, TError = unknown>(
  params?: { page?: number; pageSize?: number },
  options?: {
    query?: Omit<UseQueryOptions<ListSchoolRegistrationsResponse, TError, TData>, 'queryKey' | 'queryFn'>;
  },
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
  const queryKey = getListSchoolRegistrationsQueryKey(params);
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => listSchoolRegistrations(params, { signal }),
    ...options?.query,
  });
  return { ...query, queryKey };
}

export const linkSchoolRegistration = async (
  id: string,
  establishmentId: string,
  options?: Parameters<typeof customFetch>[1],
): Promise<{ establishmentName: string }> => {
  return customFetch<{ establishmentName: string }>(`/api/app/admin/school-registrations/${id}/link`, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify({ establishmentId }),
  });
};

export function useLinkSchoolRegistration(
  options?: {
    mutation?: UseMutationOptions<
      { establishmentName: string },
      unknown,
      { id: string; establishmentId: string }
    >;
  },
): UseMutationResult<{ establishmentName: string }, unknown, { id: string; establishmentId: string }> {
  return useMutation({
    mutationFn: ({ id, establishmentId }) => linkSchoolRegistration(id, establishmentId),
    ...options?.mutation,
  });
}