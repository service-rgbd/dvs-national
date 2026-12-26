import { FormEvent, useState } from 'react';
import { Link, useSearch } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Loader2, LockKeyhole, ShieldCheck, UserPlus } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { agentsAppUrl, publicPortalUrl } from '@/config/agents-portal';
import { appRoutes, publicRoutes } from '@/content/routes';
import { usePageSeo } from '@/hooks/use-page-seo';
import { safeAppReturnTo } from '@/lib/end-session';
import { ApiError, authMe, useAuthLogin } from '@workspace/api-client-react';
import { AuthPageShell } from './AuthPageShell';

export default function LoginPage() {
  const search = useSearch();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  usePageSeo({ title: 'Connexion PNIGVS', description: 'Accédez à votre espace de travail de la Direction de la Vie Scolaire.' });

  const login = useAuthLogin({
    mutation: {
      onSuccess: async (payload) => {
        queryClient.clear();
        try {
          // Réutilise le client API configuré : jamais le fallback HTML de Pages.
          const session = await authMe({ responseType: 'json', cache: 'no-store' });
          if (!session?.user?.id || session.user.id !== payload.user.id || session.user.status !== 'active') {
            throw new Error('Session non confirmée');
          }
          window.location.assign(agentsAppUrl(safeAppReturnTo(search)));
        } catch {
          setErrorMessage('La session n’a pas pu être confirmée. Réessayez ou contactez l’assistance.');
        }
      },
      onError: (error) => {
        if (error instanceof ApiError && error.status === 429) {
          setErrorMessage('Trop de tentatives. Patientez avant de réessayer.');
          return;
        }
        if (error instanceof ApiError) {
          const data = error.data as { error?: { message?: string } } | null;
          setErrorMessage(data?.error?.message ?? 'Identifiants incorrects ou compte non autorisé.');
          return;
        }
        setErrorMessage('Connexion impossible. Vérifiez votre connexion réseau.');
      },
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 8) {
      setErrorMessage('Renseignez votre adresse e-mail et votre mot de passe.');
      return;
    }
    login.mutate({ data: { email: email.trim(), password } });
  }

  return (
    <AuthPageShell kind="login">
      <div className="login-screen-intro">
        <span className="login-screen-symbol"><LockKeyhole size={22} strokeWidth={1.8} aria-hidden="true" /></span>
        <p className="login-screen-eyebrow">Espace professionnel</p>
        <h1>Connexion</h1>
        <p>Accédez à votre espace de travail.</p>
      </div>
      <form className="login-screen-form" onSubmit={handleSubmit} noValidate aria-busy={login.isPending}>
        <div className="login-screen-field">
          <label htmlFor="login-email">Adresse e-mail professionnelle</label>
          <input id="login-email" name="email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} disabled={login.isPending} placeholder="prenom.nom@exemple.ci" maxLength={255} />
        </div>
        <div className="login-screen-field">
          <div className="login-screen-label-row">
            <label htmlFor="login-password">Mot de passe</label>
            <a href={publicPortalUrl(publicRoutes.contact)} className="login-screen-forgot">Mot de passe oublié ?</a>
          </div>
          <PasswordInput id="login-password" name="password" variant="login" autoComplete="current-password" required minLength={8} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} disabled={login.isPending} placeholder="Votre mot de passe" />
        </div>
        {errorMessage && <p className="login-screen-error" role="alert">{errorMessage}</p>}
        <button type="submit" className="login-screen-submit" disabled={login.isPending}>
          {login.isPending ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Connexion en cours…</> : <>Se connecter <ArrowRight size={18} aria-hidden="true" /></>}
        </button>
      </form>
      <p className="login-screen-trust"><ShieldCheck size={16} aria-hidden="true" /> Espace réservé aux personnes autorisées.</p>
      <div className="login-screen-note"><span>Nouveau responsable d’établissement ?</span><Link href={appRoutes.register}><UserPlus size={16} aria-hidden="true" /> Inscrire mon école</Link></div>
    </AuthPageShell>
  );
}
