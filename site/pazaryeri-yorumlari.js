/* YCS — Pazaryeri yorumları (ürün sayfası, T-Soft "Yorumlar" sekmesi)  v1.1
 * Onaylanmış Trendyol vb. yorumlarını kaynağı ve tarihiyle gösterir.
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
      ".ycsy-kay{font-size:.75rem;font-weight:700;color:#c25400;background:#fff1e6;border-radius:6px;padding:2px 7px}" +
      ".ycsy-m{margin:8px 0 0;line-height:1.5;font-size:.95rem;white-space:pre-line}" +
      ".ycsy-r{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}" +
      ".ycsy-r a{display:block;width:72px;height:72px;border-radius:8px;overflow:hidden;border:1px solid #eee6ea}" +
      ".ycsy-r img{width:100%;height:100%;object-fit:cover;display:block}" +
      ".ycsy-daha{margin:12px auto 0;display:block;border:1px solid #99224c;color:#99224c;background:#fff;border-radius:10px;padding:9px 18px;font:inherit;font-weight:600;cursor:pointer}" +
      ".ycsy-daha:hover{background:#99224c;color:#fff}" +
      ".ycsy-sayi{display:inline-block;margin-left:6px;font-size:.75em;font-weight:700;background:#99224c;color:#fff;border-radius:999px;padding:1px 7px;vertical-align:middle}";
    var s = document.createElement("style");
    s.id = "ycsy-stil";
    s.textContent = css;
    document.head.appendChild(s);
  }
  function kart(y) {
    var r = (y.resimler || []).map(function (u) {
      return '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow"><img src="' + esc(u) + '" alt="Müşteri fotoğrafı" loading="lazy"></a>';
    }).join("");
    return '<div class="ycsy-k">' +
      '<div class="ycsy-ust">' + yildiz(y.puan) + '<span class="ycsy-kay">' + esc(y.kaynak) + "</span><span>" + esc(tarih(y.tarih)) + "</span></div>" +
      (y.metin ? '<p class="ycsy-m">' + esc(y.metin) + "</p>" : "") +
      (r ? '<div class="ycsy-r">' + r + "</div>" : "") +
      "</div>";
  }
  function ciz(alan, d) {
    var o = d.ozet, ys = d.yorumlar || [];
    if (!o || !o.adet || !ys.length) return;
    stil();
    var kaynaklar = Object.keys(o.kaynaklar || {}).map(function (k) { return o.kaynaklar[k].ad; });
    var EK = { "Trendyol": "’da", "Hepsiburada": "’da", "n11": "’de", "Pazarama": "’da", "Trendruum": "’da" };
    var baslik = kaynaklar.length === 1 ? kaynaklar[0] + (EK[kaynaklar[0]] || "’da") + " yapılan değerlendirmeler" : "Pazaryerlerinde yapılan değerlendirmeler";
    var kutu = document.createElement("section");
    kutu.className = "ycsy";
    kutu.id = "ycs-pazaryeri-yorumlari";
    kutu.innerHTML =
      '<div class="ycsy-bas"><h3>' + esc(baslik) + "</h3>" +
      '<span class="ycsy-ort"><b>' + String(o.ortalama).replace(".", ",") + "</b>" + yildiz(Math.round(o.ortalama)) + "<span>(" + o.adet + " değerlendirme)</span></span>" +
      '<p class="ycsy-not">Bu değerlendirmeler, ürünü ' + esc(kaynaklar.join(", ")) + " mağazamızdan satın alan müşterilerimize aittir. En yeniden eskiye sıralanmıştır.</p></div>" +
      '<div class="ycsy-liste">' + ys.slice(0, ILK).map(kart).join("") + "</div>" +
      (ys.length > ILK ? '<button type="button" class="ycsy-daha">Tüm değerlendirmeleri göster (' + ys.length + ")</button>" : "");
    alan.appendChild(kutu);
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
      s.title = o.adet + " pazaryeri değerlendirmesi";
      sekme.appendChild(s);
    }
  }
  // T-Soft yorum alanını sekme açılınca yeniden doldurduğu için,
  // alan her değiştiğinde bölümümüz yoksa tekrar ekleniyor.
  var VERI = null;
  function yerlestir() {
    var alan = document.getElementById("product-comments");
    if (!alan || !VERI || alan.querySelector("#ycs-pazaryeri-yorumlari")) return;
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
