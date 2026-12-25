import { FormEvent, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { REPORT_TYPE_LABELS, reportTypes, type ReportType } from '@/config/report-labels';
import { invalidateDocuments, invalidateReports } from '@/lib/query-sync';
import { useAuthMe, useGenerateReport, useListReports } from '@workspace/api-client-react';

function formatReportDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR');
}

export function FilesReportsPanel() {
  const queryClient = useQueryClient();
  const { data: authData } = useAuthMe();
  const canGenerate = (authData?.user.roles.map((role) => role.code) ?? []).some(
    (code) => code === 'dvs_director' || code === 'dvs_staff',
  );
  const [reportType, setReportType] = useState<ReportType>('monthly');
  const { data: reportsData, isLoading } = useListReports({ page: 1, pageSize: 20 });
  const generateReport = useGenerateReport({
    mutation: {
      onSuccess: async () => {
        await Promise.all([invalidateReports(queryClient), invalidateDocuments(queryClient)]);
      },
    },
  });

  const reports = reportsData?.data ?? [];

  function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    generateReport.mutate({ data: { type: reportType } });
  }

  return (
    <div className="files-reports">
      {canGenerate ? (
        <form className="files-report-form" onSubmit={handleGenerate}>
          <label htmlFor="files-report-type">Type de rapport</label>
          <select
            id="files-report-type"
            value={reportType}
            onChange={(event) => setReportType(event.target.value as ReportType)}
          >
            {reportTypes.map((type) => (
              <option key={type} value={type}>
                {REPORT_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
          <button type="submit" className="files-report-submit" disabled={generateReport.isPending}>
            {generateReport.isPending ? (
              <>
                <Loader2 className="animate-spin" size={14} aria-hidden="true" /> Génération
              </>
            ) : (
              'Générer'
            )}
          </button>
        </form>
      ) : (
        <p className="files-muted">Consultation des rapports du périmètre.</p>
      )}

      {isLoading ? <AppProLoading label="Chargement des rapports…" inline /> : null}

      {!isLoading && reports.length === 0 ? <p className="files-muted">Aucun rapport.</p> : null}

      {reports.length > 0 ? (
        <ul className="files-report-list">
          {reports.map((report) => (
            <li key={report.id}>
              <span>
                <strong>{REPORT_TYPE_LABELS[report.type as ReportType] ?? report.type}</strong>
                <em>
                  {formatReportDate(report.periodStart)} → {formatReportDate(report.periodEnd)}
                </em>
              </span>
              {report.documentId ? (
                <a href={`/api/documents/${report.documentId}/download`} download>
                  <Download size={14} aria-hidden="true" />
                  Télécharger
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
