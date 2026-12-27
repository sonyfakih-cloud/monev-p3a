/* Monev P3A web v2.17.0 — Peringatan Berjalan di semua menu (di atas banner biru).
   Isinya: peringatan otomatis + pertanyaan Tanya Analis yang bertanda perlu perhatian; berganti sendiri (lamanya diatur admin di Akses Profil, bawaan 30 detik). */
"use strict";
(function(){
  const detik = () => window.AKSES ? AKSES.detik() : 30;
  const J = { daftar:[], i:0, versi:{}, dimuat:false, muatKe:0, jeda:false, jawab:{}, muat:0 };
  const RUPA = {
    segera:["#d92d20","#ff7a59","🚨","Segera"], pantau:["#c77700","#ffc53d","⚠️","Pantau"],
    prediksi:["#4f46e5","#22c1ee","🔮","Prediksi"], diagnostik:["#7c3aed","#e879f9","🔎","Diagnostik"],
    hutang:["#0e7490","#34d399","💊","Hutang"], kendali:["#0f7b53","#a3d65c","🛡️","Kendali"], lain:["#0f4c81","#3fa9f5","💡","Analisis"] };
  const WSN = { belanja:"Belanja", pendapatan:"Pendapatan", gabungan:"Gabungan", rapat:"Rapat" };
  const boleh = ws => !window.AKSES || AKSES.bolehRuang(ws);

  /* angka penting disorot supaya pokok pesannya terbaca sekilas */
  const sorot = s => esc(s).replace(/(Rp\s?[\d.,]+(?:\s?(?:miliar|juta|ribu|triliun|M|jt|rb))?|[\d.,]+\s?%|[\d.,]+ kali)/g, "<mark>$1</mark>");

  /* v2.23.0: rincian (tabel + saran). Menu yang ditutup untuk suatu profil tidak boleh bocor lewat rincian ini. */
  let tutupRinci = false; try{ tutupRinci = localStorage.getItem("monev_rinci") === "0"; }catch(e){}
  const bolehRinci = x => !window.AKSES || AKSES.bolehTuju(x.id ? "tanya" : x.tuju);
  /* pertanyaan Tanya Analis: angka pendukung, catatan, dan rekomendasi dari jawabannya sendiri */
  function dariJawab(j){
    if (!j) return null;
    const d = j.data || [];
    return { ket:[...(j.risiko||[]), ...(j.batas||[])].join(" "), chip:d.slice(0,12).map(v=>[v.label, window.tnNilai ? tnNilai(v.nilai, v.u) : v.nilai]),
      baris:[], lain:Math.max(0, d.length - 12), saran:(j.rekomendasi||[]).join(" "), tombol:"Buka di Tanya Analis" };
  }
  function tabel(r){
    if (!r) return "";
    return `<div class="jl-rinci"><p class="jl-ket">${esc(r.ket)}</p>
      ${r.baris.length ? `<div class="jl-tabel"><table><thead><tr>${r.kolom.map(k=>`<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>${r.baris.map(b=>`<tr>${b.map((v,i)=>`<td data-l="${esc(r.kolom[i])}">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
      ${r.chip && r.chip.length ? `<div class="jl-chip">${r.chip.map(c=>`<span><small>${esc(c[0])}</small><b>${c[1]}</b></span>`).join("")}</div>` : ""}
      ${r.lain ? `<p class="jl-lain">dan ${r.lain} baris lain; lihat lengkap lewat “${esc(r.tombol || "Buka halamannya")}”.</p>` : ""}
      ${r.saran ? `<p class="jl-saran"><b>Saran:</b> ${esc(r.saran)}</p>` : ""}</div>`;
  }
  function aturRinci(el){
    el.classList.toggle("tanpa-rinci", tutupRinci);
    const b = el.querySelector('[data-a="rinci"]'); b.textContent = tutupRinci ? "Tampilkan rincian" : "Sembunyikan rincian"; b.setAttribute("aria-pressed", String(!tutupRinci));
  }
  function kotak(){
    let el = document.getElementById("jalan");
    if (!el){
      el = document.createElement("section"); el.id = "jalan"; el.hidden = true; el.setAttribute("aria-label", "Peringatan berjalan");
      el.innerHTML = `<button type="button" class="jl-lipat" data-a="lipat" aria-expanded="false" aria-label="Buka rincian peringatan">▾</button><div class="jl-ikon" aria-hidden="true"><i class="jl-ring"></i><i class="jl-ring"></i><span></span></div>
        <div class="jl-badan"><div class="jl-isi"></div>
        <div class="jl-garis"><i></i></div>
        <div class="jl-kaki"><small></small>
          <span class="jl-tombol"><button type="button" data-a="rinci"></button><button type="button" data-a="sebelum">‹ Sebelumnya</button><button type="button" data-a="jeda" aria-pressed="false">Jeda</button><button type="button" data-a="lanjut">Berikutnya ›</button><button type="button" data-a="buka" class="utama">Buka di Tanya Analis</button></span></div></div>`;
      document.querySelector("#content > .banner").before(el);
      el.addEventListener("click", e=>{
        const b = e.target.closest("button[data-a]");
        if (!b){ if (document.documentElement.classList.contains("hp") && !el.classList.contains("lebar")) lipat(true); return; }   // ketuk kotak ringkas = buka
        const a = b.dataset.a;
        if (a === "lipat") lipat(!el.classList.contains("lebar"));
        else if (a === "rinci"){ tutupRinci = !tutupRinci; try{ localStorage.setItem("monev_rinci", tutupRinci ? "0" : "1"); }catch(e){} aturRinci(el); }
        else if (a === "sebelum") ganti(-1);
        else if (a === "lanjut") ganti(1);
        else if (a === "jeda"){ J.jeda = !J.jeda; el.classList.toggle("jeda", J.jeda); b.textContent = J.jeda ? "Lanjutkan" : "Jeda"; b.setAttribute("aria-pressed", String(J.jeda)); }
        else buka();
      });
      aturRinci(el);
      el.querySelector(".jl-garis i").addEventListener("animationend", ()=>ganti(1));
      let x0 = null;   // geser jari di HP
      el.addEventListener("touchstart", e=>{ x0 = e.touches[0].clientX; }, {passive:true});
      el.addEventListener("touchend", e=>{ if (x0 === null) return; const d = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 60) ganti(d < 0 ? 1 : -1); }, {passive:true});
    }
    return el;
  }
  /* Versi HP: ringkas satu baris; dibuka untuk rincian (pergantian berhenti selama terbuka) */
  function lipat(ya){
    const el = document.getElementById("jalan"); if (!el) return;
    el.classList.toggle("lebar", ya);
    const b = el.querySelector(".jl-lipat");
    b.setAttribute("aria-expanded", String(ya)); b.setAttribute("aria-label", (ya ? "Tutup" : "Buka") + " rincian peringatan"); b.textContent = ya ? "▴" : "▾";
  }
  function buka(){
    const x = J.daftar[J.i]; if (!x) return;
    if (x.id){
      go("tanya");
      const urut = J.daftar.filter(y=>y.id).map(y=>y.id);
      let n = 0;      // daftar Tanya Analis disusun dulu, baru jawabannya dibuka
      const coba = ()=>{ if (S.page !== "tanya") return; if (TN.R && document.getElementById("tnJawab")){ TN.urut = urut; tnBuka(x.id); } else if (n++ < 100) setTimeout(coba, 100); };
      setTimeout(coba, 50);
    } else if (window.mjTuju) mjTuju(x.tuju);
  }
  async function tulis(arah){
    const el = kotak(), x = J.daftar[J.i], no = ++J.muat; if (!x) return;
    let ringkas = x.ringkas;
    if (x.id){
      if (J.jawab[x.id] === undefined){ const r = await api("tanya_jawab", x.id); J.jawab[x.id] = r && r.ok ? r.jawab : null; }
      if (no !== J.muat) return;
      ringkas = J.jawab[x.id] ? J.jawab[x.id].ringkasan : "";
    }
    const [w1, w2, ikon, nama] = RUPA[x.jenis] || RUPA.lain;
    el.style.setProperty("--w1", w1); el.style.setProperty("--w2", w2);
    el.dataset.jenis = x.jenis;
    el.querySelector(".jl-ikon span").textContent = ikon;
    const isi = el.querySelector(".jl-isi");
    const h0 = isi.offsetHeight;     // tinggi lama, untuk peralihan halus ke tinggi baru
    if (J.animasi){ J.animasi.cancel(); J.animasi = null; }
    isi.innerHTML = `<div class="jl-atas"><span class="jl-lencana"><i></i>Perhatian ${J.i+1} dari ${J.daftar.length}</span><span class="jl-jenis">${nama}</span><span class="jl-meta">${esc(x.meta)}</span></div>
      <h3 class="jl-judul">${sorot(x.judul)}</h3>${ringkas ? `<p class="jl-ringkas">${sorot(ringkas)}</p>` : ""}${bolehRinci(x) ? tabel(x.id ? dariJawab(J.jawab[x.id]) : x.rinci) : ""}`;
    halus(el, isi, h0);
    isi.classList.remove("masuk-kanan","masuk-kiri"); void isi.offsetWidth; isi.classList.add(arah < 0 ? "masuk-kiri" : "masuk-kanan");
    const b = el.querySelector('[data-a="buka"]');
    b.textContent = x.id ? "Buka di Tanya Analis" : "Buka halamannya";
    b.hidden = !!window.AKSES && !AKSES.bolehTuju(x.id ? "tanya" : x.tuju);
    putar();
  }
  /* tinggi kotak mengikuti isi (v2.25.0): berubah bertahap, dan bacaan di bawahnya tidak ikut tergeser bila kotak sudah tergulung keluar layar */
  function halus(el, isi, h0){
    const h1 = isi.offsetHeight;
    if (!h0 || !h1 || h0 === h1) return;
    let w = el.parentElement;
    while (w && !(w.scrollHeight > w.clientHeight && /auto|scroll/.test(getComputedStyle(w).overflowY))) w = w.parentElement;
    const lewat = el.getBoundingClientRect().bottom <= (w ? w.getBoundingClientRect().top : 0);
    if (lewat){    // peramban tanpa penahan gulir (Safari) digeser manual; yang lain sudah menahannya sendiri
      if (!(window.CSS && CSS.supports("overflow-anchor", "auto"))) (w || document.scrollingElement).scrollTop += h1 - h0;
      return;
    }
    if (!isi.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    J.animasi = isi.animate([{height:h0 + "px", overflow:"hidden"}, {height:h1 + "px", overflow:"hidden"}], {duration:420, easing:"cubic-bezier(.4,0,.2,1)"});
  }
  function putar(){    // mulai ulang garis waktu; selesai = ganti peringatan
    const el = document.getElementById("jalan"); if (!el) return;
    el.querySelector(".jl-kaki small").textContent = `Berganti otomatis setiap ${detik()} detik: peringatan dan hasil analisis yang perlu perhatian.`;
    const g = el.querySelector(".jl-garis i"); g.style.animation = "none"; void g.offsetWidth; g.style.animation = `jlJalan ${detik()}s linear forwards`;
  }
  window.jalanWaktu = putar;
  function ganti(n){ if (!J.daftar.length) return; J.i = (J.i + n + J.daftar.length) % J.daftar.length; tulis(n); }

  async function muatDaftar(){
    const ke = J.muatKe;
    const st = await api("mj_status");
    const per = (st && st.ok ? st.peringatan : []).filter(p=>p.ws === "rapat" || boleh(p.ws)).map(p=>({ jenis:p.tingkat === "segera" ? "segera" : "pantau", judul:p.teks, ringkas:"", meta:`${WSN[p.ws]||p.ws} · peringatan otomatis`, tuju:p.tuju }));
    if (ke !== J.muatKe) return;
    if (!J.daftar.length) pasang(per);     // pemuatan pertama: peringatan otomatis tampil dulu
    const rc = await api("peringatan_rinci");
    if (ke !== J.muatKe) return;
    if (rc && rc.ok){
      per.forEach(x=>{ x.rinci = rc.rinci[x.judul] || null; });
      const kini = J.daftar[J.i];      // lengkapi juga yang sedang tampil
      J.daftar.forEach(x=>{ if (!x.id) x.rinci = rc.rinci[x.judul] || null; });
      if (kini && !kini.id) tulis(1);
    }
    await new Promise(r=>setTimeout(r, 1500));     // biarkan layar selesai digambar sebelum mesin menyusun pertanyaan
    const r = await api("peringatan_berjalan");
    if (ke !== J.muatKe) return;
    const tn = (r && r.ok ? r.daftar : []).filter(q=>boleh(q.ws)).map(q=>({ id:q.id, jenis:q.tema, judul:q.tanya, meta:`${q.nama_tema} · ${q.nama} · pertanyaan no. ${q.no}` }));
    // peringatan "segera" dulu, lalu bergantian supaya tidak monoton
    const gawat = per.filter(x=>x.jenis === "segera"), lain = per.filter(x=>x.jenis !== "segera"), urut = [...gawat];
    for (let i = 0; i < Math.max(lain.length, tn.length); i++){ if (tn[i]) urut.push(tn[i]); if (lain[i]) urut.push(lain[i]); }
    pasang(urut);
  }
  function pasang(daftar){
    const kini = J.daftar[J.i];
    J.daftar = daftar;
    const i = kini ? daftar.findIndex(x=>x.judul === kini.judul) : -1;
    J.i = i < 0 ? 0 : i;
    tampil();
    if (daftar.length && (i < 0 || !kotak().querySelector(".jl-isi").innerHTML)) tulis(1);
    else if (daftar.length){ const l = kotak().querySelector(".jl-lencana"); if (l) l.innerHTML = `<i></i>Perhatian ${J.i+1} dari ${daftar.length}`; }
  }
  /* tampil di semua menu dan submenu, di ketiga ruang kerja */
  function tampil(){
    kotak().hidden = !J.daftar.length || !!(window.AKSES && !AKSES.bolehKotak("@jalan"));
  }
  /* daftar gabungan semua ruang: disusun sekali, diulang hanya bila data suatu ruang berubah (bukan saat pindah ruang) */
  function segar(){
    if (S.gab){ tampil(); return; }
    const m = S.model ? S.model.meta : null;
    if (!m && !J.dimuat) return;
    const k = m ? [m.dibaca, m.total_realisasi, m.total_pagu].join("|") : "", lama = J.versi[S.ws];
    J.versi[S.ws] = k;
    if (!J.dimuat || (lama !== undefined && lama !== k)){ J.dimuat = true; J.jawab = {}; J.muatKe++; muatDaftar(); } else tampil();
  }
  window.jalanSegar = segar;
  const _go = window.go;
  window.go = function(p){ const r = _go.apply(this, arguments); lipat(false); tampil(); return r; };
  const _r = window.renderAll;
  window.renderAll = function(){ const r = _r.apply(this, arguments); setTimeout(segar, 0); return r; };
  const _g = window.gantiRuang;
  window.gantiRuang = async function(ws){ await _g(ws); tampil(); };
})();
