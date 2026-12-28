/* Monev P3A web v2.35.0 — sisa bulan data terakhir (dari BKU terbaru) untuk halaman yang dihitung di layar:
   Perbandingan & Analisis, Gabungan (metode tren), dan catatan tab Prediksi. Angkanya dari Python (sisa_kini),
   sama dengan menu Proyeksi Akhir Tahun, supaya pembayaran yang sudah cair tidak dihitung dua kali. */
(function(){
  let no = 0;
  async function segar(){
    const n = ++no;
    const r = await api("sisa_kini");
    if (n !== no || !r || !r.ok) return;
    const lama = JSON.stringify([window.KINI && KINI.isi, window.KINI && KINI.tgl]);
    window.KINI = r;
    const m = S.model && S.model.meta, baru = (r.isi[S.ws] || {});
    const ubahModel = !!m && JSON.stringify(m.kini || null) !== JSON.stringify(baru);
    if (ubahModel) m.kini = baru;
    if (ubahModel){
      if (typeof TL !== "undefined") TL.cache = {};
      if (window.renderBanding) renderBanding();
      if (S.page === "tahunlalu" && window.renderTahunLalu) renderTahunLalu();
    }
    if (JSON.stringify([r.isi, r.tgl]) !== lama){
      if (S.page === "g_selisih" && S.gab) go("g_selisih");
      if (S.page === "tahunlalu" && typeof TL !== "undefined" && TL.tab === "prediksi" && window.prdRender) prdRender();
    }
  }
  window.kiniSegar = segar;
  window.kiniUntuk = T => S.model && S.model.meta.tgl_akhir === T ? S.model.meta.kini : null;
  const _render = window.renderAll;
  window.renderAll = function(){
    const m = S.model && S.model.meta;
    if (m && !m.kini && window.KINI && KINI.tgl[S.ws] === m.tgl_akhir) m.kini = KINI.isi[S.ws];
    const out = _render.apply(this, arguments);
    if (S.model && !S.model.meta.kini) setTimeout(segar, 0);
    return out;
  };
  const _go = window.go;
  window.go = function(p){
    const out = _go.apply(this, arguments);
    if ((p === "banding" || p === "g_selisih" || p === "tahunlalu") && !segar.jalan){
      segar.jalan = true; segar().finally(()=>{ segar.jalan = false; });
    }
    return out;
  };
  window.addEventListener("monev:data", ()=>{ window.KINI = null; if (S.model){ delete S.model.meta.kini; setTimeout(segar, 0); } });
  window.kiniPrediksi = function(){
    const k = window.KINI, t = k && k.tgl.belanja;
    if (!t || !k.total.belanja) return "";
    return `<br><b>Transaksi bulan berjalan.</b> BKU terbaru s.d. ${tglID(t)}; masih diperkirakan cair bulan ini ${rp(k.total.belanja)} di luar yang sudah tercatat. Model di tab ini hanya belajar dari bulan yang sudah utuh, jadi untuk angka akhir tahun pakai menu Proyeksi Akhir Tahun.`;
  };
})();
