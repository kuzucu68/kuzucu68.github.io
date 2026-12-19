/* YCS — Müşteri değerlendirmeleri (ürün sayfası, T-Soft "Yorumlar" sekmesi)  v1.2
 * Panelde onaylanan müşteri yorumlarını tarihiyle gösterir.
 * Veri: ycs-whatsapp Worker /site-yorumlari (sadece onaylı yorumlar). */
(function () {
  "use strict";
  var SUNUCU = "https://ycs-whatsapp.kzcu68.workers.dev";
  var ILK = 8;

  function urunKodu() {
    try {
      var p = window.PRODUCT_DATA && window.PRODUCT_DATA[0];
      return p ? String(p.code || p.supplier_code || "").trim() : "";
    } catch (e) { return ""; }
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function tarih(s) {
    var t = Date.parse(String(s).replace(/(\.\d{3})\d+/, "$1") + (/(Z|[+-]\d\d:?\d\d)$/.test(s) ? "" : "+03:00"));
    if (isNaN(t)) return "";
    return new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
  }
  function yildiz(p) {
    var h = "";
    for (var i = 1; i <= 5; i++) h += '<span class="ycsy-y' + (i <= p ? " dolu" : "") + '">★</span>';
    return '<span class="ycsy-yildiz" aria-label="5 üzerinden ' + p + ' yıldız">' + h + "</span>";
  }
  function stil() {
    if (document.getElementById("ycsy-stil")) return;
    var css =
      ".ycsy{margin:18px 0 6px;font-family:inherit;color:#231c26}" +
      ".ycsy-bas{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:14px 16px;border:1px solid #eadbe2;border-radius:12px;background:#fbf6f8}" +
      ".ycsy-bas h3{margin:0;font-size:1.05rem;font-weight:700;color:#99224c}" +
      ".ycsy-ort{display:flex;align-items:center;gap:8px;font-weight:700}" +
      ".ycsy-ort b{font-size:1.4rem}" +
      ".ycsy-not{flex-basis:100%;font-size:.82rem;color:#6f6573;margin:0}" +
      ".ycsy-yildiz{letter-spacing:1px;white-space:nowrap}.ycsy-y{color:#d9d3d6}.ycsy-y.dolu{color:#f2a900}" +
      ".ycsy-liste{display:grid;gap:0;margin-top:6px}" +
      ".ycsy-k{padding:14px 4px;border-bottom:1px solid #eee6ea}" +
      ".ycsy-ust{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;font-size:.85rem;color:#6f6573}" +
      ".ycsy-m{margin:8px 0 0;line-height:1.5;font-size:.95rem;white-space:pre-line}" +
      ".ycsy-r{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}" +
      ".ycsy-foto{display:block;width:72px;height:72px;padding:0;border-radius:8px;overflow:hidden;border:1px solid #eee6ea;background:#f6f1f3;cursor:zoom-in}" +
      ".ycsy-r img{width:100%;height:100%;object-fit:cover;display:block}" +
      ".ycsy-daha{margin:12px auto 0;display:block;border:1px solid #99224c;color:#99224c;background:#fff;border-radius:10px;padding:9px 18px;font:inherit;font-weight:600;cursor:pointer}" +
      ".ycsy-daha:hover{background:#99224c;color:#fff}" +
      ".ycsy-buyuk{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483000;background:rgba(20,12,18,.88);display:flex;align-items:center;justify-content:center;padding:24px;cursor:zoom-out}" +
      ".ycsy-buyuk img{max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.4)}" +
      ".ycsy-buyuk button{position:absolute;top:14px;right:16px;width:42px;height:42px;border-radius:50%;border:0;background:#fff;color:#231c26;font-size:26px;line-height:42px;cursor:pointer}" +
      ".ycsy-sayi{display:inline-block;margin-left:6px;font-size:.75em;font-weight:700;background:#99224c;color:#fff;border-radius:999px;padding:1px 7px;vertical-align:middle}";
    var s = document.createElement("style");
    s.id = "ycsy-stil";
    s.textContent = css;
    document.head.appendChild(s);
  }
  function kart(y) {
    var r = (y.resimler || []).map(function (u) {
      return '<button type="button" class="ycsy-foto" data-src="' + esc(u) + '" aria-label="Fotoğrafı büyüt"><img src="' + esc(u) + '" alt="Müşteri fotoğrafı" loading="lazy"></button>';
    }).join("");
    return '<div class="ycsy-k">' +
      '<div class="ycsy-ust">' + yildiz(y.puan) + "<span>" + esc(tarih(y.tarih)) + "</span></div>" +
      (y.metin ? '<p class="ycsy-m">' + esc(y.metin) + "</p>" : "") +
      (r ? '<div class="ycsy-r">' + r + "</div>" : "") +
      "</div>";
  }
  function buyut(src) {
    var o = document.createElement("div");
    o.className = "ycsy-buyuk";
    o.setAttribute("role", "dialog");
    o.setAttribute("aria-label", "Müşteri fotoğrafı");
    o.innerHTML = '<img src="' + esc(src) + '" alt="Müşteri fotoğrafı"><button type="button" aria-label="Kapat">×</button>';
    function kapat() { o.remove(); document.removeEventListener("keydown", tus); }
    function tus(e) { if (e.key === "Escape") kapat(); }
    o.addEventListener("click", kapat);
    document.addEventListener("keydown", tus);
    document.body.appendChild(o);
    o.querySelector("button").focus();
  }
  function ciz(alan, d) {
    var o = d.ozet, ys = d.yorumlar || [];
    if (!o || !o.adet || !ys.length) return;
    stil();
    var kutu = document.createElement("section");
    kutu.className = "ycsy";
    kutu.id = "ycs-musteri-yorumlari";
    kutu.innerHTML =
      '<div class="ycsy-bas"><h3>Müşteri değerlendirmeleri</h3>' +
      '<span class="ycsy-ort"><b>' + String(o.ortalama).replace(".", ",") + "</b>" + yildiz(Math.round(o.ortalama)) + "<span>(" + o.adet + " değerlendirme)</span></span>" +
      '<p class="ycsy-not">Ürünü mağazamızdan satın alan müşterilerimizin değerlendirmeleri, en yeniden eskiye sıralanmıştır.</p></div>' +
      '<div class="ycsy-liste">' + ys.slice(0, ILK).map(kart).join("") + "</div>" +
      (ys.length > ILK ? '<button type="button" class="ycsy-daha">Tüm değerlendirmeleri göster (' + ys.length + ")</button>" : "");
    alan.appendChild(kutu);
    kutu.addEventListener("click", function (e) {
      var f = e.target.closest ? e.target.closest(".ycsy-foto") : null;
      if (f) buyut(f.getAttribute("data-src"));
    });
    var b = kutu.querySelector(".ycsy-daha");
    if (b) b.addEventListener("click", function () {
      kutu.querySelector(".ycsy-liste").innerHTML = ys.map(kart).join("");
      b.remove();
    });
    var sekme = document.getElementById("tab-product-comments");
    if (sekme && !sekme.querySelector(".ycsy-sayi")) {
      var s = document.createElement("span");
      s.className = "ycsy-sayi";
      s.textContent = o.adet;
      s.title = o.adet + " müşteri değerlendirmesi";
      sekme.appendChild(s);
    }
  }
  // T-Soft yorum alanını sekme açılınca yeniden doldurduğu için,
  // alan her değiştiğinde bölümümüz yoksa tekrar ekleniyor.
  var VERI = null;
  function yerlestir() {
    var alan = document.getElementById("product-comments");
    if (!alan || !VERI || alan.querySelector("#ycs-musteri-yorumlari")) return;
    ciz(alan, VERI);
  }
  function basla() {
    var alan = document.getElementById("product-comments");
    var kod = urunKodu();
    if (!alan || !kod || window.__ycsYorumBasladi) return;
    window.__ycsYorumBasladi = true;
    fetch(SUNUCU + "/site-yorumlari?kod=" + encodeURIComponent(kod))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.ozet || !d.ozet.adet) return;
        VERI = d;
        yerlestir();
        if (window.MutationObserver) new MutationObserver(yerlestir).observe(alan, { childList: true });
      })
      .catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", basla);
  else basla();
})();
