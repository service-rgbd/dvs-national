import { type FormEvent, useMemo, useState } from 'react';
import { BarChart3, CalendarDays, Download, FileText, Loader2, MapPinned, RefreshCw, Search, School, TrendingUp, ChevronLeft, ChevronRight, ArrowRight, AlertCircle } from 'lucide-react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';

import { AppPage } from '@/components/app/AppPage';
import { portalIcons } from '@/config/portal-icons';
import { StatisticsCharts } from '@/components/app/StatisticsCharts';
import { appRoutes } from '@/content/routes';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { REPORT_TYPE_LABELS, reportTypes, type ReportType } from '@/config/report-labels';
import { invalidateDocuments, invalidateReports } from '@/lib/query-sync';
import { useAuthMe, useGenerateReport, useGetAppStatistics, useListReports, type AppStatisticsResponse } from '@workspace/api-client-react';
import '@/styles/statistics.css';

const fmt=(n:number)=>n.toLocaleString('fr-FR');
const ratio=(n:number,d:number)=>d>0?(100*n/d).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'—';
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const date=(value?:string|null)=>{if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('fr-FR');};
const reportDownload=(id:string)=>`${import.meta.env.VITE_API_ORIGIN?.trim().replace(/\/+$/,'')??''}/api/documents/${encodeURIComponent(id)}/download`;
type Analytics=NonNullable<AppStatisticsResponse['analytics']>;

function Kpi({artwork,value,title,hint,href}:{artwork:string;value:number;title:string;hint:string;href:string}){
  return <Link href={href} className="insight-kpi">
    <div><span>{title}</span><strong>{fmt(value)}</strong><small>{hint}</small></div>
    <img src={artwork} alt="" width={40} height={40}/>
    <ArrowRight size={15} className="insight-kpi-arrow" aria-hidden="true"/>
  </Link>;
}

function Timeline({items}:{items:Analytics['monthlySubmissions']|undefined}){
  const max=Math.max(1,...(items??[]).map(x=>x.count));
  return <section className="insight-panel insight-timeline" aria-labelledby="insight-trend-title">
    <header className="insight-panel-head"><h2 id="insight-trend-title"><TrendingUp size={19} aria-hidden="true"/> Évolution des soumissions</h2><span>6 derniers mois · mois courant partiel</span></header>
    {!items?<p className="insight-empty">Historique non fourni par cette version du serveur.</p>:items.length===0?<p className="insight-empty">Historique indisponible.</p>:<>
      <div className="insight-months" role="list" aria-label="Nombre d’activités soumises par mois">
        {items.map((item,index)=>{const month=new Date(item.month+'-01T00:00:00Z');const label=month.toLocaleDateString('fr-FR',{month:'short',year:'2-digit',timeZone:'UTC'});return <div key={item.month} role="listitem" className={index===items.length-1?'insight-month is-current':'insight-month'} aria-label={`${label} : ${item.count} soumissions`}>
          <div className="insight-month-column"><strong>{fmt(item.count)}</strong><span style={{height:`${item.count/max*100}%`}} aria-hidden="true"/></div><small>{label}</small>
        </div>;})}
      </div>
      <p className="insight-note">Date de soumission effective, et non date prévue de sortie.</p>
    </>}
  </section>;
}

function Territory({items}:{items:Analytics['byDrena']|undefined}){
  const [search,setSearch]=useState('');
  const [sort,setSort]=useState<'activities'|'participation'|'name'>('activities');
  const [page,setPage]=useState(1);
  const rows=useMemo(()=>[...(items??[])].filter(x=>normalize(x.name+' '+x.regionName).includes(normalize(search))).sort((a,b)=>{
    if(sort==='name')return a.name.localeCompare(b.name,'fr');
    if(sort==='participation')return (b.establishmentsActive?b.participating/b.establishmentsActive:0)-(a.establishmentsActive?a.participating/a.establishmentsActive:0)||a.name.localeCompare(b.name,'fr');
    return b.activities-a.activities||a.name.localeCompare(b.name,'fr');
  }),[items,search,sort]);
  const size=8, pages=Math.max(1,Math.ceil(rows.length/size)), current=Math.min(page,pages);
  return <section className="insight-panel" aria-labelledby="insight-territory-title">
    <header className="insight-panel-head"><h2 id="insight-territory-title"><MapPinned size={19} aria-hidden="true"/> Répartition territoriale</h2><span>{items?`${fmt(items.length)} DREN représentées`:'Périmètre DVS'}</span></header>
    {!items?<p className="insight-empty">La ventilation par DREN nécessite la version mise à jour de l’API.</p>:<>
      <div className="insight-filters">
        <label className="insight-search"><Search size={17} aria-hidden="true"/><input aria-label="Rechercher une DREN ou une région" placeholder="DREN ou région…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></label>
        <label className="insight-sort"><span>Trier par</span><select value={sort} onChange={e=>{setSort(e.target.value as typeof sort);setPage(1);}}><option value="activities">Activités</option><option value="participation">Participation</option><option value="name">Nom</option></select></label>
      </div>
      {rows.length===0?<p className="insight-empty">{search?'Aucune DREN correspondante.':'Aucun établissement dans le périmètre.'}</p>:<div className="insight-table-scroll" tabIndex={0} aria-label="Tableau territorial, défilement horizontal si nécessaire">
        <table className="insight-table"><thead><tr><th scope="col">DREN / Région</th><th scope="col">Écoles actives</th><th scope="col">Participantes</th><th scope="col">Activités</th><th scope="col">Participation</th></tr></thead><tbody>
          {rows.slice((current-1)*size,current*size).map(x=><tr key={x.id}><th scope="row">{x.name}<small>{x.regionName}</small></th><td>{fmt(x.establishmentsActive)}</td><td>{fmt(x.participating)}</td><td><strong>{fmt(x.activities)}</strong></td><td><strong>{ratio(x.participating,x.establishmentsActive)}</strong></td></tr>)}
        </tbody></table>
      </div>}
      {rows.length>0&&<ul className="insight-territory-mobile" aria-label="Répartition territoriale">
        {rows.slice((current-1)*size,current*size).map(x=><li key={x.id}>
          <div className="insight-territory-name"><div><strong>{x.name}</strong><small>{x.regionName}</small></div><span>{ratio(x.participating,x.establishmentsActive)}</span></div>
          <dl><div><dt>Écoles actives</dt><dd>{fmt(x.establishmentsActive)}</dd></div><div><dt>Participantes</dt><dd>{fmt(x.participating)}</dd></div><div><dt>Activités</dt><dd>{fmt(x.activities)}</dd></div></dl>
        </li>)}
      </ul>}
      {pages>1&&<footer className="insight-pagination"><span>{rows.length} résultats · page {current}/{pages}</span><div><button type="button" className="insight-secondary" aria-label="Page précédente" disabled={current===1} onClick={()=>setPage(current-1)}><ChevronLeft size={17}/></button><button type="button" className="insight-secondary" aria-label="Page suivante" disabled={current===pages} onClick={()=>setPage(current+1)}><ChevronRight size={17}/></button></div></footer>}
      <p className="insight-note">DREN possédant des établissements dans le périmètre. Participation = écoles actives ayant au moins une activité visible.</p>
    </>}
  </section>;
}

export default function AppStatisticsPage(){
  const queryClient=useQueryClient();
  const {data:authData}=useAuthMe();
  const canGenerateReports=authData?.user.status==='active'&&authData.user.roles.some(role=>role.code==='dvs_director'||role.code==='dvs_staff');
  const [reportType,setReportType]=useState<ReportType>('monthly');
  const {data,isLoading,isError,isFetching,refetch,dataUpdatedAt}=useGetAppStatistics();
  const {data:reportsData,isLoading:reportsLoading,isError:reportsError,refetch:refetchReports}=useListReports({page:1,pageSize:10});
  const generateReport=useGenerateReport({mutation:{onSuccess:async()=>{await Promise.all([invalidateReports(queryClient),invalidateDocuments(queryClient)]);}}});
  const reports=reportsData?.data??[];
  const analytics=data?.analytics;
  const participation=data?.participation;
  function handleGenerate(e:FormEvent<HTMLFormElement>){e.preventDefault();if(canGenerateReports&&!generateReport.isPending)generateReport.mutate({data:{type:reportType}});}
  return <AppPage title="Statistiques" hideHeading className="ref-page ref-page--statistics insight-page">
    <AppProPageShell><div className="insight-workspace">
      <header className="insight-header">
        <span className="insight-mark" aria-hidden="true"><BarChart3 size={27}/></span>
        <div><p className="insight-eyebrow">PILOTAGE · DIRECTION DE LA VIE SCOLAIRE</p><h1>Observatoire statistique</h1><p className="insight-scope">{analytics?.scopeLabel??'Périmètre autorisé du compte'} · Indicateurs cumulés</p></div>
        <div className="insight-refresh"><span>{dataUpdatedAt?`Actualisé le ${date(analytics?.generatedAt??new Date(dataUpdatedAt).toISOString())}`:'Statistiques métier'}</span><button type="button" className="insight-secondary" disabled={isFetching} onClick={()=>void refetch()}><RefreshCw size={16} aria-hidden="true"/> {isFetching?'Actualisation…':'Actualiser'}</button></div>
      </header>
      {isLoading?<AppProLoading label="Chargement des statistiques…" inline/>:null}
      {isError&&!data?<AppProEmpty title="Statistiques indisponibles" description="Impossible de récupérer les indicateurs." action={<button type="button" className="insight-secondary" onClick={()=>void refetch()}>Réessayer</button>}/>:null}
      {isError&&data&&<p className="insight-error" role="alert"><AlertCircle size={17}/> Actualisation impossible. Dernière réponse disponible affichée.</p>}
      {data&&!isLoading&&<>
        <div className="insight-kpis" aria-label="Indicateurs cumulés">
          <Kpi artwork={portalIcons.establishment} value={data.kpis.establishments} title="Établissements" hint={participation?`${fmt(participation.establishmentsActive)} actifs`:'Référentiel'} href={appRoutes.establishments}/>
          <Kpi artwork={portalIcons.statistics} value={data.kpis.activities} title="Activités" hint="Activités visibles" href={appRoutes.activities}/>
          <Kpi artwork={portalIcons.messaging} value={data.kpis.requestsPending} title="Demandes en attente" hint="Brouillons et soumises" href={appRoutes.requests}/>
          <Kpi artwork={portalIcons.drenAnalysis} value={data.kpis.requestsUnderReview} title="En instruction" hint="En analyse et transmises" href={appRoutes.requests}/>
        </div>
        <div className="insight-grid insight-grid--summary">
          <section className="insight-panel insight-participation" aria-labelledby="insight-participation-title">
            <header className="insight-panel-head"><h2 id="insight-participation-title"><School size={19} aria-hidden="true"/> Participation des écoles</h2></header>
            {participation?<><div className="insight-participation-main"><strong>{ratio(participation.establishmentsWithActivity,participation.establishmentsActive)}</strong><span><b>{fmt(participation.establishmentsWithActivity)}</b> sur {fmt(participation.establishmentsActive)} écoles actives</span></div><div className="insight-progress" aria-hidden="true"><i style={{width:`${participation.establishmentsActive?Math.min(100,participation.establishmentsWithActivity/participation.establishmentsActive*100):0}%`}}/></div><p className="insight-note">Écoles actives ayant au moins une activité visible.</p></>:<p className="insight-empty">Indicateur indisponible.</p>}
          </section>
          <Timeline items={analytics?.monthlySubmissions}/>
        </div>
        <StatisticsCharts requestsByStatus={data.requestsByStatus} activitiesByType={data.activitiesByType}/>
        <Territory items={analytics?.byDrena}/>
      </>}
      <section className="insight-panel insight-reports" aria-labelledby="insight-report-title">
        <header className="insight-panel-head"><h2 id="insight-report-title"><FileText size={19} aria-hidden="true"/> Rapports et exports</h2><span>{reportsData?`${fmt(reportsData.pagination.total)} exports enregistrés`:'Historique'}</span></header>
        {canGenerateReports&&<form className="insight-report-form" onSubmit={handleGenerate}><div><label htmlFor="report-type">Type de rapport</label><select id="report-type" value={reportType} onChange={e=>setReportType(e.target.value as ReportType)}>{reportTypes.map(type=><option key={type} value={type}>{REPORT_TYPE_LABELS[type]}</option>)}</select></div><button className="insight-primary" type="submit" disabled={generateReport.isPending||!data}>{generateReport.isPending?<Loader2 size={16} className="animate-spin"/>:<Download size={16}/>} Générer le rapport</button></form>}
        <p className="insight-note">Export JSON privé : instantané des indicateurs cumulés, classé selon le type de rapport sélectionné.</p>
        {generateReport.isSuccess&&<p className="insight-success" role="status">Rapport enregistré dans les fichiers.</p>}
        {generateReport.isError&&<p className="insight-error" role="alert">Impossible de générer le rapport. Réessayez.</p>}
        {reportsLoading?<AppProLoading label="Chargement des rapports…" inline/>:reportsError?<div className="insight-error" role="alert">Historique indisponible. <button type="button" className="insight-secondary" onClick={()=>void refetchReports()}>Réessayer</button></div>:reports.length===0?<p className="insight-empty">Aucun rapport enregistré.</p>:<ul className="insight-report-list">{reports.map(report=><li key={report.id}><span className="insight-report-icon"><FileText size={20} aria-hidden="true"/></span><div><strong>{REPORT_TYPE_LABELS[report.type as ReportType]??report.type}</strong><small><CalendarDays size={13} aria-hidden="true"/> Créé le {date(report.createdAt)} · {date(report.periodStart)} – {date(report.periodEnd)}</small></div>{report.documentId&&<a className="insight-secondary" href={reportDownload(report.documentId)} download><Download size={16} aria-hidden="true"/> Télécharger</a>}</li>)}</ul>}
      </section>
    </div></AppProPageShell>
  </AppPage>;
}
