import { FormEvent, useState } from 'react';
import { BarChart3, CalendarDays, Download, Loader2 } from 'lucide-react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';

import { AppPage } from '@/components/app/AppPage';
import { portalIcons } from '@/config/portal-icons';
import { StatisticsCharts } from '@/components/app/StatisticsCharts';
import { appRoutes } from '@/content/routes';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { DashSurface } from '@/components/dash/DashSurface';
import { REPORT_TYPE_LABELS, reportTypes, type ReportType } from '@/config/report-labels';
import { invalidateDocuments, invalidateReports } from '@/lib/query-sync';
import '@/styles/statistics.css';
import {
  useAuthMe,
  useGenerateReport,
  useGetAppStatistics,
  useListReports,
} from '@workspace/api-client-react';

function formatReportDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR');
}

function KpiCard({
  artwork,
  value,
  title,
  hint,
  href,
  link,
}: {
  artwork: string;
  value: number;
  title: string;
  hint: string;
  href: string;
  link: string;
}) {
  return (
    <Link href={href} className="stats-board-kpi">
      <div className="stats-board-kpi-top">
        <span className="stats-board-kpi-art">
          <img src={artwork} alt="" width={56} height={56} />
          <b>{value.toLocaleString('fr-FR')}</b>
        </span>
        <span>
          <strong>{title}</strong>
          <em>{hint}</em>
        </span>
      </div>
      <span className="stats-board-kpi-go">{link} →</span>
    </Link>
  );
}

export default function AppStatisticsPage() {
  const queryClient = useQueryClient();
  const { data: authData } = useAuthMe();
  const roleCodes = authData?.user.roles.map((role) => role.code) ?? [];
  const canGenerateReports = roleCodes.some(
    (code) => code === 'dvs_director' || code === 'dvs_staff',
  );

  const [reportType, setReportType] = useState<ReportType>('monthly');

  const { data, isLoading, isError, refetch } = useGetAppStatistics();
  const { data: reportsData, isLoading: reportsLoading } = useListReports({
    page: 1,
    pageSize: 10,
  });

  const generateReport = useGenerateReport({
    mutation: {
      onSuccess: async () => {
        await Promise.all([invalidateReports(queryClient), invalidateDocuments(queryClient)]);
      },
    },
  });

  function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    generateReport.mutate({ data: { type: reportType } });
  }

  const reports = reportsData?.data ?? [];
  const exportCount = reportsData?.pagination.total ?? reports.length;
  const periodDate = new Date();
  const rawPeriod = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(periodDate);
  const periodLabel = rawPeriod.charAt(0).toUpperCase() + rawPeriod.slice(1);
  const rawMonth = new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(periodDate);
  const monthLabel = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);

  return (
    <AppPage
      title="Statistiques"
      hideHeading
      className="ref-page ref-page--statistics stats-board-page"
    >
      <header className="stats-board-top">
        <div>
          <nav className="stats-board-crumbs" aria-label="Fil d'Ariane">
            <Link href={appRoutes.app}>Accueil</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">Statistiques</span>
          </nav>
          <div className="stats-board-title">
            <span className="stats-board-mark" aria-hidden="true">
              <BarChart3 size={22} strokeWidth={1.75} />
            </span>
            <div>
              <h1>Statistiques</h1>
              <p>Participation des écoles et exports de pilotage — périmètre national DVS.</p>
            </div>
          </div>
        </div>
        <div className="stats-board-period" aria-label="Période affichée">
          <CalendarDays size={16} aria-hidden="true" />
          <span>
            <small>Période</small>
            <strong>{periodLabel}</strong>
          </span>
        </div>
      </header>
      <AppProPageShell>
        {isLoading ? <AppProLoading label="Chargement des statistiques…" /> : null}

        {isError ? (
          <AppProEmpty
            title="Chargement impossible"
            description="Les statistiques métier sont indisponibles."
            action={
              <button type="button" className="dash-chip-btn" onClick={() => refetch()}>
                Réessayer
              </button>
            }
          />
        ) : null}

        {data && !isLoading ? (
          <>
            <section className="stats-board-kpis" aria-label="Indicateurs">
              <KpiCard
                artwork={portalIcons.establishment}
                value={data.kpis.establishments}
                title="Établissements"
                hint="Référentiel de votre périmètre"
                href={appRoutes.establishments}
                link="Voir le détail"
              />
              <KpiCard
                artwork={portalIcons.statistics}
                value={exportCount}
                title="Exports"
                hint="Cette période"
                href={`${appRoutes.documents}?section=rapport`}
                link="Voir les exports"
              />
              <KpiCard
                artwork={portalIcons.messaging}
                value={data.kpis.requestsPending}
                title="En attente"
                hint="À traiter"
                href={`${appRoutes.requests}?vue=open`}
                link="Voir la liste"
              />
              <KpiCard
                artwork={portalIcons.drenAnalysis}
                value={data.kpis.requestsUnderReview}
                title="En analyse"
                hint="Traitement en cours"
                href={appRoutes.requests}
                link="Voir le détail"
              />
            </section>

            <StatisticsCharts
              requestsByStatus={data.requestsByStatus}
              activitiesByType={data.activitiesByType}
              periodLabel={monthLabel}
            />
          </>
        ) : null}

        <div className="stats-reports">
          <DashSurface>
            <section className="stats-panel" aria-labelledby="reports-generate-heading">
              <header className="stats-report-head">
                <h2 id="reports-generate-heading">Générer un rapport</h2>
                <p>Export JSON des indicateurs, déposé dans les fichiers scolaires.</p>
              </header>

              {canGenerateReports ? (
                <form className="stats-report-form" onSubmit={handleGenerate}>
                  <label htmlFor="report-type">Type de rapport</label>
                  <select
                    id="report-type"
                    value={reportType}
                    onChange={(event) => setReportType(event.target.value as ReportType)}
                  >
                    {reportTypes.map((type) => (
                      <option key={type} value={type}>
                        {REPORT_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="dash-chip-btn" disabled={generateReport.isPending}>
                    {generateReport.isPending ? (
                      <>
                        <Loader2 className="animate-spin" size={14} aria-hidden="true" />
                        Génération…
                      </>
                    ) : (
                      'Générer le rapport'
                    )}
                  </button>
                </form>
              ) : (
                <p className="stats-muted">La génération de rapports est réservée aux profils DVS.</p>
              )}
            </section>
          </DashSurface>

          <DashSurface>
            <section className="stats-panel" aria-labelledby="reports-heading">
              <header className="stats-report-head">
                <h2 id="reports-heading">Rapports générés</h2>
                <p>{reports.length.toLocaleString('fr-FR')} export{reports.length > 1 ? 's' : ''} récent{reports.length > 1 ? 's' : ''}.</p>
              </header>

              {reportsLoading ? <AppProLoading label="Chargement des rapports…" inline /> : null}

              {!reportsLoading && reports.length === 0 ? (
                <p className="stats-muted">Aucun rapport enregistré pour le moment.</p>
              ) : null}

              {reports.length > 0 ? (
                <ul className="stats-report-list">
                  {reports.map((report) => (
                    <li key={report.id}>
                      <div>
                        <strong>{REPORT_TYPE_LABELS[report.type as ReportType] ?? report.type}</strong>
                        <span>
                          {formatReportDate(report.periodStart)} → {formatReportDate(report.periodEnd)}
                        </span>
                      </div>
                      {report.documentId ? (
                        <a
                          className="dash-chip-btn"
                          href={`/api/documents/${report.documentId}/download`}
                          download
                        >
                          <Download size={14} aria-hidden="true" />
                          Télécharger
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          </DashSurface>
        </div>
      </AppProPageShell>
    </AppPage>
  );
}
