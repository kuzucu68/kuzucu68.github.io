/* Sadece bildirime dokununca paneli açar. Sayfaları önbelleğe almaz, hiçbir isteğe karışmaz. */
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick",e=>{ e.notification.close(); const u=new URL(e.notification.data||"/",self.location.origin).href;
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{ const c=l.find(x=>x.url.split("#")[0]===u.split("#")[0]); return c?c.focus():self.clients.openWindow(u); })); });
