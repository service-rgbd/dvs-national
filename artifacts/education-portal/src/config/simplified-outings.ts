/** Parcours sorties simplifié — autorisation hors ligne, activité + photos avant/après. */

const LEGACY_REQUEST_ROLES = new Set(['dvs_director', 'dvs_staff']);

export function usesLegacyRequestModule(roleCodes: string[]): boolean {
  return roleCodes.some((code) => LEGACY_REQUEST_ROLES.has(code));
}

export function canManageEstablishmentPortalActivity(roleCodes: string[]): boolean {
  return usesLegacyRequestModule(roleCodes);
}

export const MEDIA_ALBUM_PHASE_LABELS: Record<'before' | 'after', string> = {
  before: 'Avant',
  after: 'Sortie',
};

export function canRegisterActivityOnPortal(
  portalActivityAuthorized: boolean | null | undefined,
  roleCodes: string[],
): boolean {
  if (usesLegacyRequestModule(roleCodes)) return true;
  return portalActivityAuthorized !== false;
}
