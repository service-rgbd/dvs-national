import type { UseQueryOptions } from '@tanstack/react-query';
import type { AuthMeResponse } from '@workspace/api-client-react';
import { ApiError } from '@workspace/api-client-react';

/** Options communes pour /api/auth/me (évite les 401 en rafale et les courses avec les routes /app). */
export const sessionAuthQueryOptions = {
  retry: false,
  refetchOnWindowFocus: false,
  staleTime: 30_000,
} satisfies Partial<UseQueryOptions<AuthMeResponse, ApiError>>;

export function isSessionUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
