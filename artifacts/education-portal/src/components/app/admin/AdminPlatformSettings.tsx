import { ARCHIVE_RULES, NOTIFICATION_RULE, PENDING_ANALYSIS, STATS_RULE } from '@/config/admin-rules';

export function AdminPlatformSettings() {
  return (
    <div className="admin-home adx-block">
      <section className="admin-home-block">
        <h3>Règles en vigueur</h3>
        <dl className="admin-home-meta">
          <div>
            <dt>Statistiques</dt>
            <dd>{STATS_RULE}</dd>
          </div>
          <div>
            <dt>Archives</dt>
            <dd>Conservation {ARCHIVE_RULES.retention}.</dd>
          </div>
          <div>
            <dt>Vidéos</dt>
            <dd>Durée maximale {ARCHIVE_RULES.videoMax}.</dd>
          </div>
          <div>
            <dt>Notifications</dt>
            <dd>{NOTIFICATION_RULE}</dd>
          </div>
        </dl>
      </section>
      <section className="admin-home-block">
        <h3>À analyser ensemble</h3>
        <dl className="admin-home-meta">
          {PENDING_ANALYSIS.map((item) => (
            <div key={item.id}>
              <dt>{item.label}</dt>
              <dd>{item.status}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
