/* Bildirimi gösterir, dokununca paneli açar. Sayfaları önbelleğe almaz, hiçbir isteğe karışmaz. */
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("push",e=>{ let d={}; try{ d=e.data.json(); }catch(x){} e.waitUntil(self.registration.showNotification(d.b||"YCS Panel",{body:d.g||"Yeni bildirim var",tag:d.i||"ycs",icon:"/img/icon-192.png",data:d.u||"/toplama-otomatik/"})); });
self.addEventListener("notificationclick",e=>{ e.notification.close(); const u=new URL(e.notification.data||"/",self.location.origin).href;
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{ const c=l.find(x=>x.url.split("#")[0]===u.split("#")[0]&&!x.url.endsWith("#bildirim")); return c?(u.includes("#")&&c.navigate?c.navigate(u).then(x=>(x||c).focus()).catch(()=>c.focus()):c.focus()):self.clients.openWindow(u); })); });
