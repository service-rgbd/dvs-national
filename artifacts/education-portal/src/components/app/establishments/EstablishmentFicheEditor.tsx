import { FormEvent, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ApiError,
  getGetAppEstablishmentByIdQueryKey,
  getGetEstablishmentByIdQueryKey,
  useAuthMe,
  useGetAppDashboard,
  usePatchAppEstablishmentFiche,
  type EstablishmentDetail,
} from '@workspace/api-client-react';

import { liveQueryHookOptions } from '@/lib/query-sync';

const SCHOOL_HEAD_ROLES = new Set(['school_head_primary', 'school_head_secondary']);

const TEACHING_ORDER_OPTIONS = [
  { value: 'LAIC', label: 'Enseignement laïc' },
  { value: 'CATHOLIQUE', label: 'Enseignement catholique' },
  { value: 'ISLAMIQUE', label: 'Enseignement islamique' },
  { value: 'METHODISTE', label: 'Enseignement méthodiste' },
  { value: 'AUTRE_CONFESSION', label: 'Autre confession' },
] as const;

type EstablishmentFicheEditorProps = {
  data: EstablishmentDetail;
  onClose: () => void;
};

function apiMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const body = error.data as { error?: { message?: string } } | null;
    return body?.error?.message ?? fallback;
  }
  return fallback;
}

export function useCanEditOwnEstablishment(establishmentId: string): boolean {
  const { data: auth } = useAuthMe();
  const { data: dashboard } = useGetAppDashboard(liveQueryHookOptions());
  const roles = auth?.user.roles.map((role) => role.code) ?? [];
  const isHead = roles.some((code) => SCHOOL_HEAD_ROLES.has(code));
  return isHead && dashboard?.profile.establishmentId === establishmentId;
}

export function EstablishmentFicheEditButton({
  visible,
  open,
  onOpen,
}: {
  visible: boolean;
  open: boolean;
  onOpen: () => void;
}) {
  if (!visible || open) return null;
  return (
    <button type="button" className="est-app-manage" onClick={onOpen}>
      Modifier
    </button>
  );
}

export function EstablishmentFicheEditor({ data, onClose }: EstablishmentFicheEditorProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(data.name);
  const [email, setEmail] = useState(data.email ?? '');
  const [contacts, setContacts] = useState(data.contacts ?? '');
  const [teachingOrder, setTeachingOrder] = useState(data.teachingOrder ?? '');
  const [recognizedCycle, setRecognizedCycle] = useState(data.recognizedCycle ?? '');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const knownOrder = TEACHING_ORDER_OPTIONS.some((option) => option.value === teachingOrder);
  const legacyOrder = teachingOrder && !knownOrder ? teachingOrder : null;

  const save = usePatchAppEstablishmentFiche({
    mutation: {
      onSuccess: async (updated) => {
        queryClient.setQueryData(getGetAppEstablishmentByIdQueryKey(data.id), updated);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetAppEstablishmentByIdQueryKey(data.id) }),
          queryClient.invalidateQueries({ queryKey: getGetEstablishmentByIdQueryKey(data.id) }),
          queryClient.invalidateQueries({ queryKey: ['/api/app/establishments'] }),
          queryClient.invalidateQueries({ queryKey: ['/api/establishments'] }),
          queryClient.invalidateQueries({ queryKey: ['/api/app/dashboard'] }),
        ]);
        setPassword('');
        setErrorMessage(null);
        onClose();
      },
      onError: (error) => {
        setErrorMessage(apiMessage(error, "La fiche n'a pas été enregistrée."));
      },
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password.trim() || save.isPending) {
      setErrorMessage('Saisissez le mot de passe du compte connecté pour enregistrer.');
      return;
    }

    setErrorMessage(null);
    save.mutate({
      id: data.id,
      data: {
        password,
        name: name.trim(),
        email: email.trim(),
        contacts: contacts.trim(),
        teachingOrder: teachingOrder.trim() ? teachingOrder.trim() : null,
        recognizedCycle: recognizedCycle.trim() ? recognizedCycle.trim() : null,
      },
    });
  }

  const passwordMissing = password.trim().length === 0;

  return (
    <form className="est-app-edit" onSubmit={handleSubmit}>
      <div className="est-app-card-head">
        <h2 id="est-edit-heading">Modifier la fiche</h2>
      </div>
      <p className="est-app-edit-note">
        Le code établissement, la DREN, la région, le cycle autorisé et le feu vert du portail ne se
        modifient pas ici. L&apos;adresse affichée reprend la localité déjà rattachée.
      </p>
      <div className="est-app-edit-grid">
        <label>
          Nom de l&apos;établissement
          <input value={name} maxLength={500} required onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Courriel
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            maxLength={255}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          Contacts (téléphone)
          <input
            type="text"
            inputMode="tel"
            autoComplete="tel"
            value={contacts}
            maxLength={255}
            onChange={(event) => setContacts(event.target.value)}
          />
        </label>
        <label>
          Ordre d&apos;enseignement
          <select value={teachingOrder} onChange={(event) => setTeachingOrder(event.target.value)}>
            <option value="">Non renseigné</option>
            {legacyOrder ? <option value={legacyOrder}>{legacyOrder}</option> : null}
            {TEACHING_ORDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cycle reconnu
          <input
            value={recognizedCycle}
            maxLength={20}
            onChange={(event) => setRecognizedCycle(event.target.value)}
          />
        </label>
        <label>
          Mot de passe du compte
          <input
            type="password"
            name="current-password"
            autoComplete="current-password"
            value={password}
            required
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
      </div>
      {errorMessage ? (
        <p className="est-app-edit-error" role="alert">
          {errorMessage}
        </p>
      ) : null}
      <div className="est-app-edit-actions">
        <button type="submit" className="est-app-save" disabled={passwordMissing || save.isPending}>
          {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        <button
          type="button"
          className="est-app-manage"
          disabled={save.isPending}
          onClick={() => {
            setPassword('');
            setErrorMessage(null);
            onClose();
          }}
        >
          Annuler
        </button>
      </div>
    </form>
  );
}
