import { FormEvent, useMemo, useState } from 'react';
import { Loader2, Plus, Search, UserPlus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

import { PasswordInput } from '@/components/auth/PasswordInput';
import { userInitials } from '@/components/app/admin/admin-utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ACCOUNT_CREATION_RULE, canOpenSchoolHeadAccount } from '@/config/admin-rules';
import { invalidateAdminUsers } from '@/lib/query-sync';
import {
  useAuthMe,
  useCreateAdminUser,
  useListAdminUsers,
  useListAppEstablishments,
  useLinkSchoolRegistration,
  useListDrenaEstablishments,
  useListSchoolRegistrations,
  useUpdateAdminUser,
} from '@workspace/api-client-react';

const PROFILES = [
  {
    id: 'school_head_primary' as const,
    title: 'Primaire',
    hint: 'Directeur ou fondateur — cycle 1',
  },
  {
    id: 'school_head_secondary' as const,
    title: 'Collège',
    hint: 'Directeur ou fondateur — cycle 2',
  },
];

const REGISTRATION_ROLES = new Set(['dvs_director', 'dvs_staff', 'drena_manager']);

function accountStatusLabel(status: string) {
  if (status === 'active') return 'Actif';
  if (status === 'pending_verification') return 'En attente';
  return 'Inactif';
}

function accountStatusClass(status: string) {
  if (status === 'active') return '';
  if (status === 'pending_verification') return ' is-wait';
  return ' is-off';
}

function formatRegistrationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    date,
  );
}

function OfficialEstablishmentAttach({
  registrationId,
  drenaId,
  cycle,
}: {
  registrationId: string;
  drenaId: string;
  cycle: string;
}) {
  const queryClient = useQueryClient();
  const [establishmentId, setEstablishmentId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const catalog = useListDrenaEstablishments(drenaId);
  const link = useLinkSchoolRegistration({
    mutation: {
      onSuccess: async () => {
        await Promise.all([
          invalidateAdminUsers(queryClient),
          queryClient.invalidateQueries({ queryKey: ['/api/app/admin/school-registrations'] }),
          queryClient.invalidateQueries({ queryKey: ['/api/drena', drenaId, 'establishments'] }),
        ]);
        setError(null);
      },
      onError: () => setError('Rattachement impossible. Cette fiche est déjà prise.'),
    },
  });
  const options = (catalog.data?.data ?? []).filter((item) =>
    cycle === 'secondaire' ? item.secondaryAvailable : item.primaryAvailable,
  );

  return (
    <form
      className="adx-actions"
      onSubmit={(event) => {
        event.preventDefault();
        if (!establishmentId) return;
        setError(null);
        link.mutate({ id: registrationId, establishmentId });
      }}
    >
      <select
        value={establishmentId}
        onChange={(event) => setEstablishmentId(event.target.value)}
        aria-label="Établissement officiel"
        disabled={catalog.isLoading || link.isPending}
      >
        <option value="">Choisir dans le référentiel</option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <button type="submit" className="link" disabled={!establishmentId || link.isPending}>
        Rattacher
      </button>
      {error ? <span>{error}</span> : null}
    </form>
  );
}

const EMPTY_FORM = {
  email: '',
  fullName: '',
  password: '',
  roleCode: 'school_head_primary' as const,
  establishmentId: '',
};

export function AdminAccountsManager() {
  const queryClient = useQueryClient();
  const { data: auth } = useAuthMe();
  const roleCodes = auth?.user.roles.map((role) => role.code) ?? [];
  const canOpen = canOpenSchoolHeadAccount(roleCodes);
  const canSeeRegistrations = roleCodes.some((code) => REGISTRATION_ROLES.has(code));

  const [search, setSearch] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [email, setEmail] = useState(EMPTY_FORM.email);
  const [fullName, setFullName] = useState(EMPTY_FORM.fullName);
  const [password, setPassword] = useState(EMPTY_FORM.password);
  const [roleCode, setRoleCode] = useState<'school_head_primary' | 'school_head_secondary'>(
    EMPTY_FORM.roleCode,
  );
  const [establishmentId, setEstablishmentId] = useState(EMPTY_FORM.establishmentId);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: usersData, isLoading: usersLoading } = useListAdminUsers({
    page: 1,
    pageSize: 50,
    search: search.trim() || undefined,
  });
  const { data: establishmentsData } = useListAppEstablishments({
    page: 1,
    pageSize: 100,
    status: 'active',
  });
  const { data: registrationsData, isLoading: registrationsLoading } = useListSchoolRegistrations(
    { page: 1, pageSize: 50 },
    { query: { enabled: canSeeRegistrations } },
  );

  const createUser = useCreateAdminUser({
    mutation: {
      onSuccess: async () => {
        await invalidateAdminUsers(queryClient);
        resetForm();
        setComposeOpen(false);
      },
      onError: () => setFormError('Impossible de créer le compte. Vérifiez les champs.'),
    },
  });

  const updateUser = useUpdateAdminUser({
    mutation: {
      onSuccess: async () => {
        await invalidateAdminUsers(queryClient);
      },
    },
  });

  const establishments = establishmentsData?.data ?? [];
  const users = useMemo(() => {
    const rows = [...(usersData?.data ?? [])];
    rows.sort((left, right) => {
      const leftRank = left.status === 'pending_verification' ? 0 : 1;
      const rightRank = right.status === 'pending_verification' ? 0 : 1;
      return leftRank - rightRank;
    });
    return rows;
  }, [usersData?.data]);
  const registrations = registrationsData?.data ?? [];
  const registrationsByDrena = useMemo(() => {
    const groups = new Map<string, typeof registrations>();
    for (const item of registrations) {
      const current = groups.get(item.drenaName) ?? [];
      current.push(item);
      groups.set(item.drenaName, current);
    }
    return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right, 'fr'));
  }, [registrations]);
  const establishmentOptions = useMemo(
    () => establishments.map((item) => ({ id: item.id, label: `${item.name} (${item.establishmentCode})` })),
    [establishments],
  );
  const selectedEstablishment = establishmentOptions.find((item) => item.id === establishmentId);

  function resetForm() {
    setEmail(EMPTY_FORM.email);
    setFullName(EMPTY_FORM.fullName);
    setPassword(EMPTY_FORM.password);
    setRoleCode(EMPTY_FORM.roleCode);
    setEstablishmentId(EMPTY_FORM.establishmentId);
    setFormError(null);
  }

  function handleComposeChange(open: boolean) {
    setComposeOpen(open);
    if (!open) resetForm();
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canOpen) return;
    setFormError(null);
    createUser.mutate({
      data: {
        email: email.trim(),
        fullName: fullName.trim(),
        password,
        roleCode,
        establishmentId,
      },
    });
  }

  function toggleStatus(userId: string, currentStatus: string) {
    updateUser.mutate({
      id: userId,
      data: { status: currentStatus === 'active' ? 'inactive' : 'active' },
    });
  }

  return (
    <>
      {canSeeRegistrations ? (
        <section className="adx-block">
          <div className="adx-toolbar">
            <div>
              <h2>Demandes d’inscription</h2>
              <p>
                Chaque demande est rattachée à une fiche du référentiel. Activez le compte seulement
                après ce lien.
              </p>
            </div>
          </div>
          {registrationsLoading ? (
            <p className="adx-empty">Chargement…</p>
          ) : registrations.length === 0 ? (
            <p className="adx-empty">Aucune demande d’inscription pour le moment.</p>
          ) : (
            <div className="adx-zones">
              {registrationsByDrena.map(([drenaName, items]) => (
                <article key={drenaName} className="adx-zone">
                  <h3>
                    {drenaName}
                    <span>
                      {' '}
                      · {items.length} demande{items.length > 1 ? 's' : ''}
                    </span>
                  </h3>
                  <div className="adx-table-wrap adx-desktop">
                    <table className="adx-table">
                      <thead>
                        <tr>
                          <th scope="col">Établissement</th>
                          <th scope="col">Directeur</th>
                          <th scope="col">Cycle</th>
                          <th scope="col">Rattachement</th>
                          <th scope="col">Reçue le</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => (
                          <tr key={item.id}>
                            <td>{item.establishmentName}</td>
                            <td>
                              {item.fullName}
                              <br />
                              {item.email}
                            </td>
                            <td>{item.cycle === 'secondaire' ? 'Secondaire' : 'Primaire'}</td>
                            <td>
                              {item.establishmentId ? (
                                (item.matchedEstablishmentName ?? item.establishmentName)
                              ) : canOpen ? (
                                <OfficialEstablishmentAttach
                                  registrationId={item.id}
                                  drenaId={item.drenaId}
                                  cycle={item.cycle}
                                />
                              ) : (
                                'À rattacher par la DVS'
                              )}
                            </td>
                            <td>{formatRegistrationDate(item.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="adx-mobile-list">
                    {items.map((item) => (
                      <li key={item.id} className="adx-person">
                        <span>
                          <strong>{item.establishmentName}</strong>
                          <em>
                            {item.fullName} · {drenaName} ·{' '}
                            {item.matchedEstablishmentName ?? 'À rattacher'}
                          </em>
                        </span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section className="adx-block">
        <div className="adx-toolbar">
          <div>
            <h2>Comptes</h2>
            <p>Directeurs et fondateurs déjà ouverts.</p>
          </div>
          <div className="adx-toolbar-actions">
            <label className="adx-search">
              <Search size={15} aria-hidden="true" />
              <span className="sr-only">Rechercher</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nom ou e-mail"
              />
            </label>
            {canOpen ? (
              <button type="button" className="adx-plus" onClick={() => setComposeOpen(true)}>
                <Plus size={16} aria-hidden="true" />
                Créer un profil
              </button>
            ) : null}
          </div>
        </div>

        {usersLoading ? (
          <p className="adx-empty">Chargement…</p>
        ) : users.length === 0 ? (
          <p className="adx-empty">
            {canOpen ? 'Aucun compte. Créez un profil pour un directeur ou fondateur.' : 'Aucun compte.'}
          </p>
        ) : (
          <>
            <div className="adx-table-wrap adx-desktop">
              <table className="adx-table">
                <thead>
                  <tr>
                    <th scope="col">Nom</th>
                    <th scope="col">E-mail</th>
                    <th scope="col">Profil</th>
                    <th scope="col">Établissement</th>
                    <th scope="col">Statut</th>
                    <th scope="col" />
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>{user.fullName}</td>
                      <td>{user.email}</td>
                      <td>{user.roleLabel}</td>
                      <td>{user.establishmentName ?? '—'}</td>
                      <td>
                        <span className={`adx-badge${accountStatusClass(user.status)}`}>
                          {accountStatusLabel(user.status)}
                        </span>
                      </td>
                      <td>
                        {canOpen ? (
                          <span className="adx-actions">
                            {user.status !== 'active' &&
                            (user.roleCode === 'school_head_primary' ||
                              user.roleCode === 'school_head_secondary') &&
                            !user.establishmentId ? (
                              'Rattachement requis'
                            ) : (
                              <button
                                type="button"
                                className="link"
                                disabled={updateUser.isPending}
                                onClick={() => toggleStatus(user.id, user.status)}
                              >
                                {user.status === 'active' ? 'Désactiver' : 'Activer'}
                              </button>
                            )}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="adx-mobile-list">
              {users.map((user) => (
                <li key={user.id} className="adx-person">
                  <span className="adx-avatar" aria-hidden="true">
                    {userInitials(user.fullName)}
                  </span>
                  <span>
                    <strong>{user.fullName}</strong>
                    <em>
                      {user.email} · {user.establishmentName ?? 'Sans établissement'} · {user.roleLabel}
                    </em>
                  </span>
                  <span className={`adx-badge${accountStatusClass(user.status)}`}>
                    {accountStatusLabel(user.status)}
                  </span>
                  {canOpen ? (
                    <span className="adx-actions">
                      {user.status !== 'active' &&
                      (user.roleCode === 'school_head_primary' ||
                        user.roleCode === 'school_head_secondary') &&
                      !user.establishmentId ? (
                        'Rattachement requis'
                      ) : (
                        <button
                          type="button"
                          className="link"
                          disabled={updateUser.isPending}
                          onClick={() => toggleStatus(user.id, user.status)}
                        >
                          {user.status === 'active' ? 'Désactiver' : 'Activer'}
                        </button>
                      )}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <Dialog open={composeOpen} onOpenChange={handleComposeChange}>
        <DialogContent className="adx-compose-dialog" aria-describedby="adx-compose-desc">
          <DialogHeader className="adx-compose-head">
            <span className="adx-compose-icon" aria-hidden="true">
              <UserPlus size={20} />
            </span>
            <div>
              <DialogTitle>Créer un profil</DialogTitle>
              <DialogDescription id="adx-compose-desc">{ACCOUNT_CREATION_RULE.holder}</DialogDescription>
            </div>
          </DialogHeader>

          <form className="adx-create" onSubmit={handleCreate}>
            <fieldset className="adx-create-profiles">
              <legend>Profil du titulaire</legend>
              <div className="adx-profile-grid">
                {PROFILES.map((profile) => (
                  <label
                    key={profile.id}
                    className={`adx-profile${roleCode === profile.id ? ' is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="admin-user-role"
                      value={profile.id}
                      checked={roleCode === profile.id}
                      onChange={() => setRoleCode(profile.id)}
                    />
                    <strong>{profile.title}</strong>
                    <em>{profile.hint}</em>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="adx-create-grid">
              <div className="adx-field">
                <label htmlFor="admin-user-fullname">Nom du titulaire</label>
                <input
                  id="admin-user-fullname"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  autoComplete="name"
                  placeholder="Kouassi Yao"
                  required
                />
              </div>
              <div className="adx-field">
                <label htmlFor="admin-user-email">E-mail professionnel</label>
                <input
                  id="admin-user-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  placeholder="directeur@ecole.ci"
                  required
                />
              </div>
              <div className="adx-field">
                <label htmlFor="admin-user-password">Mot de passe initial</label>
                <PasswordInput
                  id="admin-user-password"
                  variant="form"
                  autoComplete="new-password"
                  minLength={12}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Mot de passe temporaire"
                  required
                />
                <span className="adx-field-hint">12 caractères minimum — à remettre au titulaire.</span>
              </div>
              <div className="adx-field">
                <label htmlFor="admin-user-establishment">Établissement rattaché</label>
                <select
                  id="admin-user-establishment"
                  value={establishmentId}
                  onChange={(event) => setEstablishmentId(event.target.value)}
                  required
                >
                  <option value="">Sélectionner un établissement</option>
                  {establishmentOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <span className="adx-field-hint">
                  {selectedEstablishment
                    ? 'La DREN de cet établissement est celle du fichier DRENA.'
                    : ACCOUNT_CREATION_RULE.opener}
                </span>
              </div>
            </div>

            {formError ? (
              <p className="adx-error" role="alert">
                {formError}
              </p>
            ) : null}

            <footer className="adx-create-foot">
              <button type="button" className="adx-ghost" onClick={() => handleComposeChange(false)}>
                Annuler
              </button>
              <button type="submit" className="adx-submit" disabled={createUser.isPending}>
                {createUser.isPending ? (
                  <>
                    <Loader2 className="animate-spin" size={16} aria-hidden="true" /> Création…
                  </>
                ) : (
                  'Créer le compte'
                )}
              </button>
            </footer>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
