import { ArrowRight, CalendarDays, Camera, ImageIcon, Loader2, Video } from 'lucide-react';
import { PortalLink } from '@/components/portal/PortalLink';
import { publicRoutes } from '@/content/routes';
import { publicApiMediaUrl } from '@/lib/public-api-media-url';
import { useListPublicMediaPublications } from '@workspace/api-client-react';

type EstablishmentOutingsGalleryProps = {
  establishmentId: string;
  establishmentName: string;
  publicationHref?: (id: string) => string;
};

function dateLabel(value?: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return '';
  return new Date(value).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
}

export function EstablishmentOutingsGallery({establishmentId,establishmentName,publicationHref=publicRoutes.galerieSortieDetail}:EstablishmentOutingsGalleryProps) {
  const {data,isLoading,isError,refetch}=useListPublicMediaPublications({establishmentId,page:1,pageSize:3});
  const albums=(data?.data??[]).filter(item=>item.status==='published');
  const total=data?.pagination.total;
  const galleryHref=publicRoutes.galerieSorties+'?'+new URLSearchParams({school:establishmentId,schoolName:establishmentName}).toString();
  return (
    <section className="ps-section est-outings-section school-albums-preview" aria-labelledby="est-outings-heading">
      <div className="school-section-heading"><h2 id="est-outings-heading"><Camera size={21} aria-hidden="true"/> Albums des sorties {total!==undefined&&total>0&&<span>({total})</span>}</h2><PortalLink href={galleryHref}>Tous les albums <ArrowRight size={16}/></PortalLink></div>
      {isLoading?<p role="status" className="ps-inline-status"><Loader2 className="spin" size={16}/> Chargement…</p>:isError?<p role="alert">Galerie indisponible. <button type="button" onClick={()=>refetch()}>Réessayer</button></p>:albums.length===0?<p className="school-albums-empty">Aucun album publié.</p>:(
        <ul className="school-albums-grid">
          {albums.map(album=>{
            const image=album.coverMediaType==='photo'?publicApiMediaUrl(album.coverDownloadUrl):undefined;
            const date=dateLabel(album.publishedAt);
            return <li key={album.id}><PortalLink href={publicationHref(album.id)} className="school-album-link">
              <div className="school-album-cover">{image?<img src={image} alt="" loading="lazy" decoding="async"/>:album.coverMediaType==='video'?<Video size={25} aria-hidden="true"/>:<ImageIcon size={25} aria-hidden="true"/>}</div>
              <div className="school-album-copy"><span>{album.albumPhase==='before'?'Avant la sortie':album.albumPhase==='after'?'Après la sortie':'Album'}</span>
                <h3>{album.title.trim()||album.activityTitle}</h3>
                <p>{album.fileCount} média{album.fileCount!==1?'s':''}{date&&<> · <time dateTime={album.publishedAt||undefined}><CalendarDays size={13} aria-hidden="true"/> Publié le {date}</time></>}</p>
              </div><ArrowRight size={18} aria-hidden="true"/>
            </PortalLink></li>;
          })}
        </ul>
      )}
    </section>
  );
}
