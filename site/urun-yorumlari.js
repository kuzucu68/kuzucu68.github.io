/* YCS — Ürün yorumları (ürün sayfası, "Yorumlar" sekmesi)  v1.4
 * Onaylı müşteri yorumlarını sitenin kendi yorum kartlarıyla aynı görünümde, aynı listede gösterir.
 * Yorum sayısı, ortalama puan ve beğeni sayaçları birlikte çalışır. */
(function () {
  "use strict";
  var SUNUCU = "https://ycs-whatsapp.kzcu68.workers.dev";
  var SAYFA = 10;

  var PUAN = { adet: 0, toplam: 0 }, VERI = null, goster = SAYFA, gozlemci = null, calisiyor = false, zaman = null;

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
  function kucuk(s) { return String(s || "").toLocaleLowerCase("tr-TR"); }
  // Bölge bilgisi olmayan tarihler UTC kabul edilir
  function zamanOku(s) {
    s = String(s || "");
    var t = Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : s + "Z");
    return isNaN(t) ? 0 : t;
  }
  function iki(n) { return (n < 10 ? "0" : "") + n; }
  function tarihMetni(ms) {
    if (!ms) return "";
    var d = new Date(ms);
    return iki(d.getDate()) + "." + iki(d.getMonth() + 1) + "." + d.getFullYear() + " | " + iki(d.getHours()) + ":" + iki(d.getMinutes());
  }
  // Sitedeki kartın "21.09.2026 | 23:18" biçimini okur
  function yerliTarih(metin) {
    var m = String(metin || "").match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/);
    return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime() : 0;
  }
  function yildizlar(p) {
    var i5 = '<i class="ti-star"></i><i class="ti-star"></i><i class="ti-star"></i><i class="ti-star"></i><i class="ti-star"></i>';
    return '<div class="stars comments-stars">' + i5 + '<span class="stars-fill" style="width: ' + Math.max(0, Math.min(100, p / 5 * 100)) + '%;">' + i5 + "</span></div>";
  }

  function stil() {
    if (document.getElementById("ycsy-stil")) return;
    var css =
      ".ycsy-r{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}" +
      ".ycsy-foto{display:block;width:64px;height:64px;padding:0;border-radius:6px;overflow:hidden;border:1px solid #eee;background:#f6f6f6;cursor:zoom-in}" +
      ".ycsy-foto img{width:100%;height:100%;object-fit:cover;display:block}" +
      ".ycsy-buyuk{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483000;background:rgba(20,12,18,.88);display:flex;align-items:center;justify-content:center;padding:24px;cursor:zoom-out}" +
      ".ycsy-buyuk img{max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.4)}" +
      ".ycsy-buyuk button{position:absolute;top:14px;right:16px;width:42px;height:42px;border-radius:50%;border:0;background:#fff;color:#231c26;font-size:26px;line-height:42px;cursor:pointer}" +
      ".ycsy-daha{display:flex;justify-content:center;margin:8px 0}";
    var s = document.createElement("style");
    s.id = "ycsy-stil";
    s.textContent = css;
    document.head.appendChild(s);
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

  // Beğeni düğmeleri (sitenin kendi düğmeleriyle aynı yapı)
  function oyumuz(id) { try { return +localStorage.getItem("ycsy-oy-" + id) || 0; } catch (e) { return 0; } }
  function oyDugmesi(y, yon) {
    var verdim = oyumuz(y.id) === yon;
    return '<button type="button" class="btn d-flex align-items-center comments-list-vote-btn' + (verdim ? " text-primary" : "") + '" data-ycs-oy="' + yon + '" data-ycs-id="' + esc(y.id) + '"' + (y.id ? "" : " disabled") + '>' +
      '<i class="' + (yon === 1 ? "ti-thumbs-up-o" : "ti-thumbs-down-o") + ' d-block"></i>' + (yon === 1 ? y.begen : y.begenme) + "</button>";
  }
  function oyVer(dugme) {
    var id = dugme.getAttribute("data-ycs-id"), yon = +dugme.getAttribute("data-ycs-oy");
    if (!id || oyumuz(id)) return;
    var y = null;
    VERI.forEach(function (x) { if (x.id === id) y = x; });
    if (!y) return;
    try { localStorage.setItem("ycsy-oy-" + id, yon); } catch (e) {}
    if (yon === 1) y.begen++; else y.begenme++;
    yerlestirZorla();
    fetch(SUNUCU + "/yorum-oy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id, yon: yon }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.begen != null) { y.begen = d.begen; y.begenme = d.begenme; yerlestirZorla(); } })
      .catch(function () {});
  }
  function yerlestirZorla() { yerlestir(); }

  // Sitenin kendi yorum kartıyla aynı yapı
  function kart(y) {
    var div = document.createElement("div");
    div.className = "w-100 d-flex flex-wrap border border-light border-round bg-white p-2 comments-list-item";
    div.setAttribute("data-ycs", "1");
    var foto = (y.resimler || []).map(function (u) {
      return '<button type="button" class="ycsy-foto" data-src="' + esc(u) + '" aria-label="Fotoğrafı büyüt"><img src="' + esc(u) + '" alt="Müşteri fotoğrafı" loading="lazy"></button>';
    }).join("");
    div.innerHTML =
      '<div class="w-100 d-flex align-items-center flex-wrap gap-1 comments-list-item-left">' +
        '<div class="comments-list-detail">' +
          '<div class="d-flex align-items-center flex-wrap comments-list-info">' +
            '<div class="fw-bold comments-list-name">' + esc(y.ad || "Müşteri") + "</div>" +
            '<div class="d-flex align-items-center">' +
              '<div class="comments-list-count"><span class="fw-bold">' + y.puan + "</span>/5</div>" +
              yildizlar(y.puan) +
            "</div>" +
            '<div class="text-gray comments-list-date">' + esc(tarihMetni(y.zaman)) + "</div>" +
          "</div>" +
          '<div class="comments-list-description">' +
            '<div class="text-gray">' + esc(y.metin) + "</div>" +
            (foto ? '<div class="ycsy-r">' + foto + "</div>" : "") +
          "</div>" +
        "</div>" +
        '<div class="w-100 d-flex align-items-center gap-2 gap-md-1 flex-wrap">' +
          '<div class="d-flex comments-list-purchased"><div class="bg-white border border-primary border-round text-primary">Kullanıcı ürünü satın aldı.</div></div>' +
          '<div class="w-100 w-lg-auto flex-shrink-0 d-flex align-items-center gap-1 ml-auto">' +
            '<div class="comments-list-vote-text d-md-none">Bu yorum size yardımcı oldu mu </div>' +
            oyDugmesi(y, 1) + oyDugmesi(y, -1) +
          "</div>" +
        "</div>" +
      "</div>";
    div._ycsZaman = y.zaman;
    div._ycsPuan = y.puan;
    return div;
  }

  function sayiMetni(n) { return (Math.round(n * 10) / 10).toFixed(1); }

  // Başlıktaki "Yorumlar (N)", yıldızlar ve ortalama puan
  function basligiGuncelle(kok, bizim) {
    var bas = kok.querySelector(".comments-header");
    if (!bas) return null;
    var baslik = null;
    [].forEach.call(bas.querySelectorAll(".comments-header-count"), function (e) {
      if (!baslik && !e.closest(".comments-header-average")) baslik = e;
    });
    if (!baslik) return null;
    if (baslik.getAttribute("data-ycs-yerli") == null) {
      var n0 = +((baslik.textContent.match(/\((\d+)\)/) || [])[1] || 0);
      var ortEl = bas.querySelector(".comments-header-average .comments-header-count");
      var a0 = ortEl ? parseFloat(String(ortEl.textContent).replace(",", ".")) || 0 : 0;
      baslik.setAttribute("data-ycs-yerli", n0);
      baslik.setAttribute("data-ycs-ort", a0);
    }
    var yerli = +baslik.getAttribute("data-ycs-yerli");
    var yerliOrt = +baslik.getAttribute("data-ycs-ort");
    var toplamAdet = yerli + bizim.adet;
    var ort = toplamAdet ? (yerliOrt * yerli + bizim.toplam) / toplamAdet : 0;
    baslik.textContent = "Yorumlar (" + toplamAdet + ")";

    var dolgu = bas.querySelector(".comments-stars .stars-fill");
    if (dolgu) dolgu.style.width = (ort / 5 * 100) + "%";
    var ortKutu = bas.querySelector(".comments-header-average");
    if (ortKutu) {
      var sp = ortKutu.querySelector(".comments-header-count");
      if (sp) sp.textContent = sayiMetni(ort);
    } else if (toplamAdet) {
      var yildizKutu = bas.querySelector(".comments-stars");
      if (yildizKutu && yildizKutu.parentNode) {
        ortKutu = document.createElement("div");
        ortKutu.className = "comments-header-average";
        ortKutu.innerHTML = '<span class="text-primary fw-bold comments-header-count">' + sayiMetni(ort) + "</span> Ortalama Puan";
        yildizKutu.parentNode.appendChild(ortKutu);
      }
    }
    return { adet: toplamAdet, ort: ort };
  }

  // Sekme adı: sitenin kendi sayısı + bu yorumlar
  function sekmeGuncelle() {
    [].forEach.call(document.querySelectorAll('a[href="#product-comments"]'), function (a) {
      if (a.children.length) return;
      if (a.getAttribute("data-ycs-yerli") == null) a.setAttribute("data-ycs-yerli", +((a.textContent.match(/\((\d+)\)/) || [])[1] || 0));
      a.textContent = "Yorumlar (" + (+a.getAttribute("data-ycs-yerli") + VERI.length + PUAN.adet) + ")";
    });
  }
  // Ürün başlığı altındaki (temada gizli) özet
  function digerSayaclar(ozet) {
    var ust = document.getElementById("comment-do-scroll");
    if (ust) {
      [].forEach.call(ust.childNodes, function (n) {
        if (n.nodeType === 3 && /Yorum Yap/.test(n.textContent)) n.textContent = n.textContent.replace(/\(\d+\)/, "(" + ozet.adet + ")");
      });
      var f = ust.querySelector(".stars-fill");
      if (f) f.style.width = (ozet.ort / 5 * 100) + "%";
    }
  }

  function siralamaTuru(kok) {
    var s = kok.querySelector(".comments-sort");
    var t = s && s.selectedIndex > 0 ? kucuk(s.options[s.selectedIndex].text) : "";
    if (/eski/.test(t)) return "eski";
    if (/yüksek/.test(t)) return "yuksek";
    if (/düşük/.test(t)) return "dusuk";
    return "yeni";
  }

  function yerlestir() {
    var kok = document.getElementById("product-comments-list");
    if (!kok || !VERI || calisiyor) return;
    var bas = kok.querySelector(".comments-header");
    if (!bas) return;
    calisiyor = true;
    if (gozlemci) gozlemci.disconnect();
    try {
      // Arama kutusuna yazılan kelimeye göre bizim yorumları da süz
      var aramaKutu = kok.querySelector(".comments-search-input");
      var aranan = aramaKutu ? kucuk(aramaKutu.value.trim()) : "";
      var bizim = VERI.filter(function (y) { return !aranan || kucuk(y.metin + " " + y.ad).indexOf(aranan) >= 0; });
      var toplam = 0;
      bizim.forEach(function (y) { toplam += y.puan; });

      var ozet = basligiGuncelle(kok, { adet: bizim.length + (aranan ? 0 : PUAN.adet), toplam: toplam + (aranan ? 0 : PUAN.toplam) });
      if (ozet) digerSayaclar(ozet);

      if (bizim.length) {
        // "henüz yorum eklenmemiştir" yazısını gizle
        [].forEach.call(kok.querySelectorAll(".text-center"), function (e) {
          if (/henüz yorum/i.test(e.textContent) && !e.querySelector(".comments-list-item")) e.style.display = "none";
        });
      }

      var liste = kok.querySelector(".comments-list");
      if (!liste && bizim.length) {
        liste = document.createElement("div");
        liste.className = "w-100 comments-list";
        bas.parentNode.insertBefore(liste, bas.nextSibling);
      }
      if (liste) {
        [].forEach.call(liste.querySelectorAll("[data-ycs], .ycsy-daha"), function (e) { e.remove(); });
        var yerliKartlar = [].slice.call(liste.querySelectorAll(".comments-list-item"));
        yerliKartlar.forEach(function (k) {
          var d = k.querySelector(".comments-list-date");
          var p = k.querySelector(".comments-list-count .fw-bold");
          k._ycsZaman = yerliTarih(d && d.textContent);
          k._ycsPuan = p ? +p.textContent || 0 : 0;
        });
        var hepsi = yerliKartlar.concat(bizim.map(kart));
        var tur = siralamaTuru(kok);
        hepsi.sort(function (a, b) {
          if (tur === "eski") return a._ycsZaman - b._ycsZaman;
          if (tur === "yuksek") return (b._ycsPuan - a._ycsPuan) || (b._ycsZaman - a._ycsZaman);
          if (tur === "dusuk") return (a._ycsPuan - b._ycsPuan) || (b._ycsZaman - a._ycsZaman);
          return b._ycsZaman - a._ycsZaman;
        });
        // Kartlardan sonra gelen öğeler (sayfalama vb.) en sonda kalsın
        var sondakiler = [].slice.call(liste.children).filter(function (c) {
          return !c.classList.contains("comments-list-item") && !c.classList.contains("comments-search");
        });
        hepsi.forEach(function (k, i) {
          k.style.display = i < goster ? "" : "none";
          liste.appendChild(k);
        });
        if (hepsi.length > goster) {
          var d = document.createElement("div");
          d.className = "ycsy-daha";
          d.innerHTML = '<button type="button" class="btn btn-sm btn-primary text-uppercase fw-bold">Daha Fazla Yorum Göster</button>';
          liste.appendChild(d);
        }
        sondakiler.forEach(function (c) { liste.appendChild(c); });
      }
    } catch (e) {
      // sessizce geç: sayfanın geri kalanı etkilenmesin
    } finally {
      calisiyor = false;
      var alan = document.getElementById("product-comments");
      if (gozlemci && alan) gozlemci.observe(alan, { childList: true, subtree: true });
    }
  }

  function basla() {
    var alan = document.getElementById("product-comments");
    var kod = urunKodu();
    if (!alan || !kod || window.__ycsYorumBasladi) return;
    window.__ycsYorumBasladi = true;
    fetch(SUNUCU + "/site-yorumlari?kod=" + encodeURIComponent(kod))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.yorumlar) return;
        PUAN = { adet: +(d.ozet && d.ozet.puanAdet) || 0, toplam: +(d.ozet && d.ozet.puanToplam) || 0 };
        if (!d.yorumlar.length && !PUAN.adet) return;
        VERI = d.yorumlar.map(function (y) {
          return { id: y.id || "", ad: y.ad || "", puan: Math.max(0, Math.min(5, +y.puan || 0)), metin: y.metin || "", zaman: zamanOku(y.tarih), resimler: y.resimler || [], begen: +y.begen || 0, begenme: +y.begenme || 0 };
        });
        stil();
        sekmeGuncelle();
        alan.addEventListener("click", function (e) {
          var f = e.target.closest ? e.target.closest(".ycsy-foto") : null;
          if (f) { buyut(f.getAttribute("data-src")); return; }
          var m = e.target.closest ? e.target.closest(".ycsy-daha button") : null;
          if (m) { goster += SAYFA; yerlestir(); return; }
          var o = e.target.closest ? e.target.closest("[data-ycs-oy]") : null;
          if (o) { e.preventDefault(); oyVer(o); }
        });
        if (window.MutationObserver) {
          gozlemci = new MutationObserver(function () {
            if (calisiyor) return;
            clearTimeout(zaman);
            zaman = setTimeout(yerlestir, 30);
          });
        }
        yerlestir();
        if (gozlemci && !calisiyor) gozlemci.observe(alan, { childList: true, subtree: true });
      })
      .catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", basla);
  else basla();
})();
