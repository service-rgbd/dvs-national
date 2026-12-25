import { useQueryClient } from '@tanstack/react-query';
import { Check, Globe } from 'lucide-react';

import { establishmentStatusLabel } from '@/components/public/EstablishmentRecord';
import { canManageEstablishmentPortalActivity } from '@/config/simplified-outings';
import { liveQueryHookOptions } from '@/lib/query-sync';
import {
  useAuthMe,
  useGetAppDashboard,
  usePatchAppEstablishmentPortalActivity,
  type EstablishmentDetail,
} from '@workspace/api-client-react';

type EstablishmentPortalActivityGateProps = {
  establishment: EstablishmentDetail;
};

const PORTAL_TEXT =
  "Après l'entretien Voyage Découverte, la DVS autorise l'établissement à enregistrer une activité et à déposer des photos. La DREN consulte ce statut, sans le valider.";

function readPortalAuthorized(
  establishment: EstablishmentDetail,
  profile?: { establishmentId?: string | null; portalActivityAuthorized?: boolean | null },
): boolean | null {
  const value = (establishment as EstablishmentDetail & { portalActivityAuthorized?: boolean | null })
    .portalActivityAuthorized;
  if (value === true || value === false) return value;
  if (
    profile?.establishmentId === establishment.id &&
    (profile.portalActivityAuthorized === true || profile.portalActivityAuthorized === false)
  ) {
    return profile.portalActivityAuthorized;
  }
  return null;
}

function portalClearanceLabel(authorized: boolean | null): string {
  if (authorized === true) return 'Feu vert';
  if (authorized === false) return 'Non autorisé';
  return 'Non renseigné';
}

function portalStatusLabel(establishmentStatus: string, accountStatus: string | undefined): string {
  if (establishmentStatus === 'pending' || accountStatus === 'pending_verification') {
    return 'En attente';
  }
  return establishmentStatusLabel(establishmentStatus);
}

export function EstablishmentPortalActivityGate({ establishment }: EstablishmentPortalActivityGateProps) {
  const queryClient = useQueryClient();
  const { data: dashboard } = useGetAppDashboard(liveQueryHookOptions());
  const { data: auth } = useAuthMe();
  const role = dashboard?.profile.primaryRoleCode ?? '';
  const canManage = canManageEstablishmentPortalActivity(role ? [role] : []);
  const authorized = readPortalAuthorized(establishment, dashboard?.profile);
  const clearance = portalClearanceLabel(authorized);
  const statusLabel = portalStatusLabel(establishment.status, auth?.user.status);
  const waiting = statusLabel === 'En attente';

  const patch = usePatchAppEstablishmentPortalActivity({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: ['/api/app/establishments'] });
        await queryClient.invalidateQueries({ queryKey: ['/api/app/dashboard'] });
      },
    },
  });

  return (
    <section className="est-app-portal" aria-labelledby="est-portal-activity-heading">
      <div className="est-app-portal-head">
        <span className="est-app-portal-icon" aria-hidden="true">
          <Globe size={18} strokeWidth={2.1} />
        </span>
        <h2 id="est-portal-activity-heading">Portail</h2>
        <span className={`est-app-clearance${authorized === true ? ' is-go' : authorized === false ? ' is-stop' : ''}`}>
          {authorized === true ? <Check size={14} strokeWidth={2.6} aria-hidden="true" /> : null}
          {clearance}
        </span>
      </div>
      <p>{PORTAL_TEXT}</p>
      <p className="est-app-portal-status">
        Statut :{' '}
        <strong className={waiting ? 'is-wait' : undefined}>{statusLabel}</strong>
      </p>
      {canManage && authorized !== null ? (
        <div className="est-app-portal-actions">
          <button
            type="button"
            className="est-app-manage"
            disabled={patch.isPending}
            onClick={() =>
              patch.mutate({
                id: establishment.id,
                data: { authorized: !authorized },
              })
            }
          >
            {patch.isPending
              ? 'Enregistrement…'
              : authorized
                ? 'Retirer le feu vert'
                : 'Autoriser sur le portail'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
