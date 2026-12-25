import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  UNLINKED_SCOPE_ID,
  countInScope,
  documentVisibleToScope,
  establishmentAllowedForScope,
  registrationListScope,
  resolveScopeFilter,
  type EstablishmentGeo,
  type ScopeIdentity,
} from "./scope-policy";

const EST_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const EST_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DRENA_A = "11111111-1111-4111-8111-111111111111";
const DRENA_B = "22222222-2222-4222-8222-222222222222";
const DDENA_A = "33333333-3333-4333-8333-333333333333";
const DDENA_B = "44444444-4444-4444-8444-444444444444";
const REGION_A = "55555555-5555-4555-8555-555555555555";
const REGION_B = "66666666-6666-4666-8666-666666666666";

const schoolA: EstablishmentGeo = {
  id: EST_A,
  drenaId: DRENA_A,
  ddenaId: DDENA_A,
  regionId: REGION_A,
};
const schoolB: EstablishmentGeo = {
  id: EST_B,
  drenaId: DRENA_B,
  ddenaId: DDENA_B,
  regionId: REGION_B,
};
const schoolA2: EstablishmentGeo = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  drenaId: DRENA_A,
  ddenaId: DDENA_B,
  regionId: REGION_A,
};

const COLS = { ddena: true, region: true };
const DOC_COLS = { ddena: false, region: false };

function scope(partial: Partial<ScopeIdentity> & { roleCodes: string[] }): ScopeIdentity {
  return partial;
}

describe("périmètre — refus par défaut", () => {
  it("refuse un compte sans rôle ni rattachement", () => {
    const actor = scope({ roleCodes: [] });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "deny" });
    assert.equal(establishmentAllowedForScope(actor, schoolA), false);
    assert.equal(countInScope(actor, [schoolA, schoolB]), 0);
  });

  it("refuse un rôle territorial sans identifiant de rattachement", () => {
    const actor = scope({ roleCodes: ["drena_manager"] });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "deny" });
    assert.equal(countInScope(actor, [schoolA, schoolB]), 0);
  });

  it("refuse un identifiant vide ou uniquement composé d'espaces", () => {
    const actor = scope({ roleCodes: ["drena_manager"], drenaId: "   " });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "deny" });
  });

  it("n'accorde jamais le national à un partenaire externe sans rattachement", () => {
    const actor = scope({ roleCodes: ["external_partner"] });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "deny" });
    assert.equal(documentVisibleToScope(actor, { isPublic: false, establishmentId: EST_A, drenaId: DRENA_A }, schoolA), false);
  });
});

describe("périmètre — établissement", () => {
  it("limite un chef d'établissement à son école", () => {
    const actor = scope({
      roleCodes: ["school_head_primary"],
      establishmentId: EST_A,
      drenaId: DRENA_A,
    });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "establishment", id: EST_A });
    assert.equal(establishmentAllowedForScope(actor, schoolA), true);
    assert.equal(establishmentAllowedForScope(actor, schoolB), false);
    assert.equal(establishmentAllowedForScope(actor, schoolA2), false);
  });

  it("un chef sans rattachement ne voit aucun établissement", () => {
    const actor = scope({ roleCodes: ["school_head_secondary"] });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "deny" });
    assert.equal(establishmentAllowedForScope(actor, schoolA), false);
  });

  it("un chef ne télécharge pas le document d'une autre école de sa DRENA", () => {
    const actor = scope({
      roleCodes: ["school_head_primary"],
      establishmentId: EST_A,
      drenaId: DRENA_A,
    });
    assert.equal(
      documentVisibleToScope(
        actor,
        { isPublic: false, establishmentId: EST_B, drenaId: DRENA_A },
        schoolB,
      ),
      false,
    );
    assert.equal(
      documentVisibleToScope(
        actor,
        { isPublic: false, establishmentId: EST_A, drenaId: DRENA_A },
        schoolA,
      ),
      true,
    );
  });
});

describe("périmètre — DRENA", () => {
  it("autorise uniquement les établissements de la DRENA rattachée", () => {
    const actor = scope({ roleCodes: ["drena_manager"], drenaId: DRENA_A, regionId: REGION_A });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "drena", id: DRENA_A });
    assert.equal(establishmentAllowedForScope(actor, schoolA), true);
    assert.equal(establishmentAllowedForScope(actor, schoolA2), true);
    assert.equal(establishmentAllowedForScope(actor, schoolB), false);
  });

  it("un identifiant d'établissement étranger reste hors périmètre", () => {
    const actor = scope({ roleCodes: ["drena_manager"], drenaId: DRENA_A });
    assert.equal(establishmentAllowedForScope(actor, schoolB), false);
  });
});

describe("périmètre — DDENA", () => {
  it("filtre par DDENA et n'élargit pas vers la DRENA parente", () => {
    const actor = scope({
      roleCodes: ["education_officer"],
      ddenaId: DDENA_A,
      drenaId: DRENA_A,
    });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "ddena", id: DDENA_A });
    assert.equal(establishmentAllowedForScope(actor, schoolA), true);
    assert.equal(establishmentAllowedForScope(actor, schoolA2), false);
    assert.equal(establishmentAllowedForScope(actor, schoolB), false);
  });

  it("refuse si la table n'a pas de colonne DDENA plutôt que d'élargir", () => {
    const actor = scope({
      roleCodes: ["education_officer"],
      ddenaId: DDENA_A,
      drenaId: DRENA_A,
    });
    assert.deepEqual(resolveScopeFilter(actor, DOC_COLS), { kind: "deny" });
  });

  it("un établissement sans DDENA n'entre pas dans le périmètre DDENA", () => {
    const actor = scope({ roleCodes: ["education_officer"], ddenaId: DDENA_A });
    const unlinked: EstablishmentGeo = { ...schoolA, ddenaId: null };
    assert.equal(establishmentAllowedForScope(actor, unlinked), false);
  });
});

describe("périmètre — rôle national autorisé", () => {
  it("autorise dvs_director et dvs_staff sur tout le territoire", () => {
    for (const role of ["dvs_director", "dvs_staff"] as const) {
      const actor = scope({ roleCodes: [role] });
      assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "all" });
      assert.equal(establishmentAllowedForScope(actor, schoolA), true);
      assert.equal(establishmentAllowedForScope(actor, schoolB), true);
      assert.equal(countInScope(actor, [schoolA, schoolB, schoolA2]), 3);
    }
  });

  it("un rôle national conserve l'accès national même avec un drenaId résiduel", () => {
    const actor = scope({ roleCodes: ["dvs_staff"], drenaId: DRENA_A });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "all" });
  });
});

describe("périmètre — rôles multiples", () => {
  it("un chef d'établissement + DRENA reste borné à son école", () => {
    const actor = scope({
      roleCodes: ["school_head_primary", "drena_manager"],
      establishmentId: EST_A,
      drenaId: DRENA_A,
    });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "establishment", id: EST_A });
    assert.equal(establishmentAllowedForScope(actor, schoolA2), false);
    assert.equal(countInScope(actor, [schoolA, schoolA2, schoolB]), 1);
  });

  it("un chef d'établissement + rôle national reste borné à son école", () => {
    const actor = scope({
      roleCodes: ["dvs_staff", "school_head_secondary"],
      establishmentId: EST_A,
    });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "establishment", id: EST_A });
    assert.equal(establishmentAllowedForScope(actor, schoolB), false);
  });
});

describe("périmètre — agrégats", () => {
  const directory = [schoolA, schoolA2, schoolB];

  it("le compteur DRENA n'inclut pas l'autre DRENA", () => {
    const actor = scope({ roleCodes: ["drena_manager"], drenaId: DRENA_A });
    assert.equal(countInScope(actor, directory), 2);
  });

  it("le compteur DDENA n'inclut pas les autres DDENA de la même DRENA", () => {
    const actor = scope({ roleCodes: ["education_officer"], ddenaId: DDENA_A, drenaId: DRENA_A });
    assert.equal(countInScope(actor, directory), 1);
  });

  it("le compteur établissement vaut 1 et 0 hors périmètre", () => {
    const actor = scope({ roleCodes: ["school_head_primary"], establishmentId: EST_A });
    assert.equal(countInScope(actor, directory), 1);
    const foreign = scope({ roleCodes: ["school_head_primary"], establishmentId: EST_B });
    assert.equal(
      directory.filter((row) => establishmentAllowedForScope(actor, row) && row.id === foreign.establishmentId)
        .length,
      0,
    );
  });

  it("l'absence de périmètre produit un compteur nul", () => {
    assert.equal(countInScope(scope({ roleCodes: ["drena_manager"] }), directory), 0);
  });
});

describe("périmètre — documents publics et inscriptions", () => {
  it("un document public reste lisible hors autorisation interne", () => {
    const actor = scope({ roleCodes: [] });
    assert.equal(
      documentVisibleToScope(actor, { isPublic: true, establishmentId: EST_B, drenaId: DRENA_B }, schoolB),
      true,
    );
  });

  it("une DRENA sans rattachement ne liste aucune inscription", () => {
    assert.deepEqual(registrationListScope(scope({ roleCodes: ["drena_manager"] })), { mode: "deny" });
  });

  it("une DRENA rattachée ne voit que sa DRENA", () => {
    assert.deepEqual(registrationListScope(scope({ roleCodes: ["drena_manager"], drenaId: DRENA_A })), {
      mode: "drena",
      drenaId: DRENA_A,
    });
  });

  it("un profil DDENA ne reçoit pas la liste DRENA des inscriptions", () => {
    assert.deepEqual(
      registrationListScope(scope({ roleCodes: ["education_officer"], ddenaId: DDENA_A, drenaId: DRENA_A })),
      { mode: "deny" },
    );
  });

  it("la DVS autorisée voit toutes les inscriptions", () => {
    assert.deepEqual(registrationListScope(scope({ roleCodes: ["dvs_director"] })), { mode: "all" });
  });
});

describe("périmètre — affectation révoquée ou incomplète", () => {
  it("une affectation dont tous les identifiants sont nuls est refusée", () => {
    const actor = scope({
      roleCodes: ["drena_manager"],
      regionId: undefined,
      drenaId: undefined,
      ddenaId: undefined,
      establishmentId: undefined,
    });
    assert.deepEqual(resolveScopeFilter(actor, COLS), { kind: "deny" });
    assert.equal(establishmentAllowedForScope(actor, schoolA), false);
  });
});
