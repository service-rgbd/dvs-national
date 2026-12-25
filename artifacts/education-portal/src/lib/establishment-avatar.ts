import { DEFAULT_ESTABLISHMENT_AVATAR_SRC } from '@/config/establishment-default-icon';

export type EstablishmentAvatarSource = {
  photoUrl?: string | null;
  logoUrl?: string | null;
};

function filledUrl(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

export function resolveEstablishmentAvatarSrc(source?: EstablishmentAvatarSource | null): string {
  return (
    filledUrl(source?.photoUrl) ?? filledUrl(source?.logoUrl) ?? DEFAULT_ESTABLISHMENT_AVATAR_SRC
  );
}

/** Lit photoUrl / logoUrl sur un résumé API (champs optionnels futurs). */
export function establishmentAvatarSource(establishment: unknown): EstablishmentAvatarSource {
  const row = establishment as EstablishmentAvatarSource | null | undefined;
  return {
    photoUrl: row?.photoUrl ?? null,
    logoUrl: row?.logoUrl ?? null,
  };
}
