/* Ortak oturum: ana sayfadaki giriş, şifreli veri ve admin bölümü */
(function(){
const ROOT=(document.currentScript&&document.currentScript.src)?new URL(".",document.currentScript.src).href:"/";
const DK="oturum-veri-v2", AK="oturum-admin-v2", LK="oturum-kilit-v2";
const b64d=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
const b64e=u=>{let s="";for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let META=null;
async function meta(){ if(!META){ const r=await fetch(ROOT+"veri.json",{cache:"no-cache"}); if(!r.ok) throw new Error("veri"); META=await r.json(); } return META; }
async function kek(u,p,salt,n){
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode((u.trim().toLocaleLowerCase("tr-TR")+"\n"+p).normalize("NFC")),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt:b64d(salt),iterations:n,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["decrypt"]);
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
  logout(){ ls.del(DK); ls.del(AK); ls.del("oturum-gecici"); },
  async data(){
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
