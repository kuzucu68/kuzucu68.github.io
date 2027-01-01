/* Bildirimler: admin ve müdür herkesin yaptığını, personel sadece kendisine gönderilen işi görür. Kaynak: şifreli "kim ne girdi" kaydı. */
(function(){
if(!window.Oturum||!window.Kayit) return;
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const TUR={topla:"Toplama",tanzim:"Tanzim içeriği",yer:"Raf yeri",urun:"Ürün listesi",ayarlar:"Ayarlar",is:"Gönderilen işler"};
const al=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}}, koy=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const ben=()=>Oturum.kim().id, K=()=>"ycs-bildirim-"+ben();
let L=[], dugme=null, pen=null, mesgul=false, hata="";
const kapaliTur=()=>al("ycs-bildirim-kapali")||[];
const gorunur=()=>Oturum.loggedIn()&&(Oturum.yonetici()||!["ortak","admin"].includes(ben()));
const bana=x=>x.h===ben(), gor=x=>bana(x)||(Oturum.yonetici()&&!x.h&&!x.o)||(Oturum.yonetici()&&x.h&&!x.o&&x.k!==ben());
const baslik=x=>bana(x)?x.s:x.a, govde=x=>bana(x)?(x.n||x.c):x.h?`${x.n||x.c}: ${(Oturum.yetkiler()[x.h]||{}).ad||"personel"} kişisine gönderildi`:`${x.n||x.c}: ${x.s}`;
const css=`.bl-d{position:relative;flex:none;border:0;border-radius:10px;min-width:40px;min-height:36px;padding:6px 10px;background:var(--soft,#f6e6ee);color:var(--accent,#99224c);font:600 1rem inherit;line-height:1;cursor:pointer}.bl-d b{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;border-radius:10px;padding:0 5px;background:#d3202f;color:#fff;font:700 12px/19px system-ui,sans-serif;text-align:center}
.bl-p{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.5);display:grid;place-items:start center;padding:12px;overflow:auto}.bl-k{background:linear-gradient(var(--card,#fff),var(--card,#fff)),var(--bg,#fff);color:var(--fg,#231c26);border-radius:18px;padding:16px;width:min(520px,100%);display:grid;gap:10px;font-size:1rem;box-sizing:border-box}.bl-k h3{margin:0;font-size:1.15rem}.bl-u{display:flex;justify-content:space-between;align-items:center;gap:8px}
.bl-k button{border:1px solid var(--line,#e2dde4);border-radius:10px;padding:10px 13px;font:600 .92rem inherit;background:var(--soft,#f6e6ee);color:var(--accent,#99224c);cursor:pointer}.bl-l{display:grid;max-height:65vh;overflow:auto}.bl-l>div{padding:11px 8px;border-top:1px solid var(--line,#e2dde4);overflow-wrap:anywhere}.bl-l>div.y{background:var(--soft,#f6e6ee);border-radius:10px}.bl-l small,.bl-k p{color:var(--muted,#6f6573);font-size:.84rem;margin:0;display:block}.bl-t{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.9rem}.bl-t label{display:flex;gap:6px;align-items:center}.bl-t input{width:18px;height:18px}@media print{.bl-d,.bl-p{display:none!important}}`;
function rozet(){ if(!dugme) return; dugme.hidden=!gorunur(); const n=(al(K())||{}).y?.length||0; dugme.innerHTML="🔔"+(n?`<b>${n>99?"99+":n}</b>`:""); dugme.setAttribute("aria-label",n?`Bildirimler, ${n} yeni`:"Bildirimler"); }
const izin=()=>"Notification" in window?Notification.permission:"yok";
async function kayitSW(){ if(!navigator.serviceWorker) return null; await navigator.serviceWorker.register(new URL("bildirim-sw.js",Oturum.ROOT)); return navigator.serviceWorker.getRegistration(Oturum.ROOT); }
async function goster(baslik,body,tag){ if(izin()!=="granted") return; const o={body,tag,icon:Oturum.ROOT+"img/icon-192.png",data:Oturum.ROOT+"toplama-otomatik/"}; try{ const r=await kayitSW(); if(r&&r.active) return await r.showNotification(baslik,o); }catch(e){} try{ new Notification(baslik,o); }catch(e){} }
async function cek(){ if(mesgul||!gorunur()||(document.hidden&&izin()!=="granted")) return; mesgul=true;
  try{ if(!await SenkronDK.hazirMi()) throw Error("Ortak kayıt açılamadı"); const bu=Kayit.ay(Date.now()), dun=Kayit.ay(Date.now()-3*864e5); let l=await Kayit.liste(bu); if(dun!==bu) l=l.concat(await Kayit.liste(dun)); L=l.filter(gor).slice(0,200); hata="";
    const d=al(K()), bil=new Set(d?d.b:[]), yeni=L.filter(x=>!bil.has(x.i)&&(bana(x)||x.k!==ben())&&!kapaliTur().includes(x.p)&&(d||(bana(x)&&x.t>Date.now()-864e5)));
    const once=new Set((d&&d.y)||[]); koy(K(),{b:L.map(x=>x.i),y:L.filter(x=>once.has(x.i)||yeni.includes(x)).map(x=>x.i)});
    const isler=yeni.filter(bana), diger=yeni.filter(x=>!bana(x)); isler.slice(0,3).forEach(x=>goster(baslik(x),govde(x),x.i));
    if(diger.length>3) { const o=diger.find(x=>String(x.i).startsWith("hep-"))||diger[0]; goster(baslik(o),govde(o)+" (ve "+(diger.length-1)+" bildirim daha)",o.i); } else diger.forEach(x=>goster(baslik(x),govde(x),x.i));
  }catch(e){ hata=e.message||String(e); } mesgul=false; rozet(); if(pen) ciz(); }
let vurgu=new Set();
function ciz(){ const y=pen.querySelector(".bl-l"); y.innerHTML=(hata?`<p>⚠ ${esc(hata)}</p>`:"")+(L.filter(x=>bana(x)||!kapaliTur().includes(x.p)).map(x=>`<div class="${vurgu.has(x.i)?"y":""}"><b>${esc(baslik(x))}</b>${bana(x)?"<br>":" · "}${esc(govde(x))}<small>${new Date(x.t).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}${bana(x)&&!x.o?" · gönderen "+esc(x.a):""}</small></div>`).join("")||`<p>Henüz bildirim yok.</p>`);
  const i=pen.querySelector(".bl-i"), z=izin(); i.innerHTML=z==="default"?`<button type="button" data-izin>Bu cihazda ekrana bildirim gelsin</button>`:`<p>${z==="granted"?"✓ Bu cihazda panel açıkken ekrana bildirim gelir.":z==="denied"?"Bu cihazda bildirimler tarayıcı ayarlarından engellenmiş.":"Bu tarayıcı ekran bildirimi desteklemiyor, bildirimler burada görünür."}</p>`; }
function ac(){ const d=al(K())||{b:[],y:[]}; vurgu=new Set(d.y); koy(K(),{b:d.b,y:[]}); rozet();
  pen=document.createElement("div"); pen.className="bl-p"; const yn=Oturum.yonetici();
  pen.innerHTML=`<div class="bl-k" role="dialog" aria-label="Bildirimler"><div class="bl-u"><h3>🔔 ${yn?"Bildirimler":"Sana gelen işler"}</h3><button type="button" data-kapat>Kapat</button></div><div class="bl-i"></div>${yn?`<details><summary>Hangi bildirimler gelsin?</summary><div class="bl-t" style="padding-top:8px">${Object.entries(TUR).map(([k,v])=>`<label><input type="checkbox" value="${k}"${kapaliTur().includes(k)?"":" checked"}>${v}</label>`).join("")}</div></details>`:""}<div class="bl-l"></div></div>`;
  document.body.appendChild(pen); ciz(); const kapat=()=>{ if(!pen) return; pen.remove(); pen=null; const s=al(K()); if(s) koy(K(),{b:s.b,y:[]}); rozet(); };
  pen.addEventListener("click",async e=>{ if(e.target===pen||e.target.closest("[data-kapat]")) return kapat(); if(e.target.closest("[data-izin]")){ const s=await Notification.requestPermission(); if(s==="granted") goster("YCS Panel","Bildirimler açıldı","ac"); if(pen) ciz(); } });
  pen.addEventListener("change",()=>{ koy("ycs-bildirim-kapali",[...pen.querySelectorAll(".bl-t input")].filter(x=>!x.checked).map(x=>x.value)); ciz(); }); cek(); }
window.Bildirim={ cek, kur(yer,once){ if(dugme||!yer) return; const s=document.createElement("style"); s.textContent=css; document.head.appendChild(s); dugme=document.createElement("button"); dugme.type="button"; dugme.className="bl-d"; yer.insertBefore(dugme,once||null); dugme.onclick=ac; rozet();
    setTimeout(cek,1500); setInterval(cek,90000); document.addEventListener("visibilitychange",()=>{ if(!document.hidden) cek(); }); window.addEventListener("ycs-yetki",()=>{ rozet(); cek(); }); } };
})();
