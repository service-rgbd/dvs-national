import type { ReactNode } from 'react';
import { ArrowUpRight, Headphones } from 'lucide-react';
import { DvsLogo } from '@/components/brand/DvsLogo';
import { institution } from '@/config/institution';
import { publicPortalUrl } from '@/config/agents-portal';
import { publicRoutes } from '@/content/routes';
import './login.css';

export function AuthPageShell({ kind, children }: { kind: 'login' | 'register'; children: ReactNode }) {
  const registration = kind === 'register';
  return (
    <div className={`login-screen login-screen--${registration ? 'register' : 'agent'}`}>
      <header className="login-screen-top">
        <a href={publicPortalUrl(publicRoutes.home)} className="login-screen-brand">
          <DvsLogo className="login-screen-mark" />
          <span><strong>{institution.platform.name} · {institution.direction.shortName}</strong><small>{institution.direction.fullName}</small></span>
        </a>
        <a href={publicPortalUrl(publicRoutes.home)} className="login-screen-back">Portail public <ArrowUpRight size={15} aria-hidden="true" /></a>
      </header>
      <div className="login-screen-body">
        <aside className="login-screen-visual" aria-label="Vie scolaire en Côte d’Ivoire">
          <img className="login-screen-photo" src="/login/vie-scolaire-classe.png" alt="Élèves en classe en Côte d’Ivoire" decoding="async" />
          <div className="login-screen-visual-overlay" aria-hidden="true" />
          <div className="login-screen-visual-copy">
            <p className="login-screen-kicker"><span aria-hidden="true" /> Direction de la Vie Scolaire</p>
            <p className="login-screen-visual-title">{registration ? 'Une école, un espace de travail.' : 'Au service de la vie scolaire.'}</p>
            <p className="login-screen-visual-caption">{registration ? 'Rejoignez le réseau des établissements.' : 'Gérez vos activités et vos démarches en un seul endroit.'}</p>
          </div>
        </aside>
        <main className="login-screen-panel" id="main-content">
          <div className="login-screen-form-wrap">
            {children}
          </div>
        </main>
      </div>
      <footer className="login-screen-foot">
        <span>{institution.platform.name} · {institution.direction.shortName}</span>
        <a href={publicPortalUrl(publicRoutes.contact)}><Headphones size={15} aria-hidden="true" /> Assistance</a>
      </footer>
    </div>
  );
}
