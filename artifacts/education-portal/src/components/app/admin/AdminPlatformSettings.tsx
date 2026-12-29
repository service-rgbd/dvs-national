import { Archive, BarChart3, Bell, ClipboardList, HardDrive, LockKeyhole, MessageSquare, ShieldCheck, Video, WifiOff } from 'lucide-react';
import { ARCHIVE_RULES, NOTIFICATION_RULE, PENDING_ANALYSIS, STATS_RULE } from '@/config/admin-rules';
import '@/styles/settings-v2.css';
import { OperationalArchiveManager } from './OperationalArchiveManager';

const RULES = [
  { key: 'Statistiques', value: STATS_RULE, Icon: BarChart3 },
  { key: 'Archives', value: `Conservation : ${ARCHIVE_RULES.retention}.`, Icon: Archive },
  { key: 'Vidéos', value: `Durée maximale : ${ARCHIVE_RULES.videoMax}.`, Icon: Video },
  { key: 'Notifications', value: NOTIFICATION_RULE, Icon: Bell },
];
const PLANNED_ICONS = { backup: HardDrive, offline: WifiOff, '2fa': ShieldCheck, sms: MessageSquare } as const;

export function AdminPlatformSettings() {
  return (
    <div className="admin-platform-settings settings-v2">
      <OperationalArchiveManager />
      <div className="settings-admin-intro">
        <span className="settings-readonly"><LockKeyhole size={13} aria-hidden="true"/>Référentiel en lecture seule</span>
        <p>Règles de référence et sujets à étudier. Aucun réglage technique ne se modifie ici.</p>
      </div>
      <section className="settings-admin-section" aria-labelledby="admin-settings-current">
        <header className="settings-admin-header"><span className="settings-panel-icon"><ShieldCheck size={22} aria-hidden="true"/></span><div><h2 id="admin-settings-current">Règles de référence</h2><p>Cadre administratif, distinct de l’état technique des services.</p></div></header>
        <dl className="settings-admin-rows">
          {RULES.map(({ key, value, Icon }) => (
            <div key={key}>
              <dt><Icon size={20} strokeWidth={1.8} aria-hidden="true"/><strong>{key}</strong></dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="settings-admin-section settings-admin-section--planned" aria-labelledby="admin-settings-review">
        <header className="settings-admin-header">
          <span className="settings-panel-icon"><ClipboardList size={22} aria-hidden="true"/></span>
          <div><h2 id="admin-settings-review">À analyser ensemble</h2><p>Sujets de travail, sans indication d’activation.</p></div>
          <span className="settings-planned-count">{PENDING_ANALYSIS.length} sujets</span>
        </header>
        <ul className="settings-admin-planned">
          {PENDING_ANALYSIS.map(item => {
            const Icon = PLANNED_ICONS[item.id as keyof typeof PLANNED_ICONS] ?? ClipboardList;
            return <li key={item.id}><Icon size={19} strokeWidth={1.8} aria-hidden="true"/><span>{item.label}</span><span className="settings-planned-status">{item.status}</span></li>;
          })}
        </ul>
      </section>
    </div>
  );
}
