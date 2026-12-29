/* Deliberately no fetch/cache handler: authenticated data never cached by the worker. */
self.addEventListener('push',event=>{
  let data={};
  try{data=event.data?.json()??{};}catch{}
  const path=typeof data.path==='string'&&/^\/app\/(notifications|administration\/comptes(?:\?inscription=[0-9a-f-]{36})?|demandes\/[0-9a-f-]{36})$/i.test(data.path)?data.path:'/app/notifications';
  event.waitUntil(self.registration.showNotification(typeof data.title==='string'?data.title.slice(0,100):'PNIGVS', {
    body:data.kind==='push-activated'&&data.tag==='pnigvs-push-activated'?'Vous recevrez désormais les alertes PNIGVS sur cet appareil.':'Ouvrez PNIGVS pour consulter le dossier.',icon:'/brand/logo-dvs.png',tag:typeof data.tag==='string'?data.tag.slice(0,100):'pnigvs',data:{path}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const value=event.notification.data?.path;
  const path=typeof value==='string'&&/^\/app\/(notifications|administration\/comptes(?:\?inscription=[0-9a-f-]{36})?|demandes\/[0-9a-f-]{36})$/i.test(value)?value:'/app/notifications';
  const url=new URL(path,self.location.origin).href;
  event.waitUntil((async()=>{
    const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of list){if(new URL(client.url).origin===self.location.origin){await client.navigate(url);return client.focus();}}
    return self.clients.openWindow(url);
  })());
});
