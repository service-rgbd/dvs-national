import { DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  FolderOpen,
  ImageIcon,
  Landmark,
  MapPin,
  RefreshCw,
  Video,
  X,
} from 'lucide-react';
import type { ActivitySummary } from '@workspace/api-client-react';

import { MEDIA_DEPOSIT_MIMES, PHOTO_DEPOSIT_MIMES, unsafeUploadReason } from '@/lib/file-signature';
import {
  detectMediaType,
  formatFileSize,
  MAX_FILES_PER_PUBLICATION,
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  normalizeMediaMimeType,
} from '@/lib/media-utils';

export type MediaFileDraft = {
  id: string;
  file: File;
  mediaType: 'photo' | 'video';
  caption: string;
  previewUrl: string;
};

export type PhotoDepositStep = 'outing' | 'photos';
export type PhotoPhaseMode = 'both' | 'before' | 'after';

type MediaPublicationCreateFormProps = {
  activities: ActivitySummary[];
  activityId: string;
  drenaName?: string | null;
  establishmentName?: string | null;
  beforeFiles: MediaFileDraft[];
  afterFiles: MediaFileDraft[];
  isPending: boolean;
  resetNonce?: number;
  step: PhotoDepositStep;
  phaseMode?: PhotoPhaseMode;
  maxFiles?: number;
  onActivityChange: (value: string) => void;
  onBeforeFilesChange: (files: MediaFileDraft[]) => void;
  onAfterFilesChange: (files: MediaFileDraft[]) => void;
  onContinue: () => void;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const FILE_ACCEPT =
  'image/jpeg,image/jpg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mov';
const PHOTO_ACCEPT = 'image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

async function inspectUpload(file: File, photosOnly: boolean): Promise<string | null> {
  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  return unsafeUploadReason(
    header,
    file.name,
    normalizeMediaMimeType(file) || file.type,
    photosOnly ? PHOTO_DEPOSIT_MIMES : MEDIA_DEPOSIT_MIMES,
  );
}

function makeDraft(file: File, mediaType: 'photo' | 'video'): MediaFileDraft {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
    file,
    mediaType,
    caption: '',
    previewUrl: URL.createObjectURL(file),
  };
}

function rejectReason(file: File): string | null {
  const mediaType = detectMediaType(file);
  if (!mediaType) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'heic' || ext === 'heif' || file.type === 'image/heic' || file.type === 'image/heif') {
      return `${file.name} est au format iPhone (HEIC). Enregistrez-le en JPG avant l’envoi.`;
    }
    return `Format non accepté : ${file.name}. Photos JPG, PNG, WebP ou GIF.`;
  }
  if (mediaType === 'photo' && file.size > MAX_PHOTO_BYTES) return `${file.name} dépasse 10 Mo.`;
  if (mediaType === 'video' && file.size > MAX_VIDEO_BYTES) return `${file.name} dépasse 50 Mo.`;
  return null;
}

export async function acceptFiles(
  selected: File[],
  current: MediaFileDraft[],
  onChange: (files: MediaFileDraft[]) => void,
  setError: (message: string | null) => void,
  maxFiles = MAX_FILES_PER_PUBLICATION,
  photosOnly = false,
) {
  setError(null);
  const next: MediaFileDraft[] = [];

  for (const file of selected) {
    const reason = rejectReason(file) ?? (await inspectUpload(file, photosOnly));
    if (reason) {
      setError(reason);
      continue;
    }
    const mediaType = detectMediaType(file);
    if (!mediaType) continue;
    if (photosOnly && (mediaType !== 'photo' || !PHOTO_DEPOSIT_MIMES.has(normalizeMediaMimeType(file)))) {
      setError('Uniquement JPG, PNG ou WebP.');
      continue;
    }
    next.push(makeDraft(file, mediaType));
  }

  const room = maxFiles - current.length;
  if (next.length > room) {
    next.slice(room).forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setError(`Maximum ${maxFiles} fichiers.`);
  }
  onChange([...current, ...next.slice(0, Math.max(room, 0))]);
}

function PhaseDropzone({
  phase,
  files,
  onChange,
  setError,
  maxFiles = MAX_FILES_PER_PUBLICATION,
  photosOnly = false,
}: {
  phase: 'before' | 'after';
  files: MediaFileDraft[];
  onChange: (files: MediaFileDraft[]) => void;
  setError: (message: string | null) => void;
  maxFiles?: number;
  photosOnly?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const replaceId = useRef<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const title = phase === 'before' ? 'Photos avant' : 'Photos après';
  const inputId = phase === 'before' ? 'photos-avant' : 'photos-apres';
  const full = files.length >= maxFiles;
  const accept = photosOnly ? PHOTO_ACCEPT : FILE_ACCEPT;

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (full) {
      setError(`Maximum ${maxFiles} fichiers.`);
      return;
    }
    void acceptFiles(Array.from(event.dataTransfer.files ?? []), files, onChange, setError, maxFiles, photosOnly);
  }

  function removeFile(id: string) {
    const target = files.find((item) => item.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    onChange(files.filter((item) => item.id !== id));
  }

  async function replaceFile(id: string, file: File | undefined) {
    if (!file) return;
    const reason = rejectReason(file) ?? (await inspectUpload(file, photosOnly));
    if (reason) {
      setError(reason);
      return;
    }
    const mediaType = detectMediaType(file);
    if (!mediaType) return;
    if (photosOnly && (mediaType !== 'photo' || !PHOTO_DEPOSIT_MIMES.has(normalizeMediaMimeType(file)))) {
      setError('Uniquement JPG, PNG ou WebP.');
      return;
    }
    const target = files.find((item) => item.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    setError(null);
    onChange(files.map((item) => (item.id === id ? makeDraft(file, mediaType) : item)));
  }

  return (
    <section className="photo-zone" aria-labelledby={`${inputId}-title`}>
      <header className="photo-zone-head">
        <span className="photo-zone-mark" aria-hidden="true">
          <ImageIcon size={15} strokeWidth={1.75} />
        </span>
        <h3 id={`${inputId}-title`}>{title}</h3>
        <span className="photo-zone-count">
          {files.length} / {maxFiles}
        </span>
      </header>

      <div
        className={`photo-drop${dragging ? ' is-dragging' : ''}${files.length > 0 ? ' has-files' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <input
          id={inputId}
          type="file"
          accept={accept}
          multiple
          disabled={full}
          onChange={(event) => {
            void acceptFiles(Array.from(event.target.files ?? []), files, onChange, setError, maxFiles, photosOnly);
            event.target.value = '';
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept={accept}
          className="photo-file-input"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const id = replaceId.current;
            const file = event.target.files?.[0];
            if (id) void replaceFile(id, file);
            replaceId.current = null;
            event.target.value = '';
          }}
        />

        {files.length === 0 ? (
          <label htmlFor={inputId} className="photo-drop-empty">
            <span className="photo-drop-art" aria-hidden="true">
              <span className="photo-drop-art-card">
                <ImageIcon size={22} strokeWidth={1.6} />
              </span>
              <span className="photo-drop-art-plus">+</span>
            </span>
            <strong>Ajouter vos photos</strong>
            <span>Glisser-déposer ou parcourir</span>
            <span className="photo-pick">
              <FolderOpen size={14} aria-hidden="true" />
              Choisir des fichiers
            </span>
          </label>
        ) : (
          <>
            <ul className="photo-thumbs">
              {files.map((item) => (
                <li key={item.id} className="photo-thumb">
                  <div className="photo-thumb-preview">
                    {item.mediaType === 'photo' ? (
                      <img src={item.previewUrl} alt="" />
                    ) : (
                      <video src={item.previewUrl} muted />
                    )}
                    <span className="photo-thumb-kind">
                      {item.mediaType === 'photo' ? <ImageIcon size={11} /> : <Video size={11} />}
                      {item.mediaType === 'photo' ? 'Photo' : 'Vidéo'}
                    </span>
                    <button
                      type="button"
                      className="photo-thumb-remove"
                      onClick={() => removeFile(item.id)}
                      aria-label={`Retirer ${item.file.name}`}
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <p className="photo-thumb-name">
                    {item.file.name}
                    <small>{formatFileSize(item.file.size)}</small>
                  </p>
                  <button
                    type="button"
                    className="photo-thumb-replace"
                    onClick={() => {
                      replaceId.current = item.id;
                      replaceInputRef.current?.click();
                    }}
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    Remplacer
                  </button>
                </li>
              ))}
            </ul>
            {full ? null : (
              <label htmlFor={inputId} className="photo-pick photo-pick--add">
                <FolderOpen size={14} aria-hidden="true" />
                Choisir des fichiers
              </label>
            )}
          </>
        )}

      </div>
    </section>
  );
}

export function MediaPublicationCreateForm({
  activities,
  activityId,
  drenaName,
  establishmentName,
  beforeFiles,
  afterFiles,
  isPending,
  resetNonce = 0,
  step,
  phaseMode = 'both',
  maxFiles = MAX_FILES_PER_PUBLICATION,
  onActivityChange,
  onBeforeFilesChange,
  onAfterFilesChange,
  onContinue,
  onBack,
  onSubmit,
}: MediaPublicationCreateFormProps) {
  const [error, setError] = useState<string | null>(null);
  const singlePhase = phaseMode === 'before' || phaseMode === 'after';
  const phaseCount = phaseMode === 'after' ? afterFiles.length : phaseMode === 'before' ? beforeFiles.length : beforeFiles.length + afterFiles.length;
  const canSubmit = Boolean(activityId) && phaseCount > 0 && !isPending;
  const canContinue = Boolean(activityId) && !isPending;
  const school = establishmentName?.trim() || 'Établissement non renseigné';
  const dren = drenaName?.trim() || 'DREN non renseignée';

  useEffect(() => {
    setError(null);
  }, [resetNonce, step, phaseMode]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!singlePhase && step !== 'photos') {
      event.preventDefault();
      if (canContinue) onContinue();
      return;
    }
    onSubmit(event);
  }

  const activityPicker = (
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
        <label className="photo-context-select" htmlFor="media-activity">
          <span className="photo-kicker">Sortie concernée</span>
          <span className="photo-context-value">
            <select
              id="media-activity"
              className="photo-activity-select"
              value={activityId}
              onChange={(event) => onActivityChange(event.target.value)}
              required
              disabled={activities.length === 0 || isPending}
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
  );

  if (singlePhase) {
    const phase = phaseMode;
    const files = phase === 'after' ? afterFiles : beforeFiles;
    const onChange = phase === 'after' ? onAfterFilesChange : onBeforeFilesChange;
    return (
      <form
        className="photo-deposit photo-deposit--simple"
        onSubmit={handleSubmit}
        aria-label={phase === 'before' ? 'Photos avant' : 'Photos après'}
        aria-busy={isPending}
      >
        {activityPicker}
        <div className="photo-zones">
          <PhaseDropzone
            phase={phase}
            files={files}
            onChange={onChange}
            setError={setError}
            maxFiles={maxFiles}
            photosOnly
          />
        </div>
        {error ? (
          <p className="media-create-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="photo-step-actions">
          <button type="submit" className="photo-submit" disabled={!canSubmit}>
            {isPending ? 'Enregistrement…' : 'Enregistrer les photos'}
            {isPending ? null : <ArrowRight size={16} aria-hidden="true" />}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form
      className="photo-deposit"
      onSubmit={handleSubmit}
      aria-label={step === 'outing' ? 'Choisir la sortie' : 'Photos avant et après'}
      aria-busy={isPending}
    >
      {step === 'outing' ? (
        <>
          {activityPicker}
          <div className="photo-step-actions">
            <button type="submit" className="photo-submit" disabled={!canContinue}>
              Continuer
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="photo-zones">
            <PhaseDropzone phase="before" files={beforeFiles} onChange={onBeforeFilesChange} setError={setError} />
            <PhaseDropzone phase="after" files={afterFiles} onChange={onAfterFilesChange} setError={setError} />
          </div>

          {error ? (
            <p className="media-create-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="photo-step-actions">
            <button type="button" className="photo-back" onClick={onBack} disabled={isPending}>
              <ArrowLeft size={16} aria-hidden="true" />
              Retour
            </button>
            <button type="submit" className="photo-submit" disabled={!canSubmit}>
              {isPending ? 'Soumission…' : 'Soumettre le dossier'}
              {isPending ? null : <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
