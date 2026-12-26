import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { canEditOwnEstablishmentFiche, resolveAssignments, resolveScopeFilter } from "./scope-policy";

const EST_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const EST_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DRENA_A = "11111111-1111-4111-8111-111111111111";
const DRENA_B = "22222222-2222-4222-8222-222222222222";
const REGION_A = "55555555-5555-4555-8555-555555555555";
const REGION_B = "66666666-6666-4666-8666-666666666666";

describe("résolution d'affectations", () => {
  it("refuse un compte suspendu même avec un rôle national", () => {
    const resolved = resolveAssignments([{ roleCode: "dvs_director" }], "inactive");
    assert.equal(resolved.scopeDecision, "deny");
  });

  it("n'accorde le national que pour un rôle national explicite, sans autre rattachement", () => {
    const resolved = resolveAssignments([{ roleCode: "dvs_staff" }], "active");
    assert.equal(resolved.scopeDecision, "allow");
    assert.equal(resolved.drenaId, undefined);
  });

  it("refuse un rôle national combiné à un rôle DRENA, faute de règle validée", () => {
    const resolved = resolveAssignments(
      [
        { roleCode: "dvs_staff" },
        { roleCode: "drena_manager", drenaId: DRENA_A, drenaExists: true, drenaRegionId: REGION_A },
      ],
      "active",
    );
    assert.equal(resolved.scopeDecision, "ambiguous");
  });

  it("borne un chef + rôle national à son établissement", () => {
    const resolved = resolveAssignments(
      [
        { roleCode: "dvs_staff" },
        {
          roleCode: "school_head_primary",
          establishmentId: EST_A,
          establishmentExists: true,
          establishmentDrenaId: DRENA_A,
          establishmentRegionId: REGION_A,
        },
      ],
      "active",
    );
    assert.equal(resolved.scopeDecision, "allow");
    assert.equal(resolved.establishmentId, EST_A);
    assert.deepEqual(
      resolveScopeFilter(
        {
          roleCodes: ["dvs_staff", "school_head_primary"],
          establishmentId: resolved.establishmentId,
          scopeDecision: resolved.scopeDecision,
        },
        { ddena: true, region: true },
      ),
      { kind: "establishment", id: EST_A },
    );
  });

  it("refuse deux DRENA distinctes sans fusionner les champs", () => {
    const resolved = resolveAssignments(
      [
        { roleCode: "drena_manager", drenaId: DRENA_A, drenaExists: true, regionId: REGION_A, drenaRegionId: REGION_A },
        { roleCode: "drena_manager", drenaId: DRENA_B, drenaExists: true, regionId: REGION_B, drenaRegionId: REGION_B },
      ],
      "active",
    );
    assert.equal(resolved.scopeDecision, "ambiguous");
    assert.equal(resolved.drenaId, undefined);
  });

  it("refuse deux établissements pour un même chef", () => {
    const resolved = resolveAssignments(
      [
        { roleCode: "school_head_primary", establishmentId: EST_A, establishmentExists: true },
        { roleCode: "school_head_secondary", establishmentId: EST_B, establishmentExists: true },
      ],
      "active",
    );
    assert.equal(resolved.scopeDecision, "ambiguous");
  });

  it("refuse une référence DRENA orpheline", () => {
    const resolved = resolveAssignments(
      [{ roleCode: "drena_manager", drenaId: DRENA_A, drenaExists: false }],
      "active",
    );
    assert.equal(resolved.scopeDecision, "deny");
  });

  it("refuse une incohérence établissement / DRENA", () => {
    const resolved = resolveAssignments(
      [
        {
          roleCode: "drena_manager",
          drenaId: DRENA_A,
          drenaExists: true,
          establishmentId: EST_A,
          establishmentExists: true,
          establishmentDrenaId: DRENA_B,
        },
      ],
      "active",
    );
    assert.equal(resolved.scopeDecision, "deny");
  });

  it("refuse une affectation territoriale sans identifiant", () => {
    const resolved = resolveAssignments([{ roleCode: "drena_manager" }], "active");
    assert.equal(resolved.scopeDecision, "deny");
  });
});

describe("écriture de la fiche établissement", () => {
  const own = { roleCodes: ["school_head_primary"], establishmentId: EST_A, scopeDecision: "allow" as const, accountStatus: "active" };
  it("autorise uniquement le propre établissement du chef actif", () => {
    assert.equal(canEditOwnEstablishmentFiche(own, EST_A), true);
    assert.equal(canEditOwnEstablishmentFiche({...own, roleCodes:["school_head_secondary"]}, EST_A), true);
    assert.equal(canEditOwnEstablishmentFiche(own, EST_B), false);
  });
  it("refuse les comptes sans périmètre ou avec périmètre ambigu", () => {
    assert.equal(canEditOwnEstablishmentFiche({...own, establishmentId:undefined}, EST_A), false);
    assert.equal(canEditOwnEstablishmentFiche({...own, scopeDecision:"ambiguous"}, EST_A), false);
    assert.equal(canEditOwnEstablishmentFiche({...own, scopeDecision:"deny"}, EST_A), false);
    assert.equal(canEditOwnEstablishmentFiche({...own, scopeDecision:undefined}, EST_A), false);
  });
  it("refuse les comptes suspendus et profils non-chefs", () => {
    assert.equal(canEditOwnEstablishmentFiche({...own, accountStatus:"inactive"}, EST_A), false);
    assert.equal(canEditOwnEstablishmentFiche({...own, roleCodes:["dvs_staff"]}, EST_A), false);
    assert.equal(canEditOwnEstablishmentFiche({...own, roleCodes:["drena_manager"]}, EST_A), false);
  });
});
