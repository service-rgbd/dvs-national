import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, Camera, ChevronLeft, ChevronRight, ImageIcon, Search, ShieldCheck, SlidersHorizontal, Video, AlertTriangle, RefreshCw, School, X } from 'lucide-react';
import { PortalLink } from '@/components/portal/PortalLink';
import { PublicPage } from '@/components/portal/PublicPage';
import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import { ACTIVITY_RUBRICS } from '@/config/activity-rubrics';
import { publicRoutes } from '@/content/routes';
import { publicApiMediaUrl } from '@/lib/public-api-media-url';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { getListEstablishmentsQueryOptions, useListPublicMediaPublications, type MediaPublicationSummary } from '@workspace/api-client-react';
import '@/styles/public-photo-gallery.css';

type SchoolFilter = '' | 'primaire' | 'secondaire' | 'mixte';
const PAGE_SIZE = 9;

function displayDate(value?: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Date non renseignée';
  return new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

function AlbumCard({ album }: { album: MediaPublicationSummary }) {
  const url = publicApiMediaUrl(album.coverDownloadUrl);
  const [imageFailed, setImageFailed] = useState(false);
  const title = album.title.trim() || album.activityTitle;
  return (
    <li className="photo-gallery-card">
      <PortalLink href={publicRoutes.galerieSortieDetail(album.id)} className="photo-gallery-link">
        <div className="photo-gallery-cover">
          {url && !imageFailed && album.coverMediaType !== 'video' ? (
            <img src={url} alt="" loading="lazy" decoding="async" onError={() => setImageFailed(true)} />
          ) : url && !imageFailed && album.coverMediaType === 'video' ? (
            <video src={url} muted playsInline preload="metadata" onError={() => setImageFailed(true)} />
          ) : <div className="photo-gallery-placeholder"><ImageIcon size={30} aria-hidden="true"/><span>Aperçu indisponible</span></div>}
          <span className="photo-gallery-count">{album.coverMediaType === 'video' ? <Video size={15} aria-hidden="true"/> : <Camera size={15} aria-hidden="true"/>}{album.fileCount} média{album.fileCount !== 1 ? 's' : ''}</span>
        </div>
        <div className="photo-gallery-copy">
          <p className="photo-gallery-kicker">{album.activityType}{album.albumPhase ? ' · ' + (album.albumPhase === 'before' ? 'Avant la sortie' : 'Après la sortie') : ''}</p>
          <h3>{title}</h3>
          <p className="photo-gallery-school"><School size={16} aria-hidden="true"/><span>{album.establishmentName}</span></p>
          <div className="photo-gallery-card-bottom">
            <time dateTime={album.publishedAt || undefined}><CalendarDays size={14} aria-hidden="true"/>Publié : {displayDate(album.publishedAt)}</time>
            <span className="photo-gallery-open">Voir l’album <ArrowRight size={17} aria-hidden="true"/></span>
          </div>
          {album.incidentReported && <p className="photo-gallery-alert"><AlertTriangle size={14} aria-hidden="true"/> Incident signalé</p>}
        </div>
      </PortalLink>
    </li>
  );
}

export default function GalerieSortiesPage() {
  const [, navigate] = useLocation();
  const params = new URLSearchParams(useSearch());
  const query = (params.get('q') ?? '').slice(0,200);
  const type = (params.get('type') ?? '').slice(0,64);
  const rawLevel = params.get('level');
  const level: SchoolFilter = rawLevel==='primaire'||rawLevel==='secondaire'||rawLevel==='mixte' ? rawLevel : '';
  const rawSchool = params.get('school') ?? '';
  const school = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawSchool) ? rawSchool : '';
  const schoolName = school ? (params.get('schoolName') ?? 'Établissement sélectionné').slice(0,200) : '';
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.get('page') ?? '1',10)||1));
  const [advanced, setAdvanced] = useState(Boolean(type || level));
  const [suggestionsOpen,setSuggestionsOpen] = useState(false);
  function update(patch:Record<string,string>, replace=true) {
    const next=new URLSearchParams(params);
    if(!('page' in patch)) next.delete('page');
    Object.entries(patch).forEach(([k,v])=>v?next.set(k,v):next.delete(k));
    navigate(publicRoutes.galerieSorties+(next.size?'?'+next.toString():''),{replace});
  }
  const search = useDebouncedValue(query);
  const suggest = !school && suggestionsOpen && search.trim().length>=2 && search===query;
  const schools = useQuery({...getListEstablishmentsQueryOptions({page:1,pageSize:6,search:search.trim(),status:'active',sort:'name',order:'asc'}),enabled:suggest});
  const results = useRef<HTMLElement>(null);
  const { data, isLoading, isFetching, isError, refetch } = useListPublicMediaPublications({
    page, pageSize: PAGE_SIZE, search: search.trim() || undefined, activityType: type || undefined, schoolLevel: level || undefined, establishmentId: school || undefined,
  });
  const albums = (data?.data ?? []).filter(album => album.status === 'published');
  const count = data?.pagination.total;
  const totalPages = data?.pagination.totalPages ?? 1;
  useEffect(() => { if (data && search===query && page > totalPages) update({page:String(Math.max(1,totalPages))}); }, [data, page, totalPages, search, query]);
  const hasFilters = Boolean(query || type || level || school);
  function reset() { setSuggestionsOpen(false); navigate(publicRoutes.galerieSorties,{replace:true}); }
  function move(next: number) { update({page:String(next)},false); results.current?.scrollIntoView({ block:'start' }); }
  return (
    <PublicPage title="Galerie des sorties" description="Albums photographiques de la vie scolaire." variant="editorial"
      breadcrumbs={[{label:'Accueil',href:publicRoutes.home},{label:'Galerie des sorties'}]}>
      <div className="photo-gallery-page">
        <header className="photo-gallery-heading">
          <p className="photo-gallery-kicker">Direction de la Vie Scolaire · Côte d’Ivoire</p>
          <h1 className="public-title-with-icon"><PublicRubricMark kind="gallery"/><span>Galerie des sorties</span></h1>

        </header>
        <section className="photo-gallery-search" aria-label="Recherche et filtres">
          <div className="photo-gallery-search-control" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setSuggestionsOpen(false);}} onKeyDown={e=>{if(e.key==='Escape')setSuggestionsOpen(false);}}>
            <form role="search" onSubmit={e=>{e.preventDefault();setSuggestionsOpen(false);}} className="photo-gallery-searchbar">
              <Search size={21} aria-hidden="true"/>
              <input type="search" maxLength={200} aria-label="Rechercher par établissement ou activité" aria-controls={suggest?'gallery-school-suggestions':undefined} placeholder={school?'Rechercher dans les albums…':'Nom ou code de l’école, activité…'} value={query} onFocus={()=>setSuggestionsOpen(true)} onChange={e=>{setSuggestionsOpen(true);update({q:e.target.value});}}/>
              <button type="button" className="photo-gallery-filter-toggle" aria-expanded={advanced} aria-controls="photo-gallery-filters" onClick={()=>{setAdvanced(v=>!v);setSuggestionsOpen(false);}}><SlidersHorizontal size={18} aria-hidden="true"/> Filtres{(type || level) ? ' actifs' : ''}</button>
            </form>
            {suggest && <div id="gallery-school-suggestions" className="photo-gallery-suggestions" aria-label="Établissements correspondants">
              <p>Établissements</p>
              {schools.isFetching?<span>Recherche…</span>:schools.isError?<span>Suggestions indisponibles</span>:schools.data?.data.length?<ul>{schools.data.data.map(item=><li key={item.id}><button type="button" onClick={()=>{update({school:item.id,schoolName:item.name,q:''});setSuggestionsOpen(false);}}><School size={19} aria-hidden="true"/><span><strong>{item.name}</strong><small>{[item.locality?.name,item.drena?.name,item.establishmentCode].filter(Boolean).join(' · ')}</small></span><ArrowRight size={15} aria-hidden="true"/></button></li>)}</ul>:<span>Aucun établissement trouvé</span>}
            </div>}
          </div>
          {school&&<div className="photo-gallery-selected"><School size={17}/><span>{schoolName}</span><button type="button" aria-label="Retirer le filtre établissement" onClick={()=>update({school:'',schoolName:''})}><X size={17}/></button></div>}
          {advanced && <div id="photo-gallery-filters" className="photo-gallery-filter-fields">
            <label>Type de sortie<select value={type} onChange={e=>update({type:e.target.value})}><option value="">Toutes les catégories</option>{ACTIVITY_RUBRICS.map(r=><option key={r} value={r}>{r}</option>)}</select></label>
            <label>Niveau scolaire<select value={level} onChange={e=>update({level:e.target.value})}><option value="">Tous les niveaux</option><option value="primaire">Primaire</option><option value="secondaire">Secondaire</option><option value="mixte">Primaire et secondaire</option></select></label>
          </div>}
          {hasFilters && <button className="photo-gallery-reset" type="button" onClick={reset}>Effacer les filtres</button>}
        </section>
        <section className="photo-gallery-results" ref={results} aria-labelledby="gallery-albums-title">
          <div className="photo-gallery-section-head"><div><h2 id="gallery-albums-title">Albums publiés</h2><p role="status">{isLoading ? 'Chargement…' : isError ? 'Galerie indisponible' : count !== undefined ? count.toLocaleString('fr-FR') + ' album' + (count !== 1 ? 's' : '') + (isFetching ? ' · Actualisation…' : '') : 'Albums'}</p></div><span className="photo-gallery-trust"><ShieldCheck size={17} aria-hidden="true"/> Publications validées</span></div>
          {isError ? <div className="photo-gallery-state" role="alert"><AlertTriangle size={26}/><p>La galerie est temporairement indisponible.</p><button type="button" onClick={()=>refetch()}><RefreshCw size={16}/>Réessayer</button></div> : isLoading ? <div className="photo-gallery-grid" aria-busy="true" aria-label="Chargement des albums">{[1,2,3].map(i=><div key={i} className="photo-gallery-skeleton"/>)}</div> : albums.length ? <ul className="photo-gallery-grid">{albums.map(album=><AlbumCard key={album.id} album={album}/>)}</ul> : <div className="photo-gallery-state" role="status"><ImageIcon size={32}/><p>{hasFilters?'Aucun album ne correspond à votre recherche.':'Aucun album publié pour le moment.'}</p>{hasFilters && <button type="button" onClick={reset}>Effacer les filtres</button>}</div>}
          {!isError&&!isLoading&&totalPages>1&&<nav className="photo-gallery-pagination" aria-label="Pagination des albums"><button type="button" disabled={page<=1} onClick={()=>move(page-1)}><ChevronLeft size={18}/>Précédent</button><span>Page {page} sur {totalPages}</span><button type="button" disabled={page>=totalPages} onClick={()=>move(page+1)}>Suivant<ChevronRight size={18}/></button></nav>}
        </section>
        <nav className="photo-gallery-related" aria-label="Autres rubriques"><PortalLink href={publicRoutes.etablissements}>Annuaire des écoles <ArrowRight size={15}/></PortalLink><PortalLink href={publicRoutes.activites}>Activités publiées <ArrowRight size={15}/></PortalLink><PortalLink href={publicRoutes.statistiques}>Statistiques <ArrowRight size={15}/></PortalLink></nav>
      </div>
    </PublicPage>
  );
}
