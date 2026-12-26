import { FormEvent, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ChevronDown, FileText, Landmark, MapPin, UploadCloud } from 'lucide-react';
import { Link } from 'wouter';

import { appRoutes } from '@/content/routes';
import { KIND_MIME, REPORT_DEPOSIT_MIMES, sniffFileKind, unsafeUploadReason } from '@/lib/file-signature';
import { readFileAsBase64 } from '@/lib/media-utils';
import { invalidateDocuments, liveQueryHookOptions } from '@/lib/query-sync';
import {
  useCreateDocument,
  useGetAppDashboard,
  useListActivities,
} from '@workspace/api-client-react';

async function inspectReport(file: File): Promise<{ mime: string } | string> {
  if (file.size > 5 * 1024 * 1024) return 'Le fichier ne doit pas dépasser 5 Mo.';
  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const reason = unsafeUploadReason(header, file.name, file.type, REPORT_DEPOSIT_MIMES);
  if (reason) return reason;
  const kind = sniffFileKind(header);
  if (!kind || !REPORT_DEPOSIT_MIMES.has(KIND_MIME[kind])) {
    return 'Uniquement une image (JPG, PNG, WebP) ou un PDF.';
  }
  return { mime: KIND_MIME[kind] };
}

export function ActivityReportDeposit() {
  const queryClient = useQueryClient();
  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const { data: activitiesData } = useListActivities({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const profile = dashboardData?.profile;
  const activities = useMemo(() => {
    const all = activitiesData?.data ?? [];
    if (!profile?.establishmentId) return all;
    return all.filter((activity) => activity.establishmentId === profile.establishmentId);
  }, [activitiesData?.data, profile?.establishmentId]);

  const [activityId, setActivityId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createdTitle, setCreatedTitle] = useState<string | null>(null);

  const createDocument = useCreateDocument({
    mutation: {
      onSuccess: async (_result, variables) => {
        await invalidateDocuments(queryClient);
        setCreatedTitle(variables.data.title);
        setFile(null);
        setError(null);
      },
    },
  });

  const school = profile?.scopeLabel?.trim() || 'Établissement non renseigné';
  const dren = profile?.drenaName?.trim() || 'DREN non renseignée';
  const canSubmit = Boolean(activityId && file) && !createDocument.isPending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const activity = activities.find((item) => item.id === activityId);
    if (!activity || !file) {
      setError('Choisissez une sortie et un fichier.');
      return;
    }
    const inspected = await inspectReport(file);
    if (typeof inspected === 'string') {
      setError(inspected);
      setFile(null);
      return;
    }
    try {
      const fileContentBase64 = await readFileAsBase64(file);
      const title = `Rapport d’activité — ${activity.title}`.slice(0, 500);
      createDocument.mutate({
        data: {
          title,
          description: `Rapport d’activité de la sortie « ${activity.title} ».`,
          category: 'rapport',
          fileName: file.name,
          mimeType: inspected.mime,
          fileContentBase64,
        },
      });
    } catch {
      setError('Impossible de lire le fichier.');
    }
  }

  return (
    <form className="photo-deposit photo-deposit--simple files-v2-report-deposit" onSubmit={handleSubmit} aria-busy={createDocument.isPending}>
      <h2 className="photo-deposit-title">Déposer le rapport</h2>
      <div className="photo-context">
        <div className="photo-context-school">
          <span className="photo-context-icon" aria-hidden="true">
            <Landmark size={16} strokeWidth={1.75} />
          </span>
          <div className="photo-context-copy">
            <span className="photo-kicker">Établissement</span>
            <strong>{school}</strong>
            <span className="photo-context-pin">
              <MapPin size={12} aria-hidden="true" />
              {dren}
            </span>
          </div>
        </div>
        <span className="photo-context-split" aria-hidden="true" />
        <div className="photo-context-outing">
          <span className="photo-context-arrow" aria-hidden="true">
            <ArrowRight size={14} strokeWidth={2.25} />
          </span>
          <label className="photo-context-select" htmlFor="rapport-activity">
            <span className="photo-kicker">Sortie concernée</span>
            <span className="photo-context-value">
              <select
                id="rapport-activity"
                className="photo-activity-select"
                value={activityId}
                onChange={(event) => setActivityId(event.target.value)}
                required
                disabled={activities.length === 0 || createDocument.isPending}
              >
                <option value="">
                  {activities.length === 0 ? 'Aucune sortie enregistrée' : 'Choisir une sortie'}
                </option>
                {activities.map((activity) => (
                  <option key={activity.id} value={activity.id}>
                    {activity.title}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>

      {activities.length === 0 ? (
        <p className="media-create-warning">
          Aucune sortie enregistrée. Créez d’abord une activité.{' '}
          <Link href={appRoutes.activities}>Activités</Link>
        </p>
      ) : null}

      <label className="files-report-file files-v2-report-file">
        <span className="files-v2-upload-mark" aria-hidden="true">{file ? <FileText size={25} strokeWidth={1.6} /> : <UploadCloud size={25} strokeWidth={1.6} />}</span>
        <span className="photo-kicker">Fichier du rapport</span>
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/jpg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
          onChange={(event) => {
            const next = event.target.files?.[0] ?? null;
            setCreatedTitle(null);
            if (!next) {
              setFile(null);
              setError(null);
              return;
            }
            void inspectReport(next).then((result) => {
              if (typeof result === 'string') {
                setFile(null);
                setError(result);
                return;
              }
              setFile(next);
              setError(null);
            });
          }}
          disabled={createDocument.isPending}
        />
        <strong>{file ? file.name : 'Choisir un fichier'}</strong>
        <small>JPG, PNG, WebP ou PDF · 5 Mo max.</small>
      </label>

      {error ? (
        <p className="media-create-error" role="alert">
          {error}
        </p>
      ) : null}
      {createDocument.isError ? (
        <p className="media-create-error" role="alert">
          Impossible d’enregistrer le rapport. Réessayez.
        </p>
      ) : null}
      {createdTitle ? (
        <p className="outing-photo-success" role="status">
          Rapport enregistré : {createdTitle}
        </p>
      ) : null}

      <div className="photo-step-actions">
        <button type="submit" className="photo-submit" disabled={!canSubmit}>
          {createDocument.isPending ? 'Enregistrement…' : 'Enregistrer le rapport'}
          {createDocument.isPending ? null : <ArrowRight size={16} aria-hidden="true" />}
        </button>
      </div>
    </form>
  );
}
