import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import { ArrowRight, BarChart3, BookOpen, Building2, ClipboardList, Image, MapPinned, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'wouter';
import { PublicPage } from '@/components/portal/PublicPage';
import { agentsLoginUrl } from '@/config/agents-portal';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import '@/styles/vie-scolaire-editorial.css';

const missions = [
  { Icon: ClipboardList, title: 'Encadrer les activités', text: 'Accompagner les établissements dans la préparation et le suivi de leurs activités scolaires.' },
  { Icon: ShieldCheck, title: 'Organiser les autorisations', text: 'Inscrire chaque demande dans un circuit de validation entre établissement, DREN et DVS.' },
  { Icon: Users, title: 'Valoriser la vie scolaire', text: 'Mettre en lumière les initiatives éducatives dont la publication a été autorisée.' },
];
const steps = [
  { title: 'Établissement', action: 'Déposer le dossier', text: 'Préparation de la demande et des pièces justificatives.' },
  { title: 'DREN', action: 'Examiner la demande', text: 'Contrôle de conformité et transmission de l’avis.' },
  { title: 'Direction de la Vie Scolaire', action: 'Prendre une décision', text: 'Validation, demande de correction ou rejet motivé.' },
  { title: 'Établissement', action: 'Recevoir la notification', text: 'Consultation de la décision dans l’espace agents.' },
];
const resources = [
  { Icon: BookOpen, title: 'Activités scolaires', text: 'Consulter les fiches publiques des activités.', href: publicRoutes.activites },
  { Icon: Image, title: 'Galerie des sorties', text: 'Découvrir les photos et vidéos publiées.', href: publicRoutes.galerieSorties },
  { Icon: Building2, title: 'Annuaire des établissements', text: 'Rechercher un établissement référencé.', href: publicRoutes.etablissements },
  { Icon: BarChart3, title: 'Observatoire de la vie scolaire', text: 'Explorer les indicateurs nationaux et territoriaux.', href: publicRoutes.statistiques },
];

export default function VieScolairePage() {
  const content = publicPageContent.vieScolaire;
  return (
    <PublicPage title={content.title} description={content.description} seoDescription={content.seoDescription} variant="editorial" breadcrumbs={[{label:'Accueil',href:publicRoutes.home},{label:content.title}]}>
      <div className="vie-editorial">
        <header className="vie-intro">
          <div className="vie-intro-copy">
            <p className="vie-kicker">Direction de la Vie Scolaire · Côte d’Ivoire</p>
            <h1 className="public-title-with-icon"><PublicRubricMark kind="school-life"/><span>La vie scolaire</span></h1>
            <p className="vie-lead">Encadrer les activités, accompagner les établissements et valoriser les initiatives éducatives au service de la réussite des élèves.</p>
            <div className="vie-actions">
              <Link className="vie-primary" href={publicRoutes.activites}>Découvrir les activités <ArrowRight size={18} aria-hidden="true"/></Link>
              <a className="vie-text-link" href="#parcours">Comprendre la démarche <ArrowRight size={16} aria-hidden="true"/></a>
            </div>
          </div>
          <figure className="vie-illustration">
            <img src="/home/programme-national.jpg" alt="Élèves participant à une activité scolaire" loading="eager" decoding="async"/>
            <figcaption>Illustration du programme de la vie scolaire.</figcaption>
          </figure>
        </header>
        <nav className="vie-contents" aria-label="Sommaire de la page">
          <span>Dans cette page</span>
          <a href="#missions">Missions</a>
          <a href="#parcours">Circuit d’autorisation</a>
          <a href="#ressources">Informations publiques</a>
        </nav>
        <section id="missions" className="vie-section" aria-labelledby="vie-missions-title">
          <div className="vie-section-intro">
            <p className="vie-kicker">Nos missions</p>
            <h2 id="vie-missions-title">Accompagner la vie scolaire</h2>
            <p>La plateforme PNIGVS contribue à la coordination entre les établissements et les services de la Direction de la Vie Scolaire.</p>
          </div>
          <ul className="vie-missions">
            {missions.map(({Icon,title,text})=><li key={title}><Icon size={25} strokeWidth={1.7} aria-hidden="true"/><div><h3>{title}</h3><p>{text}</p></div></li>)}
          </ul>
        </section>
        <section id="parcours" className="vie-section vie-process" aria-labelledby="vie-process-title">
          <div className="vie-section-intro">
            <p className="vie-kicker">Démarches des établissements</p>
            <h2 id="vie-process-title">Le circuit d’autorisation</h2>
            <p>Une demande suit les étapes administratives avant toute décision de la DVS.</p>
          </div>
          <ol className="vie-steps">
            {steps.map((step,index)=><li key={step.action}><span className="vie-step-number">{String(index+1).padStart(2,'0')}</span><div><p className="vie-step-actor">{step.title}</p><h3>{step.action}</h3><p>{step.text}</p></div></li>)}
          </ol>
          <div className="vie-agent-access"><div><h3>Vous représentez un établissement ?</h3><p>Accédez à votre espace pour déposer et suivre vos demandes.</p></div><a className="vie-primary" href={agentsLoginUrl()}>Connexion à l’espace agents <ArrowRight size={18} aria-hidden="true"/></a></div>
        </section>
        <section id="ressources" className="vie-section" aria-labelledby="vie-resources-title">
          <div className="vie-section-intro"><p className="vie-kicker">Consultation publique</p><h2 id="vie-resources-title">Explorer les informations</h2><p>Retrouvez les ressources disponibles directement sur le portail.</p></div>
          <ul className="vie-resources">
            {resources.map(({Icon,title,text,href})=><li key={href}><Link href={href}><Icon size={23} strokeWidth={1.7} aria-hidden="true"/><div><h3>{title}</h3><p>{text}</p></div><ArrowRight size={18} aria-hidden="true"/></Link></li>)}
          </ul>
        </section>
        <aside className="vie-help"><MapPinned size={24} aria-hidden="true"/><div><h2>Besoin d’informations ?</h2><p>Contactez la Direction de la Vie Scolaire pour toute question relative aux démarches.</p></div><Link href={publicRoutes.contact} className="vie-text-link">Contacter la DVS <ArrowRight size={17} aria-hidden="true"/></Link></aside>
      </div>
    </PublicPage>
  );
}
