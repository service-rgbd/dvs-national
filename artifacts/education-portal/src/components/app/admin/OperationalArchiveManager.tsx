import { useState } from 'react';
import { Archive, CheckCircle2, RotateCcw, ShieldAlert } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { archiveOperations, listOperationalArchives, previewOperationalArchive, restoreOperationalArchive, useAuthMe, type OperationalArchiveCounts, type OperationalArchivePreview, type OperationalArchiveScope, type OperationalArchiveSummary } from '@workspace/api-client-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import '@/styles/operational-archives.css';

const labels:Record<keyof OperationalArchiveCounts,string>={activities:'Sorties',requests:'Demandes',media:'Albums / signalements',files:'Fichiers médias',documents:'Rapports déposés',reports:'Exports statistiques',notifications:'Alertes liées'};
function CountRows({counts}:{counts:OperationalArchiveCounts}){
  return <dl className="ops-archive-counts">{Object.entries(labels).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{counts[key as keyof OperationalArchiveCounts]??0}</dd></div>)}</dl>;
}
async function refreshArchiveConsumers(qc:ReturnType<typeof useQueryClient>){
  await qc.invalidateQueries({predicate:q=>{const head=q.queryKey[0];return typeof head==='string'&&(
    head==='operational-archives'||head==='authorized-public-activities'||/^\/api\/(app\/(dashboard|statistics|documents|reports)|activities|requests|media-publications|notifications|statistics|documents)(\/|$)/.test(head)
  );}});
}
function errorText(e:unknown){return e instanceof Error?e.message:'Opération indisponible. Réessayez.';}

export function OperationalArchiveButton({scope,onArchived}:{scope:OperationalArchiveScope;onArchived?:()=>void}){
  const auth=useAuthMe();
  const allowed=auth.data?.user.status==='active'&&auth.data.user.roles.some(r=>r.code==='dvs_director');
  const [open,setOpen]=useState(false),[preview,setPreview]=useState<OperationalArchivePreview|null>(null),[reason,setReason]=useState(''),[confirmation,setConfirmation]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const qc=useQueryClient();
  if(!allowed)return null;
  async function load(){
    setOpen(true);setError('');setPreview(null);setReason('');setConfirmation('');setBusy(true);
    try{setPreview(await previewOperationalArchive(scope));}catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  async function submit(){
    if(!preview||busy||confirmation!==preview.confirmation||reason.trim().length<5)return;
    setBusy(true);setError('');
    try{await archiveOperations({scope:preview.scope,fingerprint:preview.fingerprint,confirmation,reason:reason.trim()});
      setOpen(false);setPreview(null);setConfirmation('');setReason('');onArchived?.();await refreshArchiveConsumers(qc);}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <>
    <button type="button" className="ops-archive-trigger" onClick={()=>void load()}><Archive size={17} aria-hidden="true"/>{scope.kind==='activity'?'Archiver la sortie':'Préparer la remise à zéro'}</button>
    <Dialog open={open} onOpenChange={value=>{if(!busy)setOpen(value)}}>
      <DialogContent className="ops-archive-dialog">
        <DialogHeader><DialogTitle>{scope.kind==='activity'?'Retirer cette sortie des espaces actifs':'Remise à zéro des données métier'}</DialogTitle>
          <DialogDescription>Archivage réversible. Les fichiers originaux et l’historique restent conservés.</DialogDescription></DialogHeader>
        {busy&&!preview&&<p role="status">Calcul du périmètre…</p>}
        {error&&<p className="ops-archive-error" role="alert">{error}</p>}
        {preview&&<>
          <strong className="ops-archive-title">{preview.title}</strong>
          <CountRows counts={preview.counts}/>
          <p className="ops-archive-note">{preview.note}</p>
          <label>Motif administratif<textarea rows={2} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Motif de l’archivage" disabled={busy}/></label>
          <label>Écrivez <strong>{preview.confirmation}</strong><input value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="off" disabled={busy}/></label>
          <div className="ops-archive-actions"><button type="button" className="ops-archive-secondary" onClick={()=>setOpen(false)} disabled={busy}>Annuler</button><button type="button" className="ops-archive-danger" onClick={()=>void submit()} disabled={busy||confirmation!==preview.confirmation||reason.trim().length<5||Object.values(preview.counts).every(n=>n===0)}>{busy?'Archivage…':'Confirmer l’archivage'}</button></div>
          {error&&<button type="button" className="ops-archive-secondary" disabled={busy} onClick={()=>void load()}>Recalculer le récapitulatif</button>}
        </>}
      </DialogContent>
    </Dialog>
  </>;
}

export function OperationalArchiveManager(){
  const auth=useAuthMe();
  const isDirector=auth.data?.user.status==='active'&&auth.data.user.roles.some(r=>r.code==='dvs_director');
  const query=useQuery({queryKey:['operational-archives'],queryFn:listOperationalArchives,enabled:Boolean(isDirector),retry:false});
  const qc=useQueryClient();
  const [restore,setRestore]=useState<OperationalArchiveSummary|null>(null),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  if(!isDirector)return null;
  async function doRestore(){
    if(!restore||confirmation!=='RESTAURER'||busy)return;
    setBusy(true);setError('');
    try{await restoreOperationalArchive(restore.id,confirmation);setRestore(null);await refreshArchiveConsumers(qc);}catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <section className="settings-admin-section ops-archive-manager" aria-labelledby="ops-archive-title">
    <header className="settings-admin-header"><span className="settings-panel-icon"><ShieldAlert size={22} aria-hidden="true"/></span><div><h2 id="ops-archive-title">Gestion des données métier</h2><p>Direction DVS uniquement. Archivage, remise à zéro et restauration.</p></div></header>
    <div className="ops-archive-intro"><p>Les comptes, établissements, DREN et inscriptions ne sont pas concernés.</p><OperationalArchiveButton scope={{kind:'operations'}}/></div>
    <h3>Archives administratives</h3>
    {query.isLoading?<p role="status">Chargement…</p>:query.isError?<p role="alert">Archives indisponibles. <button type="button" onClick={()=>void query.refetch()}>Réessayer</button></p>:!query.data?.data.length?<p className="ops-archive-note">Aucun lot archivé.</p>:<ul className="ops-archive-list">{query.data.data.map(batch=><li key={batch.id}><div><strong>{batch.title}</strong><small>{new Date(batch.createdAt).toLocaleString('fr-FR')} · {batch.reason}</small><small>{batch.counts.activities??0} sortie(s) · {batch.counts.requests??0} demande(s) · {batch.counts.media??0} album(s)</small></div>{batch.restoredAt?<span className="ops-archive-restored"><CheckCircle2 size={15}/> Restauré</span>:<button type="button" className="ops-archive-secondary" onClick={()=>{setRestore(batch);setConfirmation('');setError('')}}><RotateCcw size={15}/> Restaurer</button>}</li>)}</ul>}
    <Dialog open={Boolean(restore)} onOpenChange={value=>{if(!value&&!busy)setRestore(null)}}><DialogContent className="ops-archive-dialog"><DialogHeader><DialogTitle>Restaurer le lot</DialogTitle><DialogDescription>Les données et leur état d’origine seront à nouveau accessibles, selon les droits existants.</DialogDescription></DialogHeader>
      {restore&&<><strong>{restore.title}</strong><CountRows counts={restore.counts}/><label>Écrivez RESTAURER<input value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy}/></label>{error&&<p role="alert" className="ops-archive-error">{error}</p>}<div className="ops-archive-actions"><button type="button" className="ops-archive-secondary" onClick={()=>setRestore(null)} disabled={busy}>Annuler</button><button type="button" className="ops-archive-danger" disabled={busy||confirmation!=='RESTAURER'} onClick={()=>void doRestore()}>Restaurer le lot</button></div></>}
    </DialogContent></Dialog>
  </section>;
}
