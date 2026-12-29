import { useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import {
  BarChart3, Bell, Building2, CalendarDays, Camera, CheckCircle2, Circle,
  ChevronRight, ClipboardList, Clock3, FileEdit, FolderOpen, ImageIcon, Mail,
  MapPin, Plus, School, Send, Video,
} from 'lucide-react';
import type { ActivitySummary, AppDashboardProfile, ActivityParticipation, MediaPublicationSummary, NotificationItem, RequestSummary } from '@workspace/api-client-react';
import type { AppModuleId } from '@/config/app-modules';
import type { RequestActorKind } from '@/config/request-permissions';
import { REQUEST_STATUS_LABELS } from '@/config/workflow-labels';
import { MEDIA_STATUS_LABELS, mediaStatusBadgeClass } from '@/config/media-publication-status-filters';
import { activityRubricVisual } from '@/config/activity-rubrics';
import { appRoutes } from '@/content/routes';
import { type ActionWorkload, type CircuitStep, type DashboardKpiItem, type StatusCount } from '@/lib/pilotage';
import { portalIcons } from '@/config/portal-icons';
import { buildMonthlyRequestSeries } from '@/components/app/dashboard/dashboard-chart-utils';
import '@/styles/dashboard-home-v2.css';

const KPI_ICONS = { inbox: Mail, draft: FileEdit, review: ClipboardList, forward: Send, approved: CheckCircle2, buildings: Building2, activities: CalendarDays, camera: Camera, image: ImageIcon } as const;
const formatNumber = (value: string | number) => typeof value === 'number' ? value.toLocaleString('fr-FR') : value;
const shortDate = (value: string) => new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateValue = (value?: string | null) => value && Number.isFinite(new Date(value).getTime()) ? new Date(value) : null;
const monthLabel = (value: Date) => value.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

type DashboardHomeProps = {
  actor: RequestActorKind; profile: AppDashboardProfile; kpis: DashboardKpiItem[]; roleKpis: DashboardKpiItem[];
  accessible: AppModuleId[]; workload: ActionWorkload; circuit: CircuitStep[];
  countsKnown: boolean; countsPartial: boolean; statusCounts: Record<string,number>; requests: RequestSummary[]; requestsPartial: boolean; requestsError: boolean; requestsAvailable: boolean; queue: RequestSummary[];
  activities: ActivitySummary[]; activitiesAvailable: boolean; activitiesPartial: boolean; activitiesError: boolean;
  activityBreakdown: StatusCount[]; breakdownPartial: boolean;
  calendarMonth: 'current' | 'next'; onCalendarMonth: (month: 'current'|'next') => void;
  calendarItems: ActivitySummary[]; calendarTotal?: number; calendarLoading: boolean; calendarError: boolean; monthError: boolean;
  mediaPartial: boolean; mediaError: boolean; mediaTotal?: number; unknownPhase: number; albums: MediaPublicationSummary[];
  notifications: NotificationItem[]; notificationsError: boolean; participation?: ActivityParticipation;
  canCreateActivity: boolean; onCreateActivity: () => void; greetingName?: string;
};

function artwork(item: DashboardKpiItem) {
  if (item.id === 'this-month') return null;
  if (item.icon === 'activities') return portalIcons.registeredActivity;
  if (item.icon === 'camera' || item.icon === 'image') return portalIcons.photosGallery;
  if (item.icon === 'buildings') return portalIcons.establishment;
  if (item.id === 'instruct') return portalIcons.dossierAInstruire;
  if (item.id === 'forward') return portalIcons.dossierTransmis;
  if (item.id === 'review') return portalIcons.drenAnalysis;
  if (item.id === 'rate') return portalIcons.statistics;
  if (item.id === 'decide') return portalIcons.dossierAInstruire;
  return null;
}

function Kpi({ item }: { item: DashboardKpiItem }) {
  const Icon = KPI_ICONS[item.icon];
  const mark = artwork(item);
  const PhaseIcon = item.id === 'photos-before' ? Camera : item.id === 'photos-after' ? ImageIcon : null;
  const mobileLabel = item.id === 'registered' ? 'Activités' : item.id === 'photos-before' ? 'Médias avant' : item.id === 'photos-after' ? 'Médias après' : item.id === 'this-month' ? 'Ce mois' : item.label;
  const body = <><div className="pdh-kpi-copy"><span className="pdh-kpi-label-full">{item.label}</span><span className="pdh-kpi-label-mobile">{mobileLabel}</span><strong>{formatNumber(item.value)}</strong></div><span className="pdh-kpi-art" aria-hidden="true">{mark ? <img src={mark} alt="" /> : <Icon size={30} strokeWidth={1.8}/>} {PhaseIcon&&<span className="pdh-kpi-phase"><PhaseIcon size={14} strokeWidth={2}/></span>}</span></>;
  return item.href ? <Link href={item.href} className="pdh-kpi" aria-label={`${item.label} : ${formatNumber(item.value)}`}>{body}</Link> : <article className="pdh-kpi">{body}</article>;
}

function SectionHeader({ icon, title, href, action, extra }: { icon: ReactNode; title: string; href?: string; action?: string; extra?: ReactNode }) {
  return <header className="pdh-section-head"><h2>{icon}{title}</h2>{extra}{href && <Link href={href}>{action ?? 'Tout voir'} <ChevronRight size={15} aria-hidden="true" /></Link>}</header>;
}

function ActivityRow({ item, locale = 'scheduled' }: { item: ActivitySummary; locale?: 'scheduled' | 'created' }) {
  const date = locale === 'scheduled' ? dateValue(item.scheduledAt) : dateValue(item.createdAt);
  const label = item.submittedAt ? 'Soumise' : 'Non soumise';
  return <li><Link className="pdh-row" href={appRoutes.activityDetail(item.id)}>
    <span className="pdh-date-badge" aria-hidden="true">{date ? <><strong>{date.getUTCDate()}</strong><small>{date.toLocaleDateString('fr-FR',{month:'short',timeZone:'UTC'}).replace('.','')}</small></> : <CalendarDays size={20}/>}</span>
    <span className="pdh-row-copy"><strong>{item.title}</strong><small>{item.establishmentName}</small><span className="pdh-row-location"><MapPin size={12} aria-hidden="true"/>{item.location || 'Lieu non renseigné'}</span></span>
    <span className={`pdh-status ${item.submittedAt?'is-sent':'is-pending'}`}>{label}</span><ChevronRight size={16} aria-hidden="true"/>
  </Link></li>;
}

function AlbumThumbnail({ album }: { album: MediaPublicationSummary }) {
  const [failed, setFailed] = useState(false);
  const path = album.coverDownloadUrl;
  const apiOrigin = import.meta.env.VITE_API_ORIGIN?.trim().replace(/\/+$/, '') ?? '';
  const url = path?.startsWith('/api/media-publications/files/') ? `${apiOrigin}${path}` : path;
  return <span className="pdh-album-thumb">
    {url && !failed && album.coverMediaType === 'photo' ? <img src={url} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)} /> :
      album.coverMediaType === 'video' ? <Video size={30} aria-hidden="true"/> : <ImageIcon size={30} aria-hidden="true"/>}
  </span>;
}

function AlbumRow({ album }: { album: MediaPublicationSummary }) {
  const phase = album.albumPhase === 'before' ? 'Avant sortie' : album.albumPhase === 'after' ? 'Après sortie' : 'Phase non renseignée';
  return <li><Link className="pdh-album" href={appRoutes.mediaPublicationDetail(album.id)}>
    <AlbumThumbnail key={`${album.id}:${album.coverDownloadUrl ?? ''}`} album={album}/>
    <span className="pdh-album-content"><small className={mediaStatusBadgeClass(album.status)}>{MEDIA_STATUS_LABELS[album.status]}</small><strong>{album.title}</strong><span>{phase} · {album.fileCount.toLocaleString('fr-FR')} média{album.fileCount === 1?'':'s'}</span><small>{album.establishmentName}</small></span>
  </Link></li>;
}

function Calendar({ month, onMonth, items, total, loading, error }: {
  month:'current'|'next'; onMonth:(month:'current'|'next')=>void; items:ActivitySummary[]; total?:number; loading:boolean; error:boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const today = new Date();
  const cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + (month==='next'?1:0),1));
  const firstWeekday = (cursor.getUTCDay()+6)%7;
  const lastDay = new Date(Date.UTC(cursor.getUTCFullYear(),cursor.getUTCMonth()+1,0)).getUTCDate();
  const days = Array.from({length: firstWeekday + lastDay},(_,i)=>i<firstWeekday?null:i-firstWeekday+1);
  while(days.length%7) days.push(null);
  const events = new Map<number,number>();
  const sorted = items.filter(item=>dateValue(item.scheduledAt)).sort((a,b)=>Date.parse(a.scheduledAt!)-Date.parse(b.scheduledAt!));
  for(const item of sorted) { const date = dateValue(item.scheduledAt)!; if(date.getUTCMonth()===cursor.getUTCMonth() && date.getUTCFullYear()===cursor.getUTCFullYear()) events.set(date.getUTCDate(),(events.get(date.getUTCDate())??0)+1); }
  const todayMs = Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate());
  const upcoming = selected===null ? sorted.filter(item=>Date.parse(item.scheduledAt!)>=todayMs) :
    sorted.filter(item=>dateValue(item.scheduledAt)!.getUTCDate()===selected);
  const partial = total!==undefined && total>items.length;
  return <section className="pdh-panel pdh-calendar">
    <SectionHeader icon={<CalendarDays size={20} aria-hidden="true"/>} title="Calendrier" href={appRoutes.activities}/>
    <div className="pdh-segment" aria-label="Période du calendrier">
      <button type="button" aria-pressed={month==='current'} onClick={()=>{setSelected(null);onMonth('current')}}>Ce mois</button>
      <button type="button" aria-pressed={month==='next'} onClick={()=>{setSelected(null);onMonth('next')}}>Mois suivant</button>
    </div>
    <div className="pdh-calendar-period"><strong>{monthLabel(cursor)}</strong>{total!==undefined&&<span>{total.toLocaleString('fr-FR')} activité{total===1?'':'s'}</span>}</div>
    {error ? <p className="pdh-muted" role="status">Calendrier indisponible.</p> : loading ? <p className="pdh-muted" role="status">Chargement des sorties…</p> : <>
    <div className="pdh-week">{['Lu','Ma','Me','Je','Ve','Sa','Di'].map(day=><span key={day}>{day}</span>)}</div>
    <div className="pdh-calendar-grid">
      {days.map((day,i)=>day===null?<span key={`empty-${i}`}/> :
        <button key={day} type="button" aria-pressed={selected===day} aria-label={`${day} ${monthLabel(cursor)}, ${events.get(day)??0} activité(s) chargée(s)`}
          className={`pdh-day ${events.has(day)?'has-event':''} ${month==='current'&&day===today.getUTCDate()?'is-today':''}`}
          onClick={()=>setSelected(selected===day?null:day)}>{day}{events.has(day)&&<i aria-hidden="true"/>}</button>)}
    </div>
    {partial&&<p className="pdh-muted">Affichage limité à {items.length} activités sur {total} ; d’autres dates peuvent exister.</p>}
    <div className="pdh-agenda-heading"><strong>{selected!==null?`Sorties du ${selected}`:'Prochaines sorties'}</strong>{selected!==null&&<button type="button" onClick={()=>setSelected(null)}>Toutes</button>}</div>
    {upcoming.length?<ul className="pdh-list">{upcoming.slice(0,4).map(item=><ActivityRow key={item.id} item={item}/>)}</ul>:<p className="pdh-muted">{partial?'Aucune sortie correspondante dans les données chargées.':'Aucune sortie prévue.'}</p>}
    </>}
  </section>;
}

type Priority = {key:string; title:string; detail:string; href:string; urgent?:boolean};
function Notifications({ items, error, accessible }: {items:NotificationItem[];error:boolean;accessible:AppModuleId[]}) {
  const recent=[...items].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,3);
  function href(item:NotificationItem) {
    if(item.resourceType==='request' && item.resourceId && accessible.includes('requests')) return appRoutes.requestDetail(item.resourceId);
    if(item.resourceType==='activity' && item.resourceId && accessible.includes('activities')) return appRoutes.activityDetail(item.resourceId);
    return appRoutes.notifications;
  }
  return <section className="pdh-panel pdh-notifications">
    <SectionHeader icon={<Bell size={20} aria-hidden="true"/>} title="Notifications" href={appRoutes.notifications}/>
    {error?<p className="pdh-muted">Notifications indisponibles.</p>:recent.length?<ul className="pdh-list">{recent.map(item=><li key={item.id}><Link className="pdh-row" href={href(item)}><span className={`pdh-notification-icon ${item.isRead?'':'is-unread'}`}><Bell size={18} aria-hidden="true"/></span><span className="pdh-row-copy"><strong>{item.title}</strong><small>{shortDate(item.createdAt)}{item.isRead?'':' · Non lue'}</small></span><ChevronRight size={16} aria-hidden="true"/></Link></li>)}</ul>:<p className="pdh-muted">Aucune notification chargée.</p>}
  </section>;
}

/** Tendances et distribution existantes, représentées sans graphe lourd ni extrapolation. */
function CircuitCharts({ requests, counts, requestsPartial, countsPartial, requestsAvailable, requestsError, summary }: {
  requests:RequestSummary[]; counts:Record<string,number>; requestsPartial:boolean; countsPartial:boolean; requestsAvailable:boolean; requestsError:boolean; summary?:ReactNode;
}) {
  // Le helper historique remplace une soumission manquante par createdAt.
  // Un brouillon n'est PAS soumis : lui passer une date vide exclut ce faux positif,
  // sans perdre une éventuelle date de décision.
  const monthly=buildMonthlyRequestSeries(requests.map(request=>({
    createdAt: request.submittedAt ?? '', submittedAt:request.submittedAt, decidedAt:request.decidedAt,
  })));
  const max=Math.max(1,...monthly.flatMap(row=>[row.soumis,row.tranchés]));
  const statuses=['draft','submitted','under_review','forwarded','returned_for_correction','approved','rejected','cancelled','archived'];
  const total=statuses.reduce((sum,key)=>sum+(counts[key]??0),0);
  const populated=statuses.filter(key=>(counts[key]??0)>0);
  const single=populated.length===1?populated[0]:null;
  return <div className="pdh-circuit-charts">
    <section className="pdh-chart-box" aria-label="Évolution des dossiers sur six mois">
      <h3>Évolution des dossiers</h3>
      {!requestsAvailable ? <p role="status">{requestsError?'Historique des dossiers indisponible.':'Historique en cours de chargement…'}</p> : <>
      <p>{requestsPartial?'Échantillon : dossiers chargés uniquement.':'Soumissions et décisions sur les 6 derniers mois.'}</p>
      <div className="pdh-chart-legend"><span><i/>Soumis</span><span><i/>Décisions</span></div>
      <ol className="pdh-trend-bars" aria-label="Nombre de dossiers soumis et décisions par mois">
      {monthly.map(row=><li key={row.key}><div className="pdh-trend-pair">
        <div className="pdh-trend-column"><span>{row.soumis}</span><i style={{height:`${Math.round(row.soumis/max*78)}px`}}/></div>
        <div className="pdh-trend-column is-decided"><span>{row.tranchés}</span><i style={{height:`${Math.round(row.tranchés/max*78)}px`}}/></div>
      </div><small>{row.label}</small><span className="sr-only">Soumis : {row.soumis}, décisions : {row.tranchés}</span></li>)}
      </ol></>}
    </section>
    <div className="pdh-followup-summary">
      <section className="pdh-chart-box pdh-status-summary" aria-label="Répartition par statut des dossiers">
        <div className="pdh-status-summary-head"><h3>Répartition des dossiers</h3><span>{countsPartial?'Échantillon':'Périmètre'}</span></div>
        {total===0 ? <p className="pdh-muted">{countsPartial?'Aucun dossier dans les résultats chargés.':'Aucun dossier enregistré.'}</p> : <>
          <div className="pdh-status-total"><strong>{countsPartial?'≥ ':''}{total.toLocaleString('fr-FR')}</strong><span>{total===1?'dossier':'dossiers'} {countsPartial?'chargé(s)':'au total'}</span></div>
          {single ? <div className="pdh-status-single"><span>{single==='approved'?<CheckCircle2 size={17} aria-hidden="true"/>:<Circle size={17} aria-hidden="true"/>}{REQUEST_STATUS_LABELS[single]??single}</span><strong>{countsPartial?'≥ '+counts[single].toLocaleString('fr-FR'):'100 %'}</strong></div> :
            <ul className="pdh-distribution pdh-distribution--compact">{populated.map(key=><li key={key}><span>{REQUEST_STATUS_LABELS[key]??key}</span><strong>{countsPartial?'≥ ':''}{counts[key].toLocaleString('fr-FR')}</strong>{!countsPartial&&<b aria-hidden="true"><i style={{width:`${Math.round(counts[key]/total*100)}%`}}/></b>}</li>)}</ul>}
          {countsPartial&&<p className="pdh-muted">Résultats chargés, non exhaustifs.</p>}
        </>}
      </section>
      {summary}
    </div>
  </div>;
}

export function DashboardHome(props: DashboardHomeProps) {
  const { actor, profile, kpis, roleKpis, accessible, albums, activities, canCreateActivity, onCreateActivity, greetingName } = props;
  const canActivities=accessible.includes('activities'), canMedia=accessible.includes('mediaPublications'), canRequests=accessible.includes('requests');
  const priorities:Priority[]=[];
  if(canActivities&&actor==='establishment'&&['school_head_primary','school_head_secondary'].includes(profile.primaryRoleCode)) {
    activities.filter(item=>!item.submittedAt).slice(0,3).forEach(item=>priorities.push({key:item.id,title:item.title,detail:'Sortie à soumettre à la DVS',href:appRoutes.activityDetail(item.id),urgent:true}));
  }
  if(canRequests) props.queue.slice(0,3).forEach(item=>priorities.push({key:item.id,title:item.activityTitle||'Dossier d’autorisation',detail:`${item.establishmentName} · ${REQUEST_STATUS_LABELS[item.status]??item.status}`,href:appRoutes.requestDetail(item.id),urgent:item.status==='forwarded'}));
  if(canMedia) {
    const active = actor==='dvs'?['approved','submitted','under_review']:actor==='drena'?['submitted','under_review']:['draft','rejected'];
    albums.filter(album=>active.includes(album.status)).sort((a,b)=>active.indexOf(a.status)-active.indexOf(b.status)).slice(0,3)
      .forEach(album=>priorities.push({key:album.id,title:album.title,detail:`Album · ${MEDIA_STATUS_LABELS[album.status]}`,href:appRoutes.mediaPublicationDetail(album.id),urgent:album.status==='approved'}));
  }
  const recentAlbums=[...albums].sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt)).slice(0,4);
  const recentActivities=[...activities].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,4);
  const typeTotal=props.activityBreakdown.reduce((sum,item)=>sum+item.count,0);
  const partial=props.activitiesPartial||props.mediaPartial||props.requestsPartial;
  const prioritiesLoading=(canActivities&&!props.activitiesAvailable&&!props.activitiesError)||(canMedia&&props.mediaTotal===undefined&&!props.mediaError)||(canRequests&&!props.requestsAvailable&&!props.requestsError);
  const title=greetingName?.trim();
  const activitySummary=(props.participation||props.activityBreakdown.length>0)?<section className="pdh-activity-summary" aria-label="Participation et activités">
    {props.participation&&<div className="pdh-participation-compact"><strong>{props.participation.percentage.toLocaleString('fr-FR',{maximumFractionDigits:1})} %</strong><span>Participation<small>{props.participation.establishmentsWithActivity.toLocaleString('fr-FR')} / {props.participation.establishmentsActive.toLocaleString('fr-FR')} établissements actifs</small></span></div>}
    {props.activityBreakdown.length>0&&<div className="pdh-breakdown pdh-breakdown--compact"><h3>Activités par type {props.breakdownPartial?'(échantillon)':''}</h3><ul>{props.activityBreakdown.slice(0,6).map(item=><li key={item.key}><span><span aria-hidden="true">{activityRubricVisual(item.key).emoji}</span> {item.label}</span><b aria-hidden="true"><i style={{width:`${typeTotal?Math.round(item.count/typeTotal*100):0}%`}}/></b><strong>{props.breakdownPartial?'≥ ':''}{item.count.toLocaleString('fr-FR')}</strong></li>)}</ul></div>}
  </section>:null;
  return <div className="pdh">
    <header className="pdh-header"><div className="pdh-heading"><p>ESPACE DE PILOTAGE · PNIGVS</p><h1>Tableau de bord</h1><span>{title?`Bonjour, ${title}. `:''}{profile.primaryRoleLabel} · {profile.scopeLabel}</span></div>
      <div className="pdh-header-actions"><span className="pdh-month"><CalendarDays size={17} aria-hidden="true"/>{monthLabel(new Date())}</span>{canCreateActivity&&<button type="button" className="pdh-primary" onClick={onCreateActivity}><Plus size={19} aria-hidden="true"/>Nouvelle activité</button>}</div>
      <img className="pdh-mobile-illustration" src="/home/hero-accueil.png" alt="" width={1024} height={1024} />
    </header>
    {kpis.length>0&&<section className="pdh-kpis" aria-label="Indicateurs du périmètre">{kpis.map(item=><Kpi key={item.id} item={item}/>)}</section>}
    {canMedia&&<p className="pdh-caption">Médias = photos et vidéos. {props.mediaPartial?`${albums.length} albums chargés sur ${props.mediaTotal} : « ≥ » indique un minimum.`:props.mediaError?'Décompte média indisponible.':''} {props.unknownPhase>0?`${props.unknownPhase} album(s) sans phase sont exclus des deux compteurs.`:''}</p>}
    {props.monthError&&<p className="pdh-caption" role="status">Le total du mois n’est pas disponible.</p>}
    <div className={canActivities?'pdh-workspace':'pdh-workspace pdh-workspace--single'}>
      <div className="pdh-main">
        {(canActivities||canMedia||canRequests)&&<section className="pdh-panel pdh-priorities">
          <SectionHeader icon={<ClipboardList size={20} aria-hidden="true"/>} title="Actions prioritaires"/>
          {props.workload.overdue>0&&canRequests&&<p className="pdh-alert">{props.requestsPartial?'Au moins ':''}{props.workload.overdue} dossier(s) en retard parmi les demandes chargées.</p>}
          {priorities.length>0?<ul className="pdh-list">{priorities.slice(0,5).map(item=><li key={item.key}><Link className="pdh-row" href={item.href}><span className={`pdh-priority-mark ${item.urgent?'is-urgent':''}`}><Clock3 size={19} aria-hidden="true"/></span><span className="pdh-row-copy"><strong>{item.title}</strong><small>{item.detail}</small></span><ChevronRight size={16} aria-hidden="true"/></Link></li>)}</ul>:<p className="pdh-muted">{props.activitiesError||props.mediaError||props.requestsError?'Certaines données sont indisponibles.':prioritiesLoading?'Chargement des actions…':partial?'Aucune priorité parmi les éléments chargés.':'Aucune action prioritaire dans les éléments chargés.'}</p>}
          {partial&&priorities.length>0&&<p className="pdh-muted">Sélection basée sur les éléments chargés.</p>}
        </section>}
        {canMedia&&<section className="pdh-panel pdh-gallery"><SectionHeader icon={<Camera size={20} aria-hidden="true"/>} title="Galerie récente" href={appRoutes.mediaPublications} action="Tous les albums"/>
          {props.mediaError?<p className="pdh-muted">Galerie indisponible.</p>:recentAlbums.length?<ul className="pdh-album-grid">{recentAlbums.map(album=><AlbumRow key={album.id} album={album}/>)}</ul>:<p className="pdh-muted">{props.mediaTotal===undefined?'Chargement des albums…':'Aucun album déposé.'}</p>}
        </section>}
        {canActivities&&<section className="pdh-panel pdh-activity-feed"><SectionHeader icon={<School size={20} aria-hidden="true"/>} title="Activités récentes" href={appRoutes.activities}/>
          {props.activitiesError?<p className="pdh-muted">Activités indisponibles.</p>:recentActivities.length?<ul className="pdh-list">{recentActivities.map(item=><ActivityRow key={item.id} item={item} locale="created"/>)}</ul>:<p className="pdh-muted">Aucune activité chargée.</p>}
        </section>}
      </div>
      <aside className="pdh-rail">
        {canActivities&&<Calendar month={props.calendarMonth} onMonth={props.onCalendarMonth} items={props.calendarItems} total={props.calendarTotal} loading={props.calendarLoading} error={props.calendarError}/>}
        <section className="pdh-panel pdh-shortcuts"><SectionHeader icon={<FolderOpen size={20} aria-hidden="true"/>} title="Accès rapides"/>
          <div className="pdh-shortcut-grid">{[
            {id:'activities',href:appRoutes.activities,label:'Activités',Icon:CalendarDays},
            {id:'mediaPublications',href:appRoutes.mediaPublications,label:'Médias',Icon:Camera},
            {id:'documents',href:appRoutes.documents,label:'Fichiers',Icon:FolderOpen},
            {id:'establishments',href:appRoutes.establishments,label:'Établissements',Icon:Building2},
            {id:'requests',href:appRoutes.requests,label:'Dossiers',Icon:ClipboardList},
            {id:'statistics',href:appRoutes.statistics,label:'Statistiques',Icon:BarChart3},
          ].filter(item=>accessible.includes(item.id as AppModuleId)).map(({href,label,Icon})=><Link key={href} href={href}><Icon size={21} aria-hidden="true"/><span>{label}</span><ChevronRight size={14} aria-hidden="true"/></Link>)}</div>
        </section>
        <Notifications items={props.notifications} error={props.notificationsError} accessible={accessible}/>
      </aside>
    </div>
    {(roleKpis.length>0||props.activityBreakdown.length>0||props.participation)&&<section className="pdh-panel pdh-report">
      <SectionHeader icon={<BarChart3 size={20} aria-hidden="true"/>} title="Indicateurs de suivi" href={accessible.includes('statistics')?appRoutes.statistics:undefined}/>
      {roleKpis.length>0&&<div className="pdh-role-kpis">{roleKpis.map(item=><Kpi key={item.id} item={item}/>)}</div>}
      {props.countsKnown&&canRequests&&<div className="pdh-circuit" aria-label="Circuit des dossiers">{props.circuit.map(step=><Link key={step.key} href={step.key==='decided'?appRoutes.requests:step.href}><span>{step.label}</span><strong>{props.countsPartial?'≥ ':''}{step.count.toLocaleString('fr-FR')}</strong></Link>)}</div>}
      {props.countsKnown&&canRequests&&<CircuitCharts requests={props.requests} counts={props.statusCounts} requestsPartial={props.requestsPartial} countsPartial={props.countsPartial} requestsAvailable={props.requestsAvailable} requestsError={props.requestsError} summary={activitySummary}/>}
      {!(props.countsKnown&&canRequests)&&activitySummary}

    </section>}
  </div>;
}
