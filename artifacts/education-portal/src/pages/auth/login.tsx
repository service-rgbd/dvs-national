import { FormEvent, useState } from 'react';
import { Link, useSearch } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Globe, Headphones, Loader2, Lock, Mail, ShieldCheck, UserPlus, UserRound } from 'lucide-react';

import { PasswordInput } from '@/components/auth/PasswordInput';
import { DvsLogo } from '@/components/brand/DvsLogo';
import { institution } from '@/config/institution';
import { agentsAppUrl, publicPortalUrl } from '@/config/agents-portal';
import { appRoutes, publicRoutes } from '@/content/routes';
import { usePageSeo } from '@/hooks/use-page-seo';
import { safeAppReturnTo } from '@/lib/end-session';
import { useAuthLogin } from '@workspace/api-client-react';
import { ApiError } from '@workspace/api-client-react';

import './login.css';

/** Visuel institutionnel — élèves en classe (PNIGVS). */
const LOGIN_COVER_SRC = '/login/vie-scolaire-classe.png';

export default function LoginPage() {
  const search = useSearch();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  usePageSeo({
    title: 'Connexion PNIGVS',
    description: 'Connexion sécurisée à l\'application métier de la Direction de la Vie Scolaire.',
  });

  const login = useAuthLogin({
    mutation: {
      onSuccess: async () => {
        queryClient.clear();
        const sessionCheck = await fetch('/api/auth/me', { credentials: 'include' });
        if (!sessionCheck.ok) {
          setErrorMessage(
            'Connexion acceptée mais la session n’a pas été enregistrée. Réessayez depuis login-agent.voyagesdecouvertes-menaet.ci (navigation privée si besoin).',
          );
          return;
        }
        window.location.assign(agentsAppUrl(safeAppReturnTo(search)));
      },
      onError: (error) => {
        if (error instanceof ApiError && error.status === 429) {
          setErrorMessage(
            'Le serveur d’authentification se réveille. Patientez une dizaine de secondes, puis réessayez.',
          );
          return;
        }
        if (error instanceof ApiError) {
          const data = error.data as { error?: { message?: string } } | null;
          setErrorMessage(data?.error?.message ?? 'Identifiants incorrects ou compte non autorisé.');
          return;
        }
        setErrorMessage('Connexion impossible. Vérifiez votre connexion réseau et que l\'API est démarrée.');
      },
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    login.mutate({ data: { email: email.trim(), password } });
  }

  return (
    <div className="login-screen login-screen--agent">
      <header className="login-screen-top">
        <a href={publicPortalUrl(publicRoutes.home)} className="login-screen-brand">
          <DvsLogo className="login-screen-mark" />
          <span>
            <strong>
              {institution.platform.name} – {institution.direction.shortName}
            </strong>
            <small>{institution.direction.fullName}</small>
          </span>
        </a>
        <a href={publicPortalUrl(publicRoutes.home)} className="login-screen-back">
          <Globe size={16} strokeWidth={2} aria-hidden="true" />
          Portail public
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
            <p className="eyebrow">
              <ShieldCheck size={14} strokeWidth={2.25} aria-hidden="true" />
              Plateforme institutionnelle
            </p>
            <h1>Bienvenue sur votre espace agents</h1>
            <p>La gestion et le pilotage de la vie scolaire réunis dans un espace unique.</p>
            <span className="login-screen-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
        </aside>

        <main className="login-screen-panel" id="main-content">
          <div className="login-screen-form-wrap">
            <header>
              <span className="login-screen-user" aria-hidden="true">
                <UserRound size={22} strokeWidth={1.75} />
              </span>
              <div>
                <h2>Connexion</h2>
                <p>Identifiez-vous pour accéder à votre espace de travail.</p>
              </div>
            </header>

            <form className="login-screen-form" onSubmit={handleSubmit} noValidate>
              <div className="login-screen-field">
                <label htmlFor="login-email">
                  <Mail size={15} strokeWidth={2} aria-hidden="true" />
                  Adresse e-mail professionnelle
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={login.isPending}
                  placeholder="prenom.nom@dvs.ci"
                />
              </div>

              <div className="login-screen-field">
                <label htmlFor="login-password">
                  <Lock size={15} strokeWidth={2} aria-hidden="true" />
                  Mot de passe
                </label>
                <PasswordInput
                  id="login-password"
                  name="password"
                  variant="login"
                  autoComplete="current-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={login.isPending}
                  placeholder="Votre mot de passe"
                />
                <a className="login-screen-forgot" href={publicPortalUrl(publicRoutes.contact)}>
                  Mot de passe oublié ?
                </a>
              </div>

              {errorMessage ? (
                <p className="login-screen-error" role="alert">
                  {errorMessage}
                </p>
              ) : null}

              <button type="submit" className="login-screen-submit" disabled={login.isPending}>
                {login.isPending ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    Connexion en cours…
                  </>
                ) : (
                  <>
                    Se connecter
                    <ArrowRight size={18} strokeWidth={2.25} aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <p className="login-screen-trust">
              <ShieldCheck size={15} strokeWidth={2.25} aria-hidden="true" />
              Connexion protégée et sécurisée
            </p>

            <p className="login-screen-note">
              <Link href={appRoutes.register}>
                <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
                S’inscrire avec sa DREN
              </Link>
              <a href={publicPortalUrl(publicRoutes.contact)}>
                <Headphones size={16} strokeWidth={2} aria-hidden="true" />
                Assistance
              </a>
            </p>
          </div>
        </main>
      </div>

      <footer className="login-screen-foot">
        <p>
          {institution.platform.name} – {institution.direction.shortName} · Plateforme institutionnelle
        </p>
      </footer>
    </div>
  );
}
