import { useMemo, useState } from 'react';
import { BarChart3, ChartNoAxesCombined, MapPin, Search, X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useGetAppDashboard, useListAppEstablishments, useListRequests } from '@workspace/api-client-react';
import { AdminKpiTile } from '@/components/app/admin/AdminKpiTile';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { CHART_COLORS, buildMonthlyRequestSeries } from '@/components/app/dashboard/dashboard-chart-utils';
import { groupEstablishmentsByDren, uniqueRegions } from '@/lib/admin-analytics';
import { liveQueryHookOptions } from '@/lib/query-sync';
import { portalIcons } from '@/config/portal-icons';

function ChartTip({ active, payload, label }: {
  active?: boolean; payload?: { name?: string; value?: number }[]; label?: string;
}) {
  if (!active || !payload?.length) return null;
  return <div className="adx-tip">{label && <span>{label}</span>}{payload.map(item => <strong key={item.name}>{item.name} · {(item.value ?? 0).toLocaleString('fr-FR')}</strong>)}</div>;
}

const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr-FR');
const num = (value: number) => value.toLocaleString('fr-FR');

export function AdminAnalytics() {
  const dashboardQuery = useGetAppDashboard(liveQueryHookOptions());
  const firstQuery = useListAppEstablishments({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const listedTotal = firstQuery.data?.pagination.total;
  const secondQuery = useListAppEstablishments(
    { page: 2, pageSize: 100 }, { query: { ...liveQueryHookOptions().query, enabled: (listedTotal ?? 0) > 100 } },
  );
  const requestsQuery = useListRequests({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const [zone, setZone] = useState('all');
  const [search, setSearch] = useState('');

  const establishments = useMemo(() => {
    const records = [...(firstQuery.data?.data ?? []), ...(listedTotal !== undefined && listedTotal > 100 ? secondQuery.data?.data ?? [] : [])];
    return [...new Map(records.map(record => [record.id,record])).values()];
  }, [firstQuery.data?.data, secondQuery.data?.data, listedTotal]);
  const drenRows = useMemo(() => groupEstablishmentsByDren(establishments),[establishments]);
  const regions = useMemo(() => uniqueRegions(drenRows), [drenRows]);
  const scopeZone = regions.includes(zone) ? zone : 'all';
  const needle = fold(search.trim());
  const visibleRows = drenRows.filter(row => (scopeZone === 'all' || row.region === scopeZone) && (!needle || fold(`${row.drena} ${row.region}`).includes(needle)));
  const requests = requestsQuery.data?.data ?? [];
  // Un brouillon n'est pas une soumission : neutralise le fallback historique createdAt.
  const monthly = useMemo(() => buildMonthlyRequestSeries(requests.map(request => ({
    createdAt: request.submittedAt ?? '', submittedAt:request.submittedAt, decidedAt:request.decidedAt,
  })), 6),[requests]);
  const colleges = drenRows.reduce((sum,row)=>sum+row.college,0);
  const primaires = drenRows.reduce((sum,row)=>sum+row.primaire,0);
  const otherCycles = Math.max(0, establishments.length-colleges-primaires);
  const partial = listedTotal !== undefined && establishments.length < listedTotal;
  const requestsPartial = requestsQuery.data !== undefined && requestsQuery.data.pagination.total > requests.length;
  const cycleValue = (count:number) => !firstQuery.data ? '—' : partial ? `≥ ${num(count)}` : count;
  const kpis = dashboardQuery.data?.kpis;
  const loadingDirectory = firstQuery.isPending || ((listedTotal??0)>100 && secondQuery.isPending);
  const directoryError = firstQuery.isError || ((listedTotal??0)>100 && secondQuery.isError);

  if (dashboardQuery.isLoading && !dashboardQuery.data) return <AppProLoading label="Chargement de l’administration…" inline />;

  return <div className="admin-overview-v2">
    <section className="admin-overview-kpis" aria-labelledby="admin-kpi-heading">
      <header className="admin-section-heading"><h2 id="admin-kpi-heading"><BarChart3 size={20} aria-hidden="true"/> Vue du périmètre DVS</h2></header>
      {dashboardQuery.isError&&!dashboardQuery.data&&<p className="admin-overview-note" role="alert">Indicateurs DVS indisponibles. <button type="button" onClick={()=>void dashboardQuery.refetch()}>Réessayer</button></p>}
      <div className="admin-kpi-grid">
        <AdminKpiTile label="Établissements" value={kpis?.establishments ?? listedTotal ?? '—'} hint="Périmètre DVS" artwork={portalIcons.establishment}/>
        <AdminKpiTile label="Secondaire" value={cycleValue(colleges)} hint="Collèges et lycées" glyph="graduation"/>
        <AdminKpiTile label="Primaire" value={cycleValue(primaires)} hint="Écoles primaires" glyph="school"/>
        <AdminKpiTile label="Dossiers en cours" value={kpis ? kpis.requestsPending+kpis.requestsUnderReview : '—'} hint="Circuit administratif" artwork={portalIcons.dossierAInstruire}/>
        <AdminKpiTile label="Activités suivies" value={kpis?.activities??'—'} hint="Périmètre DVS" artwork={portalIcons.registeredActivity}/>
      </div>
      {directoryError&&<p className="admin-overview-note" role="status">Le référentiel territorial n’a pas pu être chargé entièrement.</p>}
      {partial&&<p className="admin-overview-note">≥ : minimum recensé. {num(establishments.length)} établissements chargés sur {num(listedTotal!)}.</p>}
      {otherCycles>0&&<p className="admin-overview-note">{num(otherCycles)} établissement{otherCycles===1?'':'s'} d’un autre cycle ou non classé{otherCycles===1?'':'s'} parmi les données chargées.</p>}
    </section>

    <div className="admin-analysis-grid">
      <section className="admin-overview-panel admin-request-trend" aria-labelledby="admin-trend-heading">
        <header className="admin-section-heading"><div><h2 id="admin-trend-heading"><ChartNoAxesCombined size={20} aria-hidden="true"/> Évolution des dossiers</h2><p>{requestsPartial?`Échantillon : ${num(requests.length)} dossiers sur ${num(requestsQuery.data!.pagination.total)}.`:'6 derniers mois'}</p></div></header>
        {requestsQuery.isError&&!requestsQuery.data ? <p className="admin-overview-empty">Historique indisponible.</p> : requestsQuery.isPending ? <p className="admin-overview-empty">Chargement de l’historique…</p> : <>
          <div className="admin-chart-legend"><span><i/>Soumis</span><span><i/>Décisions</span></div>
          <div className="admin-trend-chart" aria-label="Courbes des soumissions et décisions">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={monthly} margin={{top:12,right:10,left:0,bottom:0}}>
                <CartesianGrid stroke="#e8efeb" vertical={false}/>
                <XAxis dataKey="label" tick={{fill:'#63756b',fontSize:11}} axisLine={false} tickLine={false}/>
                <YAxis allowDecimals={false} tick={{fill:'#63756b',fontSize:11}} axisLine={false} tickLine={false} width={28}/>
                <Tooltip content={<ChartTip/>}/>
                <Line type="monotone" dataKey="soumis" name="Soumis" stroke={CHART_COLORS.primary} strokeWidth={2.5} dot={{r:3}} isAnimationActive={false}/>
                <Line type="monotone" dataKey="tranchés" name="Décisions" stroke={CHART_COLORS.warning} strokeWidth={2.5} dot={{r:3}} isAnimationActive={false}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
          <span className="sr-only">{monthly.map(row=>`${row.label} : ${row.soumis} soumis, ${row.tranchés} décisions`).join(' ; ')}</span>
        </>}
      </section>

      <section className="admin-overview-panel admin-dren-section" aria-labelledby="admin-dren-heading">
        <header className="admin-section-heading"><div><h2 id="admin-dren-heading"><MapPin size={20} aria-hidden="true"/> Répartition DREN</h2><p>{num(visibleRows.length)} direction{visibleRows.length===1?'':'s'} recensée{visibleRows.length===1?'':'s'}{partial?' · données partielles':''}</p></div></header>
        <div className="admin-dren-filters">
          <label className="admin-dren-search"><Search size={17} aria-hidden="true"/><span className="sr-only">Rechercher une DREN</span><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Rechercher une DREN…" /></label>
          <label className="admin-dren-zone"><span className="sr-only">Zone administrative</span><select value={scopeZone} onChange={event=>setZone(event.target.value)}><option value="all">Toutes les zones</option>{regions.map(region=><option key={region} value={region}>{region}</option>)}</select></label>
          {(needle||scopeZone!=='all')&&<button className="admin-dren-clear" type="button" onClick={()=>{setSearch('');setZone('all')}} aria-label="Effacer les filtres"><X size={17} aria-hidden="true"/></button>}
        </div>
        {visibleRows.length===0 ? <p className="admin-overview-empty">{loadingDirectory?'Chargement des DREN…':directoryError?'Référentiel indisponible.':needle||scopeZone!=='all'?'Aucune direction correspondant aux filtres.':'Aucune direction recensée.'}</p> :
          <div className="admin-dren-table-wrap">
            <table className="admin-dren-table">
              <caption className="sr-only">Établissements chargés par direction et zone administratives</caption>
              <thead><tr><th scope="col">Direction / zone</th><th scope="col">Établ.</th><th scope="col">Secondaire</th><th scope="col">Primaire</th></tr></thead>
              <tbody>{visibleRows.map(row=><tr key={row.key}>
                <th scope="row"><strong>{row.drena}</strong><small>{row.region}</small></th>
                <td data-label="Établ.">{num(row.total)}</td><td data-label="Secondaire">{num(row.college)}</td><td data-label="Primaire">{num(row.primaire)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
        {partial&&<p className="admin-overview-note">Les nombres représentent les établissements chargés, non des totaux exhaustifs par DREN.</p>}
      </section>
    </div>
  </div>;
}
