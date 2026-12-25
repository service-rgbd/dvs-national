import {
  FormEvent,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';

import {
  MediaPublicationCreateForm,
  acceptFiles,
  type MediaFileDraft,
  type PhotoDepositStep,
} from '@/components/app/media-publications/MediaPublicationCreateForm';
import { canCreateMediaPublication } from '@/config/media-publication-permissions';
import { canRegisterActivityOnPortal } from '@/config/simplified-outings';
import { appRoutes } from '@/content/routes';
import { invalidateMediaPublications, liveQueryHookOptions } from '@/lib/query-sync';
import {
  getVideoDurationSeconds,
  MAX_VIDEO_DURATION_SECONDS,
  normalizeMediaMimeType,
  readFileAsBase64,
} from '@/lib/media-utils';
import {
  useCreateMediaPublication,
  useGetAppDashboard,
  useListActivities,
  useTransitionMediaPublication,
  type ActivitySummary,
} from '@workspace/api-client-react';

type OutingPhotoDepositProps = {
  initialActivityId?: string;
  hideIntro?: boolean;
  phaseMode?: 'both' | 'before' | 'after';
  /** Quand fourni, le parent affiche la confirmation (fenêtre). */
  onRecorded?: (ids: string[]) => void;
};

export type OutingPhotoDepositHandle = {
  /** Ajoute des fichiers dans « avant », avec les mêmes plafonds que le formulaire. */
  addBeforeFiles: (files: File[]) => void;
};

function readPortalAuthorized(profile: object | null | undefined): boolean | null | undefined {
  if (!profile || !('portalActivityAuthorized' in profile)) return undefined;
  const value = (profile as { portalActivityAuthorized?: boolean | null }).portalActivityAuthorized;
  return value;
}

function revokeAll(files: MediaFileDraft[]) {
  files.forEach((item) => URL.revokeObjectURL(item.previewUrl));
}

async function toPayload(files: MediaFileDraft[]) {
  return Promise.all(
    files.map(async (item) => {
      const base = {
        fileName: item.file.name,
        mimeType: normalizeMediaMimeType(item.file) || item.file.type || 'application/octet-stream',
        mediaType: item.mediaType,
        fileContentBase64: await readFileAsBase64(item.file),
        caption: item.caption.trim() || undefined,
      };
      if (item.mediaType === 'video') {
        const durationSeconds = await getVideoDurationSeconds(item.file);
        if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
          throw new Error('VIDEO_TOO_LONG');
        }
        return { ...base, durationSeconds: Math.ceil(durationSeconds) };
      }
      return base;
    }),
  );
}

function phaseTitle(activityTitle: string, phase: 'before' | 'after'): string {
  const label = phase === 'before' ? 'Photos avant' : 'Photos après';
  const full = `${label} — ${activityTitle.trim()}`;
  return full.length <= 200 ? full : full.slice(0, 200);
}

export const OutingPhotoDeposit = forwardRef(function OutingPhotoDeposit(
  { initialActivityId = '', hideIntro = false, phaseMode = 'both', onRecorded }: OutingPhotoDepositProps,
  ref: Ref<OutingPhotoDepositHandle>,
) {
  const queryClient = useQueryClient();
  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const { data: activitiesData } = useListActivities({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const profile = dashboardData?.profile;
  const canCreate = Boolean(
    profile &&
      canCreateMediaPublication(profile.primaryRoleCode) &&
      canRegisterActivityOnPortal(readPortalAuthorized(profile), [profile.primaryRoleCode]),
  );

  const activities = useMemo(() => {
    const all = activitiesData?.data ?? [];
    if (!profile?.establishmentId) return all;
    return all.filter((activity) => activity.establishmentId === profile.establishmentId);
  }, [activitiesData?.data, profile?.establishmentId]);

  const [activityId, setActivityId] = useState(initialActivityId);
  const [step, setStep] = useState<PhotoDepositStep>(
    phaseMode !== 'both' || initialActivityId ? 'photos' : 'outing',
  );
  const [beforeFiles, setBeforeFiles] = useState<MediaFileDraft[]>([]);
  const [afterFiles, setAfterFiles] = useState<MediaFileDraft[]>([]);
  const [formNonce, setFormNonce] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [recordedIds, setRecordedIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (!initialActivityId) return;
    setActivityId(initialActivityId);
    setStep('photos');
  }, [initialActivityId]);

  const createPublication = useCreateMediaPublication();
  const submitPublication = useTransitionMediaPublication();
  const drenaName = profile?.drenaName?.trim() || '';
  const establishmentName = profile?.scopeLabel?.trim() || '';
  const beforeFilesRef = useRef(beforeFiles);
  beforeFilesRef.current = beforeFiles;

  useImperativeHandle(
    ref,
    () => ({
      addBeforeFiles(files: File[]) {
        void acceptFiles(
          files,
          beforeFilesRef.current,
          setBeforeFiles,
          setSubmitError,
          undefined,
          phaseMode !== 'both',
        );
      },
    }),
    [phaseMode],
  );

  if (!canCreate) return null;

  function clearDrafts() {
    revokeAll(beforeFiles);
    revokeAll(afterFiles);
    setBeforeFiles([]);
    setAfterFiles([]);
  }

  async function sendPhase(activity: ActivitySummary, phase: 'before' | 'after', files: MediaFileDraft[]) {
    const payloadFiles = await toPayload(files);
    return createPublication.mutateAsync({
      data: {
        activityId: activity.id,
        albumPhase: phase,
        title: phaseTitle(activity.title, phase),
        files: payloadFiles,
      },
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    setSubmitError(null);
    const activity = activities.find((item) => item.id === activityId);
    const sendBefore = phaseMode !== 'after' && beforeFiles.length > 0;
    const sendAfter = phaseMode !== 'before' && afterFiles.length > 0;
    if (!activity || (!sendBefore && !sendAfter)) return;

    pendingRef.current = true;
    setPending(true);
    const ids: string[] = [];
    try {
      if (sendBefore) {
        const created = await sendPhase(activity, 'before', beforeFiles);
        await submitPublication.mutateAsync({ id: created.id, data: { action: 'submit' } });
        ids.push(created.id);
      }
      if (sendAfter) {
        const created = await sendPhase(activity, 'after', afterFiles);
        await submitPublication.mutateAsync({ id: created.id, data: { action: 'submit' } });
        ids.push(created.id);
      }
      await invalidateMediaPublications(queryClient);
      clearDrafts();
      setFormNonce((value) => value + 1);
      if (!initialActivityId && phaseMode === 'both') setStep('outing');
      if (onRecorded) {
        onRecorded(ids);
      } else {
        setRecordedIds(ids);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
            ? error.message
            : '';
      if (ids.length > 0) {
        revokeAll(beforeFiles);
        setBeforeFiles([]);
        await invalidateMediaPublications(queryClient);
      }
      if (message === 'VIDEO_TOO_LONG') {
        setSubmitError('Chaque vidéo ne doit pas dépasser 3 minutes.');
      } else if (message.includes('trop volumineux') || message.includes('entity too large')) {
        setSubmitError('Les fichiers sont trop lourds. Envoyez moins de photos, 10 Mo max chacune.');
      } else if (ids.length > 0) {
        setSubmitError('Les photos avant sont enregistrées. Réessayez pour les photos après.');
      } else if (message && message.length < 180) {
        setSubmitError(message);
      } else {
        setSubmitError('Impossible d’enregistrer. Vérifiez la sortie et les fichiers.');
      }
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <section
      className={`outing-photo-deposit${hideIntro ? ' is-embedded' : ''}`}
      id="photos-sortie"
      aria-labelledby="photos-sortie-heading"
    >
      <h2 id="photos-sortie-heading" className="photo-deposit-title">
        {phaseMode === 'before' ? 'Photos avant' : phaseMode === 'after' ? 'Photos après' : 'Photos avant et après'}
      </h2>

      {recordedIds.length > 0 ? (
        <p className="outing-photo-success" role="status">
          Photos soumises par le directeur
          {drenaName ? ` pour ${drenaName}` : ''}.{' '}
          <Link href={appRoutes.mediaPublicationDetail(recordedIds[0])}>Ouvrir le dossier</Link>
        </p>
      ) : null}

      {activities.length === 0 ? (
        <p className="media-create-warning">
          Aucune sortie enregistrée. Créez d’abord une activité.{' '}
          <Link href={appRoutes.activities}>Activités</Link>
        </p>
      ) : (
        <MediaPublicationCreateForm
          activities={activities}
          activityId={activityId}
          drenaName={drenaName}
          establishmentName={establishmentName}
          beforeFiles={beforeFiles}
          afterFiles={afterFiles}
          isPending={pending}
          resetNonce={formNonce}
          step={step}
          phaseMode={phaseMode}
          onActivityChange={setActivityId}
          onBeforeFilesChange={setBeforeFiles}
          onAfterFilesChange={setAfterFiles}
          onContinue={() => {
            if (activityId) setStep('photos');
          }}
          onBack={() => setStep('outing')}
          onSubmit={handleSubmit}
        />
      )}

      {submitError ? (
        <p className="media-create-error" role="alert">
          {submitError}
        </p>
      ) : null}
    </section>
  );
},
);
