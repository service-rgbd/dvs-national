/** Rubriques officielles des activités scolaires — PNIGVS. */
export const ACTIVITY_RUBRIC_SEPARATOR = ' · ';

export const ACTIVITY_RUBRICS = [
  'Nature et Science',
  'Histoire et Culture',
  'Économie et métiers',
  'Art et Créativité',
  'Sport et Loisirs',
  "Parc d'attraction et centre aéré",
  'Institutions et citoyenneté',
  'Entreprise et Industries',
] as const;

export type ActivityRubric = (typeof ACTIVITY_RUBRICS)[number];

export const ACTIVITY_RUBRIC_MIN = 1;
export const ACTIVITY_RUBRIC_MAX = ACTIVITY_RUBRICS.length;

const RUBRIC_SET = new Set<string>(ACTIVITY_RUBRICS);

export function parseActivityRubrics(type: string): string[] {
  const raw = type.trim();
  if (!raw) return [];
  if (raw.includes(ACTIVITY_RUBRIC_SEPARATOR)) {
    return raw.split(ACTIVITY_RUBRIC_SEPARATOR).map((part) => part.trim()).filter(Boolean);
  }
  return [raw];
}

export function serializeActivityRubrics(rubrics: readonly string[]): string {
  return rubrics.join(ACTIVITY_RUBRIC_SEPARATOR);
}

export function isActivityRubric(value: string): value is ActivityRubric {
  return RUBRIC_SET.has(value);
}

export function isValidActivityRubricSelection(rubrics: readonly string[]): boolean {
  if (rubrics.length < ACTIVITY_RUBRIC_MIN || rubrics.length > ACTIVITY_RUBRIC_MAX) return false;
  const unique = new Set(rubrics);
  if (unique.size !== rubrics.length) return false;
  return rubrics.every((item) => isActivityRubric(item));
}

export function activityIncludesRubric(activityType: string, rubric: string): boolean {
  const needle = rubric.trim();
  if (!needle) return false;
  const parts = parseActivityRubrics(activityType);
  if (parts.includes(needle)) return true;
  if (isActivityRubric(needle) && parts.includes(ACTIVITY_RUBRIC_SHORT[needle])) return true;
  if (primaryActivityRubric(activityType) === needle) return true;
  return parts.some((part) => {
    if (!isActivityRubric(part)) return false;
    return ACTIVITY_RUBRIC_SHORT[part] === needle;
  });
}

export const ACTIVITY_RUBRIC_SHORT: Record<ActivityRubric, string> = {
  'Nature et Science': 'Nature',
  'Histoire et Culture': 'Histoire',
  'Économie et métiers': 'Économie',
  'Art et Créativité': 'Art',
  'Sport et Loisirs': 'Sport',
  "Parc d'attraction et centre aéré": 'Loisirs',
  'Institutions et citoyenneté': 'Citoyenneté',
  'Entreprise et Industries': 'Industrie',
};

/** Pictogrammes Unicode distincts par rubrique officielle. */
export const ACTIVITY_RUBRIC_EMOJI: Record<ActivityRubric, string> = {
  'Nature et Science': '🔬',
  'Histoire et Culture': '📜',
  'Économie et métiers': '🏦',
  'Art et Créativité': '🎭',
  'Sport et Loisirs': '🏟️',
  "Parc d'attraction et centre aéré": '🎠',
  'Institutions et citoyenneté': '⚖️',
  'Entreprise et Industries': '🏗️',
};

export function primaryActivityRubric(label: string): ActivityRubric | null {
  const match = parseActivityRubrics(label).find((item) => isActivityRubric(item));
  return match ?? null;
}

export function activityRubricVisual(label: string): { emoji: string; short: string } {
  const rubric = primaryActivityRubric(label);
  if (rubric) {
    return { emoji: ACTIVITY_RUBRIC_EMOJI[rubric], short: ACTIVITY_RUBRIC_SHORT[rubric] };
  }
  return { emoji: '🏷️', short: label };
}

export const ACTIVITY_RUBRIC_HINTS: Record<ActivityRubric, string> = {
  'Nature et Science': 'Découverte du vivant, des milieux et des sciences.',
  'Histoire et Culture': 'Patrimoine, mémoire et expressions culturelles.',
  'Économie et métiers': 'Monde économique, formations et savoir-faire.',
  'Art et Créativité': 'Pratiques artistiques et création.',
  'Sport et Loisirs': 'Pratiques sportives et bien-être.',
  "Parc d'attraction et centre aéré": 'Sorties ludiques encadrées hors classe.',
  'Institutions et citoyenneté': 'Rencontres institutionnelles et civiques.',
  'Entreprise et Industries': 'Visites de sites productifs et d’entreprises.',
};

export const ACTIVITY_RUBRIC_PHOTOS: Record<ActivityRubric, { src: string; alt: string }> = {
  'Nature et Science': {
    src: '/login/vie-scolaire-classe.png',
    alt: 'Élèves en classe travaillant sur un exercice scientifique',
  },
  'Histoire et Culture': {
    src: '/home/culture-de-la-paix.jpg',
    alt: 'Journée nationale de la culture de la paix',
  },
  'Économie et métiers': {
    src: '/olympiades/olympiades-1.png',
    alt: 'Atelier de formation professionnelle — coupe et métier',
  },
  'Art et Créativité': {
    src: '/home/voyage-decouverte.jpg',
    alt: 'Élèves en visite dans un musée',
  },
  'Sport et Loisirs': {
    src: '/home/journee-sport-scolaire.jpg',
    alt: 'Journée nationale du sport scolaire au Lycée classique d’Abidjan',
  },
  "Parc d'attraction et centre aéré": {
    src: '/home/sorties-pedagogiques.jpg',
    alt: 'Élèves en tenue scolaire réunis lors d’une sortie pédagogique',
  },
  'Institutions et citoyenneté': {
    src: '/home/programme-national.jpg',
    alt: 'Rencontre d’élèves avec des autorités administratives',
  },
  'Entreprise et Industries': {
    src: '/olympiades/olympiades-2.png',
    alt: 'Visite d’atelier de production et de savoir-faire industriel',
  },
};