import { useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowRight, Bell, Building2, CalendarDays, Camera, ChevronDown, CircleHelp, ClipboardCheck, FileText, Headphones, Mail, Search, ShieldCheck, Users, BarChart3, X, type LucideIcon } from 'lucide-react';
import { useAuthMe } from '@workspace/api-client-react';
import { AppPage } from '@/components/app/AppPage';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { DrenContactButton } from '@/components/app/layout/DrenContactButton';
import { institution } from '@/config/institution';
import { getHelpGuide, matchesHelpTopic, type HelpIcon } from '@/content/help-topics';
import '@/styles/app-help.css';

const ICONS: Record<HelpIcon, LucideIcon> = {
  calendar: CalendarDays, photos: Camera, documents: FileText, school: Building2, decisions: ClipboardCheck,
  charts: BarChart3, accounts: Users, bell: Bell, shield: ShieldCheck,
};

export function HelpContent({ roleCodes, regionalContact }: { roleCodes: string[]; regionalContact?: ReactNode }) {
  const { label, topics } = getHelpGuide(roleCodes);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const results = topics.filter(topic => matchesHelpTopic(topic, search));
  return (
    <div className="pnigvs-help">
      <div className="pnigvs-help-intro">
        <span className="pnigvs-help-mark"><CircleHelp size={27} strokeWidth={1.75} aria-hidden="true" /></span>
        <div><p>Assistance PNIGVS</p><h2>Comment pouvons-nous vous aider ?</h2><span>Guides adaptés à votre profil : <strong>{label}</strong></span></div>
      </div>
      <div className="pnigvs-help-layout">
        <div className="pnigvs-help-main">
          <label className="pnigvs-help-search" htmlFor="pnigvs-help-search">
            <Search size={19} aria-hidden="true" />
            <input id="pnigvs-help-search" value={search} onChange={event => { setSearch(event.target.value); setExpanded(null); }} placeholder="Rechercher : activité, photo, compte…" type="search" aria-label="Rechercher dans les guides" />
            {search && <button type="button" aria-label="Effacer la recherche" onClick={() => { setSearch(''); setExpanded(null); }}><X size={18} aria-hidden="true"/></button>}
          </label>
          <div className="pnigvs-help-list-heading"><h3>Guides pratiques</h3><span role="status">{results.length} guide{results.length !== 1 ? 's' : ''}</span></div>
          <div className="pnigvs-help-topics">
            {results.map(topic => {
              const Icon = ICONS[topic.icon];
              const open = expanded === topic.id;
              return <article key={topic.id} className={open ? 'pnigvs-help-topic is-open' : 'pnigvs-help-topic'}>
                <h4><button type="button" aria-expanded={open} aria-controls={'help-topic-' + topic.id} onClick={() => setExpanded(open ? null : topic.id)}>
                  <span className="pnigvs-help-topic-icon"><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></span>
                  <span className="pnigvs-help-topic-copy"><strong>{topic.title}</strong><small>{topic.summary}</small></span>
                  <ChevronDown className="pnigvs-help-chevron" size={19} aria-hidden="true"/>
                </button></h4>
                <div id={'help-topic-' + topic.id} className="pnigvs-help-answer" hidden={!open}>
                  <ol>{topic.steps.map(step => <li key={step}>{step}</li>)}</ol>
                  <Link href={topic.href}>{topic.action} <ArrowRight size={15} aria-hidden="true" /></Link>
                </div>
              </article>;
            })}
            {results.length === 0 && <div className="pnigvs-help-empty"><Search size={25} aria-hidden="true"/><p>Aucun guide correspondant.</p><button type="button" onClick={()=>setSearch('')}>Afficher tous les guides</button></div>}
          </div>
        </div>
        <aside className="pnigvs-help-aside" aria-label="Contacts et sécurité">
          <div className="pnigvs-help-support">
            <Headphones size={25} aria-hidden="true"/>
            <h3>Besoin d’un accompagnement ?</h3>
            <p>Pour une question sur votre accès ou votre dossier, adressez-vous à votre responsable ou à la DVS.</p>
            {regionalContact}
            <dl><dt>Coordonnées institutionnelles DVS</dt><dd><a href={'mailto:'+institution.contact.dvs.email}><Mail size={16} aria-hidden="true"/>{institution.contact.dvs.email}</a></dd><dd><a href={'tel:'+institution.contact.dvs.phone.replace(/\s/g,'')}>{institution.contact.dvs.phone}</a></dd><dd>{institution.contact.dvs.hours}</dd></dl>
          </div>
          <div className="pnigvs-help-note"><ShieldCheck size={22} aria-hidden="true"/><div><strong>Votre sécurité</strong><p>Ne communiquez jamais votre mot de passe ou un code de vérification dans une demande d’aide.</p></div></div>
        </aside>
      </div>
    </div>
  );
}

export default function AppHelpPage() {
  const { data, isLoading } = useAuthMe();
  const codes = data?.user?.roles.map(role => role.code) ?? [];
  return (
    <AppPage title="Centre d’aide" breadcrumb={[{ label: 'Aide' }]} className="pnigvs-help-page">
      {isLoading ? <AppProLoading label="Chargement de votre aide…" inline /> : <HelpContent roleCodes={codes} regionalContact={<DrenContactButton variant="chip" />} />}
    </AppPage>
  );
}
