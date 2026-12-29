import {
  ArrowRight, BarChart3, Bell, BookOpen, Building2, CalendarDays,
  ChevronRight, ClipboardCheck, FileText, Images, LockKeyhole,
  MessageCircleQuestion, School, ShieldCheck,
} from 'lucide-react';
import { Link } from 'wouter';

import { PublicPage } from '@/components/portal/PublicPage';
import { ActionButton } from '@/components/public/ActionButton';
import { exposesAgentsAccess } from '@/config/agents-portal';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import '@/styles/services-directory.css';

const publicServices = [
  { title: 'Activités scolaires', description: 'Consulter les activités autorisées.', icon: CalendarDays, href: publicRoutes.activites },
  { title: 'Galerie des sorties', description: 'Voir les photos et vidéos publiées.', icon: Images, href: publicRoutes.galerieSorties },
  { title: 'Établissements', description: 'Trouver un établissement scolaire.', icon: School, href: publicRoutes.etablissements },
  { title: 'Documents publics', description: 'Consulter les circulaires et ressources.', icon: FileText, href: publicRoutes.documents },
  { title: 'Statistiques', description: 'Explorer les chiffres de la vie scolaire.', icon: BarChart3, href: publicRoutes.statistiques },
  { title: 'Contact et assistance', description: 'Contacter les services de la DVS.', icon: MessageCircleQuestion, href: publicRoutes.contact },
] as const;

const agentServices = [
  { title: 'Activités et autorisations', icon: ClipboardCheck },
  { title: 'Médias et rapports', icon: FileText },
  { title: 'Suivi et statistiques', icon: BarChart3 },
  { title: 'Notifications et échéances', icon: Bell },
] as const;

const workflow = [
  { title: 'Établissement', text: 'Prépare et dépose le dossier de sortie.', icon: School },
  { title: 'DREN', text: 'Examine le dossier dans son périmètre.', icon: Building2 },
  { title: 'Direction de la Vie Scolaire', text: 'Instruit la décision et autorise la publication.', icon: ShieldCheck },
] as const;

export default function ServicesPage() {
  const content = publicPageContent.services;
  const agentsAccessible = exposesAgentsAccess();

  return (
    <PublicPage title={content.title} description={content.description} seoDescription={content.seoDescription}
      variant="editorial" breadcrumbs={[{ label: 'Accueil', href: publicRoutes.home }, { label: content.title }]}>
      <div className="services-directory">
        <header className="services-directory__intro">
          <div>
            <p className="services-directory__eyebrow">Plateforme PNIGVS</p>
            <h1>Services de la vie scolaire</h1>
            <p className="services-directory__lead">Accédez aux informations et aux démarches de la vie scolaire.</p>
          </div>
          <div className="services-directory__intro-icon" aria-hidden="true"><BookOpen size={52} strokeWidth={1.3} /></div>
        </header>

        <section className="services-directory__section" aria-labelledby="services-public-heading">
          <div className="services-directory__heading">
            <h2 id="services-public-heading">Accès publics</h2>
            <span className="services-directory__access"><span aria-hidden="true" /> Sans connexion</span>
          </div>
          <ul className="services-directory__links">
            {publicServices.map(({ title, description, icon: Icon, href }) => (
              <li key={href}>
                <Link href={href} className="services-directory__link">
                  <span className="services-directory__icon"><Icon size={23} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span className="services-directory__link-text">
                    <strong>{title}</strong>
                    <span>{description}</span>
                  </span>
                  <ChevronRight className="services-directory__arrow" size={20} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="services-directory__lower">
          <section className="services-directory__section services-directory__agents" aria-labelledby="services-agent-heading">
            <div className="services-directory__heading">
              <h2 id="services-agent-heading">Espace agents</h2>
              <span className="services-directory__restricted"><LockKeyhole size={14} aria-hidden="true" /> Réservé</span>
            </div>
            <p className="services-directory__note">Services accessibles selon le rôle de chaque agent habilité.</p>
            <ul className="services-directory__tools">
              {agentServices.map(({ title, icon: Icon }) => (
                <li key={title}><Icon size={19} strokeWidth={1.8} aria-hidden="true" /><span>{title}</span></li>
              ))}
            </ul>
            {agentsAccessible && (
              <ActionButton href={publicRoutes.espaceAgents}>Se connecter <ArrowRight size={17} aria-hidden="true" /></ActionButton>
            )}
          </section>

          <section className="services-directory__section" aria-labelledby="services-flow-heading">
            <div className="services-directory__heading"><h2 id="services-flow-heading">Circuit d’autorisation</h2></div>
            <ol className="services-directory__workflow">
              {workflow.map(({ title, text, icon: Icon }) => (
                <li key={title}>
                  <span className="services-directory__step"><Icon size={20} aria-hidden="true" strokeWidth={1.8} /></span>
                  <div><strong>{title}</strong><p>{text}</p></div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="services-directory__learn" aria-labelledby="services-learn-heading">
          <img src="/login/vie-scolaire-classe.png" alt="Élèves en classe" loading="lazy" />
          <div>
            <h2 id="services-learn-heading">Comprendre la vie scolaire</h2>
            <p>Découvrez le rôle de la DVS et le fonctionnement de la plateforme.</p>
            <Link href={publicRoutes.vieScolaire} className="services-directory__learn-link">En savoir plus <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
