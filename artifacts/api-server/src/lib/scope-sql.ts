import { sql, eq, type Column, type SQL } from "drizzle-orm";

import {
  resolveScopeFilter,
  type ScopeIdentity,
} from "./scope-policy";

export type ScopeColumns = {
  establishmentId: Column;
  drenaId: Column;
  ddenaId?: Column;
  regionId?: Column;
  /** Conservé pour compatibilité d'appel ; le refus n'utilise plus de sentinelle. */
  denyColumn?: Column;
};

function denyCondition(): SQL {
  return sql`false`;
}

export function scopeCondition(scope: ScopeIdentity, columns: ScopeColumns): SQL | undefined {
  const filter = resolveScopeFilter(scope, {
    ddena: Boolean(columns.ddenaId),
    region: Boolean(columns.regionId),
  });

  switch (filter.kind) {
    case "all":
      return undefined;
    case "establishment":
      return eq(columns.establishmentId, filter.id);
    case "ddena":
      return columns.ddenaId ? eq(columns.ddenaId, filter.id) : denyCondition();
    case "drena":
      return eq(columns.drenaId, filter.id);
    case "region":
      return columns.regionId ? eq(columns.regionId, filter.id) : denyCondition();
    case "deny":
      return denyCondition();
  }
}
