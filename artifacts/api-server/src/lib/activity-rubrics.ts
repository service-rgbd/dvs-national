export const ACTIVITY_RUBRIC_SEPARATOR = " · ";

export const ACTIVITY_RUBRICS = [
  "Nature et Science",
  "Histoire et Culture",
  "Économie et métiers",
  "Art et Créativité",
  "Sport et Loisirs",
  "Parc d'attraction et centre aéré",
  "Institutions et citoyenneté",
  "Entreprise et Industries",
] as const;

const RUBRIC_SET = new Set<string>(ACTIVITY_RUBRICS);

export const ACTIVITY_RUBRIC_MIN = 2;
export const ACTIVITY_RUBRIC_MAX = 3;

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

function isActivityRubric(value: string): boolean {
  return RUBRIC_SET.has(value);
}

export function normalizeActivityType(input: {
  type?: string;
  rubrics?: string[];
}): string {
  if (input.rubrics?.length) {
    if (input.rubrics.length < ACTIVITY_RUBRIC_MIN || input.rubrics.length > ACTIVITY_RUBRIC_MAX) {
      throw new Error(`Sélectionnez entre ${ACTIVITY_RUBRIC_MIN} et ${ACTIVITY_RUBRIC_MAX} rubriques.`);
    }
  const unique = new Set(input.rubrics);
    if (unique.size !== input.rubrics.length) {
      throw new Error("Chaque rubrique ne peut être choisie qu'une seule fois.");
    }
    if (!input.rubrics.every((item) => isActivityRubric(item))) {
      throw new Error("Une ou plusieurs rubriques sont invalides.");
    }
    return serializeActivityRubrics(input.rubrics);
  }

  const parsed = parseActivityRubrics(input.type ?? "");
  if (parsed.length < ACTIVITY_RUBRIC_MIN || parsed.length > ACTIVITY_RUBRIC_MAX) {
    throw new Error(`Sélectionnez entre ${ACTIVITY_RUBRIC_MIN} et ${ACTIVITY_RUBRIC_MAX} rubriques.`);
  }
  if (!parsed.every((item) => isActivityRubric(item))) {
    throw new Error("Une ou plusieurs rubriques sont invalides.");
  }
  return serializeActivityRubrics(parsed);
}