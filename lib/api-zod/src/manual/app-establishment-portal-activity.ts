import * as zod from "zod";

export const PatchAppEstablishmentPortalActivityParams = zod.object({
  id: zod.string().uuid(),
});

export const PatchAppEstablishmentPortalActivityBody = zod.object({
  authorized: zod.boolean(),
});
