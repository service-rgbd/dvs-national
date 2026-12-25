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

export type PartnerPromotionPlacement = 'home_mid' | 'galerie_top';

export type PublicPartnerPromotionSummary = {
  id: string;
  partnerName: string;
  title: string;
  description: string | null;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl: string;
  imageAlt: string;
  placement: PartnerPromotionPlacement;
  sortOrder: number;
  status: 'draft' | 'published' | 'archived';
  startsAt: string | null;
  endsAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ListPublicPartnerPromotionsParams = {
  placement: PartnerPromotionPlacement;
  page?: number;
  pageSize?: number;
};

export type ListPublicPartnerPromotionsResponse = {
  data: PublicPartnerPromotionSummary[];
  pagination: PaginationMeta;
};

function getListPublicPartnerPromotionsUrl(params: ListPublicPartnerPromotionsParams): string {
  const search = new URLSearchParams();
  search.set('placement', params.placement);
  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.pageSize !== undefined) search.set('pageSize', String(params.pageSize));
  return `/api/partner-promotions/public?${search.toString()}`;
}

export const listPublicPartnerPromotions = async (
  params: ListPublicPartnerPromotionsParams,
  options?: Parameters<typeof customFetch>[1],
): Promise<ListPublicPartnerPromotionsResponse> => {
  return customFetch<ListPublicPartnerPromotionsResponse>(getListPublicPartnerPromotionsUrl(params), {
    ...options,
    method: 'GET',
  });
};

export const getListPublicPartnerPromotionsQueryKey = (params: ListPublicPartnerPromotionsParams) =>
  ['/api/partner-promotions/public', params] as const;

export function useListPublicPartnerPromotions<
  TData = ListPublicPartnerPromotionsResponse,
  TError = unknown,
>(
  params: ListPublicPartnerPromotionsParams,
  options?: {
    query?: Omit<
      UseQueryOptions<ListPublicPartnerPromotionsResponse, TError, TData>,
      'queryKey' | 'queryFn'
    >;
  },
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
  const queryKey = getListPublicPartnerPromotionsQueryKey(params);
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => listPublicPartnerPromotions(params, { signal }),
    ...options?.query,
  });
  return { ...query, queryKey };
}

export type PartnerPromotionSummary = PublicPartnerPromotionSummary;

export type ListPartnerPromotionsParams = {
  page?: number;
  pageSize?: number;
  status?: 'draft' | 'published' | 'archived';
  placement?: PartnerPromotionPlacement;
};

export type ListPartnerPromotionsResponse = {
  data: PartnerPromotionSummary[];
  pagination: PaginationMeta;
};

export type CreatePartnerPromotionBody = {
  partnerName: string;
  title: string;
  description?: string;
  ctaLabel: string;
  ctaUrl: string;
  placement: PartnerPromotionPlacement;
  sortOrder?: number;
  startsAt?: string;
  endsAt?: string;
  imageAlt: string;
  fileName: string;
  mimeType: string;
  imageContentBase64: string;
};

export type TransitionPartnerPromotionBody = {
  action: 'publish' | 'archive';
};

function partnerPromotionsListUrl(params?: ListPartnerPromotionsParams): string {
  const search = new URLSearchParams();
  if (params?.page !== undefined) search.set('page', String(params.page));
  if (params?.pageSize !== undefined) search.set('pageSize', String(params.pageSize));
  if (params?.status) search.set('status', params.status);
  if (params?.placement) search.set('placement', params.placement);
  const qs = search.toString();
  return qs ? `/api/partner-promotions?${qs}` : '/api/partner-promotions';
}

export const listPartnerPromotions = async (
  params?: ListPartnerPromotionsParams,
  options?: Parameters<typeof customFetch>[1],
): Promise<ListPartnerPromotionsResponse> => {
  return customFetch<ListPartnerPromotionsResponse>(partnerPromotionsListUrl(params), {
    ...options,
    method: 'GET',
  });
};

export const getListPartnerPromotionsQueryKey = (params?: ListPartnerPromotionsParams) =>
  ['/api/partner-promotions', ...(params ? [params] : [])] as const;

export function useListPartnerPromotions<TData = ListPartnerPromotionsResponse, TError = unknown>(
  params?: ListPartnerPromotionsParams,
  options?: {
    query?: Omit<UseQueryOptions<ListPartnerPromotionsResponse, TError, TData>, 'queryKey' | 'queryFn'>;
  },
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
  const queryKey = getListPartnerPromotionsQueryKey(params);
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => listPartnerPromotions(params, { signal }),
    ...options?.query,
  });
  return { ...query, queryKey };
}

export const createPartnerPromotion = async (
  data: CreatePartnerPromotionBody,
  options?: Parameters<typeof customFetch>[1],
): Promise<PartnerPromotionSummary> => {
  return customFetch<PartnerPromotionSummary>('/api/partner-promotions', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  });
};

export function useCreatePartnerPromotion(
  options?: {
    mutation?: UseMutationOptions<PartnerPromotionSummary, unknown, { data: CreatePartnerPromotionBody }>;
  },
): UseMutationResult<PartnerPromotionSummary, unknown, { data: CreatePartnerPromotionBody }> {
  return useMutation({
    mutationFn: ({ data }) => createPartnerPromotion(data),
    ...options?.mutation,
  });
}

export const transitionPartnerPromotion = async (
  id: string,
  data: TransitionPartnerPromotionBody,
  options?: Parameters<typeof customFetch>[1],
): Promise<PartnerPromotionSummary> => {
  return customFetch<PartnerPromotionSummary>(`/api/partner-promotions/${id}/transitions`, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  });
};

export function useTransitionPartnerPromotion(
  options?: {
    mutation?: UseMutationOptions<
      PartnerPromotionSummary,
      unknown,
      { id: string; data: TransitionPartnerPromotionBody }
    >;
  },
): UseMutationResult<PartnerPromotionSummary, unknown, { id: string; data: TransitionPartnerPromotionBody }> {
  return useMutation({
    mutationFn: ({ id, data }) => transitionPartnerPromotion(id, data),
    ...options?.mutation,
  });
}
