import { useState } from 'react';
import { Building2, CheckCircle2, LockKeyhole, Mail, MapPin, Pencil, Phone, RefreshCw, School } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getGetAppEstablishmentByIdQueryOptions } from '@workspace/api-client-react';
import { EstablishmentFicheEditor } from '@/components/app/establishments/EstablishmentFicheEditor';

export function SchoolProfilePanel({ establishmentId }: { establishmentId: string | null }) {
  // This identifier is supplied by the authenticated dashboard, never by a URL parameter or form.
  const query = useQuery({...getGetAppEstablishmentByIdQueryOptions(establishmentId ?? ''),enabled:Boolean(establishmentId),staleTime:30_000,retry:false});
  const [editing,setEditing] = useState(false);
  const [saved,setSaved] = useState(false);
  const school = query.data;
  return <section className="profile-v3-school-panel" aria-labelledby="school-profile-title">
    <header className="profile-v3-school-head">
      <span className="profile-v3-school-mark" aria-hidden="true"><School size={26}/></span>
      <div><p>FICHE ADMINISTRATIVE</p><h2 id="school-profile-title">{school?.name ?? 'Mon établissement'}</h2>
        <span>{school?.establishmentCode ? `Code ${school.establishmentCode} · ${school.drena.name}` : 'Identité et coordonnées de l’école'}</span></div>
      {school && school.id===establishmentId && !query.isError && !editing && <button type="button" className="profile-v3-primary" onClick={()=>{setSaved(false);setEditing(true);}}><Pencil size={16} aria-hidden="true"/> Modifier la fiche</button>}
    </header>
    {!establishmentId ? <p className="profile-v3-message"><LockKeyhole size={17}/> Aucun établissement associé à ce compte. Contactez votre DREN.</p>
    : query.isPending ? <p className="profile-v3-message" role="status">Chargement de la fiche…</p>
    : query.isError || !school || school.id!==establishmentId ? <div className="profile-v3-message" role="alert">Fiche indisponible ou accès non autorisé. <button type="button" className="profile-v3-secondary" onClick={()=>void query.refetch()} disabled={query.isFetching}><RefreshCw size={15}/>Réessayer</button></div>
    : <>
      {saved && <p className="profile-v3-success" role="status"><CheckCircle2 size={17}/> Coordonnées enregistrées.</p>}
      {editing ? <EstablishmentFicheEditor key={school.id} data={school} mode="contact" onSaved={()=>setSaved(true)} onClose={()=>setEditing(false)}/>
      : <dl className="profile-v3-school-fields">
        <div><dt><Building2 size={17} aria-hidden="true"/> Nom officiel</dt><dd>{school.name}</dd></div>
        <div><dt><Mail size={17} aria-hidden="true"/> Courriel de l’école</dt><dd>{school.email||'Non renseigné'}</dd></div>
        <div><dt><Phone size={17} aria-hidden="true"/> Téléphone / contacts</dt><dd>{school.contacts||'Non renseigné'}</dd></div>
      </dl>}
      <div className="profile-v3-school-admin">
        <h3><LockKeyhole size={16} aria-hidden="true"/> Rattachement administratif</h3>
        <dl>
          <div><dt>Code</dt><dd>{school.establishmentCode}</dd></div>
          <div><dt>DREN</dt><dd>{school.drena.name}</dd></div>
          <div><dt>Localité</dt><dd><MapPin size={14} aria-hidden="true"/>{school.locality.name}</dd></div>
          <div><dt>Région</dt><dd>{school.region.name}</dd></div>
        </dl>
        <p>Ces informations relèvent de l’administration. Le courriel de l’établissement est distinct de votre identifiant de connexion.</p>
      </div>
    </>}
  </section>;
}
