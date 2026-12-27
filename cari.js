/* Monev P3A web v2.29.0 — kotak pencarian menyeluruh ("Cari apa saja di aplikasi…", Ctrl K).
   Yang dicari: menu, rekening, peringatan, catatan, penjelasan laci, Tanya Analis (pertanyaan dan jawaban), isi halaman, transaksi BKU.
   Bahan dibaca bertahap (core lewat cari_indeks) hanya selagi kotak terbuka, dan hasil disaring menurut Akses Profil. */
"use strict";
(function(){
  const GRUP = {
    menu:{ nama:"Menu & submenu", pendek:"Menu", ikon:"🧭", warna:"#2563eb", maks:5 },
    rek:{ nama:"Rekening", pendek:"Rekening", ikon:"📁", warna:"#0f9d63", maks:5 },
    warn:{ nama:"Peringatan", pendek:"Peringatan", ikon:"🚨", warna:"#dc2626", maks:4 },
    catat:{ nama:"Catatan, tagihan, kalender", pendek:"Catatan", ikon:"📝", warna:"#d97706", maks:4 },
    laci:{ nama:"Penjelasan (laci)", pendek:"Penjelasan", ikon:"📖", warna:"#7c3aed", maks:4 },
    tanya:{ nama:"Tanya Analis", pendek:"Tanya Analis", ikon:"💬", warna:"#0e7490", maks:5 },
    data:{ nama:"Angka & isi halaman", pendek:"Isi halaman", ikon:"📊", warna:"#4f46e5", maks:5 },
    tx:{ nama:"Transaksi BKU", pendek:"Transaksi", ikon:"🧾", warna:"#64748b", maks:5 },
  };
  const WSN = { belanja:"Belanja", pendapatan:"Pendapatan", gabungan:"Gabungan" };
  const SARAN = ["arus kas","obat","saldo awal","hutang","jasa pelayanan","proyeksi","peringatan","pajak"];
  const LANGKAH = 100;              // baris yang digambar sekali tambah (supaya ringan di HP); semua hasil tetap bisa dibuka
  /* kata tambahan per halaman: isi kotak di halaman itu, supaya menu ketemu walau yang diketik bukan namanya */
  const KET = {
    beranda:"Angka utama dan peringatan mutu data. pagu target realisasi serapan capaian sisa saldo kas",
    mj_peringatan:"Hal yang perlu segera ditindaklanjuti. peringatan alarm lewat pagu hampir habis terlambat",
    mj_catatan:"Catatan rapat dan tindak lanjut. penanggung jawab tenggat keputusan notulen",
    tanya:"Tanya jawab otomatis berbasis BKU. pertanyaan jawaban analisis risiko rekomendasi",
    dashboard:"Realisasi per bulan, serapan per kelompok, realisasi terbesar, status serapan, sisa pagu. grafik kumulatif",
    rekening:"Tabel semua kode rekening. pagu target realisasi persen sisa status LS GU PPKOM",
    bulanan:"Rekap per bulan. LS UP GU kumulatif SP2D pajak saldo akhir",
    banding:"Grafik perbandingan rekening, proyeksi tren, lonjakan. analisis biaya",
    transaksi:"Semua baris BKU. no bukti uraian tanggal penerimaan pengeluaran saldo",
    setor:"Surat tanda setoran ke kas daerah. STS setoran",
    hutang:"Kebutuhan dan hutang menurut bulan pembelian. obat BHP kimia farmasi pemasok jeda bayar",
    mj_proyeksi:"Perkiraan sampai 31 Desember dan skenario. prediksi akhir tahun arus kas saldo surplus defisit",
    mj_pola:"Pola arus kas masuk dan keluar per periode. arus kas saldo musim mingguan",
    mj_metode:"Sepuluh metode proyeksi dan pelacak akurasi. prediksi ramalan galat",
    mj_ppkom:"Kartu per pejabat pembuat komitmen dan pelaksana teknis. PPKOM PPTK",
    mj_pagu:"Kepatuhan pagu dan usulan pergeseran anggaran. lewat pagu geser",
    mj_umur:"Umur hutang dan tagihan belum dibayar. jatuh tempo pemasok",
    mj_efisiensi:"Struktur biaya terhadap pendapatan. pegawai jasa obat BHP rasio efisiensi",
    tahunlalu:"Perbandingan dengan 2025 dan 2024. tren tahun lalu",
    databku:"Unggah dan kelola file BKU per periode. impor data",
    master:"Daftar nama dan pagu rekening. master impor PPKOM PPTK",
    pajak:"Pajak dan iuran dipungut, disetor, atas LS. PPN PPh BPJS potongan",
    integritas:"Pemeriksaan mutu data BKU. rekonsiliasi LPJ selisih",
    panduan:"Cara aplikasi menghitung. rumus definisi penjelasan",
    g_pimpinan:"Ringkasan untuk pimpinan dan paket rapat. direktur dewan pengawas",
    g_ringkasan:"Ringkasan eksekutif pendapatan dan belanja. status realisasi tren tahunan",
    g_selisih:"Pendapatan dikurangi belanja per bulan. selisih surplus defisit",
    g_analisis:"Grafik analisis gabungan pendapatan dan belanja",
    mj_kemandirian:"Kemampuan pendapatan membiayai belanja. rasio kemandirian BLUD",
    mj_saldo:"Saldo kas per tanggal: saldo awal hari, kas masuk, keluar LS dan UP/GU, saldo akhir. saldo harian posisi kas terendah tertinggi",
    mj_arus:"Perkiraan kas masuk dan keluar 30 hari ke depan. arus kas likuiditas",
    mj_skenario:"Geser asumsi pendapatan dan belanja, lihat saldo. simulasi",
    mj_kalender:"Kewajiban terjadwal. gaji pajak jatuh tempo agenda",
    mj_riwayat:"Riwayat data yang diterbitkan dan perubahannya. terbitan lama",
    akses:"Atur menu yang boleh dilihat pejabat. hak akses profil",
  };

  const I = { masuk:false, peran:null, ver:0, doc:[], layar:{}, siap:new Set(), sibuk:false, buka:false, maju:0, tahap:"", galat:"",
    hasil:[], item:[], aktif:0, saring:"", batas:LANGKAH, q:"", kata:[] };

  /* ---------- teks ---------- */
  const norm = s => String(s||"").toLowerCase().replace(/\s+/g," ").trim();
  const pecah = q => [...new Set(norm(q).split(/[\s,;]+/).filter(Boolean))];
  const reAman = s => s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  function sorot(s, kata){
    s = String(s||""); if (!kata.length) return esc(s);
    const re = new RegExp("(" + kata.slice().sort((a,b)=>b.length-a.length).map(reAman).join("|") + ")", "gi");
    return s.split(re).map((x,i)=>i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join("");
  }
  function cuplik(s, kata, n){
    s = String(s||"").replace(/\s+/g," "); const k = s.toLowerCase();
    let i = -1; for (const w of kata){ const j = k.indexOf(w); if (j >= 0 && (i < 0 || j < i)) i = j; }
    if (i < 0) return "";
    const a = Math.max(0, i - 36), b = Math.min(s.length, a + (n || 150));
    return (a ? "… " : "") + s.slice(a, b) + (b < s.length ? " …" : "");
  }
  function siapkan(d){   // huruf kecil dihitung sekali
    d.jl = norm(d.j); d.sl = norm(d.s); d.xl = norm(d.x); return d;
  }

  /* ---------- hak lihat: sama dengan sidebar (Akses Profil) ---------- */
  const boleh = (ws, p, t) => !window.AKSES || AKSES.bolehMenu(ws, p, t || "");
  const bolehRuang = ws => !window.AKSES || AKSES.bolehRuang(ws);
  const ruangKini = () => S.gab ? "gabungan" : S.ws;
  function terlihat(d){
    let ws = d.ws;
    if (!ws){   // catatan: cukup salah satu ruang kerja yang membuka menunya
      return Object.keys(WSN).some(w=>bolehRuang(w) && boleh(w, d.p));
    }
    if (!bolehRuang(ws)) return false;
    if (d.g === "warn" && d.p === "mj_peringatan"){
      if (window.AKSES && d.a && !AKSES.bolehTuju(d.a.tuju)) return false;
      return Object.keys(WSN).some(w=>bolehRuang(w) && boleh(w, "mj_peringatan")) || (!!window.AKSES && AKSES.bolehKotak("@jalan"));
    }
    if (!boleh(ws, d.p, d.t)) return false;
    if (d.k && window.AKSES && AKSES.bolehJudul && !AKSES.bolehJudul(ws, d.p, d.t, d.k)) return false;
    return true;
  }

  /* ---------- bahan dari layar: menu, cara hitung, halaman yang sudah digambar ---------- */
  function docMenu(){
    const out = [];
    for (const ws of Object.keys(WSN)){
      document.querySelectorAll("#nav a").forEach(a=>{
        const w = a.dataset.ws, p = a.dataset.page;
        if (p === "akses" && I.peran !== "admin") return;
        const ada = ws === "gabungan" ? (w === "g" || p === "tanya" || a.hasAttribute("data-g")) : (w !== "g" && w !== (ws === "belanja" ? "p" : "b"));
        if (!ada) return;
        const nama = a.querySelector("span")?.textContent || a.dataset.t, induk = p === "tahunlalu" ? "Banding Tahun" : "";
        out.push(siapkan({ g:"menu", ws, p, t:a.dataset.tab || "", j:(induk && !nama.startsWith(induk) ? nama + " (banding)" : nama),
          s:`${WSN[ws]} › ${induk ? induk + " › " : ""}${nama}`, x:`${a.dataset.t} ${KET[p] || ""}`, ikon:a.querySelector("i")?.textContent || "" }));
      });
    }
    out.push(siapkan({ g:"menu", ws:"belanja", p:"tahunlalu", t:"prediksi", j:"Prediksi (banding)", s:"Belanja › Banding Tahun › Prediksi", x:"Banding Tahun prediksi ramalan akhir tahun semua rekening", ikon:"🔮" }));
    out.push(siapkan({ g:"menu", ws:"gabungan", p:"mj_proyeksi", t:"", dw:1, j:"Skenario 3 arah", s:"Gabungan › Proyeksi Akhir Tahun › tab", x:"skenario dasar pesimis optimis kas terendah dewan pengawas", ikon:"🧭" }));
    return out;
  }
  const HAL_LAYAR = ["beranda","dashboard","bulanan","pajak","setor","databku","master","hutang","tahunlalu","integritas","panduan","g_ringkasan","g_selisih","g_analisis"];
  function panenLayar(){   // halaman yang digambar di browser; halaman ruang lain tersimpan dari kunjungan sebelumnya
    if (!S.model) return;
    for (const p of HAL_LAYAR){
      const el = document.getElementById(p); if (!el || !el.firstElementChild) continue;
      const gab = p.startsWith("g_"); if (gab !== !!S.gab) continue;
            const ws = ruangKini(), t = p === "tahunlalu" && typeof TL !== "undefined" ? TL.tab : "";
      const nav = document.querySelector(`#nav a[data-page="${p}"]`), judul = p === "tahunlalu" ? "Banding Tahun" : nav ? nav.dataset.t.split(" · ")[0] : p;
      const out = [], sudah = new Set();
      el.querySelectorAll("h3, h4, tbody tr, li, .kpi, p.note, .chk").forEach(e=>{
        if (out.length >= 250 || e.closest(".akses-tutup, [hidden], .tn-jawab")) return;
        const sel = e.tagName === "TR" ? [...e.cells].map(c=>c.textContent.trim()).filter(Boolean) : [e.textContent.replace(/\s+/g," ").trim()];
        const j = sel[0]; if (!j || sudah.has(sel.join("|"))) return; sudah.add(sel.join("|"));
        const kartu = e.closest(".card"), k = e.matches(".kpi") ? e.querySelector(".l")?.textContent : kartu?.querySelector("h3")?.textContent;
        out.push(siapkan({ g:p === "panduan" ? "laci" : "data", ws, p, t, k:k ? k.trim() : "", j:j.slice(0,160), s:`${p === "panduan" ? "Cara Hitung" : judul}${k && k.trim() !== j ? " · " + k.trim() : ""}`, x:sel.join(" · ").slice(0,600), layar:1 }));
      });
      I.layar[`${ws}:${p}:${t}`] = out;
    }
  }

  /* ---------- bahan dari mesin hitung, bertahap ---------- */
  const TAHAP = [["rek","rekening"],["tx","transaksi BKU"],["lain","peringatan dan catatan"],["tanya","pertanyaan Tanya Analis"]];
  const HAL = { belanja:["mj_proyeksi","mj_pola","mj_metode","mj_ppkom","mj_pagu","mj_umur","mj_efisiensi"], pendapatan:["mj_proyeksi","mj_pola","mj_metode"],
    gabungan:["g_pimpinan","mj_proyeksi","mj_pola","mj_metode","mj_kemandirian","mj_saldo","mj_arus","mj_skenario","mj_kalender","mj_riwayat"] };
  const JML_HAL = Object.values(HAL).reduce((a,x)=>a+x.length,0);
  let tanyaDoc = new Map();
  async function isiIndeks(){
    if (I.sibuk || !I.masuk) return;
    I.sibuk = true; I.galat = "";
    const ver = I.ver;
    const lanjut = () => ver === I.ver && I.buka;
    const panggil = async (bagian, arg) => {
      const r = await api("cari_indeks", bagian, arg);
      if (!r || !r.ok) throw new Error(r && r.error || "tidak ada jawaban");
      return r.isi;
    };
    const tahap = async (kunci, nama, persen, kerja) => {
      if (I.siap.has(kunci) || !lanjut()) return;
      I.tahap = nama; I.maju = persen; status();
      try { await kerja(); if (ver === I.ver){ I.siap.add(kunci); cari(true); } }
      catch (e){ I.galat = `${nama}: ${e.message}`; if (ver === I.ver) I.siap.add(kunci); }
      await new Promise(r=>setTimeout(r, 30));
    };
    for (let i = 0; i < TAHAP.length; i++){
      const [b, nama] = TAHAP[i];
      await tahap(b, nama, 3 + i*9, async ()=>{
        const isi = await panggil(b);
        if (ver !== I.ver) return;
        if (b === "tx") isi.forEach(r=>{
          const [ws, no, bukti, tgl, kode, nama, uraian, terima, keluar, lalu] = r, nilai = keluar || terima, iso = String(tgl || "").slice(0,10), th = iso.slice(0,4);
          I.doc.push(siapkan({ g:"tx", ws, p:"transaksi", j:uraian || nama || bukti || kode,
            s:[iso && tglID(iso), lalu ? "Tahun " + th : "No " + no, bukti || "-", `${kode} ${nama}`.trim(), rp(nilai)].filter(Boolean).join(" · "),
            x:`${Math.round(Math.abs(nilai)/100)} ${iso} ${BLN[+iso.slice(5,7)-1] || ""} ${th} ${terima ? "penerimaan masuk" : "pengeluaran keluar"}`, a:{ tx:no, bukti, kode, tgl:iso, nama, uraian, nilai, lalu } }));
        });
        else if (b === "tanya") isi.forEach(r=>{
          const [id, ws, tanya, nama, kode, pola, ppkom, tema] = r;
          const d = siapkan({ g:"tanya", ws, p:"tanya", j:tanya, s:`${tema} · ${nama}`, x:`${kode} ${pola} ${ppkom}`, a:{ id } });
          tanyaDoc.set(id, d); I.doc.push(d);
        });
        else isi.forEach(d=>I.doc.push(siapkan(d)));
      });
    }
    let n = 0;
    for (const [ws, daftar] of Object.entries(HAL)) for (const p of daftar){
      const k = ++n;
      await tahap(`hal:${ws}:${p}`, "isi halaman", 40 + Math.round(k / JML_HAL * 30), async ()=>{
        if (!bolehRuang(ws) || !boleh(ws, p)) return;
        const isi = await panggil("hal", `${ws}:${p}`);
        if (ver === I.ver) isi.forEach(d=>I.doc.push(siapkan(d)));
      });
    }
    await tahap("jawab", "jawaban Tanya Analis", 70, async ()=>{
      let mulai = I.jawabMulai || 0;
      while (mulai !== null && lanjut()){
        const r = await panggil("jawab", mulai);
        if (ver !== I.ver) return;
        for (const [id, teks] of Object.entries(r.teks)){ const d = tanyaDoc.get(id); if (d){ d.jwb = teks; d.xl = d.xl + " " + norm(teks); } }
        mulai = r.berikut; I.jawabMulai = mulai; I.maju = 70 + Math.round((mulai === null ? r.n : mulai) / Math.max(1, r.n) * 30); status();
        cari(true);
        await new Promise(res=>setTimeout(res, 60));
      }
      if (mulai !== null) throw Object.assign(new Error("dijeda"), { jeda:true });
    }).catch(()=>{});
    if (I.galat.endsWith("dijeda")){ I.galat = ""; I.siap.delete("jawab"); }
    I.sibuk = false;
    if (ver !== I.ver){ if (I.buka) isiIndeks(); return; }
    status();
  }
  function kosongkan(){
    I.ver++; I.doc = []; I.layar = {}; I.siap = new Set(); I.jawabMulai = 0; tanyaDoc = new Map(); I.hasil = []; I.galat = "";
    if (I.buka){ cari(); isiIndeks(); }
  }

  /* ---------- pencocokan ---------- */
  function nilaiDoc(d, kata, frasa, ws){
    let n = 0;
    for (const w of kata){
      const dj = d.jl.indexOf(w);
      if (dj >= 0) n += dj === 0 || /[\s(.\/-]/.test(d.jl[dj-1]) ? 22 : 12;
      else if (d.sl.includes(w)) n += 6;
      else if (d.xl.includes(w)) n += 3;
      else return 0;
    }
    if (d.jl === frasa) n += 120; else if (d.jl.startsWith(frasa)) n += 60; else if (d.jl.includes(frasa)) n += 40; else if (kata.length > 1 && d.xl.includes(frasa)) n += 12;
    if (d.ws === ws) n += 5;
    n += Math.max(0, 8 - d.jl.length / 14);
    return n;
  }
  function semuaDoc(){ return docMenu().concat(I.doc, ...Object.values(I.layar)); }
  function cocokkan(kata){
    const ws = ruangKini(), frasa = kata.join(" "), per = {}, sudah = new Map();
    for (const d of semuaDoc()){
      const n = nilaiDoc(d, kata, frasa, ws);
      if (!n || !terlihat(d)) continue;
      // butir yang sama dari ruang berbeda cukup sekali: utamakan ruang yang sedang dibuka
      const kunci = d.g === "tx" || d.g === "tanya" ? null : d.g === "menu" ? `m|${d.p}|${d.t}|${d.j}` : d.g === "rek" ? `r|${d.ws}|${d.j}|${d.a.rek || d.a.induk}` : `${d.g}|${d.p}|${d.j}|${d.s}`;
      if (kunci){
        const lama = sudah.get(kunci);
        if (lama){ if (n > lama.n){ lama.n = n; lama.d = d; } continue; }
      }
      const x = { d, n }; (per[d.g] ||= []).push(x); if (kunci) sudah.set(kunci, x);
    }
    for (const g in per) per[g].sort((a,b)=>b.n - a.n || (g === "tx" ? String(b.d.a.tgl).localeCompare(String(a.d.a.tgl)) : 0));
    return per;
  }
  function mirip(a, b){   // jarak edit, berhenti bila > 2
    if (Math.abs(a.length - b.length) > 2) return 9;
    let p = Array.from({length:b.length+1}, (_,i)=>i);
    for (let i = 1; i <= a.length; i++){
      const c = [i];
      for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j-1] + 1, p[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
      if (Math.min(...c) > 2) return 9;
      p = c;
    }
    return p[b.length];
  }
  function usulEjaan(kata){
    const kamus = new Set();
    for (const d of semuaDoc()) if ((d.g === "menu" || d.g === "rek" || d.g === "data") && terlihat(d)) (d.jl + " " + (d.g === "menu" ? d.xl : "")).split(/[^a-z]+/).forEach(w=>{ if (w.length > 2) kamus.add(w); });
    let ganti = false;
    const baru = kata.map(w=>{
      if (w.length < 3 || /\d/.test(w) || [...kamus].some(k=>k.includes(w))) return w;
      // imbuhan akhir: uraian BKU menulis "RUJUK", pengguna mengetik "rujukan"
      for (const akhiran of ["an","nya","kan","lah","annya"]){   // akhiran terpendek dulu: "rujukan" → "rujuk", bukan "ruju"
        const dasar = w.slice(0, -akhiran.length);
        if (w.endsWith(akhiran) && dasar.length >= 4 && semuaDoc().some(d=>(d.jl.includes(dasar) || d.xl.includes(dasar)) && terlihat(d))){ ganti = true; return dasar; }
      }
      let best = w, j = 3;
      for (const k of kamus){ const x = mirip(w, k); if (x < j){ j = x; best = k; } }
      if (best !== w) ganti = true;
      return best;
    });
    return ganti ? baru.join(" ") : "";
  }

  /* ---------- tampilan ---------- */
  let el, inp, panel, daftar, chips, kaki, tirai, tunda = 0;
  const riwayat = () => { try { return JSON.parse(localStorage.getItem("monev_cari") || "[]"); } catch (e){ return []; } };
  function ingat(q){ q = q.trim(); if (q.length < 2) return; try { localStorage.setItem("monev_cari", JSON.stringify([q, ...riwayat().filter(x=>x !== q)].slice(0,6))); } catch (e){} }

  function bangun(){
    el = document.createElement("div"); el.id = "cari"; el.className = "cr"; el.setAttribute("role", "search");
    el.innerHTML = `<button type="button" class="cr-hp" aria-label="Cari apa saja di aplikasi"><span>🔍</span></button>
      <div class="cr-kotak">
        <label class="cr-medan"><span class="cr-lup" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.3-4.3"/></svg></span>
          <input id="crQ" type="text" role="combobox" aria-expanded="false" aria-controls="crDaftar" aria-autocomplete="list" aria-label="Cari apa saja di aplikasi" placeholder="Cari apa saja di aplikasi…" autocomplete="off" spellcheck="false" enterkeyhint="search">
          <button type="button" class="cr-hapus" aria-label="Hapus kata kunci" hidden>✕</button><kbd>Ctrl K</kbd></label>
        <button type="button" class="cr-tutup">Tutup</button>
        <div class="cr-panel" hidden><div class="cr-status" role="status" hidden></div><div class="cr-chips" role="tablist"></div><div class="cr-daftar" id="crDaftar" role="listbox"></div>
          <div class="cr-kaki"><span><kbd>↑</kbd><kbd>↓</kbd> pilih</span><span><kbd>Enter</kbd> buka</span><span><kbd>Esc</kbd> tutup</span></div></div>
      </div>`;
    document.querySelector("header.top .crumb").after(el);
    tirai = document.createElement("div"); tirai.className = "cr-tirai"; tirai.hidden = true; document.body.appendChild(tirai);
    inp = el.querySelector("#crQ"); panel = el.querySelector(".cr-panel"); daftar = el.querySelector(".cr-daftar"); chips = el.querySelector(".cr-chips"); kaki = el.querySelector(".cr-status");
    el.querySelector(".cr-hp").onclick = e=>{ e.stopPropagation(); buka(); };
    el.querySelector(".cr-tutup").onclick = ()=>tutup();
    el.querySelector(".cr-hapus").onclick = e=>{ e.preventDefault(); inp.value = ""; I.saring = ""; cari(); inp.focus(); };
    tirai.onclick = ()=>tutup();
    el.addEventListener("click", e=>e.stopPropagation());
    inp.onfocus = ()=>buka(true);
    inp.onclick = ()=>buka(true);
    inp.oninput = ()=>{ I.saring = ""; I.batas = LANGKAH; el.querySelector(".cr-hapus").hidden = !inp.value; buka(true); clearTimeout(tunda); tunda = setTimeout(()=>cari(), 110); };
    inp.onkeydown = e=>{
      const n = I.item.length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); if (n) pilih((I.aktif + (e.key === "ArrowDown" ? 1 : -1) + n) % n); }
      else if (e.key === "Enter"){ e.preventDefault(); clearTimeout(tunda); if (norm(inp.value) !== I.q) cari(); if (I.item[I.aktif]) I.item[I.aktif].jalan(); }
      else if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); if (inp.value){ inp.value = ""; I.saring = ""; cari(); } else tutup(); }
      else if (e.key === "Tab") tutup();
    };
    panel.addEventListener("mousedown", e=>e.preventDefault());    // fokus tetap di kotak ketik
    daftar.addEventListener("click", e=>{
      const t = e.target.closest("[data-i]"); if (!t) return;
      const it = I.item[+t.dataset.i]; if (!it) return;
      if (e.target.closest(".cr-lagi") && it.lagi) return it.lagi();
      it.jalan();
    });
    daftar.addEventListener("mousemove", e=>{ const t = e.target.closest("[data-i]"); if (t && +t.dataset.i !== I.aktif) pilih(+t.dataset.i, true); });
    daftar.addEventListener("touchstart", ()=>inp.blur(), {passive:true});   // papan ketik HP menutup saat menggulir
    chips.addEventListener("click", e=>{ const t = e.target.closest("button[data-g]"); if (t){ I.saring = t.dataset.g; I.batas = LANGKAH; gambar(); daftar.scrollTop = 0; } });
    document.addEventListener("click", ()=>{ if (I.buka) tutup(); });
    window.addEventListener("keydown", e=>{
      if (!I.masuk) return;
      const k = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k";
      const garis = e.key === "/" && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.isContentEditable;
      if (k || garis){ e.preventDefault(); e.stopPropagation(); buka(); }
    }, true);
  }
  function buka(dariKotak){
    if (!I.masuk) return;
    if (!I.buka){
      I.buka = true; el.classList.add("buka"); document.body.classList.add("cr-buka"); panel.hidden = false; tirai.hidden = false; inp.setAttribute("aria-expanded", "true");
      closeDrawer(); document.body.classList.remove("menu-buka");
      panenLayar(); cari(); isiIndeks(); status();
    }
    if (!dariKotak){ inp.focus(); inp.select(); }
  }
  function tutup(){
    if (!I.buka) return;
    I.buka = false; el.classList.remove("buka"); document.body.classList.remove("cr-buka"); panel.hidden = true; tirai.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.blur();
  }
  function status(){
    if (!kaki) return;
    const selesai = I.siap.has("jawab");
    if (I.galat){ kaki.hidden = false; kaki.innerHTML = `<span>⚠️ Sebagian belum bisa dicari (${esc(I.galat)})</span>`; }
    else if (selesai){ kaki.hidden = true; }
    else { kaki.hidden = false; kaki.innerHTML = `<span>Menyiapkan ${esc(I.tahap || "bahan pencarian")}… hasil terus bertambah</span><b>${I.maju}%</b><i style="width:${I.maju}%"></i>`; }
  }
  function cari(diam){
    if (!I.buka) return;
    const q = norm(inp.value), lama = I.aktif, kunci = diam && I.item[lama] ? I.item[lama].kunci : null, gulir = daftar.scrollTop;
    I.q = q; I.kata = pecah(q);
    el.querySelector(".cr-hapus").hidden = !inp.value;
    I.hasil = I.kata.length ? cocokkan(I.kata) : {};
    gambar(diam);
    if (diam){ daftar.scrollTop = gulir; const i = I.item.findIndex(x=>x.kunci === kunci); if (i >= 0) pilih(i, true); }
  }
  function pilih(i, diam){
    const semua = daftar.querySelectorAll("[data-i]");
    semua.forEach(e=>{ const on = +e.dataset.i === i; e.classList.toggle("on", on); e.setAttribute("aria-selected", on); });
    I.aktif = i;
    const t = daftar.querySelector(`[data-i="${i}"]`);
    if (t){ inp.setAttribute("aria-activedescendant", t.id); if (!diam) t.scrollIntoView({ block:"nearest" }); }
  }
  function barisHasil(d, i){
    const G = GRUP[d.g], kata = I.kata;
    const diBadan = !kata.every(w=>d.jl.includes(w) || d.sl.includes(w));
    const sumber = d.g === "tanya" ? d.jwb : d.x;
    const c = diBadan && sumber ? cuplik(sumber, kata.filter(w=>!d.jl.includes(w)), 160) : "";
    const tambah = d.g === "rek" ? "📖 Penjelasan" : d.g === "tx" && !d.a.lalu ? "Rincian" : "";
    return `<div class="cr-it" id="cr-${i}" role="option" data-i="${i}" style="--g:${G.warna};--t:${Math.min(i,12)*22}ms">
      <span class="cr-ik" aria-hidden="true">${d.ikon || G.ikon}</span>
      <span class="cr-teks"><b>${sorot(d.j, kata)}</b><small>${sorot(d.s, kata)}</small>${c ? `<em>${d.g === "tanya" ? "Jawaban: " : ""}${sorot(c, kata)}</em>` : ""}</span>
      <span class="cr-kanan">${d.ws ? `<i class="cr-ws ${d.ws}">${WSN[d.ws]}</i>` : ""}${tambah ? `<button type="button" class="cr-lagi" tabindex="-1">${tambah}</button>` : ""}</span></div>`;
  }
  function gambar(diam){
    I.item = []; I.aktif = 0; let h = "";
    daftar.classList.toggle("diam", !!diam);
    const item = (kunci, jalan, lagi) => { I.item.push({ kunci, jalan, lagi }); return I.item.length - 1; };
    const chip = (d) => { const i = item("s|" + d, ()=>{ inp.value = d; I.saring = ""; cari(); inp.focus(); }); return `<button type="button" class="cr-saran" data-i="${i}" id="cr-${i}" role="option">${esc(d)}</button>`; };
    if (!I.kata.length){
      chips.innerHTML = "";
      const lalu = riwayat();
      h = `<div class="cr-awal"><div class="cr-halo"><span>✨</span><div><b>Cari apa saja di aplikasi</b><small>Menu, rekening, transaksi BKU, peringatan, catatan, penjelasan angka, dan jawaban Tanya Analis.</small></div></div>
        ${lalu.length ? `<h5>Terakhir dicari</h5><div class="cr-saranbaris">${lalu.map(chip).join("")}</div>` : ""}
        <h5>Coba ketik</h5><div class="cr-saranbaris">${SARAN.map(chip).join("")}</div></div>`;
    } else {
      const ada = Object.keys(GRUP).filter(g=>I.hasil[g]), total = ada.reduce((a,g)=>a+I.hasil[g].length,0);
      if (I.saring && !I.hasil[I.saring]) I.saring = "";
      chips.innerHTML = total ? [["", "Semua", total]].concat(ada.map(g=>[g, GRUP[g].ikon + " " + GRUP[g].pendek, I.hasil[g].length])).map(([g,n,j])=>
        `<button type="button" role="tab" data-g="${g}" class="${I.saring === g ? "on" : ""}" aria-selected="${I.saring === g}">${n} <b>${j.toLocaleString("id-ID")}</b></button>`).join("") : "";
      for (const g of ada){
        if (I.saring && I.saring !== g) continue;
        const xs = I.hasil[g], n = I.saring ? I.batas : GRUP[g].maks;
        h += `<h5 style="--g:${GRUP[g].warna}"><span>${GRUP[g].nama}</span><small>${xs.length.toLocaleString("id-ID")}</small></h5>`;
        for (const { d } of xs.slice(0, n)){
          const i = item(`${g}|${d.ws}|${d.p}|${d.j}|${d.s}`, ()=>tuju(d), d.g === "rek" || d.g === "tx" ? ()=>tuju(d, true) : null);
          h += barisHasil(d, i);
        }
        if (xs.length > n){
          if (!I.saring){ const i = item("semua|" + g, ()=>{ I.saring = g; I.batas = LANGKAH; gambar(); daftar.scrollTop = 0; }); h += `<div class="cr-semua" data-i="${i}" id="cr-${i}" role="option">Tampilkan semua ${xs.length.toLocaleString("id-ID")} hasil ${GRUP[g].pendek} →</div>`; }
          else {
            const i = item("lagi|" + g, ()=>{ const y = daftar.scrollTop, k = I.aktif; I.batas += LANGKAH; gambar(true); daftar.scrollTop = y; pilih(k, true); });
            h += `<div class="cr-semua" data-i="${i}" id="cr-${i}" role="option">Tampilkan ${Math.min(LANGKAH, xs.length - n)} lagi (${n.toLocaleString("id-ID")} dari ${xs.length.toLocaleString("id-ID")}) ↓</div>`;
          }
        }
      }
      if (!total){
        const usul = usulEjaan(I.kata);
        h = `<div class="cr-kosong"><span>🔭</span><b>Belum ketemu “${esc(inp.value.trim())}”</b>
          <small>${I.siap.has("jawab") ? "Coba kata yang lebih pendek, nama rekening, atau kode rekening." : "Bahan pencarian masih disiapkan. Hasil bisa muncul sebentar lagi."}</small>
          ${usul ? `<div class="cr-saranbaris"><em>Mungkin maksud Anda:</em>${chip(usul)}</div>` : `<div class="cr-saranbaris">${SARAN.slice(0,5).map(chip).join("")}</div>`}</div>`;
      }
    }
    daftar.innerHTML = h;
    if (I.item.length) pilih(0, true); else inp.removeAttribute("aria-activedescendant");
  }

  /* ---------- menuju hasil ---------- */
  const jeda = ms => new Promise(r=>setTimeout(r, ms));
  async function tunggu(cek, ms){ const t = Date.now() + (ms || 20000); for (;;){ const x = cek(); if (x) return x; if (Date.now() > t) return null; await jeda(120); } }
  async function keRuang(ws){
    if (!ws) return;
    if (ws === "gabungan"){ if (!S.gab) await gantiRuang("gabungan"); }
    else if (S.gab || S.ws !== ws) await gantiRuang(ws);
  }
  const ratakan = s => String(s||"").toLowerCase().replace(/\s+/g,"");
  function cariElemen(akar, teks, kata){
    if (!akar) return null;
    const t = ratakan(teks).slice(0, 80);
    const calon = [...akar.querySelectorAll("tr,li,h1,h2,h3,h4,summary,.kpi,.chk,p,.mjl,.brs,figcaption,.card,.tnA,div,span")].filter(e=>!e.closest("[hidden], .akses-tutup, svg"));
    const terkecil = xs => xs.reduce((m,e)=>!m || e.textContent.length < m.textContent.length ? e : m, null);
    let hit = t ? calon.filter(e=>ratakan(e.textContent).includes(t)) : [];
    if (!hit.length && kata.length) hit = calon.filter(e=>{ const x = e.textContent.toLowerCase(); return kata.every(w=>x.includes(w)); });
    let e = terkecil(hit);
    return e ? e.closest("tr, li, .kpi, .chk") || e : null;
  }
  function kilaukan(e, kata){
    document.querySelectorAll(".cr-kilat").forEach(x=>x.classList.remove("cr-kilat"));
    for (let d = e.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
    e.classList.add("cr-kilat");
    const tanda = [];
    if (kata.length){
      const re = new RegExp("(" + kata.map(reAman).join("|") + ")", "i"), w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), simpul = [];
      while (w.nextNode()) if (re.test(w.currentNode.nodeValue) && !w.currentNode.parentElement.closest("svg,select,option,textarea")) simpul.push(w.currentNode);
      for (let n of simpul.slice(0, 30)){
        const m = re.exec(n.nodeValue); if (!m) continue;
        const kena = n.splitText(m.index); kena.splitText(m[0].length);
        const x = document.createElement("mark"); x.className = "cr-m"; kena.replaceWith(x); x.appendChild(kena); tanda.push(x);
      }
    }
    e.scrollIntoView({ block:"center", behavior:"smooth" });
    setTimeout(()=>{ e.classList.remove("cr-kilat"); tanda.forEach(x=>{ const p = x.parentNode; if (p){ x.replaceWith(...x.childNodes); p.normalize(); } }); }, 7000);
  }
  async function sorotDi(ambilAkar, teks, kata, ms){
    const e = await tunggu(()=>cariElemen(ambilAkar(), teks, []), ms || 15000) || cariElemen(ambilAkar(), "", kata);
    if (e){ await jeda(60); kilaukan(e.isConnected ? e : cariElemen(ambilAkar(), teks, kata) || e, kata); }
    return !!e;
  }
  async function bukaHalaman(p, t){
    if (p === "tahunlalu" && typeof TL !== "undefined" && t) TL.tab = t;
    go(p);
    if (p === "tahunlalu" && typeof TL !== "undefined" && t && TL.tab !== t){ TL.tab = t; renderTahunLalu(); }
  }
  let noTuju = 0;
  async function tuju(d, rinci){
    const kata = I.kata.slice(), no = ++noTuju;
    ingat(inp.value); tutup(); closeDrawer();
    try {
      await keRuang(d.ws || (bolehRuang(ruangKini()) && boleh(ruangKini(), d.p) ? "" : Object.keys(WSN).find(w=>bolehRuang(w) && boleh(w, d.p))));
      if (no !== noTuju) return;
      const hal = () => document.getElementById(S.page);
      const a = d.a || {};
      if (d.g === "menu"){
        if (d.dw && window.MJ) MJ.tab = "skenario";
        await bukaHalaman(d.p, d.t);
        if (d.dw){ const b = await tunggu(()=>document.querySelector("#mj_proyeksi .dwtab button:nth-child(2)")); if (b){ b.click(); kilaukan(b, []); } return; }
        const n = document.querySelector(`#nav a[data-page="${d.p}"]${d.t && d.t !== "prediksi" ? `[data-tab="${d.t}"]` : ""}`);
        if (n){ n.scrollIntoView({ block:"nearest" }); n.classList.add("cr-kilat"); setTimeout(()=>n.classList.remove("cr-kilat"), 4000); }
        const h = await tunggu(()=>hal()?.querySelector("h2, h3"), 8000); if (h) { h.classList.add("cr-kilat"); setTimeout(()=>h.classList.remove("cr-kilat"), 4000); }
      } else if (d.g === "rek"){
        const kode = a.rek || a.induk;
        S.rekQ = ""; S.rekGrup = ""; S.rekStatus = ""; S.sel = null; S.ppkom = null; S.tkInduk = null;
        S.tingkat = a.induk ? Tingkat.tingkatKode(kode) : TKMAX();
        updTingkatBar(); renderAll(); await bukaHalaman("rekening");
        const tr = await tunggu(()=>[...document.querySelectorAll("#rekening tbody tr")].find(r=>r.cells[0]?.textContent.replace("⤵","").trim() === kode), 8000);
        if (tr) kilaukan(tr, kata); else toast("Rekening tidak ada di periode yang sedang dipilih.", 5000);
        if (rinci) bukaKode(kode);
      } else if (d.g === "tx" && a.lalu){
        // transaksi tahun lalu tidak ada di menu Transaksi BKU: buka Banding Tahun dan tampilkan rinciannya
        if (boleh(d.ws, "tahunlalu", "ringkas")) await bukaHalaman("tahunlalu", "ringkas");
        openDrawer(`<div class="t1">Transaksi BKU ${esc(a.tgl.slice(0,4))} (tahun lalu)</div><div class="t2">${WSN[d.ws]} · data Banding Tahun</div>`,
          `<div class="kv"><div>Tanggal</div><div>${tglID(a.tgl)}</div><div>No bukti</div><div>${esc(a.bukti || "-")}</div><div>Rekening</div><div>${esc(a.kode)} ${esc(a.nama)}</div><div>Uraian</div><div>${sorot(a.uraian, kata)}</div><div>Nilai</div><div><b>${rp(a.nilai)}</b></div></div>
           <p class="note">Kode rekening sudah dikonversi ke kode tahun berjalan. Menu Transaksi BKU hanya memuat tahun berjalan.</p>`);
      } else if (d.g === "tx"){
        S.txQ = a.bukti || String(a.tx); S.txJenis = ""; S.txBulan = ""; S.txKode = ""; S.txMin = ""; S.txLimit = 300; S.sel = null; S.ppkom = null; S.tkInduk = null; S.tingkat = TKMAX();
        updTingkatBar(); await bukaHalaman("transaksi"); renderTransaksi();
        const tr = await tunggu(()=>[...document.querySelectorAll("#transaksi tbody tr")].find(r=>r.cells[0]?.textContent.trim() === String(a.tx)), 8000);
        if (tr) kilaukan(tr, kata);
        if (rinci){ const t = S.tx.find(x=>String(x.no) === String(a.tx) && x.bukti === a.bukti); if (t) txDrawer(t.idx); }
      } else if (d.g === "tanya"){
        await bukaHalaman("tanya");
        if (!await tunggu(()=>S.page === "tanya" && TN.R && document.getElementById("tnJawab"), 60000)) return;
        if (no !== noTuju) return;
        TN.urut = [a.id]; await tnBuka(a.id);
        const diJudul = kata.every(w=>d.jl.includes(w));
        await sorotDi(()=>document.querySelector("#tnJawab article"), diJudul ? d.j : "", kata);
      } else if (a.rinci){
        if (d.t && window.MJ) MJ.tab = d.t;
        await bukaHalaman(d.p);
        await tunggu(()=>hal()?.querySelector("[data-rinci]"), 30000);
        if (no !== noTuju || !window.mjRinci) return;
        await mjRinci(a.rinci);
        await sorotDi(()=>document.getElementById("dBody"), "", kata, 100);
      } else if (a.metode){
        await bukaHalaman("mj_metode");
        const tr = await tunggu(()=>hal()?.querySelector(`tr[data-metode="${a.metode}"]`), 20000);
        if (tr){ kilaukan(tr, []); tr.click(); await sorotDi(()=>document.getElementById("dBody"), "", kata, 100); }
        else openDrawer(`<div class="t1">${esc(d.j)}</div><div class="t2">Proyeksi 10 Metode</div>`,
          `<p>${sorot(d.x, kata)}</p><p class="note">Tabel metode baru muncul bila data rekening yang dipilih cukup (minimal 15 bulan), jadi penjelasannya ditampilkan di sini.</p>`);
      } else {
        if (d.t && d.p !== "tahunlalu" && window.MJ) MJ.tab = d.t;
        await bukaHalaman(d.p, d.p === "tahunlalu" ? d.t : "");
        if (d.p.startsWith("g_") && d.p !== "g_pimpinan") await jeda(600);
        const teks = d.g === "data" && d.k && d.j.startsWith(d.k + ": ") ? d.k : d.j;
        if (!await sorotDi(hal, teks, kata)) toast("Halaman sudah dibuka. Bagian yang cocok tidak tampil dengan saringan saat ini.", 6000);
      }
    } catch (e){ toast("Tidak bisa membuka hasil itu: " + e.message, 7000); console.error(e); }
  }

  /* ---------- sambungan ---------- */
  document.addEventListener("DOMContentLoaded", bangun);
  document.addEventListener("monev:masuk", e=>{
    const d = e.detail || {};
    I.masuk = true; I.peran = d.user === window.MONEV_CFG.admin ? "admin" : "pembaca";
    kosongkan(); el.classList.add("siap"); setTimeout(()=>el.classList.add("kenal"), 900); setTimeout(()=>el.classList.remove("kenal"), 7000);
  });
  window.addEventListener("monev:data", ()=>kosongkan());
  window.CARI = { buka, tutup };
})();
