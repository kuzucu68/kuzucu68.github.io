/* Ortak oturum: ana sayfadaki giriş, şifreli veri ve admin bölümü */
(function(){
const ROOT=(document.currentScript&&document.currentScript.src)?new URL(".",document.currentScript.src).href:"/";
const DK="oturum-veri-v2", AK="oturum-admin-v2", LK="oturum-kilit-v2", KK="oturum-kim", AD="ycs-kisiler";
const jl=k=>{try{return JSON.parse(ls.get(k)||"null")}catch(e){return null}};
const b64d=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
const b64e=u=>{let s="";for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let META=null;
async function meta(){ if(!META){ const r=await fetch(ROOT+"veri.json",{cache:"no-cache"}); if(!r.ok) throw new Error("veri"); META=await r.json(); } return META; }
async function kek(u,p,salt,n){
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode((u.trim().toLocaleLowerCase("tr-TR")+"\n"+p).normalize("NFC")),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt:b64d(salt),iterations:n,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function unwrap(k,o){ return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(o.i)},k,b64d(o.w))); }
const imp=(raw,use)=>crypto.subtle.importKey("raw",raw,"AES-GCM",true,use||["encrypt","decrypt"]);
function lock(){try{return JSON.parse(ls.get(LK))||{f:0,st:0,u:0}}catch(e){return {f:0,st:0,u:0}}}
function setLock(l){ls.set(LK,JSON.stringify(l))}
function fail(){ const l=lock(); l.f++;
  if(l.st===0&&l.f>=3){l.st=1;l.f=0;l.u=Date.now()+60000;} else if(l.st>=1){l.st++;l.f=0;l.u=Date.now()+300000;}
  setLock(l); return l; }

window.Oturum={
  ROOT,
  loggedIn(){ return !!ls.get(DK); },
  isAdmin(){ return !!ls.get(AK); },
  lockState(){ return lock(); },
  /* ana giriş: iki kullanıcıdan hangisi ise; admin ise admin anahtarı da açılır */
  async login(u,p,remember){
    const l=lock(); if(l.u>Date.now()) return {locked:l};
    const m=await meta();
    for(const e of m.users){
      try{
        const k=await kek(u,p,e.s,m.n);
        const dk=await unwrap(k,e.dk);
        let ak=null; if(e.ak) ak=await unwrap(k,e.ak);
        ls.set(DK,b64e(dk)); if(ak) ls.set(AK,b64e(ak));
        ls.set(KK,JSON.stringify({id:e.id||(e.ak?"admin":"ortak"),v:e.v||0,u:u.trim()}));
        if(!remember) ls.set("oturum-gecici","1"); else ls.del("oturum-gecici");
        setLock({f:0,st:0,u:0}); return {ok:true,admin:!!ak};
      }catch(err){}
    }
    return {fail:fail()};
  },
  /* admin bölümüne girerken sadece admin şifresi */
  async adminUnlock(p){
    const l=lock(); if(l.u>Date.now()) return {locked:l};
    const m=await meta(); const e=m.users.find(x=>x.ak);
    try{ const k=await kek("admin",p,e.s,m.n); const ak=await unwrap(k,e.ak); ls.set(AK,b64e(ak)); setLock({f:0,st:0,u:0}); return {ok:true}; }
    catch(err){ return {fail:fail()}; }
  },
  logout(){ ls.del(DK); ls.del(AK); ls.del(KK); ls.del("oturum-gecici"); },
  /* Girişi yapan kişi. Ad, şifreli kişi listesinden gelir. */
  kim(){ const k=jl(KK)||{id:ls.get(AK)?"admin":"ortak"}, a=jl(AD)||{}; return {id:k.id,ad:k.id==="admin"?"Admin":k.id==="ortak"?"Ortak personel":(a[k.id]||k.u||"Personel")}; },
  kisiler(o){ if(o) ls.set(AD,JSON.stringify(o)); return jl(AD)||{}; },
  /* Yetkiler: data/kullanicilar.json içindeki yk alanı. Ayarlanmamış kişi bugüne kadarki gibi her şeyi yapabilir. */
  kisiAl(b){ const o={}, y={}; for(const id in (b||{})){ o[id]=b[id].ad; y[id]=Object.assign({},b[id].yk,{ad:b[id].ad},b[id].kapali?{kapali:1}:{}); } this.kisiler(o); const e=ls.get("ycs-yetki"), n=JSON.stringify(y); if(e!==n){ ls.set("ycs-yetki",n); window.dispatchEvent(new Event("ycs-yetki")); } },
  yetkiler(){ return jl("ycs-yetki")||{}; },
  yonetici(){ return this.isAdmin()||(this.yetkiler()[this.kim().id]||{}).rol==="mudur"; },
  yetki(ne){ if(this.yonetici()) return true; const y=this.yetkiler()[this.kim().id]; return !y||y[ne]!==0; },
  /* Kapatılan kullanıcı ya da şifresi değişen kişi bu cihazda da çıkış yapar. Bağlantı yoksa karışmaz. */
  async denetle(){ if(!ls.get(DK)) return false; const k=jl(KK)||{id:ls.get(AK)?"admin":"ortak"}; let m; try{ m=await meta(); }catch(e){ return true; }
    const e=k.id==="admin"?1:k.id==="ortak"?m.users.find(x=>!x.id&&!x.ak):m.users.find(x=>x.id===k.id);
    if(!e||(e.v||0)>(k.v||0)){ this.logout(); return false; } return true; },
  /* Kişiye özel giriş kaydı üretir; şifre hiçbir yere yazılmaz, sadece veri anahtarını açan kilit saklanır. */
  async girisKaydi(id,u,p){ const raw=ls.get(DK); if(!raw) throw new Error("giris"); const m=await meta(), salt=b64e(crypto.getRandomValues(new Uint8Array(16))), iv=crypto.getRandomValues(new Uint8Array(12));
    const w=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await kek(u,p,salt,m.n),b64d(raw))); return {s:salt,dk:{i:b64e(iv),w:b64e(w)},id,v:Date.now()}; },
  async data(){
    if(!await this.denetle()) return null;
    const raw=ls.get(DK); if(!raw) return null;
    const m=await meta();
    try{ const k=await imp(b64d(raw)); const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(m.i)},k,b64d(m.d)); return JSON.parse(new TextDecoder().decode(pt)); }
    catch(e){ ls.del(DK); return null; }
  },
  /* güncel ürün listesini aynı anahtarla şifreler; kullanıcı anahtarları aynen kalır */
  async encryptData(arr){
    const m=await meta(); const k=await imp(b64d(ls.get(DK)));
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},k,new TextEncoder().encode(JSON.stringify(arr))));
    return JSON.stringify(Object.assign({},m,{i:b64e(iv),d:b64e(ct)}));
  },
  async adminPage(name){
    const raw=ls.get(AK); if(!raw) return null;
    if(window.Ayar) await Ayar.adminUygula(name);
    const r=await fetch(ROOT+"admin.json",{cache:"no-cache"}); const a=await r.json(); const p=a.pages[name];
    try{ const k=await imp(b64d(raw)); const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(p.i)},k,b64d(p.d)); return new TextDecoder().decode(pt); }
    catch(e){ ls.del(AK); return null; }
  },
  requireLogin(back){ if(!this.loggedIn()){ location.replace(ROOT+"?git="+encodeURIComponent(back||"")); return false; } return true; },
  fmtLock(l){ const left=Math.ceil((l.u-Date.now())/1000); const m=Math.floor(left/60), s=String(left%60).padStart(2,"0"); return "Çok fazla yanlış deneme. "+(m>0?m+" dk "+s+" sn":left+" sn")+" sonra tekrar deneyebilirsin."; }
};
/* "beni hatırla" kapalıysa tarayıcı kapanınca oturum düşsün */
try{ if(ls.get("oturum-gecici") && !sessionStorage.getItem("oturum-acik")){ Oturum.logout(); } sessionStorage.setItem("oturum-acik","1"); }catch(e){}
})();

/* Ortak kayıt (senkron): admin verileri GitHub deposunun "veri" dalında, admin anahtarıyla şifreli durur.
   Erişim anahtarı (GitHub token) da admin anahtarıyla şifrelenip aynı dalda saklanır; her admin cihazı onu kendisi açar. */
(function(){
const REPO="kuzucu68/kuzucu68.github.io", BR="veri", API="https://api.github.com/repos/"+REPO;
const b64d=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
const b64e=u=>{let s="";for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const enc=new TextEncoder(), dec=new TextDecoder();
function akRaw(){ try{ return localStorage.getItem("oturum-admin-v2"); }catch(e){ return null; } }
async function ak(){ const r=akRaw(); if(!r) throw new Error("admin"); return crypto.subtle.importKey("raw",b64d(r),"AES-GCM",false,["encrypt","decrypt"]); }
async function seal(obj){ const iv=crypto.getRandomValues(new Uint8Array(12)); const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await ak(),enc.encode(JSON.stringify(obj)))); return {i:b64e(iv),d:b64e(ct)}; }
async function open(o){ const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(o.i)},await ak(),b64d(o.d)); return JSON.parse(dec.decode(pt)); }
const utf8b64=s=>b64e(enc.encode(s)), b64utf8=s=>dec.decode(b64d(s.replace(/\s/g,"")));
let TOK=null;
async function gh(path,opt,tok){
  const h={"Accept":"application/vnd.github+json"}; if(tok) h.Authorization="Bearer "+tok;
  if(opt&&opt.body) h["Content-Type"]="application/json";
  const r=await fetch(API+path,Object.assign({cache:"no-store"},opt||{},{headers:h}));
  return r;
}
async function token(){
  if(TOK) return TOK;
  const c=(()=>{try{return localStorage.getItem("senkron-tok")}catch(e){return null}})();
  if(c){ try{ TOK=(await open(JSON.parse(c))).t; return TOK; }catch(e){} }
  const r=await gh("/contents/sync.json?ref="+BR);
  if(r.status===404) return null;
  if(!r.ok) throw new Error("GitHub'a ulaşılamadı ("+r.status+")");
  const f=await r.json(); const o=JSON.parse(b64utf8(f.content));
  TOK=(await open(o)).t; try{localStorage.setItem("senkron-tok",JSON.stringify(o))}catch(e){}
  return TOK;
}
async function ensureBranch(tok){
  const r=await gh("/git/ref/heads/"+BR,null,tok); if(r.ok) return;
  const m=await gh("/git/ref/heads/main",null,tok); if(!m.ok) throw new Error("Depoya erişilemedi ("+m.status+")");
  const sha=(await m.json()).object.sha;
  const c=await gh("/git/refs",{method:"POST",body:JSON.stringify({ref:"refs/heads/"+BR,sha})},tok);
  if(!c.ok&&c.status!==422) throw new Error("Veri dalı açılamadı ("+c.status+")");
}
function bad(r){ if(r.status===401){ TOK=null; try{localStorage.removeItem("senkron-tok")}catch(e){} throw new Error("Erişim anahtarı geçersiz ya da süresi dolmuş. Yeni anahtar oluşturup aşağıdan yeniden bağla."); } }
async function getFile(path,tok){
  const r=await gh("/contents/"+path+"?ref="+BR,null,tok);
  if(r.status===404) return {data:null,sha:null};
  bad(r); if(!r.ok) throw new Error("Okunamadı ("+r.status+")");
  const f=await r.json(); return {data:await open(JSON.parse(b64utf8(f.content))),sha:f.sha};
}
async function putFile(path,obj,sha,msg,tok){
  const body={message:msg||("güncelle "+path),branch:BR,content:utf8b64(JSON.stringify(await seal(obj)))}; if(sha) body.sha=sha;
  const r=await gh("/contents/"+path,{method:"PUT",body:JSON.stringify(body)},tok);
  bad(r); if(r.status===409||r.status===422) return {conflict:true};
  if(!r.ok) throw new Error("Kaydedilemedi ("+r.status+")");
  return {sha:(await r.json()).content.sha};
}
/* Paketçi gibi admin olmayan sayfalar için: veri anahtarıyla (DK) şifreli ortak kayıt.
   Erişim anahtarı, bir admin cihazı açtığında DK ile de şifrelenip sync-dk.json olarak bırakılır. */
function dkRaw(){ try{ return localStorage.getItem("oturum-veri-v2"); }catch(e){ return null; } }
async function dk(){ const r=dkRaw(); if(!r) throw new Error("giris"); return crypto.subtle.importKey("raw",b64d(r),"AES-GCM",false,["encrypt","decrypt"]); }
async function sealD(obj){ const iv=crypto.getRandomValues(new Uint8Array(12)); const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await dk(),enc.encode(JSON.stringify(obj)))); return {i:b64e(iv),d:b64e(ct)}; }
async function openD(o){ const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(o.i)},await dk(),b64d(o.d)); return JSON.parse(dec.decode(pt)); }
let TOKD=null;
async function tokenDK(){
  if(TOKD) return TOKD;
  const c=(()=>{try{return localStorage.getItem("senkron-tok-dk")}catch(e){return null}})();
  if(c){ try{ TOKD=(await openD(JSON.parse(c))).t; return TOKD; }catch(e){} }
  const r=await gh("/contents/sync-dk.json?ref="+BR);
  if(r.ok){ const f=await r.json(); const o=JSON.parse(b64utf8(f.content)); TOKD=(await openD(o)).t; try{localStorage.setItem("senkron-tok-dk",JSON.stringify(o))}catch(e){} return TOKD; }
  if(r.status!==404) throw new Error("GitHub'a ulaşılamadı ("+r.status+")");
  if(!akRaw()||!dkRaw()) return null;            // henüz bir admin cihazı paylaşmamış
  const t=await token(); if(!t) return null;
  const o=await sealD({t});
  const p=await gh("/contents/sync-dk.json",{method:"PUT",body:JSON.stringify({message:"paketci senkron",branch:BR,content:utf8b64(JSON.stringify(o))})},t);
  if(!p.ok&&p.status!==422) throw new Error("Paylaşılamadı ("+p.status+")");
  TOKD=t; try{localStorage.setItem("senkron-tok-dk",JSON.stringify(o))}catch(e){}
  return TOKD;
}
function badD(r){ if(r.status===401){ TOKD=null; try{localStorage.removeItem("senkron-tok-dk")}catch(e){} throw new Error("Erişim anahtarı geçersiz; admin Personel Takibi'nden yeniden bağlamalı."); } }
window.SenkronDK={
  async hazirMi(){ if(!dkRaw()) return false; try{ return !!(await tokenDK()); }catch(e){ return false; } },
  async oku(path){ const t=await tokenDK(); if(!t) throw new Error("kurulmadı");
    const r=await gh("/contents/"+path+"?ref="+BR,null,t); if(r.status===404) return {data:null,sha:null}; badD(r); if(!r.ok) throw new Error("Okunamadı ("+r.status+")");
    const f=await r.json(); return {data:await openD(JSON.parse(b64utf8(f.content))),sha:f.sha}; },
  async yaz(path,obj,sha,msg){ const t=await tokenDK(); if(!t) throw new Error("kurulmadı");
    const body={message:msg||("güncelle "+path),branch:BR,content:utf8b64(JSON.stringify(await sealD(obj)))}; if(sha) body.sha=sha;
    const r=await gh("/contents/"+path,{method:"PUT",body:JSON.stringify(body)},t); badD(r); if(r.status===409||r.status===422) return {conflict:true};
    if(!r.ok) throw new Error("Kaydedilemedi ("+r.status+")"); return {sha:(await r.json()).content.sha}; },
  /* canlı sitedeki veri.json'u en güncel halinden başlayarak değiştirir; kullanıcılar ve ürün listesi birbirini ezmez */
  async veriDegis(fn,msg){ const t=await tokenDK(); if(!t) throw new Error("kurulmadı");
    for(let i=0;i<4;i++){ const g=await gh("/contents/veri.json?ref=main",null,t); badD(g); if(!g.ok) throw new Error("Okunamadı ("+g.status+")");
      const f=await g.json(), o=JSON.parse(b64utf8(f.content||"")), y=fn(o);
      if(!y||!y.n||!y.i||!y.d||!Array.isArray(y.users)||!y.users.some(x=>x.ak&&x.dk&&x.s)) throw new Error("Giriş dosyası eksik olurdu, değiştirilmedi.");
      const r=await gh("/contents/veri.json",{method:"PUT",body:JSON.stringify({message:msg,branch:"main",sha:f.sha,content:utf8b64(JSON.stringify(y))})},t); badD(r);
      if(r.ok) return true; if(r.status!==409&&r.status!==422) throw new Error("Yayınlanamadı ("+r.status+")"); }
    throw new Error("Şu an başka bir kayıt yapılıyor, tekrar dene."); },
  async urunYayinla(json){ const o=JSON.parse(json); if(!o.i||!o.d) throw new Error("Liste dosyası eksik, yayınlanmadı."); return this.veriDegis(m=>Object.assign({},m,{i:o.i,d:o.d}),"Ürün listesi güncellendi"); }
};
window.Senkron={
  /* ilk kurulum: kullanıcının yapıştırdığı erişim anahtarını dener, şifreli olarak kaydeder */
  async kur(tok){
    tok=String(tok||"").trim(); if(!tok) throw new Error("Anahtar boş");
    const r=await gh("",null,tok);
    if(r.status===401) throw new Error("Anahtar geçersiz ya da süresi dolmuş.");
    if(!r.ok) throw new Error("Depoya erişilemedi ("+r.status+"). Anahtarın bu depoya izni olduğundan emin ol.");
    const j=await r.json(); if(j.permissions&&!j.permissions.push) throw new Error("Anahtarın yazma izni yok. “Contents: Read and write” seçilmeli.");
    await ensureBranch(tok);
    const o=await seal({t:tok});
    const ex=await gh("/contents/sync.json?ref="+BR,null,tok); const sha=ex.ok?(await ex.json()).sha:undefined;
    const p=await gh("/contents/sync.json",{method:"PUT",body:JSON.stringify(Object.assign({message:"senkron anahtari",branch:BR,content:utf8b64(JSON.stringify(o))},sha?{sha}:{}))},tok);
    if(!p.ok) throw new Error("Anahtar kaydedilemedi ("+p.status+")");
    TOK=tok; try{localStorage.setItem("senkron-tok",JSON.stringify(o))}catch(e){}
    if(dkRaw()){ try{ const od=await sealD({t:tok}); const ex2=await gh("/contents/sync-dk.json?ref="+BR,null,tok); const sha2=ex2.ok?(await ex2.json()).sha:undefined;
      await gh("/contents/sync-dk.json",{method:"PUT",body:JSON.stringify(Object.assign({message:"paketci senkron",branch:BR,content:utf8b64(JSON.stringify(od))},sha2?{sha:sha2}:{}))},tok);
      TOKD=tok; try{localStorage.setItem("senkron-tok-dk",JSON.stringify(od))}catch(e){} }catch(e){} }
    return true;
  },
  async hazirMi(){ if(!akRaw()) return false; try{ return !!(await token()); }catch(e){ return false; } },
  async oku(path){ const t=await token(); if(!t) throw new Error("kurulmadı"); return getFile(path,t); },
  async yaz(path,obj,sha,msg){ const t=await token(); if(!t) throw new Error("kurulmadı"); return putFile(path,obj,sha,msg,t); },
  unut(){ TOK=null; try{localStorage.removeItem("senkron-tok")}catch(e){} }
};
})();

/* Kim ne girdi: şifreli, aylık kayıt. Önce cihazda bekler, sonra ortak kayda eklenir. */
(function(){
const BK="ycs-kayit-bekleyen"; const oku=()=>{try{return JSON.parse(localStorage.getItem(BK)||"[]")||[]}catch(e){return []}}, koy=l=>{try{localStorage.setItem(BK,JSON.stringify(l.slice(-500)))}catch(e){}};
const ay=t=>new Date(t).toLocaleDateString("en-CA",{timeZone:"Europe/Istanbul"}).slice(0,7), yol=a=>"data/kayit-"+a+".json"; let tm=null,busy=false;
window.Kayit={ yol, ay,
  ekle(app,kod,is,ek){ try{ if(!Oturum.loggedIn()) return; const k=Oturum.kim(), l=oku(); if(ek&&ek.i&&l.some(x=>x.i===ek.i)) return; l.push(Object.assign({i:Date.now().toString(36)+Math.random().toString(36).slice(2,7),t:Date.now(),k:k.id,a:k.ad,p:app,c:String(kod||""),s:String(is||"").slice(0,160)},ek)); koy(l); clearTimeout(tm); tm=setTimeout(()=>this.gonder(),2500); }catch(e){} },
  gonder(){ return this.p=(this.p||Promise.resolve()).then(()=>this.gonder1()); },
  async gonder1(){ if(busy||!oku().length) return; busy=true; try{ if(!await SenkronDK.hazirMi()) return; const gr={}; oku().forEach(x=>{(gr[ay(x.t)]=gr[ay(x.t)]||[]).push(x)});
      for(const a in gr){ let ok=false; for(let i=0;i<5&&!ok;i++){ const r=await SenkronDK.oku(yol(a)), b=(r.data&&r.data.l)||[], v=new Set(b.map(x=>x.i)); if(gr[a].every(x=>v.has(x.i))){ ok=true; break; } const y=b.concat(gr[a].filter(x=>!v.has(x.i))).sort((x,z)=>x.t-z.t).slice(-3000); const w=await SenkronDK.yaz(yol(a),{l:y},r.sha,"kayit"); ok=!w.conflict; }
        if(ok){ const g=new Set(gr[a].map(x=>x.i)); koy(oku().filter(x=>!g.has(x.i))); } } }catch(e){} finally{ busy=false; } },
  async liste(a){ const r=await SenkronDK.oku(yol(a)); return ((r.data&&r.data.l)||[]).slice().reverse(); } };
/* Ayarlar: admin belirler, bütün cihazlara gider. data/ayarlar.json personel uygulamaları, data/ayarlar-admin.json admin uygulamaları içindir. */
const CK="ycs-ayarlar", F={d:"data/ayarlar.json",a:"data/ayarlar-admin.json"}, L={get(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const KANAL=[{id:"web",name:"E-ticaret (web sitesi)",c:0,cx:false,k:"",f:0,s:0,auto:"tsk"},{id:"ty",name:"Trendyol",c:21,cx:false,k:"",f:0,s:1,auto:"ty"},{id:"hb",name:"Hepsiburada",c:22,cx:true,k:"",f:0,s:1,auto:"hb"},{id:"pz",name:"Pazarama",c:17,cx:false,k:"",f:0,s:1,auto:"pzptt"},{id:"n11",name:"n11",c:23,cx:false,k:"",f:0,s:1,auto:"ptt"},{id:"tr",name:"Trendruum",c:5,cx:false,k:"",f:0,s:1,auto:"trkg"}];
/* uygulamanın kendi kayıt yerine yazar; uygulama içinde sonradan yapılan değişikliği, ayar yeniden kaydedilmedikçe ezmez */
const UYG={
  pazar(v){ const f=L.get("fiyat-v4")||{}; if(!Array.isArray(f.ch)) f.ch=JSON.parse(JSON.stringify(KANAL)); const o=L.get("ckar-ayar")||{}; for(const id of ["ty","hb","pz","n11","tr"]) if(isFinite(v[id])){ const c=f.ch.find(x=>x.id===id); if(c) c.c=+v[id]; o["r_"+id]=+v[id]; } L.set("fiyat-v4",f); L.set("ckar-ayar",o); },
  fiyat(v){ const f=L.get("fiyat-v4")||{}; f.ins=Object.assign({},f.ins,{_v6:1}); for(const k of ["costVat","saleVat","tgt","tgtType","round","desi","webKargo","webEsik"]) if(v[k]!=null) f.ins[k]=String(v[k]); for(const k of ["hizli","pzGun"]) if(v[k]!=null) f.ins[k]=!!v[k]; L.set("fiyat-v4",f); },
  "paketleme-kamera"(v){ for(const k of ["dur","q","prefixes","ignoreEan","camScan","mic"]) if(v[k]!=null) L.set("pk_"+k,v[k]); },
  kar(v){ const o=L.get("ckar-ayar")||{}; if(v.av!=null) o._av=+v.av; if(v.mode) o._mode=v.mode; if(v.h!=null) o._h=!!v.h; L.set("ckar-ayar",o); },
  "fiyat-kontrol"(v){ const o=Object.assign({tgt:100,tt:"pct",only:true,ch:""},L.get("fk-ayar")); for(const k of ["tgt","tt","only"]) if(v[k]!=null) o[k]=v[k]; L.set("fk-ayar",o); },
  whatsapp(v){ if(v.hedef) try{localStorage.setItem("ycs-wa-hedef",v.hedef)}catch(e){} }
};
const GEREK={fiyat:["pazar","fiyat"],kar:["pazar","kar"],"fiyat-kontrol":["pazar","fiyat-kontrol"],"paketleme-kamera":["paketleme-kamera"]};
function uygula(d,adlar){ for(const n of adlar){ const x=d&&d[n]; if(!x||!UYG[n]) continue; const b=L.get("ycs-uyg-"+n)||0; if(x.t>b){ UYG[n](x.v||{}); L.set("ycs-uyg-"+n,x.t); } } }
window.Ayar={ KANAL,
  al(app,k,d){ const x=(L.get(CK)||{})[app]; return x&&x.v&&x.v[k]!=null?x.v[k]:d; },
  async cek(){ if(!await SenkronDK.hazirMi()) return false; const r=await SenkronDK.oku(F.d); const eski=JSON.stringify(L.get(CK)||{}), yeni=r.data||{}; L.set(CK,yeni); uygula(yeni,["whatsapp"]); return JSON.stringify(yeni)!==eski; },
  async oku(tur){ const S=tur==="a"?Senkron:SenkronDK; if(!await S.hazirMi()) throw new Error("Ortak kayıt açılamadı"); return (await S.oku(F[tur])).data||{}; },
  async kaydet(tur,app,v){ const S=tur==="a"?Senkron:SenkronDK; for(let i=0;i<5;i++){ const r=await S.oku(F[tur]), b=r.data||{}; b[app]={v,t:Date.now(),k:Oturum.kim().ad}; const w=await S.yaz(F[tur],b,r.sha,"ayarlar"); if(w.conflict) continue; if(tur==="d"){ L.set(CK,b); uygula(b,["whatsapp"]); } else uygula(b,[app]); return; } throw new Error("Kaydedilemedi, tekrar dene"); },
  /* admin uygulaması açılmadan önce; internet yavaşsa 3 saniyeden fazla bekletmez */
  async adminUygula(name){ const g=GEREK[name]; if(!g) return; let gec=false; const is=(async()=>{ if(!await Senkron.hazirMi()) return; const r=await Senkron.oku(F.a); if(!gec) uygula(r.data||{},g); })().catch(()=>{}); await Promise.race([is,new Promise(r=>setTimeout(r,3000))]); gec=true; } };
async function kisiCek(){ if(!await SenkronDK.hazirMi()) return; const r=await SenkronDK.oku("data/kullanicilar.json"); Oturum.kisiAl(r.data); }
let kt=Date.now(); Oturum.kisiCek=()=>{ kt=Date.now(); return kisiCek().catch(()=>{}); };
if(Oturum.loggedIn()){ setTimeout(()=>Oturum.kisiCek(),0); setTimeout(()=>Kayit.gonder(),1200); const y=()=>{ if(!document.hidden&&Date.now()-kt>24e4) Oturum.kisiCek(); }; setInterval(y,3e5); document.addEventListener("visibilitychange",y); }
})();
