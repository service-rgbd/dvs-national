import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { eq } from "drizzle-orm";
import { PgDialect, pgTable, uuid } from "drizzle-orm/pg-core";

import { UNLINKED_SCOPE_ID, type ScopeIdentity } from "../lib/scope-policy";
import { scopeCondition, type ScopeColumns } from "../lib/scope-sql";

const dialect = new PgDialect();

const schools = pgTable("establishments", {
  id: uuid("id").primaryKey(),
  drenaId: uuid("drena_id").notNull(),
  ddenaId: uuid("ddena_id"),
  regionId: uuid("region_id").notNull(),
});

const docs = pgTable("documents", {
  id: uuid("id").primaryKey(),
  establishmentId: uuid("establishment_id"),
  drenaId: uuid("drena_id"),
});

const establishmentColumns = {
  establishmentId: schools.id,
  drenaId: schools.drenaId,
  ddenaId: schools.ddenaId,
  regionId: schools.regionId,
  denyColumn: schools.id,
} satisfies ScopeColumns;

const documentColumns = {
  establishmentId: docs.establishmentId,
  drenaId: docs.drenaId,
  denyColumn: docs.id,
} satisfies ScopeColumns;

function sqlOf(condition: ReturnType<typeof scopeCondition>): { sql: string; params: unknown[] } {
  if (!condition) return { sql: "", params: [] };
  const query = dialect.sqlToQuery(condition);
  return { sql: query.sql, params: query.params };
}

function profile(partial: Partial<ScopeIdentity> & { roleCodes: string[] }): ScopeIdentity {
  return partial;
}

describe("scopeCondition SQL — deny by default", () => {
  it("sans denyColumn explicite, un profil vide est quand même refusé", () => {
    const condition = scopeCondition(profile({ roleCodes: ["drena_manager"] }), {
      establishmentId: schools.id,
      drenaId: schools.drenaId,
      ddenaId: schools.ddenaId,
      regionId: schools.regionId,
    });
    const rendered = sqlOf(condition);
    assert.equal(condition === undefined, false);
    assert.match(rendered.sql, /false/i);
    assert.equal(rendered.params.includes(UNLINKED_SCOPE_ID), false);
  });

  it("un rôle national autorisé ne pose aucun filtre", () => {
    const condition = scopeCondition(profile({ roleCodes: ["dvs_director"] }), establishmentColumns);
    assert.equal(condition, undefined);
  });

  it("un chef d'établissement est borné à son identifiant", () => {
    const establishmentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const rendered = sqlOf(
      scopeCondition(
        profile({
          roleCodes: ["school_head_primary"],
          establishmentId,
          drenaId: "11111111-1111-4111-8111-111111111111",
        }),
        establishmentColumns,
      ),
    );
    assert.equal(rendered.params.includes(establishmentId), true);
    assert.equal(rendered.params.includes("11111111-1111-4111-8111-111111111111"), false);
  });

  it("une DDENA utilise ddena_id et non drena_id", () => {
    const ddenaId = "33333333-3333-4333-8333-333333333333";
    const drenaId = "11111111-1111-4111-8111-111111111111";
    const rendered = sqlOf(
      scopeCondition(profile({ roleCodes: ["education_officer"], ddenaId, drenaId }), establishmentColumns),
    );
    assert.equal(rendered.params.includes(ddenaId), true);
    assert.equal(rendered.params.includes(drenaId), false);
    assert.match(rendered.sql, /ddena_id/);
  });

  it("sur documents sans colonne DDENA, un profil DDENA est refusé", () => {
    const rendered = sqlOf(
      scopeCondition(
        profile({
          roleCodes: ["education_officer"],
          ddenaId: "33333333-3333-4333-8333-333333333333",
          drenaId: "11111111-1111-4111-8111-111111111111",
        }),
        documentColumns,
      ),
    );
    assert.match(rendered.sql, /false/i);
    assert.equal(rendered.params.includes(UNLINKED_SCOPE_ID), false);
    assert.equal(rendered.params.includes("11111111-1111-4111-8111-111111111111"), false);
  });

  it("le refus SQL n'est pas un filtre vide", () => {
    const condition = scopeCondition(profile({ roleCodes: [] }), establishmentColumns);
    assert.notEqual(condition, undefined);
    assert.notEqual(sqlOf(condition).sql, sqlOf(eq(schools.id, schools.id)).sql);
  });
});
