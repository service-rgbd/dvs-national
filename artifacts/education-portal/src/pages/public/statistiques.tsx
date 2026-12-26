import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import '@/styles/institutional-public.css';
import '@/styles/observatory.css';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Building2, CalendarDays, ChartNoAxesColumn, MapPinned, Search, School } from 'lucide-react';
import { Link } from 'wouter';
import { PublicPage } from '@/components/portal/PublicPage';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import { getGetPublicStatisticsQueryKey, useGetPublicStatistics } from '@workspace/api-client-react';
import { loadPublicObservatory } from '@/lib/public-observatory';
import { PUBLIC_STATS_TTL } from '@/lib/public-query-cache';

const fmt = (value: number | null | undefined) => value == null ? '—' : value.toLocaleString('fr-FR');
const percent = (value: number, total: number) => total > 0 ? Math.round(1000 * value / total) / 10 : null;
const pct = (value: number | null) => value == null ? '—' : `${value.toLocaleString('fr-FR')} %`;
const dateLabel = (value?: string | Date) => {
  if (!value) return null;
  const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d.toLocaleString('fr-CI',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Abidjan'});
};
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

type ViewRow = { id: string; name: string; total: number | null; active: number; activities: number | null };
type Dimension = 'drena' | 'region';
type Sort = 'total' | 'active' | 'activities' | 'name';

export default function StatistiquesPage() {
  const content = publicPageContent.statistiques;
  const national = useGetPublicStatistics({query: {queryKey:getGetPublicStatisticsQueryKey(),staleTime:PUBLIC_STATS_TTL}});
  const territories = useQuery({queryKey:['public-observatory-v1'],queryFn:({signal})=>loadPublicObservatory(signal),staleTime:PUBLIC_STATS_TTL,retry:false});
  const [dimension,setDimension] = useState<Dimension>('drena');
  const [sort,setSort] = useState<Sort>('active');
  const [search,setSearch] = useState('');
  const obs = territories.data;
  const aggregate = national.data;
  const total = obs?.establishments ?? aggregate?.establishments ?? null;
  const active = obs?.active ?? aggregate?.establishmentsActive ?? null;
  const nationalMismatch = Boolean(obs && aggregate && (obs.establishments !== aggregate.establishments || obs.active !== aggregate.establishmentsActive));
  const rows: ViewRow[] = useMemo(() => {
    if (obs) {
      if (dimension === 'region') return obs.regions;
      const known = new Set(obs.drena.map(row => row.id));
      // Keep known directorates with no active establishments; never invent an unlisted DREN.
      const zeroRows = (aggregate?.byDrena ?? []).filter(row => !known.has(row.id) && row.establishmentsActive === 0)
        .map(row => ({ id: row.id, name: row.name, total: 0, active: 0, activities: obs.activities !== null && obs.unmatchedActivities === 0 ? 0 : null }));
      return [...obs.drena, ...zeroRows];
    }
    if (dimension === 'drena' && aggregate?.byDrena?.length) return aggregate.byDrena.map(row=>({id:row.id,name:row.name,total:null,active:row.establishmentsActive,activities:null}));
    return [];
  },[obs,aggregate,dimension]);
  const filtered = useMemo(()=>rows.filter(r=>normalize(r.name).includes(normalize(search.trim()))).slice().sort((a,b)=>{
    if(sort==='name') return a.name.localeCompare(b.name,'fr');
    return (b[sort] ?? -1)-(a[sort] ?? -1)||a.name.localeCompare(b.name,'fr');
  }),[rows,search,sort]);
  const visibleRegions = obs?.regions.filter(row=>row.id!=='__unknown__').length;
  const visibleDrena = obs?.drena.filter(row=>row.id!=='__unknown__').length ?? (aggregate?.byDrena?.length || null);
  const refreshed = dateLabel(obs?.readAt ?? aggregate?.updatedAt);
  const maxActive = Math.max(1,...rows.map(r=>r.active));
  const hasData=total!==null;
  const busy=territories.isPending || national.isPending;
  function switchDimension(view: Dimension) { setDimension(view); setSearch(''); }
  return (
    <PublicPage title={content.title} description={content.description} seoDescription={content.seoDescription} variant="editorial" breadcrumbs={[{label:'Accueil',href:publicRoutes.home},{label:content.title}]}>
      <div className="pnigvs-editorial observatory">
        <header className="obs-heading">
          <p className="obs-kicker">DIRECTION DE LA VIE SCOLAIRE · DONNÉES PUBLIQUES</p>
          <h1 className="public-title-with-icon"><PublicRubricMark kind="statistics"/><span>Observatoire de la vie scolaire</span></h1>
          <p>Indicateurs PNIGVS par DREN et territoire.</p>
          <div className="obs-meta"><span><MapPinned size={16} aria-hidden="true"/> Côte d’Ivoire · Référentiel PNIGVS</span>{refreshed && <span><CalendarDays size={16} aria-hidden="true"/> {obs ? 'Consulté le' : 'Mis à jour le'} {refreshed}</span>}<button type="button" className="outline-btn" disabled={national.isFetching||territories.isFetching} onClick={()=>{void Promise.all([national.refetch(),territories.refetch()]);}}>{national.isFetching||territories.isFetching?'Actualisation…':'Actualiser'}</button></div>
        </header>
        {busy && !hasData && <p className="obs-status" role="status">Chargement des données publiques…</p>}
        {!busy && !hasData && <div className="obs-status" role="alert">Les indicateurs ne sont pas disponibles pour le moment. <button type="button" onClick={()=>{national.refetch();territories.refetch();}}>Réessayer</button></div>}
        <section className="obs-section" aria-labelledby="obs-national-title">
          <div className="obs-section-head"><h2 id="obs-national-title">Vue nationale</h2><span>Référentiel public · couverture réelle</span></div>
          <div className="obs-kpis">
            <div><Building2 size={23} aria-hidden="true"/><strong>{fmt(total)}</strong><span>Établissements recensés</span></div>
            <div><School size={23} aria-hidden="true"/><strong>{fmt(active)}</strong><span>Établissements actifs{active!==null && total!==null && total>0 ? ' · '+pct(percent(active,total)) : ''}</span></div>
            <div><CalendarDays size={23} aria-hidden="true"/><strong>{fmt(obs?.activities)}</strong><span>Activités publiées</span></div>
            <div><MapPinned size={23} aria-hidden="true"/><strong>{fmt(visibleDrena)}{obs && aggregate?.byDrena?.length && aggregate.byDrena.length>=Number(visibleDrena) ? `/${fmt(aggregate.byDrena.length)}` : ''}</strong><span>DREN {obs ? (visibleDrena===1 ? 'représentée' : 'représentées') : 'dans les indicateurs'}{visibleRegions!==undefined ? ` · ${fmt(visibleRegions)} territoire${visibleRegions===1?'':'s'}` : ''}</span></div>
          </div>
          <p className="obs-small">Périmètre : référentiel PNIGVS public, non exhaustif à l’échelle nationale.</p>
          {nationalMismatch && <p className="obs-status" role="status">Totaux divergents : la vue territoriale repose sur les fiches publiques recensées.</p>}
        </section>
        <section className="obs-section obs-territory" aria-labelledby="obs-territory-title">
          <div className="obs-section-head"><h2 id="obs-territory-title">Répartition territoriale</h2><span>{dimension==='drena'?'Directions régionales (DREN)':'Régions et districts administratifs'}</span></div>
          <div className="obs-toolbar">
            <div className="obs-tabs" role="group" aria-label="Répartition géographique">
              <button type="button" aria-pressed={dimension==='drena'} onClick={()=>switchDimension('drena')}>Par DREN</button>
              <button type="button" aria-pressed={dimension==='region'} onClick={()=>switchDimension('region')}>Par territoire</button>
            </div>
            <label className="obs-search"><Search size={18} aria-hidden="true"/><input aria-label={dimension==='drena'?'Rechercher une DREN':'Rechercher un territoire'} value={search} onChange={e=>setSearch(e.target.value)} placeholder={dimension==='drena'?'Rechercher une DREN':'Rechercher un territoire'}/></label>
            <label className="obs-sort"><span className="visually-hidden">Classer les territoires</span><select aria-label="Classer les territoires" value={sort} onChange={e=>setSort(e.target.value as Sort)}><option value="active">Établissements actifs</option><option value="total">Établissements recensés</option><option value="activities">Activités publiées</option><option value="name">Ordre alphabétique</option></select></label>
          </div>
          {rows.length>0 ? <div className="obs-table-scroll"><table className="obs-table"><caption className="visually-hidden">Répartition des établissements et activités publiées par {dimension==='drena'?'DREN':'territoire'}</caption><thead><tr><th scope="col">{dimension==='drena'?'DREN':'Territoire'}</th><th scope="col">Recensés</th><th scope="col">Actifs</th><th scope="col">Activités</th><th scope="col">Part des actifs</th></tr></thead><tbody>
          {filtered.map(row=><tr key={row.id}><th scope="row">{row.id==='__unknown__'?row.name:<Link href={`${publicRoutes.etablissements}?${dimension==='drena'?'drena':'region'}=${encodeURIComponent(row.name)}`}>{row.name}<ArrowUpRight size={13} aria-hidden="true"/></Link>}</th><td data-label="Recensés">{fmt(row.total)}</td><td data-label="Actifs"><span className="obs-bar-value">{fmt(row.active)}</span><span className="obs-bar" aria-hidden="true"><i style={{width:`${100*row.active/maxActive}%`}}/></span></td><td data-label="Activités">{fmt(row.activities)}</td><td data-label="Part des actifs">{active!==null && row.active<=active ? pct(percent(row.active,active)):'—'}</td></tr>)}
          {filtered.length===0 && <tr><td colSpan={5}>Aucun territoire ne correspond à la recherche.</td></tr>}
          </tbody></table></div> : <div className="obs-status" role="status">{busy?'Chargement de la couverture territoriale…':`La ventilation par ${dimension==='drena'?'DREN':'territoire'} n’est pas disponible pour le moment.`}{territories.isError && <button type="button" onClick={()=>territories.refetch()}>Réessayer</button>}</div>}
          <p className="obs-small">{rows.length>0 && <>{fmt(filtered.length)} territoire{filtered.length!==1?'s':''} affiché{filtered.length!==1?'s':''} · </>}« — » : donnée indisponible. DREN et territoire administratif sont distincts.</p>
        </section>
        <section className="obs-section" aria-labelledby="obs-activities-title">
          <div className="obs-section-head"><h2 id="obs-activities-title">Activités scolaires publiées</h2><Link href={publicRoutes.activites}>Consulter les activités <ArrowUpRight size={15}/></Link></div>
          {obs?.activities!=null ? <div className="obs-activity-grid"><div className="obs-participation"><ChartNoAxesColumn size={24} aria-hidden="true"/><strong>{fmt(obs.schoolsWithActivities)}</strong><span>Écoles avec au moins une activité publiée</span>{obs.unmatchedActivities ? <p className="obs-small">{fmt(obs.unmatchedActivities)} activité(s) sans rapprochement avec l’annuaire.</p>:null}</div><ul className="obs-types">{obs.activityTypes.map(r=><li key={r.label}><span>{r.label}</span><span className="obs-type-bar" aria-hidden="true"><i style={{width:`${obs.activities!>0?100*r.count/obs.activities!:0}%`}}/></span><strong>{fmt(r.count)}</strong></li>)}{!obs.activityTypes.length && <li>Aucune activité publiée.</li>}</ul></div> : <p className="obs-status">Répartition indisponible.</p>}
        </section>
        <details className="obs-method"><summary>Sources, définitions et périmètre</summary><p>Sources : statistiques publiques, annuaire et activités publiées du PNIGVS. Le rapprochement territorial repose sur les identifiants des établissements et leurs rattachements enregistrés. Un établissement actif est un établissement dont le statut est actif dans le référentiel ; seuls les enregistrements publiés sont comptés pour les activités. Les données non disponibles ne sont jamais remplacées par zéro.</p><p>La ventilation issue de l’annuaire est calculée seulement lorsque toutes les pages ont pu être récupérées (jusqu’à 1 000 fiches). Au-delà, une agrégation serveur est nécessaire.</p></details>
      </div>
    </PublicPage>
  );
}
