/* Monev P3A v2.5.0 — menu unduh PDF / DOCX / XLSX di setiap menu & submenu ruang kerja Belanja.
   PDF dan DOCX: isi halaman yang sedang tampil dibaca dari layar (judul, kartu, tabel, grafik) lalu ditulis core/unduh_dok.py.
   XLSX: hanya opsi layar yang dikirim; core/unduh_xlsx.py menyusun Belanja BLUD + sheet per PPKOM/PPTK + sheet menu ini,
   sebagai rumus hidup (LET/LAMBDA/VSTACK/HSTACK) atau angka jadi. */
"use strict";
const UNDUH_NAMA = { beranda:"Beranda", dashboard:"Ringkasan", rekening:"Per Rekening", bulanan:"Pola per Bulan", banding:"Analisis", transaksi:"Transaksi BKU", hutang:"Kebutuhan & Hutang",
  tl_ringkas:"Banding Ringkasan", tl_rek:"Banding Per Rekening", tl_bulan:"Banding Pola per Bulan", tl_analisis:"Banding Analisis", tl_prediksi:"Banding Prediksi", tl_hutang:"Banding Kewajiban & Hutang",
  databku:"Impor BKU", master:"Master Rekening", tl_peta:"Konversi Kode", pajak:"Pajak & Iuran", tl_anomali:"Anomali", integritas:"Uji Integritas", panduan:"Cara Hitung" };
const uRuang = ()=>isPend() ? "Pendapatan" : "Belanja";

function unduhMenu(){   // kunci menu untuk unduhan; null bila halaman ini tidak punya unduhan
  if (S.gab) return G.data && /^g_/.test(S.page) && S.page !== "g_pimpinan" && gabSiap() ? S.page : null;
  if (!S.model) return null;
  const k = S.page === "tahunlalu" ? "tl_" + TL.tab : S.page;
  if (k === "tl_cek") return "integritas";
  return UNDUH_NAMA[k] ? k : null;
}
Object.assign(UNDUH_NAMA, { setor:"Penyetoran STS", g_ringkasan:"Ringkasan Eksekutif", g_selisih:"Pendapatan vs Belanja", g_analisis:"Analisis Gabungan" });
function unduhHal(){ return S.page === "tahunlalu" ? "tahunlalu" : S.page; }

/* ---------------- opsi layar */
function unduhOpsi(){
  const k = unduhMenu(), m = S.model.meta, TB = TB_BELANJA.has(k) || k === "beranda", TLT = k.startsWith("tl_");
  const o = { menu:k, nama_sheet:UNDUH_NAMA[k], judul:`${UNDUH_NAMA[k]} — ${uRuang()} ${m.tahun}`, acuan:S.acuan, toleransi:S.tol, tingkat:6, dari:1, sampai:12 };
  const f = [];
  if (TB){
    const [a,b] = range(); o.dari = a; o.sampai = b; o.tingkat = S.tingkat;
    if (isTgl()){ o.tgl_dari = S.tglA; o.tgl_sampai = S.tglB; }
    let sel = (selAda() || S.tkInduk) ? S.model.rekening.filter(r=>inSel(r.kode)).map(r=>r.kode) : null;
    if (filtTxt()) f.push(filtTxt()); if (S.tkInduk) f.push("di bawah " + S.tkInduk);
    if (k === "rekening" && (S.rekQ || S.rekStatus || S.rekGrup)){
      const ks = rekFiltered().map(r=>r.kode);
      sel = S.model.rekening.filter(r=>inSel(r.kode) && ks.some(x=>Tingkat.diBawah(r.kode, x))).map(r=>r.kode);
      f.push(...[S.rekGrup && `kelompok ${S.rekGrup}`, S.rekStatus && `status ${S.rekStatus}`, S.rekQ && `cari "${S.rekQ}"`].filter(Boolean));
    }
    o.dipilih = sel;
    if (k === "banding") o.jumlah = (S.sel || S.tkInduk) ? 0 : S.bandN;
    if (k === "transaksi"){
      const p2 = x=>String(x).padStart(2,"0"), akhir = b=>new Date(m.tahun, b, 0).getDate();
      const per = S.txBulan === "periode" ? (isTgl() ? [S.tglA, S.tglB] : [`${m.tahun}-${p2(a)}-01`, `${m.tahun}-${p2(b)}-${akhir(b)}`])
        : S.txBulan ? [`${m.tahun}-${p2(S.txBulan)}-01`, `${m.tahun}-${p2(S.txBulan)}-${akhir(+S.txBulan)}`] : [null, null];
      o.tx = { dari:per[0], sampai:per[1], cari:S.txQ, jenis:S.txJenis, kode:S.txKode, min:+S.txMin || 0 };
    }
    if (k === "hutang"){
      o.dari = 1; o.sampai = 12; delete o.tgl_dari; delete o.tgl_sampai; o.dipilih = null;
      if (H.hasil){ o.kodes_hutang = H.hasil.rekening.map(r=>r.kode); o.bayar = bayarAktif(); }
    }
    o.periode = k === "hutang" ? `Data BKU s.d. ${tglID(m.tgl_akhir)}` : `Periode ${periodeTxt()} ${m.tahun}`;
  } else if (TLT){
    o.tingkat = TL.tingkat; o.gabung = !!TL.gabung; o.dipilih = TL.sel ? [...TL.sel] : null; o.th = TL.th; o.tgl_banding = TL.tgl || null;
    if (TL.tgl){ o.tgl_dari = `${m.tahun}-01-01`; o.tgl_sampai = TL.tgl; }
    if (TL.sel) f.push(`${TL.sel.size} rekening terpilih`);
    if (k === "tl_analisis") o.jumlah = TL.N || 0;
    if (k === "tl_prediksi") o.horizon = PRD.H;
    o.periode = `s.d. ${tglID(TL.tgl || m.tgl_akhir)}, dibanding tanggal yang sama tahun lalu`;
  } else {
    if (k === "panduan") o.teks = $("#panduan").innerText.split(/\n+/).map(x=>x.trim()).filter(Boolean);
    o.periode = `Data BKU ${tglID(m.tgl_awal)} s.d. ${tglID(m.tgl_akhir)}`;
  }
  o.filter = f.join(" · ");
  return o;
}
function unduhNama(ext, akhiran){
  const k = unduhMenu(), per = TB_BELANJA.has(k) || k === "beranda" ? periodeTxt() : "sd_" + ((k.startsWith("tl_") && TL.tgl) || S.model.meta.tgl_akhir);
  return `${uRuang()}_${UNDUH_NAMA[k]}_${S.model.meta.tahun}_${per}${akhiran||""}`.replace(/[^\w-]+/g,"_") + "." + ext;
}

/* ---------------- membaca isi halaman menjadi blok (PDF/DOCX) */
const U_LEWAT = "button,select,input,textarea,script,style,.btn,.seg,.tabseg,.pop,.filters,.tip,[data-tanpa-unduh]";
const U_BLOK = "h1,h2,h3,h4,table,svg,p,ul,ol,li,.card,.alert,.note,.kv,.grid,.vgrid,details,div";
function uTampak(e){ const c = getComputedStyle(e); return c.display !== "none" && c.visibility !== "hidden" && !e.hidden; }
const uHitung = e=>{ const v = +e.dataset.count, k = e.dataset.kind || "rp"; return k === "pct" ? pct(v) : k === "n" ? String(Math.round(v)) : rp(Math.round(v)); };
//  ^ angka beranimasi hitung-naik (viz.js countUp): ambil nilai akhirnya, bukan angka yang sedang bergerak
function uTeks(e){   // teks tampil tanpa tombol, isian, dan grafik kecil
  let s = "";
  const jalan = n=>{
    if (n.nodeType === 3){ s += n.nodeValue.replace(/\s+/g," "); return; }
    if (n.nodeType !== 1 || n.tagName === "svg" || n.tagName === "SVG") return;
    if (n.dataset && n.dataset.count !== undefined){ s += uHitung(n); return; }
    if (n.tagName === "BR"){ s += "\n"; return; }
    if (n.tagName === "INPUT"){ if (!["checkbox","radio","button","file","search"].includes(n.type)) s += n.value; return; }
    if (n.tagName === "SELECT"){ s += n.selectedOptions[0] ? n.selectedOptions[0].textContent.trim() : ""; return; }
    if (n.matches("button,script,style,textarea,.btn") || (n.matches("a[onclick]") && /→\s*$|^Lihat|^Semua pem/.test(n.textContent.trim())) || !uTampak(n)) return;
    const c = getComputedStyle(n), blok = !/^inline/.test(c.display) && c.display !== "contents";
    if (blok && s && !/\n$/.test(s)) s += "\n"; else if (n.matches(".pill,.chip,small,.rchip") && s && !/\s$/.test(s)) s += " ";
    n.childNodes.forEach(jalan);
    if (blok && s && !/\n$/.test(s)) s += "\n";
  };
  if (e.dataset && e.dataset.count !== undefined) return uHitung(e);
  if (e.nodeType === 3) return e.nodeValue.replace(/\s+/g," ").trim();
  e.childNodes.forEach(jalan);
  return s.split("\n").map(x=>x.trim()).filter(Boolean).join("\n");
}
function uTabel(t){
  const brs = L=>[...L].filter(r=>r.style.display !== "none" && !r.hidden).map(r=>[...r.cells].map(c=>c.colSpan > 1 ? [uTeks(c), c.colSpan] : uTeks(c)));
  const kepala = t.tHead ? brs(t.tHead.rows) : [], kaki = t.tFoot ? brs(t.tFoot.rows) : [];
  const isi = brs([...t.tBodies].flatMap(b=>[...b.rows]));
  const r0 = [...(t.tHead ? t.tHead.rows : [])].pop() || t.rows[0], kanan = [];
  if (r0) for (const c of r0.cells) for (let i=0; i<c.colSpan; i++) kanan.push(c.classList.contains("n") ? 1 : 0);
  const r1 = t.tBodies[0] && t.tBodies[0].rows[0];
  if (r1 && [...r1.cells].every(c=>c.colSpan === 1)) [...r1.cells].forEach((c,i)=>{ if (c.classList.contains("n")) kanan[i] = 1; });
  // kolom yang isinya cuma grafik mini / tombol (kosong semua) dibuang
  const lurus = [...kepala, ...isi, ...kaki].every(r=>r.every(c=>typeof c === "string")) && isi.length;
  if (lurus){
    const n = Math.max(...isi.map(r=>r.length)), buang = new Set();
    for (let j=0; j<n; j++) if (isi.every(r=>!r[j]) && kaki.every(r=>!r[j])) buang.add(j);
    if (buang.size && buang.size < n){ const f = r=>r.filter((_,j)=>!buang.has(j)); return { t:"tabel", kepala:kepala.map(f), isi:isi.map(f), kaki:kaki.map(f), kanan:f(kanan) }; }
  }
  return { t:"tabel", kepala, isi, kaki, kanan };
}
const U_GAYA = ["fill","stroke","stroke-width","stroke-dasharray","stroke-linecap","stroke-linejoin","opacity","fill-opacity","stroke-opacity","font-size","font-weight","font-family","text-anchor","dominant-baseline","transform","transform-origin","transform-box"];
async function uGambar(svg){
  const k = svg.getBoundingClientRect(), vb = svg.viewBox && svg.viewBox.baseVal;
  const w = vb && vb.width ? vb.width : k.width, h = vb && vb.height ? vb.height : k.height;
  if (!w || !h) return null;
  const c = svg.cloneNode(true), A = [svg, ...svg.querySelectorAll("*")], B = [c, ...c.querySelectorAll("*")];
  A.forEach((a,i)=>{ const g = getComputedStyle(a); let s = "";
    for (const p of U_GAYA){ if (p.startsWith("transform") && a.getAttribute("transform")) continue; const v = g.getPropertyValue(p); if (v && v !== "none" || p === "fill" || p === "stroke") s += `${p}:${v};`; }
    if (a.classList.contains("draw")) s = s.replace(/stroke-dasharray:[^;]*;/,"");
    B[i].removeAttribute("class"); B[i].setAttribute("style", s + "animation:none"); });
  c.setAttribute("xmlns","http://www.w3.org/2000/svg"); c.setAttribute("width", w); c.setAttribute("height", h);
  const sk = Math.min(2.2, 2400 / w), im = new Image();
  const ok = await new Promise(r=>{ im.onload = ()=>r(true); im.onerror = ()=>r(false); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c)); });
  if (!ok) return null;
  const cv = document.createElement("canvas"); cv.width = Math.round(w*sk); cv.height = Math.round(h*sk);
  const x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0,0,cv.width,cv.height); x.drawImage(im,0,0,cv.width,cv.height);
  return { t:"gambar", png:cv.toDataURL("image/png"), w:Math.round(w), h:Math.round(h) };
}
const uBuangAjakan = s=>s.replace(/\s*[·—-]?\s*\bklik (untuk|baris|batang|bulan)[^.\n·]*/gi,"").replace(/^\s*[.·]\s*|\s*·\s*$/g,"").trim();   // ajakan klik tidak berguna di kertas
async function uBaca(akar){
  const B = [];
  const kpi = x=>{ const l = B[B.length-1]; if (l && l.t === "kpi") l.x.push(x); else B.push({ t:"kpi", x:[x] }); };
  const teks = (s,g)=>{ s = uBuangAjakan(s); if (s) B.push({ t:"p", s, g:g||"" }); };
  async function jalan(e){
    if (e.nodeType === 3){ teks(e.nodeValue.replace(/\s+/g," ").trim()); return; }
    if (e.nodeType !== 1 || e.matches(U_LEWAT) || !uTampak(e)) return;
    const T = e.tagName;
    if (/^H[1-4]$/.test(T)){ B.push({ t:"h", lv:+T[1], s:uBuangAjakan(uTeks(e).replace(/\n/g," · ")) }); return; }
    if (T === "TABLE"){ B.push(uTabel(e)); return; }
    if (T === "svg"){ if (!e.classList.contains("spark")){ const g = await uGambar(e); if (g) B.push(g); } return; }
    const l = e.querySelector(":scope > .l"), v = e.querySelector(":scope > .v");
    if (l && v){ const s = e.querySelector(":scope > .s"); kpi([uTeks(l), uTeks(v), s ? uBuangAjakan(uTeks(s)) : ""]); return; }
    if (e.matches(".kv")){ const a = [...e.children].map(uTeks), r = []; for (let i=0; i+1<a.length; i+=2) r.push([a[i], a[i+1]]); if (r.length) B.push({ t:"tabel", kepala:[], isi:r, kaki:[], kanan:[0,0] }); return; }
    if (e.matches(".alert,.flag")){ if (!e.querySelector("table,svg")){ teks(uTeks(e), e.classList.contains("fail") ? "fail" : "warn"); return; } }
    if (e.matches(".selinfo,.legend,.chk,li,p,summary,.formula,.step") && !e.querySelector("table,svg:not(.spark)")){ const s = uTeks(e); teks((T === "LI" ? "• " : "") + (e.matches(".chk,.selinfo,.step") ? s.replace(/\n/g," — ") : e.matches(".legend") ? s.replace(/\n/g,"  |  ") : s)); return; }
    if (!e.querySelector("table,svg:not(.spark),h1,h2,h3,h4,p,li,.alert,.chk,.l,.kv,.note")){     // kartu kecil / baris berlabel: jadikan satu baris
      const x = uTeks(e).split("\n"), j = x.join(" · ");
      if (e.querySelector("select,button,input") && j.length <= 40) return;      // hanya label untuk tombol/pilihan
      if (j.length <= 260 || e.matches(".card") || !e.children.length){ teks(j); return; }
    }
    if (!e.querySelector(U_BLOK)){ teks(uTeks(e)); return; }
    let inline = "";     // potongan teks sebaris di antara blok digabung menjadi satu paragraf
    for (const n of e.childNodes){
      const sebaris = n.nodeType === 3 || (n.nodeType === 1 && /^inline/.test(getComputedStyle(n).display) && !n.matches("svg,table") && !n.querySelector("svg,table") && !n.matches(U_LEWAT));
      if (sebaris){ inline += n.nodeType === 3 ? n.nodeValue.replace(/\s+/g," ") : (/\s$/.test(inline) || !inline ? "" : " ") + uTeks(n); continue; }
      if (n.nodeType === 1 && inline.trim()){ teks(inline.trim()); inline = ""; }
      await jalan(n);
    }
    teks(inline.trim());
  }
  await jalan(akar);
  return B;
}
async function unduhBlok(){
  // tampilkan isi lengkap dulu (semua baris transaksi, semua rincian terbuka), baca, lalu kembalikan
  const lim = S.txLimit, hal = $("#"+unduhHal());
  let isi = hal;
  try{
    if (S.page === "transaksi"){ S.txLimit = Infinity; renderTransaksi(); }
    if (S.page === "tahunlalu") isi = $("#tlIsi");
    const det = [...isi.querySelectorAll("details:not([open])")]; det.forEach(d=>d.open = true);
    document.getAnimations().forEach(a=>{ try{ if (isi.contains(a.effect && a.effect.target)) a.finish(); }catch(e){} });
    const b = await uBaca(isi);
    det.forEach(d=>d.open = false);
    const buka = S.page === "banding" ? window.analisisSet : (S.page === "tahunlalu" && TL.tab === "analisis") ? (TL.th === "tren" ? window.analisisTL3 : window.analisisTL) : null;
    if (buka){      // Analisis Grafik: grafiknya ada di laci "Tampilkan analisis grafik"; ikut dimuat
      buka(); await new Promise(r=>setTimeout(r, 60));
      const l = $("#dBody");
      if ($("#drawer").classList.contains("show")){
        l.querySelectorAll("*").forEach(e=>e.getAnimations().forEach(a=>{ try{ a.finish(); }catch(x){} }));
        b.push({ t:"h", lv:2, s:"Analisis grafik" }, ...await uBaca(l)); closeDrawer();
      }
    }
    return b;
  } finally { if (S.page === "transaksi"){ S.txLimit = lim; renderTransaksi(); } }
}

/* ---------------- perintah unduh */
/* Gabungan: kotak analisis kartu kategori = kotak yang sama dengan bila kartunya diklik (mesin Belanja/Pendapatan). */
async function gabKotak(maju){
  const n = KTK.pilih === "0" ? 0 : KTK.pilih === "semua" ? 1e9 : +KTK.pilih || 1e9, kartu = ((EKS.data && EKS.data.kartu) || []).slice(0, n), B = [];
  if (!kartu.length) return B;
  const asal = S.ws, hal = S.page;
  try{
    for (const [i,c] of kartu.entries()){
      maju(i, kartu.length);
      if (!(await gabKeRuang(c.ws))) continue;
      S.mode = "sd"; S.bulan = G.b; S.dari = 1; S.tglCat = []; S.sel = null; S.ppkom = null; S.tkInduk = null; S.tingkat = TKMAX();
      S.acuanManual = false; S.acuan = acuanDefault();
      $("#selBulan").value = S.bulan; $("#selMode").value = "sd"; showDari(); $("#inpAcuan").value = S.acuan; updBtnRek(); updTingkatBar(); renderAll();
      if (!S.model.rekening.some(r=>r.kode===c.kode || r.kode.startsWith(c.kode+"."))) continue;
      const th = [[String(EKS.data.tahun), c.real, c.pagu, c.pct], ...c.lalu.map(x=>[String(x.tahun), x.real, x.pagu, x.pct])];
      B.push({ t:"h", lv:2, s:`${c.ws==="pendapatan"?"Pendapatan":"Belanja"} · ${c.nama} (${c.kode}) — perbandingan tahun s.d. ${BLN[EKS.data.k-1]}` },
        { t:"tabel", kepala:[["Tahun","Realisasi",c.ws==="pendapatan"?"Target":"Pagu","%"]], isi:th.map(x=>[x[0], rp(x[1]), rp(x[2]), pc1(x[3])]), kaki:[], kanan:[0,1,1,1] },
        ...await ktkDok([c.kode]));
    }
  } finally { if (asal) await gabKeRuang(asal); go(hal); }
  return B;
}
async function unduhGab(format, mode, maju){
  const k = S.page, o = { gabungan:true, menu:k, nama_sheet:UNDUH_NAMA[k], judul:`${UNDUH_NAMA[k]} — Gabungan ${G.data.belanja.tahun}`, k:G.b,
    periode:`Januari s.d. ${BLN[G.b-1]} ${G.data.belanja.tahun}`, filter:"" };
  if (!(EKS.k===G.b && EKS.data)) await muatEks(G.b);
  if (k === "g_ringkasan"){ EKS.saring = "semua"; EKS.semua = true; eksTulis(); }
  document.getAnimations().forEach(a=>{ try{ a.finish(); }catch(e){} });
  const layar = await uBaca($("#"+k));
  if (k === "g_ringkasan"){ EKS.semua = false; eksTulis(); }
  const blok = [...layar, ...await gabKotak(maju)];
  const tb = k === "g_selisih" ? "_" + ({selisih:"Selisih", mandiri:"Kemandirian", proyeksi:"Proyeksi"}[G.tab] || G.tab) : "";
  if (tb){ o.judul = `${UNDUH_NAMA[k]} (${tb.slice(1)}) — Gabungan ${G.data.belanja.tahun}`; o.nama_sheet = tb.slice(1); }
  o.nama_file = `Gabungan_${UNDUH_NAMA[k]}${tb}_${G.data.belanja.tahun}_sd_${BLN[G.b-1]}${format==="xlsx" ? (mode==="rumus"?"_rumus":"_angka") : ""}`.replace(/[^\w-]+/g,"_") + "." + format;
  if (format === "xlsx") o.mode = mode;
  return api("unduh", format, o, blok);
}
async function unduh(format, mode, satu){   // satu (v2.6.0): kode rekening bila yang diunduh hanya kotak Analisis Biaya + Cara Hitung rekening itu
  const k = unduhMenu(); $("#ddXlsx").hidden = true;
  const maju = (i, n)=>{ $("#loadingTxt").textContent = `Menyiapkan kotak Analisis Biaya & Cara Hitung ${i+1} dari ${n}…`; };
  if (!k){ toast("Buka salah satu menu yang berisi data dulu."); return; }
  loading(true, `Menyiapkan ${format.toUpperCase()} ${UNDUH_NAMA[k]}…`);
  await new Promise(r=>setTimeout(r, 30));     // beri kesempatan layar menampilkan tanda tunggu
  try{
    if (S.gab){
      const r = await unduhGab(format, mode, maju);
      if (r && r.ok) toast(`Tersimpan: ${r.path}` + (format === "xlsx" ? ` · ${r.sheet} sheet` : ""), 6000);
      else if (r && !r.batal) alertBox("Unduhan gagal", r.error);
      return;
    }
    const o = unduhOpsi(); let blok = null;
    if (o.dipilih && !o.dipilih.length){ alertBox("Tidak ada rekening", "Saringan saat ini tidak menyisakan satu rekening pun. Ubah saringan dulu."); return; }
    const kd = satu ? [satu] : ktkKodes(o, KTK.pilih), ak = satu ? "_Kotak_" + satu : "";
    if (format === "xlsx"){ o.mode = mode; o.nama_file = unduhNama("xlsx", ak + (mode === "rumus" ? "_rumus" : "_angka"));
      if (isPend() && !satu) blok = await unduhBlok();      // pendapatan: sheet "Tampilan ..." = isi layar
      if (kd.length){ o.kotak = ktkXlsx(kd); o.satu = !!satu; } }
    else { o.nama_file = unduhNama(format, ak); if (satu) o.judul = "Analisis Biaya & Cara Hitung"; blok = [...(satu ? [] : await unduhBlok()), ...await ktkDok(kd, maju)]; }
    const r = await api("unduh", format, o, blok);
    if (r && r.ok) toast(`Tersimpan: ${r.path}` + (format === "xlsx" ? ` · ${r.sheet} sheet` + (isPend() ? "" : `, ${r.ppkom} di antaranya per PPKOM/PPTK`) : ""), 6000);
    else if (r && !r.batal) alertBox("Unduhan gagal", r.error);
  } catch(e){ alertBox("Unduhan gagal", String(e && e.message || e)); }
  finally{ loading(false); }
}
function unduhUpd(){   // tombol mengikuti ruang kerja & menu yang terbuka
  const box = $("#unduhBox"); if (!box) return;
  const bel = !S.gab || /^g_/.test(S.page || ""), k = unduhMenu();
  $("#btnUXlsx").title = isPend() ? "Rekap Pendapatan + pola bulanan + penyetoran + menu ini; pilih rumus hidup atau angka jadi" : "Belanja BLUD + sheet per PPKOM/PPTK + menu ini; pilih rumus hidup atau angka jadi";
  const tn = S.page === "tanya";   // v2.7.0: Tanya Analis punya tombol unduh sendiri
  box.hidden = tn || !bel; $("#btnXls").hidden = $("#btnPdf").hidden = tn || bel;
  box.querySelectorAll(".btn").forEach(b=>{ b.disabled = !k; });
  $("#unduhApa").textContent = k ? `Unduh: ${UNDUH_NAMA[k]}` : "Unduh menu ini";
  $("#ddXlsx").hidden = true;
}
{ const _g = window.go; window.go = function(){ const r = _g.apply(this, arguments); unduhUpd(); return r; };
  const _k = window.kepalaUpd; window.kepalaUpd = function(){ const r = _k.apply(this, arguments); unduhUpd(); return r; };
  const _g2 = window.renderGab; window.renderGab = function(){ const r = _g2.apply(this, arguments); unduhUpd(); return r; };
  const _t = window.renderTahunLalu; window.renderTahunLalu = function(){ const r = _t.apply(this, arguments); unduhUpd(); return r; }; }
document.addEventListener("DOMContentLoaded", ()=>{
  $("#btnUPdf").onclick = ()=>unduh("pdf"); $("#btnUDocx").onclick = ()=>unduh("docx");
  document.body.appendChild($("#ddXlsx"));      // di luar banner, supaya tidak terpotong tepi banner
  $("#btnUXlsx").onclick = e=>{ e.stopPropagation(); const d = $("#ddXlsx"), k = e.currentTarget.getBoundingClientRect(); d.hidden = !d.hidden;
    d.style.top = (k.bottom + 6) + "px"; d.style.left = Math.max(8, Math.min(k.left, innerWidth - 346)) + "px"; };
  $("#content").addEventListener("scroll", ()=>{ $("#ddXlsx").hidden = true; });
  $("#ddXlsx").addEventListener("click", e=>{ const b = e.target.closest("[data-m]"); if (!b) return;
    if (b.dataset.m === "lama"){ $("#ddXlsx").hidden = true; ekspor(b.dataset.j); } else unduh("xlsx", b.dataset.m); });
  document.addEventListener("click", e=>{ if (!e.target.closest("#ddXlsx")) $("#ddXlsx").hidden = true; });
  document.addEventListener("keydown", e=>{ if (e.key === "Escape") $("#ddXlsx").hidden = true; });
  unduhUpd();
});
