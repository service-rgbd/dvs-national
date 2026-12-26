import { useEffect,useState } from 'react';
import { BellRing,BellOff } from 'lucide-react';
import { getPushConfig,getPushStatus,subscribePush,unsubscribePush } from '@workspace/api-client-react';

function supported(){return typeof window!=='undefined'&&window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;}
function decodeKey(value:string){const padded=(value+'='.repeat((4-value.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(padded),char=>char.charCodeAt(0));}
export function PushNotificationControl(){
  const [active,setActive]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [available,setAvailable]=useState(false);
  const [checking,setChecking]=useState(true);
  useEffect(()=>{
    let cancelled=false;
    if(!supported()){setMessage('Sur iPhone, installez le PWA sur l’écran d’accueil.');setChecking(false);return;}
    void(async()=>{try{
      const cfg=await getPushConfig();if(cancelled)return;setAvailable(cfg.available);
      if(!cfg.available){setMessage('Notifications push non configurées.');return;}
      const worker=await navigator.serviceWorker.getRegistration('/app/notifications');
      const subscription=await worker?.pushManager.getSubscription();
      if(subscription){const state=await getPushStatus(subscription.endpoint);if(!cancelled)setActive(state.active);}
    }catch{if(!cancelled)setMessage('Service de notifications indisponible.');}finally{if(!cancelled)setChecking(false);}})();
    return()=>{cancelled=true;};
  },[]);
  async function toggle(){
    setBusy(true);setMessage('');
    try{
      if(active){
        const worker=await navigator.serviceWorker.getRegistration('/app/notifications');
        const sub=await worker?.pushManager.getSubscription();
        if(sub){await unsubscribePush(sub.endpoint);await sub.unsubscribe();}
        setActive(false);setMessage('Alertes désactivées sur cet appareil.');
      }else{
        // Permission is requested only from this explicit button interaction.
        const permission=await Notification.requestPermission();
        if(permission!=='granted'){setMessage('Autorisation refusée. Modifiez les réglages de votre appareil.');return;}
        const cfg=await getPushConfig();
        if(!cfg.available||!cfg.publicKey){setMessage('Notifications push non configurées.');return;}
        const worker=await navigator.serviceWorker.register('/pnigvs-push-sw.js',{scope:'/app/'});
        const ready=worker.active?worker:await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>window.setTimeout(()=>reject(new Error('Service worker timeout')),12000))]);
        if(!ready.active)throw new Error('Service worker not active');
        const sub=await ready.pushManager.getSubscription()??await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(cfg.publicKey)});
        await subscribePush(sub.toJSON());
        const state=await getPushStatus(sub.endpoint);if(!state.active)throw new Error('Subscription inactive');
        setActive(true);setMessage('Alertes activées sur cet appareil.');
      }
    }catch{setMessage('Impossible de modifier les notifications. Réessayez.');}finally{setBusy(false);}
  }
  return <div className="notif-push-control">
    <span className="notif-push-icon" aria-hidden="true"><BellRing size={19}/></span>
    <div className="notif-push-copy"><strong>Alertes sur cet appareil</strong>
      <span role="status">{message || (checking ? 'Vérification…' : !available ? 'Indisponibles' : active ? 'Activées' : 'Désactivées')}</span>
    </div>
    <button type="button" className="outline-btn" disabled={checking||!available||busy} onClick={()=>void toggle()}>{active?<BellOff size={16} aria-hidden="true"/>:<BellRing size={16} aria-hidden="true"/>}{busy?'Patientez…':active?'Désactiver':'Activer les alertes'}</button>
  </div>;
}
