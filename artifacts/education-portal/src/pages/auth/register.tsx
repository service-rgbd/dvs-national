import { FormEvent, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';

import { PasswordInput } from '@/components/auth/PasswordInput';
import { DvsLogo } from '@/components/brand/DvsLogo';
import { agentsLoginUrl, publicPortalUrl } from '@/config/agents-portal';
import { institution } from '@/config/institution';
import { publicRoutes } from '@/content/routes';
import { usePageSeo } from '@/hooks/use-page-seo';
import { ApiError, useListPublicDrena, useRegisterSchool } from '@workspace/api-client-react';

import './login.css';

const LOGIN_COVER_SRC = '/login/vie-scolaire-classe.png';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [establishmentName, setEstablishmentName] = useState('');
  const [drenaId, setDrenaId] = useState('');
  const [cycle, setCycle] = useState<'primaire' | 'secondaire'>('primaire');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ message: string; drenaName: string } | null>(null);

  usePageSeo({
    title: 'Inscription établissement — PNIGVS',
    description:
      'L’école rejoint le référentiel de sa DREN. La DVS active ensuite le compte.',
  });

  const drenaQuery = useListPublicDrena();
  const drenaList = drenaQuery.data?.data ?? [];
  const loginHref = agentsLoginUrl();
  const selectedDrena = useMemo(
    () => drenaList.find((item) => item.id === drenaId) ?? null,
    [drenaList, drenaId],
  );
  const register = useRegisterSchool({
    mutation: {
      onSuccess: (payload) => {
        setSuccess({ message: payload.message, drenaName: payload.drenaName });
        setErrorMessage(null);
        setPassword('');
      },
      onError: (error) => {
        if (error instanceof ApiError && error.status === 429) {
          setErrorMessage('Trop de tentatives. Réessayez dans quelques minutes.');
          return;
        }
        if (error instanceof ApiError) {
          const data = error.data as { error?: { message?: string } } | null;
          setErrorMessage(data?.error?.message ?? 'Inscription impossible. Vérifiez les champs.');
          return;
        }
        setErrorMessage('Inscription impossible. Vérifiez votre connexion réseau.');
      },
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    register.mutate({
      data: {
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        establishmentName: establishmentName.trim(),
        drenaId,
        cycle,
      },
    });
  }

  return (
    <div className="login-screen">
      <header className="login-screen-top">
        <a href={publicPortalUrl(publicRoutes.home)} className="login-screen-brand">
          <DvsLogo className="login-screen-mark" />
          <span>
            {institution.platform.name} — {institution.direction.shortName}
          </span>
        </a>
        <a href={publicPortalUrl(publicRoutes.home)} className="login-screen-back">
          Retour au portail public
        </a>
      </header>

      <div className="login-screen-body">
        <aside className="login-screen-visual" aria-label="Illustration vie scolaire">
          <img
            className="login-screen-photo"
            src={LOGIN_COVER_SRC}
            alt="Élèves en classe — vie scolaire en Côte d'Ivoire"
            loading="eager"
            decoding="async"
          />
          <div className="login-screen-visual-overlay" aria-hidden="true" />
          <div className="login-screen-visual-copy">
            <p className="eyebrow">{institution.platform.name}</p>
            <h1>Inscription des établissements</h1>
            <p>
              L’école est créée dans le référentiel de sa DREN, avec les établissements déjà
              recensés. Les inscriptions se font au fur et à mesure.
            </p>
          </div>
        </aside>

        <main className="login-screen-panel login-screen-panel--register" id="main-content">
          <div className="login-screen-form-wrap login-screen-form-wrap--register">
            <header>
              <h2>Inscrire mon école</h2>
              <p>
                Demande transmise à la {institution.direction.shortName}. Le compte n’est actif
                qu’après vérification.
              </p>
            </header>

            {success ? (
              <div className="login-screen-success" role="status">
                <p>{success.message}</p>
                <p>
                  DREN retenue : <strong>{success.drenaName}</strong>.
                </p>
                <a href={loginHref}>Aller à la connexion</a>
              </div>
            ) : (
              <form className="login-screen-form" onSubmit={handleSubmit} noValidate>
                <div className="login-screen-field">
                  <label htmlFor="register-school-name">Nom de l’établissement</label>
                  <input
                    id="register-school-name"
                    name="establishmentName"
                    required
                    minLength={3}
                    value={establishmentName}
                    onChange={(event) => setEstablishmentName(event.target.value)}
                    disabled={register.isPending}
                    placeholder="Ex. Collège Saint-Marie de Angré"
                  />
                </div>

                <fieldset className="login-screen-drena" disabled={register.isPending || drenaQuery.isLoading}>
                  <legend>DREN de rattachement</legend>
                  {drenaQuery.isLoading ? (
                    <p className="login-screen-hint">Chargement des DREN…</p>
                  ) : (
                    <div className="login-screen-drena-grid" role="radiogroup" aria-label="DREN de rattachement">
                      {drenaList.map((item, index) => {
                        const number = item.name.match(/(\d+)\s*$/)?.[1] ?? String(index + 1);
                        return (
                          <label
                            key={item.id}
                            className={`login-screen-drena-card${drenaId === item.id ? ' is-selected' : ''}`}
                          >
                            <input
                              type="radio"
                              name="drenaId"
                              value={item.id}
                              required={index === 0}
                              checked={drenaId === item.id}
                              onChange={() => setDrenaId(item.id)}
                            />
                            <span className="login-screen-drena-num" aria-hidden="true">
                              {number}
                            </span>
                            <span className="login-screen-drena-copy">
                              <strong>{item.name}</strong>
                              <em>{item.regionName}</em>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {selectedDrena ? (
                    <span className="login-screen-hint">
                      {selectedDrena.establishmentsActive.toLocaleString('fr-FR')} établissement
                      {selectedDrena.establishmentsActive > 1 ? 's' : ''} déjà référencé
                      {selectedDrena.establishmentsActive > 1 ? 's' : ''} dans cette DREN.
                    </span>
                  ) : drenaQuery.isError ? (
                    <span className="login-screen-hint">
                      La liste des DREN n’a pas pu être chargée.
                    </span>
                  ) : !drenaQuery.isLoading && drenaList.length === 0 ? (
                    <span className="login-screen-hint">
                      Aucune DREN n’est publiée pour le moment.
                    </span>
                  ) : (
                    <span className="login-screen-hint">
                      Choisissez la DREN de rattachement de l’établissement.
                    </span>
                  )}
                </fieldset>

                <fieldset className="login-screen-cycle">
                  <legend>Cycle</legend>
                  <label>
                    <input
                      type="radio"
                      name="cycle"
                      value="primaire"
                      checked={cycle === 'primaire'}
                      onChange={() => setCycle('primaire')}
                      disabled={register.isPending}
                    />
                    Primaire
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="cycle"
                      value="secondaire"
                      checked={cycle === 'secondaire'}
                      onChange={() => setCycle('secondaire')}
                      disabled={register.isPending}
                    />
                    Secondaire
                  </label>
                </fieldset>

                <div className="login-screen-field">
                  <label htmlFor="register-fullname">Nom du directeur ou fondateur</label>
                  <input
                    id="register-fullname"
                    name="fullName"
                    autoComplete="name"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    disabled={register.isPending}
                    placeholder="Nom et prénoms"
                  />
                </div>

                <div className="login-screen-field">
                  <label htmlFor="register-email">E-mail professionnel</label>
                  <input
                    id="register-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={register.isPending}
                    placeholder="directeur@ecole.ci"
                  />
                </div>

                <div className="login-screen-field">
                  <label htmlFor="register-password">Mot de passe</label>
                  <PasswordInput
                    id="register-password"
                    name="password"
                    variant="login"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={register.isPending}
                    placeholder="12 caractères minimum"
                  />
                </div>

                {errorMessage ? (
                  <p className="login-screen-error" role="alert">
                    {errorMessage}
                  </p>
                ) : null}

                {drenaQuery.isError ? (
                  <p className="login-screen-error" role="alert">
                    Impossible de charger la liste des DREN.{' '}
                    <button
                      type="button"
                      className="outline-btn"
                      onClick={() => {
                        void drenaQuery.refetch();
                      }}
                    >
                      Réessayer
                    </button>
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="login-screen-submit"
                  disabled={register.isPending || !drenaId || establishmentName.trim().length < 3}
                >
                  {register.isPending ? (
                    <>
                      <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                      Envoi de la demande…
                    </>
                  ) : (
                    'Transmettre l’inscription'
                  )}
                </button>
              </form>
            )}

            <p className="login-screen-note">
              Déjà un compte ? <a href={loginHref}>Se connecter</a>
              {' · '}
              <a href={publicPortalUrl(publicRoutes.contact)}>Assistance</a>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}