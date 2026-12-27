/* Monev P3A web v2.17.0 — Akses Profil: admin mengatur menu, submenu, dan kotak yang boleh dilihat monevp3a Pria / Wanita,
   dan profil monevp3a tidak bisa mengunduh. Ini pengaturan TAMPILAN di peramban; data yang diunduh pejabat tetap utuh. */
"use strict";
(function(){
  const PROFIL = { pria:"monevp3a Pria", wanita:"monevp3a Wanita" };
  const RUANG = { belanja:"Belanja", pendapatan:"Pendapatan", gabungan:"Gabungan" };
  const UMUM = [["@jalan","Peringatan berjalan (semua menu)"],["@info","Baris tanggal data di atas halaman"],["@status","Tombol kecil: umur data, jumlah peringatan, Catatan"],["@filter","Bilah filter bulan & rekening"],["@bel","Lonceng notifikasi"]];
  const DETIK = { bawaan:30, min:5, maks:600 };     // lama tiap peringatan berjalan, berlaku untuk semua pengguna
  const detikSah = v => Number.isInteger(v) && v >= DETIK.min && v <= DETIK.maks;
  const kosong = () => ({ detik:DETIK.bawaan, pria:{ menu:[], kotak:{} }, wanita:{ menu:[], kotak:{} } });
  const rapi = d => { const o = kosong(); if (d && detikSah(d.detik)) o.detik = d.detik; for (const g in PROFIL){ const x = d && d[g]; if (x){ o[g].menu = [...(x.menu||[])]; o[g].kotak = Object.assign({}, x.kotak||{}); } } return o; };
  let admin = false, profil = null;      // profil: "pria"|"wanita" bila aturan sedang berlaku di layar ini
  let data = kosong(), berubah = false, pratinjau = false, pilih = null;   // pilih: "pria"|"wanita"|"dua" (mode pilih kotak)

  /* ---------- aturan ---------- */
  const aturan = () => profil ? data[profil] : null;
  const ruang = () => S.gab ? "gabungan" : S.ws;
  const sembunyi = k => { const a = aturan(); return !!a && a.menu.includes(k); };
  const kunciHal = (ws, p, tab) => `${ws}:${p}${p === "tahunlalu" && tab ? "/" + tab : ""}`;
  function menuRuang(ws){   // [kunci, nama, elemen] sesuai susunan sidebar
    const out = [];
    document.querySelectorAll("#nav a").forEach(a=>{
      const w = a.dataset.ws, p = a.dataset.page; if (p === "akses") return;
      const ada = ws === "gabungan" ? (w === "g" || p === "tanya" || a.hasAttribute("data-g")) : (w !== "g" && w !== (ws === "belanja" ? "p" : "b"));
      if (ada) out.push([kunciHal(ws, p, a.dataset.tab), a.dataset.t, a]);
    });
    if (ws === "belanja") out.push(["belanja:tahunlalu/prediksi", "Banding Tahun · Prediksi (tab)", null]);
    return out;
  }
  const bolehRuang = ws => !sembunyi("ruang:" + ws) && menuRuang(ws).some(x=>x[2] && !sembunyi(x[0]));
  const bolehMenu = (ws, p, tab) => !profil || (!sembunyi("ruang:" + ws) && !sembunyi(kunciHal(ws, p, tab === "cek" ? "" : tab)));
  function bolehHal(ws, p){
    if (p === "welcome" || p === "akses") return true;
    if (p === "tahunlalu"){
      const t = typeof TL !== "undefined" ? TL.tab : "ringkas";
      return t === "cek" ? bolehMenu(ws, "integritas") : bolehMenu(ws, p, t);
    }
    return bolehMenu(ws, p);
  }
  const GAB_HAL = ["g_pimpinan","mj_metode","mj_pola","mj_kemandirian","mj_saldo","mj_arus","mj_skenario","mj_kalender","g_ringkasan"];
  const bolehTuju = h => {
    if (!profil) return true;
    const ws = GAB_HAL.includes(h) || (S.gab && h.startsWith("mj_")) ? "gabungan" : ["mj_pagu","mj_umur","pajak","databku"].includes(h) ? "belanja" : ruang();
    return bolehRuang(ws) && bolehMenu(ws, h);
  };
  const bolehKotak = k => { const a = aturan(); return !a || !a.kotak[k]; };
  window.AKSES = { bolehJudul:(ws, p, tab, j)=>{ const t = polos(j); return !profil || !t || !aturan().kotak[`${ws}:${p}${p === "tahunlalu" ? "/" + tab : ""}|${t}`]; },
    bolehRuang:ws=>!profil || bolehRuang(ws), bolehMenu, bolehKotak, bolehTuju, detik:()=>data.detik };

  /* ---------- kotak (kartu) di dalam halaman ---------- */
  const BULAN = /\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|agt|sep|okt|nov|des)\b/g;
  const polos = s => String(s||"").toLowerCase().replace(/\([^)]*\)/g," ").replace(/s\.\s?d\./g," ").replace(BULAN," ").replace(/[^a-z&\s]/g," ").replace(/\s+/g," ").trim().slice(0,60);
  function judulKotak(el){
    const h = el.querySelector(":scope > h3, :scope > h2, :scope > h4, :scope > .l, :scope > summary b, :scope > div > h3, :scope > div > h4, :scope > div > b, :scope > b");
    return h ? h.textContent.trim() : "";
  }
  function kunciKotak(el){
    const sec = el.closest("section.page"), j = judulKotak(el), t = polos(j); if (!sec || !t) return null;
    return `${ruang()}:${sec.id}${sec.id === "tahunlalu" && typeof TL !== "undefined" ? "/" + TL.tab : ""}|${t}`;
  }
  const labelKotak = el => { const sec = el.closest("section.page"), nav = document.querySelector(`#nav a[data-page="${sec.id}"]`);
    return `${RUANG[ruang()]} · ${sec.id === "beranda" ? "Beranda" : nav ? nav.dataset.t.split(" · ")[0] : sec.id} · ${judulKotak(el).slice(0,60)}`; };
  function terapkanKotak(){
    const akar = document.documentElement.classList;
    for (const [k] of UMUM) akar.toggle("tutup-" + k.slice(1), !bolehKotak(k));
    document.querySelectorAll("#content section.page .card").forEach(el=>{
      const k = kunciKotak(el);
      el.classList.toggle("akses-tutup", !!k && !pilih && !bolehKotak(k));
      el.classList.toggle("akses-bisa", !!k && !!pilih);
      const siapa = pilih && k ? Object.keys(PROFIL).filter(g=>data[g].kotak[k]).map(g=>g === "pria" ? "Pria" : "Wanita").join(" & ") : "";
      if (siapa){ if (el.dataset.aksesSiapa !== siapa) el.dataset.aksesSiapa = siapa; } else if (el.dataset.aksesSiapa) delete el.dataset.aksesSiapa;
    });
  }
  let tunda = 0;
  const nanti = () => { if (!tunda) tunda = requestAnimationFrame(()=>{ tunda = 0; if (profil) terapkanMenu(); terapkanKotak(); }); };

  /* ---------- menerapkan ke menu ---------- */
  function terapkanMenu(){
    const ws = ruang();
    document.querySelectorAll("#nav a").forEach(a=>{
      if (a.dataset.page === "akses") return;
      a.classList.toggle("akses-tutup", !!profil && !bolehMenu(ws, a.dataset.page, a.dataset.tab));
    });
    document.querySelectorAll("#wsw button").forEach(b=>b.classList.toggle("akses-tutup", !!profil && !bolehRuang(b.dataset.ws)));
    // judul kelompok tanpa isi ikut disembunyikan
    document.querySelectorAll("#nav .ngrp").forEach(g=>{
      let n = g.nextElementSibling, ada = false;
      while (n && !n.classList.contains("ngrp")){ if (n.matches("a") && !n.classList.contains("akses-tutup") && getComputedStyle(n).display !== "none") ada = true; n = n.nextElementSibling; }
      g.classList.toggle("akses-tutup", !!profil && !ada);
    });
    // tombol dan tautan di dalam halaman yang menuju menu tertutup ikut disembunyikan
    document.querySelectorAll("#content [onclick*=\"TL.tab='\"], #content [onclick*=\"go('\"]").forEach(b=>{
      const k = b.getAttribute("onclick"), t = k.match(/TL\.tab='(\w+)'/), h = k.match(/\bgo\('(\w+)'\)/);
      let ok = true;
      if (t) ok = t[1] === "cek" ? bolehMenu(ws, "integritas") : bolehMenu(ws, "tahunlalu", t[1]);
      else if (h) ok = bolehMenu(ws, h[1]);
      else return;
      b.classList.toggle("akses-tutup", !!profil && !ok);
    });
  }
  function terapkan(){ terapkanMenu(); terapkanKotak(); if (window.jalanSegar) jalanSegar(); }

  function halPertama(){
    const ws = ruang();
    for (const [, , a] of menuRuang(ws)){
      if (!a) continue;
      if (bolehMenu(ws, a.dataset.page, a.dataset.tab)) return a;
    }
    return null;
  }
  function kosongkanLayar(){
    document.querySelectorAll(".page").forEach(e=>e.classList.toggle("show", e.id === "akses_kosong"));
    S.page = "akses_kosong";
  }
  async function pindahRuang(){
    const ws = Object.keys(RUANG).find(bolehRuang);
    if (ws && ws !== ruang()) await window.gantiRuang(ws); else kosongkanLayar();
  }

  const _go = window.go;
  window.go = function(p){
    if (p === "akses"){
      if (!admin) return;
      document.querySelectorAll(".page").forEach(e=>e.classList.toggle("show", e.id === p));
      document.querySelectorAll("#nav a").forEach(a=>a.classList.toggle("active", a.dataset.page === p));
      S.page = p; $("#content").scrollTop = 0; document.body.classList.add("hal-akses", "hal-mj");
      if (window.kepalaUpd) kepalaUpd(); tulisHalaman(); if (window.jalanSegar) jalanSegar(); return;
    }
    document.body.classList.remove("hal-akses");
    if (profil && p !== "welcome"){
      const ws = ruang();
      if (p === "tahunlalu" && typeof TL !== "undefined" && !bolehHal(ws, p)){
        const lain = ["ringkas","rek","bulan","analisis","prediksi","hutang","peta","anomali"].find(t=>bolehMenu(ws, p, t));
        if (lain) TL.tab = lain;
      }
      if (!bolehHal(ws, p)){
        if (!bolehRuang(ws)){ pindahRuang(); return; }
        const a = halPertama();
        if (a.dataset.tab && typeof TL !== "undefined") TL.tab = a.dataset.tab;
        p = a.dataset.page;
      }
    }
    const r = _go.call(this, p);
    if (profil) terapkanMenu();
    nanti();
    return r;
  };
  const _tl = window.renderTahunLalu;
  if (_tl) window.renderTahunLalu = function(){
    if (profil && S.page === "tahunlalu" && !bolehHal(ruang(), "tahunlalu")){ window.go("tahunlalu"); return; }
    const r = _tl.apply(this, arguments);
    if (profil && S.page === "tahunlalu" && !bolehHal(ruang(), "tahunlalu")){   // layar banding bisa mengembalikan tab bawaan sendiri
      const lain = ["ringkas","rek","bulan","analisis","prediksi","hutang","peta","anomali"].find(t=>bolehMenu(ruang(), "tahunlalu", t));
      if (lain && lain !== TL.tab){ TL.tab = lain; window.renderTahunLalu(); } else window.go("tahunlalu");
      return r;
    }
    if (profil) terapkanMenu(); nanti(); return r;
  };
  const _ganti = window.gantiRuang;
  window.gantiRuang = async function(ws){
    if (profil && !bolehRuang(ws)){ toast(`Ruang ${RUANG[ws]} tidak dibuka untuk profil ini.`, 4000); return; }
    await _ganti(ws); terapkan();
    if (profil && S.model && !bolehHal(ruang(), S.page)) window.go(S.page);
  };
  const _render = window.renderAll;
  window.renderAll = function(){ const r = _render.apply(this, arguments); setTimeout(()=>{ terapkan(); if (profil && S.model && !bolehHal(ruang(), S.page)) window.go(S.page); }, 0); return r; };

  /* ---------- pratinjau & pilih kotak (admin) ---------- */
  function bilah(html){
    let b = document.getElementById("aksesBilah");
    if (!html){ if (b) b.remove(); return null; }
    if (!b){ b = document.createElement("div"); b.id = "aksesBilah"; b.setAttribute("role", "status"); document.body.appendChild(b); }
    b.innerHTML = html; return b;
  }
  function mulaiPratinjau(g){
    pratinjau = true; profil = g;
    document.body.classList.add("akun-tamu");
    const b = bilah(`<span>Pratinjau <b>${PROFIL[g]}</b> (perkiraan: angka dan isian tetap dari akun admin)</span><button class="btn sm" data-a="selesai">Keluar pratinjau</button>`);
    b.onclick = e=>{ if (e.target.closest("[data-a]")) akhiriPratinjau(); };
    if (!bolehRuang(ruang())) pindahRuang(); else window.go("beranda");
    terapkan();
  }
  function akhiriPratinjau(){ pratinjau = false; profil = null; document.body.classList.remove("akun-tamu"); bilah(null); terapkan(); window.go("akses"); }
  function mulaiPilih(){
    pilih = "dua";
    const b = bilah(`<span>Klik kotak bergaris putus untuk menyembunyikan atau menampilkannya. Menu dan ruang kerja tetap bisa diklik.</span>
      <label>Untuk <select id="aksesUntuk"><option value="dua">Pria dan Wanita</option><option value="pria">Pria saja</option><option value="wanita">Wanita saja</option></select></label><button class="btn sm" data-a="selesai">Selesai memilih</button>`);
    b.querySelector("select").onchange = e=>{ pilih = e.target.value; };
    b.querySelector("button").onclick = ()=>{ pilih = null; bilah(null); terapkanKotak(); window.go("akses"); };
    window.go(S.model ? "beranda" : "welcome"); terapkanKotak();
  }
  document.addEventListener("click", e=>{
    if (!pilih) return;
    const el = e.target.closest("#content section.page .card.akses-bisa"); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const k = kunciKotak(el), g = pilih === "dua" ? Object.keys(PROFIL) : [pilih], tutup = !g.every(x=>data[x].kotak[k]);
    for (const x of g){ if (tutup) data[x].kotak[k] = labelKotak(el); else delete data[x].kotak[k]; }
    berubah = true; terapkanKotak();
  }, true);

  /* ---------- halaman Akses Profil ---------- */
  const centang = (jenis, k) => Object.keys(PROFIL).map(g=>{
    const tutup = jenis === "menu" ? data[g].menu.includes(k) : !!data[g].kotak[k];
    return `<label class="ak-c"><input type="checkbox" data-j="${jenis}" data-g="${g}" data-k="${esc(k)}" ${tutup?"":"checked"} aria-label="${PROFIL[g]} boleh melihat"><span></span></label>`;
  }).join("");
  const baris = (jenis, k, nama) => `<div class="ak-b"><span>${esc(nama)}</span>${centang(jenis, k)}</div>`;
  const kelompok = (judul, isi, buka) => `<details class="card ak-kel" ${buka?"open":""}><summary><b>${esc(judul)}</b><span class="ak-kol">Pria</span><span class="ak-kol">Wanita</span></summary>${isi}</details>`;
  function tulisHalaman(){
    const el = $("#akses"); if (!el) return;
    const bukaLama = [...el.querySelectorAll("details.ak-kel")].map(d=>d.open);
    const dikenal = new Set(), beranda = [];
    document.querySelectorAll("#beranda .card").forEach(c=>{ const k = kunciKotak(c); if (k && !dikenal.has(k)){ dikenal.add(k); beranda.push([k, judulKotak(c)]); } });
    const lain = {};
    for (const g in PROFIL) for (const [k, n] of Object.entries(data[g].kotak)) if (!k.startsWith("@") && !dikenal.has(k)) lain[k] = n;
    const bagian = [
      kelompok("Ruang kerja", Object.entries(RUANG).map(([k,n])=>baris("menu", "ruang:" + k, "Ruang " + n)).join(""), true),
      kelompok("Kotak umum", UMUM.map(([k,n])=>baris("kotak", k, n)).join(""), true),
      ...Object.entries(RUANG).map(([ws,n])=>kelompok("Menu & submenu " + n, menuRuang(ws).map(([k,t])=>baris("menu", k, t)).join(""), false)),
      beranda.length ? kelompok(`Kotak di Beranda ${RUANG[S.ws]}`, beranda.map(([k,n])=>baris("kotak", k, n)).join(""), true) : "",
      Object.keys(lain).length ? kelompok("Kotak lain yang disembunyikan", Object.entries(lain).map(([k,n])=>baris("kotak", k, n)).join(""), true) : ""];
    el.innerHTML = `<div class="card ak-atas"><div><h3>🔐 Akses Profil</h3><p class="muted">Centang berarti profil itu boleh melihat. Berlaku untuk pejabat pada login berikutnya, sesudah ditekan Simpan. Unduhan PDF, DOCX, dan XLSX selalu mati untuk kedua profil monevp3a.</p></div>
      <div class="ak-tombol"><button class="btn" data-a="simpan" ${berubah?"":"disabled"}>💾 Simpan &amp; berlakukan</button><button class="btn ghost" data-a="pilih">🎯 Pilih kotak langsung di layar</button>
        <button class="btn ghost" data-a="lihat" data-g="pria">👁 Lihat sebagai Pria</button><button class="btn ghost" data-a="lihat" data-g="wanita">👁 Lihat sebagai Wanita</button><button class="btn ghost" data-a="semua">Izinkan semua</button></div>
      <div class="ak-waktu"><label for="akDetik"><b>⏱ Lama tiap peringatan berjalan</b></label>
        <span><input id="akDetik" type="number" inputmode="numeric" min="${DETIK.min}" max="${DETIK.maks}" step="1" value="${data.detik}" aria-describedby="akDetikKet"> detik</span>
        <small id="akDetikKet">Angka bulat ${DETIK.min} sampai ${DETIK.maks}. Berlaku untuk semua pengguna.</small></div>
      <div class="ak-status" role="status">${berubah ? "Ada perubahan yang BELUM disimpan." : ""}</div>
      <div class="alert warn">Batas keamanan: ini hanya mengatur apa yang tampil. Data terbitan tetap terunduh utuh ke peramban pejabat, jadi orang yang paham teknis masih bisa membacanya. Pria dan Wanita memakai satu akun dan satu sandi, jadi siapa pun yang tahu sandinya bisa memilih ubin yang lain.</div></div>
      <div class="ak-grid">${bagian.join("")}</div>`;
    if (bukaLama.length) el.querySelectorAll("details.ak-kel").forEach((d,i)=>{ if (i < bukaLama.length) d.open = bukaLama[i]; });
    const galat = ()=>{ const i = el.querySelector("#akDetik"); return i && !detikSah(Number(i.value)); };
    let detikAwal = data.detik;     // ketikan setengah jadi (mis. "60" menuju "601") tidak boleh menempel
    el.onfocusin = e=>{ if (e.target.id === "akDetik") detikAwal = data.detik; };
    el.oninput = e=>{
      if (e.target.id !== "akDetik") return;
      const i = e.target, v = Number(i.value), sah = detikSah(v), ket = el.querySelector("#akDetikKet");
      i.setAttribute("aria-invalid", String(!sah)); ket.classList.toggle("salah", !sah);
      ket.textContent = sah ? `Angka bulat ${DETIK.min} sampai ${DETIK.maks}. Berlaku untuk semua pengguna.` : `Isi angka bulat ${DETIK.min} sampai ${DETIK.maks}.`;
      if (!sah) data.detik = detikAwal;
      if (sah && v !== data.detik){ data.detik = v; berubah = true; el.querySelector(".ak-status").textContent = "Ada perubahan yang BELUM disimpan."; }
      el.querySelector('[data-a="simpan"]').disabled = !berubah || !sah;
    };
    el.onchange = e=>{
      const c = e.target.closest("input[data-k]"); if (!c) return;
      const { j, g, k } = c.dataset;
      if (j === "menu") data[g].menu = c.checked ? data[g].menu.filter(x=>x !== k) : [...new Set([...data[g].menu, k])];
      else if (c.checked) delete data[g].kotak[k];
      else data[g].kotak[k] = c.closest(".ak-b").querySelector("span").textContent;
      berubah = true; el.querySelector('[data-a="simpan"]').disabled = galat(); el.querySelector(".ak-status").textContent = "Ada perubahan yang BELUM disimpan.";
    };
    el.onclick = async e=>{
      const b = e.target.closest("button[data-a]"); if (!b) return;
      const a = b.dataset.a;
      if (a === "pilih") return mulaiPilih();
      if (a === "lihat") return mulaiPratinjau(b.dataset.g);
      if (a === "semua"){ if (!confirm("Centang semua lagi untuk Pria dan Wanita?")) return; data = Object.assign(kosong(), { detik:data.detik }); berubah = true; return tulisHalaman(); }
      if (galat()) return toast(`Perbaiki dulu lama peringatan: angka bulat ${DETIK.min} sampai ${DETIK.maks}.`, 6000);
      const buntu = Object.keys(PROFIL).filter(g=>{ profil = g; const ada = Object.keys(RUANG).some(bolehRuang); profil = null; return !ada; });
      if (buntu.length) return toast(`${buntu.map(g=>PROFIL[g]).join(" dan ")} tidak punya satu menu pun. Sisakan minimal satu.`, 7000);
      b.disabled = true;
      const r = await api("akses_simpan", data);
      if (r && r.ok){ berubah = false; tulisHalaman(); if (window.jalanWaktu) jalanWaktu(); toast("Tersimpan di server. Pejabat memakai aturan ini saat masuk berikutnya.", 6000); }
      else { b.disabled = false; alertBox("Aturan akses tidak tersimpan", r && r.error || "Tidak ada jawaban dari server."); }
    };
  }

  /* ---------- sambungan ke login ---------- */
  document.addEventListener("DOMContentLoaded", ()=>{
    for (const id of ["akses", "akses_kosong"]){ const s = document.createElement("section"); s.id = id; s.className = "page"; $("#content").appendChild(s); }
    $("#akses_kosong").innerHTML = `<div class="card"><h3>Belum ada menu untuk profil ini</h3><p class="muted">Hubungi admin untuk membuka akses.</p></div>`;
    new MutationObserver(()=>{ if (profil || pilih) nanti(); }).observe($("#content"), { childList:true, subtree:true });
  });
  document.addEventListener("monev:masuk", e=>{
    const d = e.detail || {}; admin = d.user === window.MONEV_CFG.admin;
    data = rapi(d.akses); berubah = false;
    profil = admin ? null : (d.gender === "wanita" ? "wanita" : "pria");
    if (admin && !document.querySelector('#nav a[data-page="akses"]')){
      const a = document.createElement("a"); a.dataset.page = "akses"; a.dataset.t = "Akses Profil"; a.setAttribute("data-g", "");
      a.innerHTML = "<i>🔐</i><span>Akses Profil</span>"; a.onclick = ()=>go("akses");
      document.querySelector("#nav .ngfoot").before(a);
    }
    terapkan();
  });
})();
