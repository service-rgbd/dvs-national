import { useRef, useState, type DragEvent, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock3,
  Building2,
  CheckCircle2,
  Camera,
  School,
  Archive,
  Briefcase,
  CalendarDays,
  Eye,
  Factory,
  FerrisWheel,
  FolderOpen,
  ImageIcon,
  Landmark,
  Leaf,
  MapPin,
  Palette,
  Scale,
  Send,
  Trophy,
  Video,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { OperationalArchiveButton } from '@/components/app/admin/OperationalArchiveManager';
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
  ACTIVITY_RUBRIC_EMOJI,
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
import '@/styles/activity-detail.css';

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
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Non renseignée';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateTime(value?: string | null): string {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Non renseignée';
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function rubricIcon(type: string): LucideIcon {
  const match = parseActivityRubrics(type).find((item) => isActivityRubric(item));
  return match ? RUBRIC_ICONS[match] : BookOpen;
}

function AlbumCover({ album }: { album: MediaPublicationSummary }) {
  const [failed, setFailed] = useState(false);
  const downloadPath = album.coverDownloadUrl;
  // Conserve l’URL signée/publique si absolue ; les fichiers privés restent
  // servis par l’API configurée, qui vérifie les droits de la session.
  const apiOrigin = import.meta.env.VITE_API_ORIGIN?.trim().replace(/\/+$/, '') ?? '';
  const url = downloadPath?.startsWith('/api/media-publications/files/')
    ? `${apiOrigin}${downloadPath}`
    : downloadPath;
  return (
    <div className="activity-fiche-album-cover">
      {url && !failed && album.coverMediaType === 'photo' ? (
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : album.coverMediaType === 'video' ? (
        <Video size={21} aria-hidden="true" />
      ) : (
        <ImageIcon size={21} aria-hidden="true" />
      )}
    </div>
  );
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
  publicationPanel?: ReactNode;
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
  publicationPanel,
}: ActivityDetailViewProps) {
  const queryClient = useQueryClient();
  const [,navigate] = useLocation();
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
  const primaryRubric = rubrics.find(isActivityRubric);
  const rubricEmoji = primaryRubric ? ACTIVITY_RUBRIC_EMOJI[primaryRubric] : null;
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
    <article className="activity-fiche-page activity-fiche-page--v2">
      <header className="activity-fiche-hero">
        <div className="activity-fiche-hero-id">
          <span className="activity-fiche-hero-mark" aria-hidden="true">
            {rubricEmoji ?? <RubricIcon size={27} strokeWidth={1.75} />}
          </span>
          <div className="activity-fiche-hero-copy">
            <p className="activity-fiche-eyebrow">Fiche de sortie scolaire</p>
            <h1>{activity.title}</h1>
            <p className="activity-fiche-hero-school"><School size={16} aria-hidden="true" />{activity.establishmentName}</p>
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
              <CheckCircle2 size={16} aria-hidden="true" /> Soumise à la DVS
            </p>
          ) : <span className="activity-fiche-unsubmitted"><Clock3 size={16} aria-hidden="true" /> Non soumise</span>}
          {role === 'dvs_director' && <OperationalArchiveButton scope={{kind:'activity',activityId:activity.id}} onArchived={()=>navigate(appRoutes.activities)} />}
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
          <section className="activity-fiche-identity" aria-labelledby="activity-identity-heading">
            <h2 id="activity-identity-heading" className="activity-fiche-info-heading">
              <ClipboardList size={20} aria-hidden="true" /> Informations générales
            </h2>
            <dl className="activity-fiche-facts">
              <div><dt><CalendarDays size={20} aria-hidden="true" />Date prévue</dt><dd>{formatDate(activity.scheduledAt)}</dd></div>
              <div><dt><MapPin size={20} aria-hidden="true" />Lieu</dt><dd>{activity.location?.trim() || 'Non renseigné'}</dd></div>
              <div><dt><School size={20} aria-hidden="true" />Établissement</dt><dd>{activity.establishmentName}</dd></div>
              <div><dt><Building2 size={20} aria-hidden="true" />DREN</dt><dd>{drenLabel}</dd></div>
            </dl>
            <div className="activity-fiche-rubric-line">
              <span>Rubriques</span>
              <ul aria-label="Rubriques de la sortie">
                {(rubrics.length ? rubrics : [rubricLabel || 'Non renseignée']).map((rubric) => {
                  const Icon = isActivityRubric(rubric) ? RUBRIC_ICONS[rubric] : BookOpen;
                  return <li key={rubric}><Icon size={15} aria-hidden="true" />{rubric}</li>;
                })}
              </ul>
            </div>
          </section>

          <section className="activity-fiche-copy" aria-labelledby="activity-copy-heading">
            <h2 id="activity-copy-heading">
              <span className="activity-fiche-mark" aria-hidden="true">
                <BookOpen size={18} strokeWidth={1.75} />
              </span>
              Objet de la sortie
            </h2>
            <p>{activity.description?.trim() || 'Aucune description complémentaire.'}</p>
          </section>

          <section className="activity-fiche-albums" aria-labelledby="activity-photos-heading">
            <header className="activity-fiche-section-head">
              <h2 id="activity-photos-heading">
                <span className="activity-fiche-mark" aria-hidden="true">
                  <Camera size={18} strokeWidth={1.75} />
                </span>
                Photos et vidéos
              </h2>
              <p>
                <Eye size={14} aria-hidden="true" />
                Diffusion après publication DVS
              </p>
            </header>

            {publications.length > 0 ? (
              <ul className="activity-fiche-album-list">
                {publications.map((album) => {
                  const accepted = album.status === 'approved' || album.status === 'published';
                  return (
                    <li key={album.id}>
                      <article className="activity-fiche-album">
                        <AlbumCover key={`${album.id}:${album.coverDownloadUrl ?? ''}`} album={album} />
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
            ) : (
              <div className="activity-fiche-album-empty"><ImageIcon size={22} aria-hidden="true" /><p>Aucun album pour cette sortie.</p></div>
            )}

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
                    <strong>Déposer des médias</strong>
                    <span>Glissez-déposez ou sélectionnez vos fichiers.</span>
                    <button type="button" className="activity-fiche-pick" onClick={chooseFiles}>
                      <FolderOpen size={15} aria-hidden="true" />
                      Choisir des fichiers
                    </button>
                    <p>Photos : JPG, PNG, WEBP · 10 Mo max.</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="activity-fiche-rule">
                {canCreateMediaPublication(role)
                  ? 'Dépôt en attente d’autorisation DVS.'
                  : 'Dépôt réservé aux profils habilités.'}
              </p>
            )}
          </section>
        </div>

        <aside className="activity-fiche-rail" aria-label="Suivi et actions">
          <section className="activity-fiche-followup" aria-labelledby="activity-followup-heading">
            <h2 id="activity-followup-heading"><Clock3 size={19} aria-hidden="true" /> Suivi administratif</h2>
            <ol className="activity-fiche-timeline">
              <li className="is-done"><span aria-hidden="true"><CheckCircle2 size={17} /></span><div><strong>Enregistrée</strong><small>{formatDateTime(activity.createdAt)}</small></div></li>
              <li className={activity.submittedAt ? 'is-done' : ''}><span aria-hidden="true">{activity.submittedAt ? <CheckCircle2 size={17} /> : <Clock3 size={17} />}</span><div><strong>Soumission DVS</strong><small>{activity.submittedAt ? formatDateTime(activity.submittedAt) : 'Non soumise'}</small></div></li>
            </ol>
          </section>
          {publicationPanel}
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
                <p>Signalement à la DREN et à la DVS. Photo non requise.</p>
                <label htmlFor="activity-incident-description">Description</label>
                <div className="activity-fiche-field">
                  <textarea
                    id="activity-incident-description"
                    value={incidentDescription}
                    onChange={(event) => onIncidentDescriptionChange(event.target.value.slice(0, INCIDENT_MAX))}
                    rows={3}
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
                Signalement réservé aux profils habilités.
              </p>
            )}
          </section>

          {legacyRequests && latestRequest ? (
            <section className="activity-fiche-auth" aria-labelledby="activity-request-heading">
              <h2 id="activity-request-heading"><Archive size={19} aria-hidden="true" /> Dossier associé</h2>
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
