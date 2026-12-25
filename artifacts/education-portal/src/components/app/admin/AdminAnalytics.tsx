import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useGetAppDashboard,
  useListAppEstablishments,
  useListRequests,
} from '@workspace/api-client-react';

import { AdminKpiTile } from '@/components/app/admin/AdminKpiTile';
import { CHART_COLORS, buildMonthlyRequestSeries } from '@/components/app/dashboard/dashboard-chart-utils';
import { groupEstablishmentsByDren, uniqueRegions } from '@/lib/admin-analytics';
import { liveQueryHookOptions } from '@/lib/query-sync';

import { portalIcons } from '@/config/portal-icons';

function ChartTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="adx-tip">
      {label ? <span>{label}</span> : null}
      {payload.map((item) => (
        <strong key={item.name}>
          {item.name} · {(item.value ?? 0).toLocaleString('fr-FR')}
        </strong>
      ))}
    </div>
  );
}

export function AdminAnalytics() {
  const { data: dashboard, isLoading } = useGetAppDashboard(liveQueryHookOptions());
  const { data: pageOne } = useListAppEstablishments({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const listedTotal = pageOne?.pagination.total ?? 0;
  const { data: pageTwo } = useListAppEstablishments(
    { page: 2, pageSize: 100 },
    { query: { ...liveQueryHookOptions().query, enabled: listedTotal > 100 } },
  );
  const { data: requestsData } = useListRequests({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const [zone, setZone] = useState('all');

  const establishments = useMemo(
    () => [...(pageOne?.data ?? []), ...(pageTwo?.data ?? [])],
    [pageOne?.data, pageTwo?.data],
  );
  const drenRows = useMemo(() => groupEstablishmentsByDren(establishments), [establishments]);
  const regions = useMemo(() => uniqueRegions(drenRows), [drenRows]);
  const visibleRows = zone === 'all' ? drenRows : drenRows.filter((row) => row.region === zone);
  const monthly = useMemo(
    () => buildMonthlyRequestSeries(requestsData?.data ?? [], 6),
    [requestsData?.data],
  );

  const colleges = drenRows.reduce((sum, row) => sum + row.college, 0);
  const primaires = drenRows.reduce((sum, row) => sum + row.primaire, 0);
  const kpis = dashboard?.kpis;

  if (isLoading && !dashboard) {
    return <p className="adx-empty">Chargement…</p>;
  }

  return (
    <>
      <section className="adx-block adx-block--national-kpis">
        <h2>Vue nationale</h2>
        <p>Chiffres du périmètre DVS.</p>
        <div className="adx-kpis adx-kpis--tiles">
          <AdminKpiTile
            label="Établissements"
            value={kpis?.establishments ?? listedTotal}
            hint={`${drenRows.length.toLocaleString('fr-FR')} DREN`}
            artwork={portalIcons.establishment}
          />
          <AdminKpiTile label="Collèges" value={colleges} hint="Cycle 2" glyph="school" />
          <AdminKpiTile label="Primaire" value={primaires} hint="Cycle 1" glyph="school" />
          <AdminKpiTile
            label="Dossiers"
            value={(kpis?.requestsPending ?? 0) + (kpis?.requestsUnderReview ?? 0)}
            hint="En cours"
            artwork={portalIcons.dossierAInstruire}
          />
          <AdminKpiTile
            label="Activités"
            value={kpis?.activities ?? 0}
            hint="Sorties"
            artwork={portalIcons.registeredActivity}
          />
        </div>
      </section>

      <section className="adx-block">
        <h2>Demandes — 6 mois</h2>
        <p>Soumis et tranchés.</p>
        <div className="adx-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#eef1f4" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
              <Tooltip content={<ChartTip />} />
              <Line type="monotone" dataKey="soumis" name="Soumis" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="tranchés" name="Tranchés" stroke={CHART_COLORS.warning} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="adx-block">
        <div className="adx-toolbar">
          <div>
            <h2>DREN</h2>
            <p>
              {visibleRows.length.toLocaleString('fr-FR')} direction
              {visibleRows.length > 1 ? 's' : ''}
            </p>
          </div>
          <label className="adx-field">
            <span className="sr-only">Zone</span>
            <select value={zone} onChange={(event) => setZone(event.target.value)}>
              <option value="all">Toutes les zones</option>
              {regions.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
          </label>
        </div>
        {visibleRows.length === 0 ? (
          <p className="adx-empty">Aucune DREN à afficher.</p>
        ) : (
          <>
          <div className="adx-table-wrap adx-desktop">
            <table className="adx-table">
              <thead>
                <tr>
                  <th scope="col">Zone</th>
                  <th scope="col">DREN</th>
                  <th scope="col">Établ.</th>
                  <th scope="col">Collèges</th>
                  <th scope="col">Primaire</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.region}</td>
                    <td>{row.drena}</td>
                    <td>{row.total.toLocaleString('fr-FR')}</td>
                    <td>{row.college.toLocaleString('fr-FR')}</td>
                    <td>{row.primaire.toLocaleString('fr-FR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="adx-mobile-list" aria-label="DREN par zone">
            {visibleRows.map((row) => (
              <li key={row.key}>
                <strong>{row.drena}</strong>
                <p className="adx-muted">{row.region}</p>
                <p>
                  {row.total.toLocaleString('fr-FR')} établ. · {row.college.toLocaleString('fr-FR')} collèges ·{' '}
                  {row.primaire.toLocaleString('fr-FR')} primaire
                </p>
              </li>
            ))}
          </ul>
          </>
        )}
      </section>
    </>
  );
}
