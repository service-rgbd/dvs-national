import { isNationalRole, isSchoolHeadRole, type ScopeIdentity } from './scope-policy';
/** Only active, unambiguously scoped national DVS staff/director. */
export function canManageActivityPublication(scope: ScopeIdentity): boolean {
  return scope.accountStatus === 'active' && scope.scopeDecision === 'allow'
    && isNationalRole(scope.roleCodes) && !isSchoolHeadRole(scope.roleCodes);
}
