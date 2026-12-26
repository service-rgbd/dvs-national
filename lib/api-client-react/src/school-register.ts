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

export type RegisterSchoolBody = {
  fullName: string;
  email: string;
  password: string;
  establishmentName: string;
  drenaId: string;
  cycle: 'primaire' | 'secondaire';
  verificationCode: string;
};

export const requestSchoolEmailCode = (email:string):Promise<{expiresInSeconds:number;resendAfterSeconds:number}> =>
  customFetch('/api/auth/register-school/email-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});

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
  emailVerifiedAt: string | null;
  expiresAt: string | null;
};

export type ListSchoolRegistrationsResponse = {
  data: SchoolRegistrationSummary[];
  pagination: PaginationMeta;
  canReview: boolean;
};

export const listSchoolRegistrations = async (
  params?: { page?: number; pageSize?: number; registrationId?: string },
  options?: Parameters<typeof customFetch>[1],
): Promise<ListSchoolRegistrationsResponse> => {
  const search = new URLSearchParams();
  if (params?.page !== undefined) search.set('page', String(params.page));
  if (params?.pageSize !== undefined) search.set('pageSize', String(params.pageSize));
  if(params?.registrationId)search.set('registrationId',params.registrationId);
  const qs = search.toString();
  return customFetch<ListSchoolRegistrationsResponse>(
    qs ? `/api/app/admin/school-registrations?${qs}` : '/api/app/admin/school-registrations',
    { ...options, method: 'GET' },
  );
};

export const getListSchoolRegistrationsQueryKey = (params?: { page?: number; pageSize?: number; registrationId?: string }) =>
  ['/api/app/admin/school-registrations', ...(params ? [params] : [])] as const;

export function useListSchoolRegistrations<TData = ListSchoolRegistrationsResponse, TError = unknown>(
  params?: { page?: number; pageSize?: number; registrationId?: string },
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

export type SetStaffRegistrationReviewBody = {
  authorized: boolean;
};

export type SetStaffRegistrationReviewResponse = {
  id: string;
  canReviewSchoolRegistrations: boolean;
};

export const setStaffRegistrationReview = async (
  id: string,
  data: SetStaffRegistrationReviewBody,
  options?: Parameters<typeof customFetch>[1],
): Promise<SetStaffRegistrationReviewResponse> => {
  return customFetch<SetStaffRegistrationReviewResponse>(
    `/api/app/admin/staff/${id}/school-registration-review`,
    {
      ...options,
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...options?.headers },
      body: JSON.stringify(data),
    },
  );
};

export function useSetStaffRegistrationReview(options?: {
  mutation?: UseMutationOptions<
    SetStaffRegistrationReviewResponse,
    unknown,
    { id: string; data: SetStaffRegistrationReviewBody }
  >;
}): UseMutationResult<
  SetStaffRegistrationReviewResponse,
  unknown,
  { id: string; data: SetStaffRegistrationReviewBody }
> {
  return useMutation({
    mutationFn: ({ id, data }) => setStaffRegistrationReview(id, data),
    ...options?.mutation,
  });
}
