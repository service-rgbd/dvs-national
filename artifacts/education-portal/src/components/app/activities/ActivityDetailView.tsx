import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Box,
  Briefcase,
  CalendarDays,
  Eye,
  Factory,
  FerrisWheel,
  FolderOpen,
  GraduationCap,
  ImageIcon,
  Landmark,
  Leaf,
  MapPin,
  Palette,
  Play,
  Scale,
  Send,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'wouter';
import {
  getGetActivityByIdQueryKey,
  useSubmitActivity,
  type ActivitySummary,
  type AppDashboardResponse,
  type MediaPublicationSummary,
  type RequestSummary,
} from '@workspace/api-client-react';

import {
  OutingPhotoDeposit,
  type OutingPhotoDepositHandle,
} from '@/components/app/media-publications/OutingPhotoDeposit';
import {
  ACTIVITY_RUBRIC_PHOTOS,
  isActivityRubric,
  parseActivityRubrics,
  type ActivityRubric,
} from '@/config/activity-rubrics';
import { canCreateMediaPublication } from '@/config/media-publication-permissions';
import { MEDIA_STATUS_LABELS, mediaStatusBadgeClass } from '@/config/media-publication-status-filters';
import { MEDIA_ALBUM_PHASE_LABELS, canRegisterActivityOnPortal, usesLegacyRequestModule } from '@/config/simplified-outings';
import { REQUEST_STATUS_LABELS, statusBadgeClass } from '@/config/workflow-labels';
import { appRoutes, publicRoutes } from '@/content/routes';
import { invalidateActivities, invalidateDashboard } from '@/lib/query-sync';

const INCIDENT_MAX = 500;

const RUBRIC_ICONS: Record<ActivityRubric, LucideIcon> = {
  'Nature et Science': Leaf,
  'Histoire et Culture': Landmark,
  'Économie et métiers': Briefcase,
  'Art et Créativité': Palette,
  'Sport et Loisirs': Trophy,
  "Parc d'attraction et centre aéré": FerrisWheel,
  'Institutions et citoyenneté': Scale,
  'Entreprise et Industries': Factory,
};

function formatDate(value?: string | null): string {
  if (!value) return 'Non renseignée';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function rubricPhoto(type: string) {
  const match = parseActivityRubrics(type).find((item) => isActivityRubric(item));
  return match ? ACTIVITY_RUBRIC_PHOTOS[match] : undefined;
}

function rubricIcon(type: string): LucideIcon {
  const match = parseActivityRubrics(type).find((item) => isActivityRubric(item));
  return match ? RUBRIC_ICONS[match] : BookOpen;
}

function activityDrena(activity: ActivitySummary, profile?: AppDashboardResponse['profile']): string {
  const fromActivity = activity.drenaName?.trim();
  if (fromActivity) return fromActivity;
  const fromProfile = profile?.drenaName?.trim();
  if (!fromProfile || !profile) return 'Non renseigné';
  const sameSchool = Boolean(profile.establishmentId && profile.establishmentId === activity.establishmentId);
  const drenScope = profile.primaryRoleCode === 'drena_manager';
  return sameSchool || drenScope ? fromProfile : 'Non renseigné';
}

type ActivityDetailViewProps = {
  activity: ActivitySummary;
  requests: RequestSummary[];
  publications: MediaPublicationSummary[];
  profile?: AppDashboardResponse['profile'];
  canReportIncident: boolean;
  incidentDescription: string;
  incidentError?: string | null;
  onIncidentDescriptionChange: (value: string) => void;
  onIncidentSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isIncidentPending: boolean;
};

export function ActivityDetailView({
  activity,
  requests,
  publications,
  profile,
  canReportIncident,
  incidentDescription,
  incidentError,
  onIncidentDescriptionChange,
  onIncidentSubmit,
  isIncidentPending,
}: ActivityDetailViewProps) {
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submitActivity = useSubmitActivity();
  const depositRef = useRef<OutingPhotoDepositHandle>(null);
  const [depositOpen, setDepositOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const role = profile?.primaryRoleCode ?? '';
  const legacyRequests = usesLegacyRequestModule(role ? [role] : []);
  const isSchoolHead = role === 'school_head_primary' || role === 'school_head_secondary';
  const canSubmit = isSchoolHead && !activity.submittedAt;
  const canDeposit = Boolean(
    profile &&
      canCreateMediaPublication(role) &&
      canRegisterActivityOnPortal(profile.portalActivityAuthorized, [role]),
  );
  const latestRequest = requests[0];
  const incidentAlbum = publications.find((item) => item.incidentReported);
  const rubrics = parseActivityRubrics(activity.type);
  const rubricLabel = rubrics.length > 0 ? rubrics.join(' · ') : activity.type;
  const photo = rubricPhoto(activity.type);
  const RubricIcon = rubricIcon(activity.type);
  const drenLabel = activityDrena(activity, profile);
  const incidentLength = incidentDescription.length;

  async function submitToDvs() {
    setSubmitError(null);
    try {
      const updated = await submitActivity.mutateAsync(activity.id);
      queryClient.setQueryData(getGetActivityByIdQueryKey(activity.id), updated);
      await Promise.all([invalidateActivities(queryClient), invalidateDashboard(queryClient)]);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setSubmitError(
        message && message.length < 220
          ? message
          : 'Impossible de soumettre cette activité à la DVS. Réessayez.',
      );
    }
  }

  function chooseFiles() {
    setDepositOpen(true);
    document.getElementById('photos-avant')?.click();
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    setDepositOpen(true);
    if (files.length > 0) depositRef.current?.addBeforeFiles(files);
  }

  return (
    <article className="activity-fiche-page">
      <header className="activity-fiche-hero">
        <div className="activity-fiche-hero-id">
          <span className="activity-fiche-hero-mark" aria-hidden="true">
            <GraduationCap size={22} strokeWidth={1.75} />
          </span>
          <div>
            <h1>{activity.title}</h1>
            <p>
              {rubricLabel} · {activity.establishmentName}
            </p>
          </div>
        </div>
        <div className="activity-fiche-hero-actions">
          {canSubmit ? (
            <button
              type="button"
              className="activity-fiche-submit"
              disabled={submitActivity.isPending}
              onClick={() => void submitToDvs()}
            >
              <Send size={15} aria-hidden="true" />
              {submitActivity.isPending ? 'Soumission…' : 'Soumettre à la DVS'}
            </button>
          ) : activity.submittedAt ? (
            <p className="activity-fiche-submitted" role="status">
              Soumise à la DVS
            </p>
          ) : null}
          <Link href={appRoutes.activities} className="activity-fiche-back-btn">
            <ArrowLeft size={15} aria-hidden="true" />
            Activités
          </Link>
        </div>
        {submitError ? (
          <p className="activity-fiche-submit-error" role="alert">
            {submitError}
          </p>
        ) : null}
      </header>

      <div className="activity-fiche">
        <div className="activity-fiche-main">
          <header className={`activity-fiche-identity${photo ? ' has-photo' : ''}`}>
            <div className="activity-fiche-identity-copy">
              <div className="activity-fiche-rubric">
                <span className="activity-fiche-mark" aria-hidden="true">
                  <RubricIcon size={18} strokeWidth={1.75} />
                </span>
                <div>
                  <p className="activity-fiche-rubric-name">{rubricLabel}</p>
                  <p className="activity-fiche-school">{activity.establishmentName}</p>
                </div>
              </div>
              <ul className="activity-fiche-meta">
                <li>
                  <CalendarDays size={15} aria-hidden="true" />
                  {formatDate(activity.scheduledAt)}
                </li>
                <li>
                  <MapPin size={15} aria-hidden="true" />
                  {activity.location?.trim() || 'Lieu non renseigné'}
                </li>
                <li>
                  <span className="activity-fiche-chip">{drenLabel}</span>
                </li>
              </ul>
            </div>
            {photo ? <img className="activity-fiche-photo" src={photo.src} alt={photo.alt} /> : null}
          </header>

          <section className="activity-fiche-copy" aria-labelledby="activity-copy-heading">
            <h2 id="activity-copy-heading">
              <span className="activity-fiche-mark" aria-hidden="true">
                <Box size={16} strokeWidth={1.75} />
              </span>
              Objet
            </h2>
            <p>{activity.description?.trim() || 'Aucune description complémentaire.'}</p>
          </section>

          <section className="activity-fiche-albums" aria-labelledby="activity-photos-heading">
            <header className="activity-fiche-section-head">
              <h2 id="activity-photos-heading">
                <span className="activity-fiche-mark" aria-hidden="true">
                  <Play size={14} strokeWidth={1.75} />
                </span>
                Photos et vidéos
              </h2>
              <p>
                <Eye size={14} aria-hidden="true" />
                Visible au public après publication DVS
              </p>
            </header>

            {publications.length > 0 ? (
              <ul className="activity-fiche-album-list">
                {publications.map((album) => {
                  const accepted = album.status === 'approved' || album.status === 'published';
                  return (
                    <li key={album.id}>
                      <article className="activity-fiche-album">
                        <div className="activity-fiche-album-cover">
                          {album.coverDownloadUrl && album.coverMediaType === 'photo' ? (
                            <img src={album.coverDownloadUrl} alt="" />
                          ) : (
                            <ImageIcon size={18} aria-hidden="true" />
                          )}
                        </div>
                        <div className="activity-fiche-album-copy">
                          <span className={mediaStatusBadgeClass(album.status)}>
                            {MEDIA_STATUS_LABELS[album.status]}
                          </span>
                          <strong>{album.title}</strong>
                          <p>
                            {MEDIA_ALBUM_PHASE_LABELS[album.albumPhase === 'before' ? 'before' : 'after']}
                            {' · '}
                            {album.fileCount} fichier{album.fileCount > 1 ? 's' : ''}
                            {album.incidentReported ? ' · Incident' : ''}
                          </p>
                          <div className="activity-fiche-album-actions">
                            <Link href={appRoutes.mediaPublicationDetail(album.id)}>
                              {accepted ? 'Voir les photos' : 'Voir le dépôt'}
                              <ArrowRight size={13} aria-hidden="true" />
                            </Link>
                            {album.status === 'published' ? (
                              <Link href={publicRoutes.galerieSortieDetail(album.id)}>Galerie publique</Link>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            ) : null}

            {canDeposit ? (
              <div className={`activity-fiche-deposit${depositOpen ? ' is-open' : ''}`}>
                <OutingPhotoDeposit ref={depositRef} initialActivityId={activity.id} hideIntro />
                {depositOpen ? null : (
                  <div
                    className={`activity-fiche-drop${dragging ? ' is-dragging' : ''}`}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                  >
                    <span className="activity-fiche-drop-art" aria-hidden="true">
                      <span className="activity-fiche-drop-card">
                        <ImageIcon size={26} strokeWidth={1.6} />
                      </span>
                      <span className="activity-fiche-drop-plus">+</span>
                    </span>
                    <strong>Ajouter des photos pour cette sortie</strong>
                    <span>Glisser-déposer vos fichiers ou parcourir</span>
                    <button type="button" className="activity-fiche-pick" onClick={chooseFiles}>
                      <FolderOpen size={15} aria-hidden="true" />
                      Choisir des fichiers
                    </button>
                    <p>Formats acceptés : JPG, PNG, WEBP · Taille max : 10 Mo</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="activity-fiche-rule">
                {canCreateMediaPublication(role)
                  ? 'Le dépôt des photos attend le feu vert de la DVS.'
                  : 'Le dépôt des photos est réservé au directeur de l’établissement.'}
              </p>
            )}
          </section>
        </div>

        <aside className="activity-fiche-rail">
          <section className="activity-fiche-incident" aria-labelledby="activity-incident-heading">
            <h2 id="activity-incident-heading">
              <span className="activity-fiche-mark activity-fiche-mark--alert" aria-hidden="true">
                <AlertTriangle size={16} strokeWidth={1.75} />
              </span>
              Incident
            </h2>
            {incidentAlbum?.incidentReported ? (
              <div className="activity-fiche-incident-reported" role="status">
                <p>
                  Signalé
                  {incidentAlbum.incidentReportedAt
                    ? ` le ${formatDateTime(incidentAlbum.incidentReportedAt)}`
                    : ''}
                  .
                </p>
                {incidentAlbum.incidentDescription ? (
                  <blockquote>{incidentAlbum.incidentDescription}</blockquote>
                ) : null}
              </div>
            ) : canReportIncident ? (
              <form className="activity-fiche-incident-form" onSubmit={onIncidentSubmit}>
                <p>Décrivez l’incident pour la DREN et la DVS. Aucun dossier photo n’est requis.</p>
                <label htmlFor="activity-incident-description">Description</label>
                <div className="activity-fiche-field">
                  <textarea
                    id="activity-incident-description"
                    value={incidentDescription}
                    onChange={(event) => onIncidentDescriptionChange(event.target.value.slice(0, INCIDENT_MAX))}
                    rows={5}
                    minLength={10}
                    maxLength={INCIDENT_MAX}
                    required
                    placeholder="Nature, mesures prises, personnes concernées..."
                  />
                  <span className="activity-fiche-count">
                    {incidentLength} / {INCIDENT_MAX}
                  </span>
                </div>
                {incidentError ? <p className="activity-fiche-incident-error">{incidentError}</p> : null}
                <button type="submit" disabled={isIncidentPending}>
                  <Send size={15} aria-hidden="true" />
                  {isIncidentPending ? 'Envoi…' : 'Signaler l’incident'}
                </button>
              </form>
            ) : (
              <p className="activity-fiche-rule">
                Le signalement d’incident est réservé au directeur de l’établissement.
              </p>
            )}
          </section>

          {legacyRequests && latestRequest ? (
            <section className="activity-fiche-auth" aria-labelledby="activity-request-heading">
              <h2 id="activity-request-heading">Archive dossier</h2>
              <Link href={appRoutes.requestDetail(latestRequest.id)} className="activity-fiche-auth-card">
                <span className={statusBadgeClass(latestRequest.status)}>
                  {REQUEST_STATUS_LABELS[latestRequest.status] ?? latestRequest.status}
                </span>
                <strong>Dossier historique</strong>
                <span className="activity-fiche-link">
                  Ouvrir
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </article>
  );
}
