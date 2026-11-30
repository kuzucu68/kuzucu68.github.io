/* Ortak giriş: şifreli ürün verisini (veri.json) açar. Paketçi ve Toplama sayfaları kullanır. */
(function(){
const SK="pub-key-v1", LK="pub-lock-v1";
const b64d=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
const b64e=u=>{let s="";for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
let ENC=null, KEY=null;

const css=`.login{min-height:100vh;display:grid;place-items:center;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.login form{width:100%;max-width:360px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:24px;display:grid;gap:12px}
.login h1{font-size:1.2rem;margin:0}
.login label{font-size:.85rem;color:var(--muted);display:grid;gap:4px}
.login input[type=text],.login input[type=password]{font:500 1.1rem var(--f-body);padding:12px 14px;border-radius:12px;border:2px solid var(--line);background:var(--bg);color:var(--fg)}
.login input:focus{outline:none;border-color:var(--accent)}
.login .rem{display:flex;gap:8px;align-items:center;color:var(--fg);font-size:.95rem}
.login button{border:0;border-radius:12px;padding:14px;background:var(--accent);color:var(--accent-ink);font:700 1.05rem var(--f-body);cursor:pointer}
.login button:disabled{opacity:.6}
.login .err{color:#c0392b;font-size:.9rem;margin:0;min-height:1.2em}
.login .bk{font-size:.85rem;font-weight:600;color:var(--accent);text-decoration:none}
.logout{position:fixed;right:max(12px,env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));border:1px solid var(--line);background:var(--card);color:var(--muted);border-radius:10px;padding:6px 10px;font:500 .8rem var(--f-body);cursor:pointer;z-index:20}
@media print{.logout{display:none}}`;

function getL(){try{return JSON.parse(localStorage.getItem(LK))||{f:0,st:0,u:0}}catch(e){return {f:0,st:0,u:0}}}
function setL(l){try{localStorage.setItem(LK,JSON.stringify(l))}catch(e){}}

window.Giris={
  start(opts){
    const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);
    const box=document.createElement("div"); box.className="login"; box.id="login"; box.lang="tr";
    box.innerHTML=`<form id="lf" autocomplete="on">
      <a class="bk" href="../">← Uygulamalar</a>
      <h1></h1>
      <label>Kullanıcı adı<input id="lu" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
      <label>Şifre<input id="lp" type="password" autocomplete="current-password" required></label>
      <label class="rem"><input id="lr" type="checkbox" checked> Bu cihazda beni hatırla</label>
      <button id="lb" type="submit">Giriş yap</button>
      <p class="err" id="le" role="alert"></p></form>`;
    box.querySelector("h1").textContent=opts.title||"Giriş";
    document.body.insertBefore(box,document.body.firstChild);
    const app=document.getElementById(opts.appId||"app"); app.hidden=true;
    const $=id=>document.getElementById(id);
    let timer=null;
    function lockUI(){
      const l=getL(), btn=$("lb"), err=$("le"); clearInterval(timer);
      const tick=()=>{const left=Math.ceil((l.u-Date.now())/1000);
        if(left>0){btn.disabled=true;btn.textContent="Kilitli";const m=Math.floor(left/60),s=String(left%60).padStart(2,"0");
          err.textContent="Çok fazla yanlış deneme. "+(m>0?m+" dk "+s+" sn":left+" sn")+" sonra tekrar deneyebilirsin.";}
        else{clearInterval(timer);btn.disabled=false;btn.textContent="Giriş yap";err.textContent=l.st>0?"Tek deneme hakkın var. Yanlış girersen 5 dakika kilitlenir.":"";}};
      tick(); if(l.u>Date.now()) timer=setInterval(tick,1000);
    }
    function failed(){
      const l=getL(); l.f++;
      if(l.st===0&&l.f>=3){l.st=1;l.f=0;l.u=Date.now()+60000;}
      else if(l.st>=1){l.st++;l.f=0;l.u=Date.now()+300000;}
      setL(l);
      if(l.u>Date.now()) lockUI(); else $("le").textContent="Kullanıcı adı veya şifre yanlış. Kalan deneme: "+(3-l.f)+".";
    }
    async function open(key){
      const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(ENC.i)},key,b64d(ENC.d));
      KEY=key;
      box.hidden=true; app.hidden=false;
      const lo=document.createElement("button"); lo.className="logout"; lo.type="button"; lo.textContent="Çıkış";
      lo.onclick=()=>{try{localStorage.removeItem(SK)}catch(e){} location.reload()}; document.body.appendChild(lo);
      opts.onData(JSON.parse(new TextDecoder().decode(pt)));
    }
    async function derive(u,p){
      const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(u.trim().toLocaleLowerCase("tr-TR")+"\n"+p),"PBKDF2",false,["deriveKey"]);
      return crypto.subtle.deriveKey({name:"PBKDF2",salt:b64d(ENC.s),iterations:ENC.n,hash:"SHA-256"},base,{name:"AES-GCM",length:256},true,["encrypt","decrypt"]);
    }
    $("lb").disabled=true; $("le").textContent="Yükleniyor…";
    fetch(opts.dataUrl||"../veri.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(async enc=>{
      ENC=enc; $("le").textContent=""; $("lb").disabled=false;
      try{const s=localStorage.getItem(SK); if(s){const k=await crypto.subtle.importKey("raw",b64d(s),"AES-GCM",true,["encrypt","decrypt"]); await open(k); return;}}
      catch(e){try{localStorage.removeItem(SK)}catch(_){}}
      $("lu").focus(); lockUI();
    }).catch(()=>{$("le").textContent="Ürün verisi yüklenemedi. İnternet bağlantısını kontrol edip sayfayı yenile.";});
    $("lf").addEventListener("submit",async e=>{
      e.preventDefault(); if(!ENC) return;
      if(getL().u>Date.now()){lockUI();return;}
      const btn=$("lb"); btn.disabled=true; btn.textContent="Kontrol ediliyor…"; $("le").textContent="";
      try{const k=await derive($("lu").value,$("lp").value); await open(k); setL({f:0,st:0,u:0});
        if($("lr").checked){try{const raw=new Uint8Array(await crypto.subtle.exportKey("raw",k));localStorage.setItem(SK,b64e(raw))}catch(_){}}}
      catch(x){btn.disabled=false;btn.textContent="Giriş yap";failed();}
    });
  },
  /* Güncel veriyi aynı şifreyle yeniden şifreler (veri.json içeriği döner) */
  async encrypt(data){
    if(!KEY||!ENC) throw new Error("Giriş yapılmadı");
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},KEY,new TextEncoder().encode(JSON.stringify(data))));
    return JSON.stringify({s:ENC.s,i:b64e(iv),n:ENC.n,d:b64e(ct)});
  }
};
})();
