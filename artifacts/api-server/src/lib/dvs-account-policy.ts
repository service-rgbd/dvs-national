/** Assertions on authoritative account assignments. Never accept a role or grant from the request body. */
export type DvsAccountAssignment = {
  code: string;
  region?: string | null;
  dren?: string | null;
  dden?: string | null;
  school?: string | null;
};
export type DvsAccountAuthority = 'national' | 'director' | 'school';
export function canManageDvsAccounts(
  status: string, assignments: readonly DvsAccountAssignment[], reviewAuthorized: boolean, authority: DvsAccountAuthority,
): boolean {
  if(status!=='active'||!assignments.length||!assignments.every(row=>
    (row.code==='dvs_director'||row.code==='dvs_staff')&&!row.region&&!row.dren&&!row.dden&&!row.school))return false;
  const director=assignments.some(row=>row.code==='dvs_director');
  if(authority==='director')return director;
  if(authority==='school')return director||reviewAuthorized;
  return true;
}
export function isExclusiveStaff(assignments: readonly DvsAccountAssignment[]): boolean {
  return assignments.length===1&&assignments[0]?.code==='dvs_staff'&&!assignments[0].region&&!assignments[0].dren&&!assignments[0].dden&&!assignments[0].school;
}
export function validStaffInitialPassword(value:string):boolean {
  // Bcrypt truncates past 72 bytes; do not silently accept equivalent secrets.
  const bytes=Buffer.byteLength(value,'utf8');
  return value.length>=16&&bytes<=72&&value.trim()===value&&/[a-z]/.test(value)&&/[A-Z]/.test(value)&&/[0-9]/.test(value);
}
