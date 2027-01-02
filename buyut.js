/* Ürün fotoğrafına dokununca büyütür. Dokunma satırı işaretlemez; herhangi bir yere dokununca ya da geri tuşuyla kapanır. */
(function(){
const SEC=".tp-it img,.tz-k img,.tz-secili img,.pic img,.oi img"; let k=null;
const st=document.createElement("style"); st.textContent=`:is(.tp-it,.tz-k,.tz-secili,.pic,.oi) img{cursor:zoom-in}.fb{position:fixed;inset:0;z-index:150;background:rgba(15,8,12,.9);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;cursor:zoom-out}.fb img{max-width:100%;max-height:calc(100dvh - 130px);min-width:min(80vw,420px);object-fit:contain;border-radius:14px;background:#fff}.fb p{margin:0;color:#fff;font:600 1rem/1.4 system-ui,sans-serif;text-align:center;max-width:640px}.fb button{position:absolute;top:12px;right:12px;width:46px;height:46px;border:0;border-radius:50%;background:#fff;color:#231c26;font:700 1.3rem system-ui;cursor:pointer}@media print{.fb{display:none}}`; document.head.appendChild(st);
const sil=()=>{ if(k){ k.remove(); k=null; } }, kapat=()=>{ if(!k) return; sil(); if(history.state&&history.state.foto) history.back(); };
function ac(i){ sil(); const kart=i.closest(".tp-it,.tz-ana,.tz-m,.tz-secili,.oi"), ad=(kart&&(kart.querySelector(".tp-nm,b")||{}).textContent)||i.alt||""; k=document.createElement("div"); k.className="fb"; k.setAttribute("role","dialog"); k.setAttribute("aria-label","Büyük fotoğraf");
  const g=new Image(); g.alt=ad; g.src=i.src; const b=i.src.replace(/-[KO]\.(\w+)$/,"-B.$1"); if(b!==i.src){ const y=new Image(); y.onload=()=>{ g.src=b; }; y.src=b; } // önce eldeki, büyük boy inince o
  const p=document.createElement("p"), x=document.createElement("button"); p.textContent=ad; x.type="button"; x.textContent="✕"; x.setAttribute("aria-label","Kapat"); k.append(g,p,x); document.body.appendChild(k); x.focus({preventScroll:true}); history.pushState({foto:1},""); }
document.addEventListener("click",e=>{ if(k){ e.preventDefault(); e.stopPropagation(); kapat(); return; } if(e.button||!e.target.closest) return; const i=e.target.closest(SEC), d=document.querySelector(".yerdlg"); if(!i||(d&&!d.contains(i))) return; e.preventDefault(); e.stopPropagation(); ac(i); },true);
document.addEventListener("keydown",e=>{ if(k&&e.key==="Escape"){ e.stopPropagation(); kapat(); } },true);
window.addEventListener("popstate",sil);
})();
