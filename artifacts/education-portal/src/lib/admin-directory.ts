export type AdminDirectoryMember = {
  id: string;
  email: string;
  fullName: string;
  status: string;
  roleCode: string;
  roleLabel: string;
  drenaId: string | null;
  drenaName: string | null;
  regionName: string | null;
  canReviewSchoolRegistrations: boolean;
};

export type AdminDirectoryDren = {
  id: string;
  name: string;
  regionName: string;
};

export type AdminDirectory = {
  canSeeAll: boolean;
  members: AdminDirectoryMember[];
  drena: AdminDirectoryDren[];
};

export async function fetchAdminDirectory(): Promise<AdminDirectory> {
  const response = await fetch('/api/app/admin/directory', { credentials: 'include' });
  if (!response.ok) {
    throw new Error('Annuaire administration indisponible.');
  }
  return (await response.json()) as AdminDirectory;
}

export function membersByRole(members: AdminDirectoryMember[], roleCode: string) {
  return members.filter((member) => member.roleCode === roleCode);
}

export function membersForDren(members: AdminDirectoryMember[], drenaId: string) {
  return members.filter((member) => member.roleCode === 'drena_manager' && member.drenaId === drenaId);
}

export function groupDrenaByRegion(items: AdminDirectoryDren[]) {
  const map = new Map<string, AdminDirectoryDren[]>();
  for (const item of items) {
    const list = map.get(item.regionName) ?? [];
    list.push(item);
    map.set(item.regionName, list);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'fr'));
}
