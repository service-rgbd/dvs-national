import { DEFAULT_ESTABLISHMENT_AVATAR_SRC } from '@/config/establishment-default-icon';

export { DEFAULT_ESTABLISHMENT_AVATAR_SRC };

/** PNG du portail agents — fond transparent (public/icons). */
export const portalIcons = {
  registeredActivity: '/icons/activites-enregistrees.png',
  establishment: '/icons/etablissement-scolaire.png',
  /** Avatar établissement sans photo de profil */
  establishmentDefaultAvatar: DEFAULT_ESTABLISHMENT_AVATAR_SRC,
  statistics: '/icons/statistiques.png',
  drenAnalysis: '/icons/analyse-dren.png',
  photosGallery: '/icons/photos-galerie.png',
  messaging: '/icons/messagerie.png',
  /** Dossier soumis — prise en charge DREN */
  dossierAInstruire: '/icons/dossier-a-instruire.png',
  /** Dossier transmis à la DVS */
  dossierTransmis: '/icons/dossier-transmis.png',
} as const;
