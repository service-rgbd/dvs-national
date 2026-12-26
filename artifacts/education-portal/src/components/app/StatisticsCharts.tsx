import { BarChart3, ClipboardList } from 'lucide-react';

type BreakdownItem = { key:string; label:string; count:number };
const fmt = (n:number)=>n.toLocaleString('fr-FR');
const pct = (n:number,total:number)=>total>0?(n/total*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'—';
const statusTone = (key:string)=>key==='approved'?'green':key==='rejected'||key==='returned_for_correction'?'orange':['submitted','forwarded','under_review'].includes(key)?'ink':'gray';

function Breakdown({id,title,items,request=false}:{id:string;title:string;items:BreakdownItem[];request?:boolean}){
  const total=items.reduce((sum,item)=>sum+item.count,0);
  const ordered=[...items].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'fr'));
  const Icon=request?ClipboardList:BarChart3;
  return <section className="insight-panel" aria-labelledby={id}>
    <header className="insight-panel-head"><h2 id={id}><Icon size={19} aria-hidden="true"/>{title}</h2><span>{fmt(total)} {request?'dossiers':'activités'}</span></header>
    {!total?<p className="insight-empty">Aucune donnée dans ce périmètre.</p>:<>
      <div className="insight-stack" aria-hidden="true">{ordered.filter(x=>x.count>0).map(x=><i key={x.key} className={request?'is-'+statusTone(x.key):'is-green'} style={{width:`${x.count/total*100}%`}}/>)}</div>
      <ul className="insight-breakdown">{ordered.map(x=><li key={x.key}>
        <span className="insight-breakdown-label"><i className={request?'is-'+statusTone(x.key):'is-green'} aria-hidden="true"/>{x.label}</span>
        <span className="insight-breakdown-track" aria-hidden="true"><i className={request?'is-'+statusTone(x.key):'is-green'} style={{width:`${x.count/total*100}%`}}/></span>
        <strong>{fmt(x.count)}</strong><small>{pct(x.count,total)}</small>
      </li>)}</ul>
    </>}
  </section>;
}

export function StatisticsCharts({requestsByStatus,activitiesByType}:{requestsByStatus:BreakdownItem[];activitiesByType:BreakdownItem[]}){
  return <div className="insight-grid">
    <Breakdown id="insight-requests" title="Demandes par statut" items={requestsByStatus} request/>
    <Breakdown id="insight-activities" title="Activités par catégorie" items={activitiesByType}/>
  </div>;
}
