export type AdminDecision = {
  id: string;
  kind: 'sortie' | 'photo';
  action: 'approved' | 'published';
  at: string;
  title: string;
  establishmentName: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  resourceId: string;
};

export type AdminDecisionsResponse = {
  decisions: AdminDecision[];
};

export async function fetchAdminDecisions(): Promise<AdminDecisionsResponse> {
  const response = await fetch('/api/app/admin/decisions', { credentials: 'include' });
  if (!response.ok) {
    throw new Error('Décisions administration indisponibles.');
  }
  return (await response.json()) as AdminDecisionsResponse;
}
