import assert from "node:assert/strict";
import { describe,it } from "node:test";
import { canManageDvsAccounts,isExclusiveStaff,validStaffInitialPassword } from "./dvs-account-policy";
describe("Gestion des comptes DVS",()=>{
  const director=[{code:"dvs_director"}],staff=[{code:"dvs_staff"}];
  it("réserve le staff au directeur actif national",()=>{
    assert.equal(canManageDvsAccounts("active",director,false,"director"),true);
    assert.equal(canManageDvsAccounts("active",staff,true,"director"),false);
    assert.equal(canManageDvsAccounts("inactive",director,true,"director"),false);
    assert.equal(canManageDvsAccounts("active",[{code:"dvs_director",dren:"fixture"}],true,"director"),false);
    assert.equal(canManageDvsAccounts("active",[{code:"dvs_director"},{code:"school_head_primary"}],true,"director"),false);
  });
  it("bloque la création manuelle école sans le droit individuel",()=>{
    assert.equal(canManageDvsAccounts("active",staff,false,"school"),false);
    assert.equal(canManageDvsAccounts("active",staff,true,"school"),true);
    assert.equal(canManageDvsAccounts("active",director,false,"school"),true);
    assert.equal(canManageDvsAccounts("active",[{code:"drena_manager"}],true,"school"),false);
  });
  it("rejette une cible avec des rôles multiples, géographiques ou privilégiés",()=>{
    assert.equal(isExclusiveStaff(staff),true);
    assert.equal(isExclusiveStaff(director),false);
    assert.equal(isExclusiveStaff([...staff,...director]),false);
    assert.equal(isExclusiveStaff([{code:"dvs_staff",school:"fixture"}]),false);
    assert.equal(isExclusiveStaff([]),false);
  });
  it("valide un secret fort sans troncature bcrypt",()=>{
    assert.equal(validStaffInitialPassword("RecetteUniquementA123!"),true);
    assert.equal(validStaffInitialPassword("shortA1!"),false);
    assert.equal(validStaffInitialPassword("A"+"é".repeat(40)+"9"),false);
    assert.equal(validStaffInitialPassword(" RecetteUniquementA123!"),false);
  });
});
