import * as zod from "zod";

/** Valeurs d'ordre d'enseignement déjà utilisées par l'annuaire. */
export const OFFICIAL_TEACHING_ORDERS = [
  "LAIC",
  "CATHOLIQUE",
  "ISLAMIQUE",
  "METHODISTE",
  "AUTRE_CONFESSION",
] as const;

function blankToNull(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function optionalBlank(value: unknown): unknown {
  if (value === undefined) return undefined;
  return blankToNull(value);
}

export const PatchAppEstablishmentFicheParams = zod.object({
  id: zod.string().uuid(),
});

export const PatchAppEstablishmentFicheBody = zod
  .object({
    password: zod
      .string()
      .min(1, "Le mot de passe est obligatoire.")
      .max(200, "Mot de passe trop long."),
    name: zod.preprocess(
      (value) => (typeof value === "string" ? value.trim() : value),
      zod
        .string()
        .min(1, "Le nom de l'établissement est obligatoire.")
        .max(500, "Le nom dépasse 500 caractères.")
        .optional(),
    ),
    email: zod.preprocess(
      optionalBlank,
      zod
        .union([
          zod.string().max(255).email("Indiquez un courriel valide."),
          zod.null(),
        ])
        .optional(),
    ),
    contacts: zod.preprocess(
      optionalBlank,
      zod.string().max(255, "Les contacts dépassent 255 caractères.").nullable().optional(),
    ),
    teachingOrder: zod.preprocess(
      optionalBlank,
      zod.string().max(50, "L'ordre d'enseignement dépasse 50 caractères.").nullable().optional(),
    ),
    recognizedCycle: zod.preprocess(
      optionalBlank,
      zod.string().max(20, "Le cycle reconnu dépasse 20 caractères.").nullable().optional(),
    ),
  })
  .strict();

export type PatchAppEstablishmentFicheBody = zod.infer<typeof PatchAppEstablishmentFicheBody>;
