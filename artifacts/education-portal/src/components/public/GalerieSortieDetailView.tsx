import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, Camera, ChevronLeft, ChevronRight, Download, GraduationCap, ImageIcon, Images, Info, Loader2, Maximize2, School, Share2, ShieldCheck, Tag, Video, X } from 'lucide-react';
import { PortalLink } from '@/components/portal/PortalLink';
import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import { publicRoutes } from '@/content/routes';
import { publicApiMediaUrl } from '@/lib/public-api-media-url';
import type { MediaPublicationDetail, MediaPublicationFile } from '@workspace/api-client-react';
import '@/styles/public-photo-gallery.css';

function dateLabel(value?: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Non renseignée';
  return new Date(value).toLocaleDateString('fr-FR', {day:'numeric',month:'long',year:'numeric'});
}

function MediaThumb({file, index, onOpen}:{file:MediaPublicationFile;index:number;onOpen:()=>void}) {
  const [failed, setFailed] = useState(false);
  const url = publicApiMediaUrl(file.downloadUrl);
  return <li className="photo-album-tile">
    <button type="button" onClick={onOpen} aria-label={file.mediaType==='video' ? 'Visionner la vidéo '+(index+1) : 'Agrandir la photo '+(index+1)}>
      {!failed && url ? file.mediaType==='video' ? <video src={url} muted playsInline preload="metadata" onError={()=>setFailed(true)}/> : <img src={url} alt={file.caption || 'Photo de la sortie'} loading={index<3?'eager':'lazy'} decoding="async" onError={()=>setFailed(true)}/> : <span className="photo-gallery-placeholder"><ImageIcon size={28}/><span>Aperçu indisponible</span></span>}
      <span className="photo-album-tile-icon">{file.mediaType==='video'?<Video size={18}/>:<Maximize2 size={16}/>}</span>
    </button>
    {file.caption && <p>{file.caption}</p>}
  </li>;
}

function ViewerMedia({ file, url }: { file: MediaPublicationFile; url: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  return (
    <div className="photo-album-media-frame" aria-busy={state === 'loading'}>
      {state === 'error' ? (
        <div className="photo-album-viewer-state" role="status">
          <ImageIcon size={32} aria-hidden="true" />
          <strong>Média indisponible</strong>
          <span>Impossible de charger cet aperçu.</span>
        </div>
      ) : file.mediaType === 'video' ? (
        <video src={url} controls playsInline preload="metadata" onLoadedMetadata={() => setState('ready')} onError={() => setState('error')} />
      ) : (
        <img src={url} alt={file.caption || 'Photo de la sortie'} onLoad={() => setState('ready')} onError={() => setState('error')} />
      )}
      {state === 'loading' && <div className="photo-album-viewer-state" role="status"><Loader2 size={23} className="photo-album-viewer-spinner" aria-hidden="true" /><span>Chargement du média…</span></div>}
    </div>
  );
}

export function GalerieSortieDetailView({ data }: { data: MediaPublicationDetail }) {
  const files = data.files.filter(file=>Boolean(publicApiMediaUrl(file.downloadUrl)));
  const photoCount = files.filter(file=>file.mediaType==='photo').length;
  const videoCount = files.filter(file=>file.mediaType==='video').length;
  const [shown,setShown] = useState(12);
  const [active,setActive] = useState<number|null>(null);
  const [feedback,setFeedback] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const openingButton = useRef<HTMLElement|null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const title = data.title.trim() || data.activityTitle;
  const schoolGallery = publicRoutes.galerieSorties+'?'+new URLSearchParams({school:data.establishmentId,schoolName:data.establishmentName}).toString();
  const current = active===null?undefined:files[active];
  const mediaUrl = publicApiMediaUrl(current?.downloadUrl);
  useEffect(()=>{
    if(active!==null && dialog.current && !dialog.current.open) {
      openingButton.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.current.showModal();
      closeButton.current?.focus({ preventScroll: true });
    }
  },[active]);
  const viewerOpen = active !== null;
  useEffect(() => {
    if (!viewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [viewerOpen]);
  useEffect(()=>{setShown(12);setActive(null);setFeedback('');},[data.id]);
  function step(direction:number){setActive(index=>index===null||!files.length?null:(index+direction+files.length)%files.length);}
  async function share(){
    try {
      if(navigator.share){await navigator.share({title,url:window.location.href});return;}
      await navigator.clipboard.writeText(window.location.href);setFeedback('Lien de l’album copié.');
    } catch(error){if(!(error instanceof DOMException && error.name==='AbortError'))setFeedback('Le partage est indisponible sur ce navigateur. Vous pouvez copier l’adresse de cette page.');}
  }
  return (
    <article className="photo-album-page">
      <nav className="photo-album-nav" aria-label="Parcourir les albums">
        <PortalLink href={publicRoutes.galerieSorties} className="photo-gallery-back"><ArrowLeft size={18}/> Tous les albums</PortalLink>
        <PortalLink href={schoolGallery} className="photo-gallery-back"><School size={18}/> Albums de cette école <ArrowRight size={15}/></PortalLink>
      </nav>
      <header className="photo-album-heading">
        <div><p className="photo-gallery-kicker">{data.activityType}{data.albumPhase?' · '+(data.albumPhase==='before'?'Avant la sortie':'Après la sortie'):''}</p>
          <h1 className="public-title-with-icon"><PublicRubricMark kind="gallery"/><span>{title}</span></h1>
          <PortalLink href={schoolGallery} className="photo-gallery-school"><School size={18}/><span>{data.establishmentName}</span></PortalLink>
        </div>
        <div className="photo-album-actions"><button type="button" onClick={()=>void share()}><Share2 size={18}/> Partager l’album</button></div>
      </header>
      {feedback&&<p className="photo-album-feedback" role="status">{feedback}</p>}
      <div className="photo-album-meta">
        <span><ShieldCheck size={17}/> Validée</span>
        <span><CalendarDays size={17}/> Publié le {dateLabel(data.publishedAt)}</span>
        <span><Camera size={17}/> {photoCount} photo{photoCount!==1?'s':''}{videoCount? ' · '+videoCount+' vidéo'+(videoCount!==1?'s':''):''}</span>
      </div>
      {data.incidentReported && <p className="photo-gallery-alert"><AlertTriangle size={16}/> Un incident a été signalé pour cette sortie.</p>}

      <section className="photo-album-media" aria-labelledby="album-media-title">
        <div className="photo-gallery-section-head"><div><h2 id="album-media-title"><Images size={21} aria-hidden="true"/> {photoCount&&videoCount?'Photos et vidéos':videoCount?'Vidéos':'Photos'}</h2></div>{shown<files.length&&<span>{Math.min(shown,files.length)} / {files.length}</span>}</div>
        {files.length ? <ul className="photo-album-grid">{files.slice(0,shown).map((file,index)=><MediaThumb key={file.id} file={file} index={index} onOpen={()=>setActive(index)}/>)}</ul> : <div className="photo-gallery-state"><ImageIcon size={30}/><p>Aucun média disponible dans cet album.</p></div>}
        {shown<files.length && <button type="button" className="photo-album-more" onClick={()=>setShown(n=>n+12)}>Afficher les médias suivants ({files.length-shown} restants) <ArrowRight size={18}/></button>}
      </section>
      <section className="photo-album-information" aria-labelledby="photo-album-info-title">
        <h2 id="photo-album-info-title"><Info size={21} aria-hidden="true" /> Détails de la sortie</h2>
        {data.activityTitle!==title && <p className="photo-album-activity-title">{data.activityTitle}</p>}
        {data.description?.trim() && <p className="photo-album-description">{data.description.trim()}</p>}
        <dl>
          <div><School size={19} aria-hidden="true" /><div><dt>Établissement</dt><dd>{data.establishmentName}</dd></div></div>
          <div><Tag size={19} aria-hidden="true" /><div><dt>Type d’activité</dt><dd>{data.activityType}</dd></div></div>
          <div><CalendarDays size={19} aria-hidden="true" /><div><dt>Publication de l’album</dt><dd>{dateLabel(data.publishedAt)}</dd></div></div>
          <div><Images size={19} aria-hidden="true" /><div><dt>Contenu</dt><dd>{files.length} média{files.length !== 1 ? 's' : ''}</dd></div></div>
          {data.schoolLevel && <div><GraduationCap size={19} aria-hidden="true" /><div><dt>Niveau scolaire</dt><dd>{data.schoolLevel}</dd></div></div>}
        </dl>
      </section>
      <dialog ref={dialog} className="photo-album-viewer" aria-label="Visionneuse de médias"
        onClose={()=>{setActive(null);openingButton.current?.focus({preventScroll:true});}}
        onKeyDown={e=>{if((e.target as HTMLElement).tagName==='VIDEO')return;if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}if(e.key==='ArrowRight'){e.preventDefault();step(1);}}}>
        {current && <>
          <header>
            <span className="photo-album-position" aria-live="polite">{active!+1} / {files.length}</span>
            <div>
              {mediaUrl&&<a href={mediaUrl} download={current.fileName} target="_blank" rel="noopener noreferrer" aria-label="Télécharger ce média"><Download size={20}/> <span>Télécharger</span></a>}
              <button ref={closeButton} type="button" aria-label="Fermer la visionneuse" onClick={()=>dialog.current?.close()}><X size={24}/></button>
            </div>
          </header>
          <div className="photo-album-stage" data-multiple={files.length>1}>
            {files.length>1&&<button type="button" className="photo-album-prev" aria-label="Média précédent" onClick={()=>step(-1)}><ChevronLeft size={27}/></button>}
            <ViewerMedia key={current.id+mediaUrl} file={current} url={mediaUrl}/>
            {files.length>1&&<button type="button" className="photo-album-next" aria-label="Média suivant" onClick={()=>step(1)}><ChevronRight size={27}/></button>}
          </div>
          <p className="photo-album-caption" aria-live="polite">{current.caption || (current.mediaType==='video'?'Vidéo':'Photo')+' '+(active!+1)}</p>
        </>}
      </dialog>
    </article>
  );
}
