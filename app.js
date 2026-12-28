/* Monev P3A — antarmuka. Semua uang dalam SEN (integer). */
"use strict";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const BLN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const BLS = BLN.map(b => b.slice(0,3));

const S = { ws:"belanja", model:null, tx:[], mode:"sd", bulan:12, dari:1, tglA:"", tglB:"", tglCat:[], tingkat:6, tkInduk:null, sel:null, ppkom:null, popQ:"", master:null, acuan:100, tol:20, acuanManual:false,
  rekSort:{k:"kode",d:1}, rekQ:"", rekGrup:"", rekStatus:"",
  txQ:"", txJenis:"BELANJA", txKode:"", txBulan:"periode", txMin:"", txLimit:300, txSort:{k:"no",d:1}, txFiltered:[] };

/* ---------------- v2.0.0: ruang kerja Belanja | Pendapatan (istilah & batas tingkat) */
const isPend = () => S.ws === "pendapatan";
const TKMAX = () => isPend() ? ((S.model && S.model.meta.tingkat_maks) || 5) : 6;
const CONTOH_P = {1:"4",2:"4.1",3:"4.1.02",4:"4.1.02.01",5:"4.1.02.01.001",6:"4.1.02.01.001.00005",7:"4.1.02.01.001.00005.001",8:"4.1.02.01.001.00005.001.03"};
const LBL = {belanja:{ls:"LS", gu:"UP/GU", pagu:"Pagu", sisa:"Sisa Pagu", serap:"Serapan", bel:"Belanja", bel2:"belanja", unit:"MONITORING & EVALUASI BELANJA"},
  pendapatan:{ls:"Penerimaan", gu:"Saldo awal", pagu:"Target", sisa:"Sisa Target", serap:"Capaian", bel:"Pendapatan", bel2:"pendapatan", unit:"MONITORING & EVALUASI PENDAPATAN"}};
const LT = k => LBL[S.ws][k];
const isReal = t => t.jenis==="LS" || t.jenis==="GU" || t.jenis==="TERIMA" || t.jenis==="SA";
const amtT = t => (t.jenis==="TERIMA" || t.jenis==="SA") ? t.terima : t.keluar;
const kodeTampil = t => t.kode_asli || t.kode;

/* ---------------- format */
function fmt(sen, dec){ // sen -> "1.234.567" (Rupiah)
  if (sen === null || sen === undefined) return "-";
  const neg = sen < 0; sen = Math.abs(sen);
  let s = Math.floor(sen/100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const c = sen % 100;
  if (c || dec) s += "," + String(c).padStart(2,"0");
  return (neg ? "-" : "") + s;
}
const rp = (sen) => "Rp " + fmt(sen);
function short(sen){ const v = sen/100, a=Math.abs(v);
  if (a>=1e12) return (v/1e12).toFixed(2).replace(".",",")+" T";
  if (a>=1e9) return (v/1e9).toFixed(2).replace(".",",")+" M";
  if (a>=1e6) return (v/1e6).toFixed(1).replace(".",",")+" jt";
  if (a>=1e3) return (v/1e3).toFixed(0)+" rb"; return v.toFixed(0); }
const pct = (x, d=2) => x===null||x===undefined||!isFinite(x) ? "-" : x.toFixed(d).replace(".",",")+"%";
function tglID(iso){ const [y,m,d] = iso.split("-"); return `${d}/${m}/${y}`; }

/* v2.2.0: akun terbatas monevp3a — peringatan/notifikasi mutu data hanya tampil di Data & Mutu → Uji Integritas */
function akunTamu(){ return document.body.classList.contains("akun-tamu"); }
document.addEventListener("monev:masuk", e=>document.body.classList.toggle("akun-tamu", !!(e.detail && (e.detail.tamu || e.detail.user==="monevp3a"))));
/* kotak "Peringatan mutu data" (dipakai Beranda untuk akun pemilik, dan di atas halaman Uji Integritas untuk semua akun) */
function kotakMutu(m){
  const nonok = m.checks.filter(c=>c.status!=="ok").sort((a,b)=>(a.status==="fail"?0:1)-(b.status==="fail"?0:1));
  const ikon = {fail:"⛔", warn:"⚠️"};
  return `<div class="card kmutu"><h3>Peringatan mutu data</h3>${nonok.length ? nonok.map(c=>`<div class="chk"><span class="pill p-${c.status}">${{warn:"CEK",fail:"GAGAL"}[c.status]}</span><div>${ikon[c.status]||""} ${esc(c.judul)}<br><small class="muted">${esc(String(c.detail||"").slice(0,200))}</small></div></div>`).join("")
      : `<div class="chk"><span class="pill p-ok">LULUS</span><div>Semua ${m.checks.length} pemeriksaan integritas lulus.</div></div>`}
    <div class="note">${m.checks.filter(c=>c.status==="ok").length} lulus · ${nonok.filter(c=>c.status==="warn").length} perlu dicek · ${nonok.filter(c=>c.status==="fail").length} gagal.</div></div>`;
}

/* ---------------- logika bersama (HARUS sama dgn core/export.py status_serapan) */
function statusSerapan(pagu, real, acuan, tol){
  if (!pagu) return "Tanpa pagu";
  if (real > pagu) return "Melebihi pagu";
  if (real === 0) return "Belum ada realisasi";
  const p = real / pagu * 100;
  if (p >= acuan) return "Sesuai/di atas acuan";
  if (p >= acuan - tol) return "Sedikit di bawah acuan";
  return "Rendah";
}
const STATUS_PILL = {"Melebihi pagu":"p-fail","Belum ada realisasi":"p-x","Rendah":"p-fail","Sedikit di bawah acuan":"p-warn","Sesuai/di atas acuan":"p-ok","Tanpa pagu":"p-fail"};
function range(){
  if (S.mode === "tanggal") return [+S.tglA.slice(5,7), +S.tglB.slice(5,7)];
  if (S.mode === "sd") return [1, S.bulan];
  if (S.mode === "bulan") return [S.bulan, S.bulan];
  return [Math.min(S.dari, S.bulan), Math.max(S.dari, S.bulan)];
}
function acuanDefault(){ if (isTgl()) return Tingkat.acuanTanggal(S.tglA, S.tglB); const [a,b] = range(); return +((b-a+1)/12*100).toFixed(2); }
/* ---------------- v1.5.0: mode Tanggal & tingkat rekening */
const isTgl = () => S.mode === "tanggal";
const tglOpt = () => isTgl() ? {a:S.tglA, b:S.tglB} : null;
function inPer(t){ if (isTgl()) return t.tanggal >= S.tglA && t.tanggal <= S.tglB; const [a,b] = range(); return t.bulan >= a && t.bulan <= b; }
/* v2.3.0: filter PPKOM — hanya Belanja, hanya submenu Tahun Berjalan, hanya bila Master Rekening memuat kolom PPKOM.
   Bekerja sebagai saringan rekening rinci tambahan (irisan dengan pilihan rekening), jadi semua angka, grafik, analisis
   dan ekspor yang sudah memakai pilihan rekening ikut tersaring. Banding Tahun, Beranda, Data & Mutu, Gabungan tidak. */
const TB_BELANJA = new Set(["dashboard","rekening","bulanan","banding","transaksi","hutang"]);
const TANPA_PP = "(tanpa PPKOM)";
const ppSiap = () => !isPend() && !S.gab && !!S.model && !!S.model.meta.ppkom_aktif;
const ppAktif = () => !!S.ppkom && ppSiap() && TB_BELANJA.has(S.page);
let _rekMap = {m:null, v:null};
function rekMap(){ if (_rekMap.m !== S.model){ _rekMap = {m:S.model, v:Object.fromEntries((S.model ? S.model.rekening : []).map(r=>[r.kode, r]))}; } return _rekMap.v; }
const ppOf = kode => { const r = rekMap()[kode]; return (r && r.ppkom) || TANPA_PP; };
const inPP = kode => !ppAktif() || ppOf(kode) === S.ppkom;
const selAda = () => !!S.sel || ppAktif();                                // ada saringan rekening (pilihan atau PPKOM)
function ppDaftar(){ // [{ppkom, n, pagu, real, pptk[]}] dari model aktif (urut pagu terbesar, tanpa PPKOM terakhir)
  const g = {};
  for (const r of S.model.rekening){ const k = r.ppkom || TANPA_PP, x = (g[k] ||= {ppkom:k, n:0, pagu:0, real:0, pptk:new Set()});
    x.n++; x.pagu += r.pagu; x.real += r.realisasi; if (r.pptk) x.pptk.add(r.pptk); }
  return Object.values(g).map(x=>({...x, pptk:[...x.pptk].sort()})).sort((a,b)=>(a.ppkom===TANPA_PP)-(b.ppkom===TANPA_PP) || b.pagu-a.pagu);
}
function ppTxt(){ if (!ppAktif()) return ""; const d = ppDaftar().find(x=>x.ppkom===S.ppkom); return `PPKOM ${S.ppkom}${d && d.pptk.length ? " (PPTK "+d.pptk.join(", ")+")" : ""}`; }
function filtTxt(){ return [ppAktif() && "PPKOM "+S.ppkom, S.sel && selTxt()].filter(Boolean).join(" · "); }
function setPP(v){ S.ppkom = v || null; S.txLimit = 300; S.rekGrup = ""; renderAll(); if (!$("#rekPop").hidden) renderPop(); }
const inPick = kode => (!S.sel || S.sel.has(kode)) && inPP(kode);          // pilihan rekening (rinci) ∩ PPKOM
const inSel = kode => inPick(kode) && Tingkat.diBawah(kode, S.tkInduk);   // + fokus induk (telusur turun)
let _rekC = {};
function REK(){ // rekening rinci untuk periode aktif (mode Tanggal: dipotong ke tanggal, + lsY/guY)
  const key = isTgl() ? S.tglA+"|"+S.tglB : "bulan";
  if (_rekC.m === S.model && _rekC.key === key) return _rekC.val;
  const val = isTgl() ? Tingkat.rekTanggal(S.model.rekening, S.tx, S.tglA, S.tglB) : S.model.rekening;
  _rekC = {m:S.model, key, val}; return val;
}
function REKT(){ const L = REK().filter(r=>inSel(r.kode)); return S.tingkat === TKMAX() ? L : Tingkat.agregasi(L, S.tingkat, S.model.grup); }
const isRinci = kode => S.model.rekening.some(r=>r.kode===kode);
function rekObj(kode){ // satu kode (rinci atau induk) dari rekening terpilih di bawahnya
  const L = REK().filter(r=>inPick(r.kode) && Tingkat.diBawah(r.kode, kode));
  if (L.length === 1 && L[0].kode === kode) return L[0];
  return Tingkat.agregasi(L, Tingkat.tingkatKode(kode), S.model.grup).find(x=>x.kode===kode) || null;
}
function txPick(){ return selAda() ? S.tx.filter(t=>inPick(t.kode)) : S.tx; }
const namaK = r => r.nama ? esc(r.nama) : `<span class="muted" style="margin:0" title="Nama kode induk ini tidak ada di Master Rekening / LPJ; aplikasi tidak mengarang nama">(nama tidak ada di master)</span>`;
const namaT = r => r.nama || r.kode;
const tkNama = n => `Tingkat ${n} · ${Tingkat.NAMA_TINGKAT[n]}`;
const unitTxt = n => S.tingkat === TKMAX() ? `${n} rekening` : `${n} kode tingkat ${S.tingkat}`;
function sdTxt(){ return isTgl() ? tglID(S.tglB) : BLN[range()[1]-1]; }
function bulananP(){ return isTgl() ? Tingkat.bulananTanggal(S.tx, S.tglA, S.tglB) : S.model.bulanan; }
function bukaKode(kode){ isRinci(kode) ? rekDrawer(kode) : tingkatDrawer(kode); }
function selTxt(){ if (!S.sel) return "Semua rekening"; if (S.sel.size===1){ const k=[...S.sel][0]; const r=S.model.rekening.find(x=>x.kode===k); return `${k} ${r?r.nama:""}`; } return `${S.sel.size} rekening dipilih`; }
function selBulanan(){ // LS/GU per bulan dari rekening terpilih (mode Tanggal: hanya transaksi dalam rentang tanggal)
  const b = BLN.map(()=>({ls:0, gu:0, n:0})); let pagu = 0;
  for (const r of REK()){ if (!inSel(r.kode)) continue; pagu += r.pagu;
    for (let i=0;i<12;i++){ b[i].ls += r.ls[i]; b[i].gu += r.gu[i]; if (r.ls[i]||r.gu[i]) b[i].n++; } }
  return {b, pagu};
}
function ppBanner(){ if (!ppAktif()) return ""; const d = ppDaftar().find(x=>x.ppkom===S.ppkom) || {n:0, pptk:[]};
  return `<div class="selinfo ppinfo">👤 <b>PPKOM: ${esc(S.ppkom)}</b>${d.pptk.length?` <span class="muted" style="margin:0">· PPTK ${esc(d.pptk.join(", "))}</span>`:""} <span class="muted" style="margin:0">— angka, grafik dan analisis di halaman ini hanya untuk ${d.n} rekening PPKOM ini${S.sel?" yang juga ada di pilihan rekening":""}.</span> <button class="btn sm ghost" onclick="setPP(null)">Semua PPKOM</button></div>`; }
function selBanner(){ return tkBanner() + ppBanner() + (S.sel ? `<div class="selinfo">📁 <b>${esc(selTxt())}</b> <span class="muted" style="margin:0">— angka di halaman ini hanya untuk rekening terpilih.</span> <button class="btn sm ghost" onclick="setSel(null)">Tampilkan semua rekening</button></div>` : ""); }
function tkBanner(){
  if (S.tingkat === TKMAX() && !S.tkInduk) return "";
  const path = S.tkInduk ? [...parents(S.tkInduk), S.tkInduk] : [];
  return `<div class="selinfo">🏷 <b>${tkNama(S.tingkat)}</b> <span class="muted" style="margin:0">— angka diringkas per kode tingkat ${S.tingkat}${S.tkInduk?"":"."}</span>
    ${S.tkInduk ? `<span class="tkpath">di bawah: <a href="#" onclick="setTingkat(${Tingkat.tingkatKode(path[0])},null);return false">Semua</a>${path.map(k=>` › <a href="#" onclick="setTingkat(${Tingkat.tingkatKode(k)+1},'${k}');return false" title="${esc(grupNama(k))}">${k}</a>`).join("")}</span>` : ""}
    ${S.tingkat>1?`<button class="btn sm ghost" onclick="drillNaik()">⤴ Naik ke tingkat ${S.tingkat-1}</button>`:""}${S.tingkat!==TKMAX()||S.tkInduk?`<button class="btn sm ghost" onclick="setTingkat(TKMAX(),null)">Kembali ke rekening rinci</button>`:""}</div>`;
}
function setTingkat(n, induk){
  n = Math.max(1, Math.min(TKMAX(), +n||TKMAX())); if (induk !== undefined) S.tkInduk = induk || null;
  if (S.tkInduk && Tingkat.tingkatKode(S.tkInduk) >= n) S.tkInduk = n > 1 ? Tingkat.kodeTingkat(S.tkInduk, n-1) : null;
  S.tingkat = n; S.rekGrup = ""; S.txLimit = 300; renderAll(); updTingkatBar();
}
function drillTurun(kode){ closeDrawer(); setTingkat(Tingkat.tingkatKode(kode)+1, kode); }
function drillNaik(){ setTingkat(S.tingkat-1); }
function periodeTxt(){ if (isTgl()) return Tingkat.labelTanggal(S.tglA, S.tglB); const [a,b] = range(); return a===b ? BLN[b-1] : (a===1 ? "s.d. "+BLN[b-1] : BLN[a-1]+"–"+BLN[b-1]); }
function rowOf(r){
  const [a,b] = range(); let ls=0, gu=0; for (let i=a-1;i<b;i++){ ls+=r.ls[i]; gu+=r.gu[i]; }
  const real = ls+gu;
  return {kode:r.kode, nama:r.nama, pagu:r.pagu, ls, gu, real, pct: r.pagu ? real/r.pagu*100 : null,
    sisa:r.pagu-real, status:statusSerapan(r.pagu, real, S.acuan, S.tol), n:r.n, ref:r, tingkat:Tingkat.tingkatKode(r.kode), n_rinci:r.n_rinci||1,
    ppkom: r.ppkom || (r.ppkom === "" ? TANPA_PP : "")};
}
function rekapRows(){ return REKT().map(rowOf); }
function grupNama(k){ const g = S.model.grup[k]; return g ? g.nama : k; }
function parents(kode){ const p = kode.split("."); const o=[]; for(let i=1;i<p.length;i++) o.push(p.slice(0,i).join(".")); return o; }

/* ---------------- API (pywebview atau mode demo browser) */
const hasApi = () => window.pywebview && window.pywebview.api;
async function api(name, ...args){
  if (hasApi()){
    const r = await window.pywebview.api[name](...args);
    if (r && r.ditutup && typeof sesiDitutup === "function") sesiDitutup(r.ditutup);   // v1.9.3
    return r;
  }
  if (name === "info") return {nama:"Monev P3A", nama_lengkap:"Monev P3A (Program Perencanaan Pendapatan dan Anggaran)", versi:"demo", file_terakhir:null};
  if (name === "pilih_file" || name === "muat"){
    const r = await fetch("data.json"); if (!r.ok) return {ok:false, error:"Mode demo: data.json tidak ada"};
    return {ok:true, model: await r.json()};
  }
  return {ok:false, error:"Fitur ini hanya tersedia di aplikasi desktop."};
}
function loading(on, t){ $("#loading").hidden = !on; if (t) $("#loadingTxt").textContent = t; }
function toast(t, ms=3200){ const e=$("#toast"); e.textContent=t; e.classList.add("show"); clearTimeout(e._t); e._t=setTimeout(()=>e.classList.remove("show"), ms); }

async function openFile(last){
  loading(true, "Membaca & merekonsiliasi file BKU…");
  try{
    const res = last ? await api("muat", last) : await api("pilih_file");
    if (!res || res.batal) return;
    if (!res.ok){ alertBox("Gagal membuka file", res.error); return; }
    if (res.pratinjau){ laporanGabung(res.pratinjau); return; }   // v1.6.0: sudah ada data -> pratinjau gabung
    terimaModel(res);
  } catch(e){ alertBox("Kesalahan", String(e)); }
  finally{ loading(false); }
}
function alertBox(t, m){ openDrawer(`<div class="t1">${esc(t)}</div>`, `<div class="alert fail">${esc(m)}</div>`); }

function setModel(m){
  S.model = m;
  const c = m.tx_cols; S.tx = m.tx.map((t,i) => { const o={idx:i}; c.forEach((k,j)=>o[k]=t[j]); return o; });
  S.bulan = m.meta.bulan_akhir; S.dari = 1; S.mode="sd"; S.acuanManual=false; S.tglA = m.meta.tgl_awal; S.tglB = m.meta.tgl_akhir; S.tglCat = []; S.acuan = acuanDefault();
  if (S.tkInduk && !m.rekening.some(r=>Tingkat.diBawah(r.kode, S.tkInduk))) S.tkInduk = null;
  if (S.sel){ const ada = new Set(m.rekening.map(r=>r.kode)); S.sel = new Set([...S.sel].filter(k=>ada.has(k))); if (!S.sel.size) S.sel = null; }
  if (S.ppkom && !(m.meta.ppkom_aktif && m.rekening.some(r=>(r.ppkom||TANPA_PP)===S.ppkom))) S.ppkom = null;   // v2.3.0
  const np = (m.meta.potongan||[]).length;
  $("#fileName").textContent = np > 1 ? `Gabungan ${np} file BKU per periode` : m.meta.file.split(/[\\/]/).pop();
  $("#fileMeta").textContent = `${m.meta.skpd} · ${np > 1 ? np+" potongan" : `sheet "${m.meta.sheet}"`} · ${m.meta.n_tx.toLocaleString("id-ID")} baris · ${tglID(m.meta.tgl_awal)} s.d. ${tglID(m.meta.tgl_akhir)} · dibaca ${m.meta.dibaca}`;
  $("#btnRek").disabled = false; $("#btnXls").disabled = $("#btnPdf").disabled = false;
  $("#selBulan").innerHTML = BLN.map((b,i)=>`<option value="${i+1}">${b} ${m.meta.tahun}</option>`).join("");
  $("#selDari").innerHTML = BLN.map((b,i)=>`<option value="${i+1}">${b}</option>`).join(""); $("#selDari").value = 1;
  $("#tglA").min = $("#tglB").min = `${m.meta.tahun}-01-01`; $("#tglA").max = $("#tglB").max = `${m.meta.tahun}-12-31`;
  $("#tglA").value = S.tglA; $("#tglB").value = S.tglB; $("#tglMsg").innerHTML = "";
  $("#selBulan").value = S.bulan; $("#selMode").value = "sd"; showDari(); updBtnRek(); updTingkatBar(); $("#inpAcuan").value = S.acuan; $("#inpTol").value = S.tol;
  const nf = m.checks.filter(c=>c.status==="fail").length;
  $("#navBadge").textContent = nf || "";
  document.querySelectorAll("nav a").forEach(a=>a.classList.remove("disabled"));
  renderAll(); go("beranda");
}

/* ---------------- navigasi */
function go(p){
  const ppLama = ppAktif();
  document.querySelectorAll(".page").forEach(e=>e.classList.toggle("show", e.id===p));
  document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("active", a.dataset.page===p));
  S.page = p; $("#content").scrollTop = 0;
  if (S.model && ppLama !== ppAktif()) renderAll();   // v2.3.0: PPKOM hanya berlaku di Tahun Berjalan Belanja
  updPPBar();
  if (p === "hutang" && window.renderHutang) renderHutang();
  if (p === "tahunlalu" && window.renderTahunLalu) renderTahunLalu();
  if (window.kepalaUpd) kepalaUpd();
}
function renderAll(){ if (!S.model) return; updBtnRek(); updPPBar(); renderMaster(); if (window.renderDataBku) renderDataBku(); renderDashboard(); renderRekening(); renderTransaksi(); renderBulanan(); renderPajak(); renderIntegritas(); renderPanduan(); if (window.renderBanding) renderBanding(); if (window.renderHutang) renderHutang(); if (window.renderTahunLalu && S.page==="tahunlalu") renderTahunLalu(); if (window.kepalaUpd) kepalaUpd(); }

/* ---------------- grafik SVG */
function chartBulanan(m, W=760, H=260){
  const sb = selBulanan(), b = sb.b, pagu = sb.pagu, [ra, rb] = range();
  const tot = b.map(x=>x.ls+x.gu); const mx = Math.max(...tot, 1);
  const L=58, R=48, T=30, B=28, w=(W-L-R)/12, h=H-T-B, sat=GY.satuan(mx);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%">`+GY.satuanTeks(W-R, 9, sat);
  for (let i=0;i<=4;i++){ const y=T+h-h*i/4; s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`;
    s+=`<text x="${W-R+6}" y="${y+4}" font-size="10" fill="#66758a">${i*25}%</text>`; }
  let kum=0, pts=[];
  b.forEach((x,i)=>{ const x0=L+i*w+w*.18, bw=w*.64, hl=x.ls/mx*h, hg=x.gu/mx*h, inR = (i+1)>=ra && (i+1)<=rb;
    const op = inR ? 1 : .3;
    s+=`<g opacity="${op}" style="cursor:pointer" onclick="bulanDrawer(${i+1})"><title>${isPend()?`${BLN[i]}: ${rp(x.ls+x.gu)}`:`${BLN[i]}: ${LT("ls")} ${rp(x.ls)} · ${LT("gu")} ${rp(x.gu)} · total ${rp(x.ls+x.gu)}`}</title>`+
       `<rect x="${x0}" y="${T+h-hl}" width="${bw}" height="${hl}" fill="var(--ls)"/>`+
       `<rect x="${x0}" y="${T+h-hl-hg}" width="${bw}" height="${hg}" fill="var(--gu)"/></g>`+
       (x.ls+x.gu>0?GY.nilai(x0+bw/2, T+h-hl-hg-4, GY.angka(x.ls+x.gu,sat), 11, op):"")+
       `<text x="${L+i*w+w/2}" y="${H-10}" font-size="10" text-anchor="middle" fill="#66758a">${BLS[i]}</text>`;
    kum += x.ls+x.gu; if (x.n || kum) pts.push([L+i*w+w/2, T+h-(pagu? Math.min(kum/pagu,1)*h:0), kum]); });
  s += `<polyline points="${pts.map(p=>p[0]+","+p[1]).join(" ")}" fill="none" stroke="#c4938c" stroke-width="2.5"/>`;
  pts.forEach((p,i)=> s+=`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#c4938c"><title>Kumulatif ${BLN[i]}: ${rp(p[2])} (${pct(pagu?p[2]/pagu*100:null)})</title></circle>`);
  s += `<line x1="${L}" y1="${T+h}" x2="${W-R}" y2="${T}" stroke="#94a3b8" stroke-dasharray="4 4"><title>Acuan linier</title></line>`;
  return s + "</svg>";
}
function hbar(rows, key, W=420){
  const mx = Math.max(...rows.map(r=>Math.max(r.pagu, r.real)), 1);
  return rows.map(r=>`<div class="lst" onclick="${r.onclick||""}"><div style="flex:1;min-width:0"><div class="nm" title="${esc(r.nama)}">${esc(r.nama)}</div>
    <div class="bar" title="Pagu ${rp(r.pagu)}"><i style="width:${(r.real/mx*100).toFixed(2)}%"></i></div>
    <div class="bar" style="height:4px;margin-top:3px"><i style="width:${(r.pagu/mx*100).toFixed(2)}%;background:#cfd3d6"></i></div></div>
    <div class="n" style="text-align:right;min-width:120px"><b>${short(r.real)}</b><br><small class="muted">${r.pagu?pct(r.real/r.pagu*100):"-"} dari ${short(r.pagu)}</small></div></div>`).join("");
}

/* ---------------- DASHBOARD */
function renderDashboard(){
  const m = S.model, rows = rekapRows();
  const tp = rows.reduce((a,r)=>a+r.pagu,0), tr = rows.reduce((a,r)=>a+r.real,0);
  const tls = rows.reduce((a,r)=>a+r.ls,0), tgu = rows.reduce((a,r)=>a+r.gu,0);
  const p = tp ? tr/tp*100 : null;
  const fails = m.checks.filter(c=>c.status==="fail"), warns = m.checks.filter(c=>c.status==="warn");
  const st = {}; rows.forEach(r=>st[r.status]=(st[r.status]||0)+1);
  // kelompok level 3 (mis. 5.1.02); bila tingkat terpilih < 3, kelompok = kode tingkat itu
  const g = {}; rows.forEach(r=>{ const k=r.kode.split(".").slice(0,Math.min(3,S.tingkat)).join("."); (g[k] ||= {kode:k, nama:grupNama(k), pagu:0, real:0}); g[k].pagu+=r.pagu; g[k].real+=r.real; });
  const grows = Object.values(g).sort((a,b)=>b.pagu-a.pagu).map(x=>({...x, nama:`${x.kode} · ${x.nama}`, onclick:`filterGrup('${x.kode}')`}));
  const top = [...rows].sort((a,b)=>b.real-a.real).slice(0,8).map(r=>({...r, nama:S.tingkat<TKMAX()?`${r.kode} · ${namaT(r)}`:r.nama, onclick:`bukaKode('${r.kode}')`}));
  const sisa = [...rows].filter(r=>r.pagu).sort((a,b)=>b.sisa-a.sisa).slice(0,8);
  let h = selBanner();
  if (fails.length) h += `<div class="alert fail"><b>${fails.length} pemeriksaan integritas GAGAL.</b> ${fails.map(f=>esc(f.judul)).join("; ")}. <a href="#" onclick="go('integritas');return false">Lihat detail →</a></div>`;
  h += `<div class="grid g4">
   <div class="card kpi"><div class="l">${LT("pagu")} ${LT("bel")} (${m.meta.tahun})</div><div class="v">${rp(tp)}</div><div class="s">${unitTxt(rows.length)} · ${esc(m.meta.pagu_sumber)}</div>${!m.meta.master_aktif && !Object.keys(m.grup).length ? `<div class="s"><a href="#" onclick="go('master');return false">⚠ ${LT("pagu")} belum ada — impor Master Rekening</a></div>`:""}</div>
   <div class="card kpi click" onclick="go('rekening')"><div class="l">Realisasi ${periodeTxt()}</div><div class="v">${rp(tr)}</div>
      <div class="s">${isPend()?`${rows.reduce((a,r)=>a+(r.n||0),0).toLocaleString("id-ID")} transaksi penerimaan dihitung`:`${LT("ls")} ${short(tls)} · ${LT("gu")} ${short(tgu)}`}</div></div>
   <div class="card kpi"><div class="l">${LT("serap")}</div><div class="v">${pct(p)}</div>
      <div class="bar"><i style="width:${Math.min(p||0,100)}%"></i><b style="left:${Math.min(S.acuan,100)}%" title="Acuan ${pct(S.acuan)}"></b></div>
      <div class="s">acuan ${pct(S.acuan)} · ${p!==null ? (p>=S.acuan?"di atas":"di bawah")+" acuan "+pct(Math.abs(p-S.acuan))+" poin" : ""}</div></div>
   <div class="card kpi"><div class="l">${LT("sisa")}</div><div class="v">${rp(tp-tr)}</div><div class="s">${isPend()?`Disetor (STS) ${short(m.meta.total_setor)} · belum disetor ${short(m.meta.saldo_akhir)}`:`Saldo kas BKU akhir: ${rp(m.meta.saldo_akhir)}`}</div></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
   <div class="card"><h3>Realisasi per bulan & ${LT("serap").toLowerCase()} kumulatif</h3>${chartBulanan(m)}
     <div class="legend">${isPend()?`<span style="--c:var(--ls)">Pendapatan</span>`:`<span style="--c:var(--ls)">${LT("ls")}</span><span style="--c:var(--gu)">${LT("gu")}</span>`}<span style="--c:#c4938c">${isTgl()?"Kumulatif sejak "+tglID(S.tglA):"Kumulatif"} thd ${LT("pagu").toLowerCase()} (sumbu kanan)</span><span style="--c:#94a3b8">Acuan linier</span></div>
     <div class="note">Klik batang bulan untuk rincian bulan itu.</div></div>
   <div class="card"><h3>Integritas data</h3>
     ${m.checks.slice(0,8).map(c=>`<div class="chk"><span class="pill p-${c.status}">${{ok:"LULUS",warn:"CEK",fail:"GAGAL"}[c.status]}</span><div>${esc(c.judul)}</div></div>`).join("")}
     <div class="note">${m.checks.filter(c=>c.status==="ok").length} lulus · ${warns.length} perlu dicek · ${fails.length} gagal. <a href="#" onclick="go('integritas');return false">Semua pemeriksaan →</a></div></div>
  </div>
  ${ppKartu()}
  <div class="grid g3" style="margin-top:14px">
   <div class="card"><h3>${LT("serap")} per kelompok ${LT("bel2")}</h3>${hbar(grows)}</div>
   <div class="card"><h3>Realisasi terbesar</h3>${hbar(top)}</div>
   <div class="card"><h3>Status ${LT("serap").toLowerCase()} rekening</h3>
     ${Object.keys(STATUS_PILL).filter(k=>st[k]).map(k=>`<div class="lst" onclick="filterStatus('${k}')"><span><span class="pill ${STATUS_PILL[k]}">${k}</span></span><b>${unitTxt(st[k])}</b></div>`).join("")}
     <h3 style="margin-top:14px">${LT("sisa")} terbesar</h3>
     ${sisa.map(r=>`<div class="lst" onclick="bukaKode('${r.kode}')"><span class="nm" title="${esc(namaT(r))}">${S.tingkat<TKMAX()?r.kode+" · ":""}${esc(namaT(r))}</span><b class="n">${short(r.sisa)}</b></div>`).join("")}
   </div>
  </div>`;
  $("#dashboard").innerHTML = h;
}
/* v2.3.0: perbandingan antar PPKOM di Ringkasan (periode & pilihan rekening ikut; filter PPKOM tidak — semua PPKOM tampil,
   yang dipilih disorot). Klik kartu = pilih PPKOM itu. Jumlah semua kartu = total Ringkasan tanpa filter PPKOM. */
function ppKartu(){
  if (!ppSiap() || S.tingkat < 1) return "";
  const [a,b] = range(), g = {};
  for (const r of REK()){ if (!(!S.sel || S.sel.has(r.kode)) || !Tingkat.diBawah(r.kode, S.tkInduk)) continue;
    const k = r.ppkom || TANPA_PP, x = (g[k] ||= {k, n:0, pagu:0, real:0, ls:0, gu:0, pptk:new Set(), bl:Array(12).fill(0)});
    x.n++; x.pagu += r.pagu; if (r.pptk) x.pptk.add(r.pptk);
    for (let i=0;i<12;i++){ const v=r.ls[i]+r.gu[i]; x.bl[i]+=v; if (i>=a-1 && i<b){ x.real+=v; x.ls+=r.ls[i]; x.gu+=r.gu[i]; } } }
  const L = Object.values(g).sort((p,q)=>(p.k===TANPA_PP)-(q.k===TANPA_PP) || q.pagu-p.pagu); if (!L.length) return "";
  const tp = L.reduce((s,x)=>s+x.pagu,0), tr = L.reduce((s,x)=>s+x.real,0);
  const W=760,H=230,Lm=62,Rm=10,T=16,B=26, gw=(W-Lm-Rm)/L.length, h=H-T-B, mx=nice(Math.max(1,...L.flatMap(x=>[x.pagu,x.real])));
  let sv = `<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  for(let i=0;i<=4;i++){ const y=T+h-h*i/4; sv+=`<line x1="${Lm}" x2="${W-Rm}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${Lm-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`; }
  L.forEach((x,i)=>{ const bw=Math.min(60,gw*.3), x0=Lm+i*gw+gw/2-bw-3, hp=x.pagu/mx*h, hr=Math.max(x.real,0)/mx*h, on=S.ppkom===x.k;
    sv+=`<g style="cursor:pointer" onclick="setPP('${esc(x.k).replace(/'/g,"\\'")}')" opacity="${S.ppkom&&!on?.45:1}"><title>${esc(x.k)}: pagu ${rp(x.pagu)} · realisasi ${rp(x.real)} (${pct(x.pagu?x.real/x.pagu*100:null)})</title>
      <rect x="${x0}" y="${T+h-hp}" width="${bw}" height="${hp}" fill="#cfd3d6"/><rect x="${x0+bw+6}" y="${T+h-hr}" width="${bw}" height="${hr}" fill="var(--ls)"/>
      <text x="${x0+bw+6+bw/2}" y="${T+h-hr-5}" font-size="10" font-weight="700" text-anchor="middle" fill="#1d3f66">${pct(x.pagu?x.real/x.pagu*100:null)}</text></g>
      <text x="${Lm+i*gw+gw/2}" y="${H-8}" font-size="11" text-anchor="middle" fill="#475569">${esc(x.k.length>30?x.k.slice(0,29)+"…":x.k)}</text>`; });
  sv += `</svg>${legend([{c:"#cfd3d6",l:LT("pagu")},{c:"var(--ls)",l:"Realisasi "+periodeTxt()}])}`;
  const kartu = L.map(x=>{ const p = x.pagu ? x.real/x.pagu*100 : null, st = statusSerapan(x.pagu, x.real, S.acuan, S.tol);
    return `<div class="ppcard ${S.ppkom===x.k?"on":""}" onclick="setPP(${S.ppkom===x.k?"null":`'${esc(x.k).replace(/'/g,"\\'")}'`})" title="Klik untuk ${S.ppkom===x.k?"kembali ke semua PPKOM":"memfilter semua submenu Tahun Berjalan ke PPKOM ini"}">
      <div class="t">👤 ${esc(x.k)}</div><div class="s">PPTK ${esc([...x.pptk].join(", ")||"-")} · ${x.n} rekening</div>
      <div class="v">${rp(x.real)}</div><div class="s">dari ${LT("pagu").toLowerCase()} ${rp(x.pagu)} · ${pct(tr?x.real/tr*100:null)} dari realisasi</div>
      <div class="bar"><i style="width:${Math.min(p||0,100)}%"></i><b style="left:${Math.min(S.acuan,100)}%" title="Acuan ${pct(S.acuan)}"></b></div>
      <div class="s">${LT("serap")} <b>${pct(p)}</b> · sisa ${short(x.pagu-x.real)} · <span class="pill ${STATUS_PILL[st]}">${st}</span></div></div>`; }).join("");
  return `<div class="card" style="margin-top:14px"><h3>Realisasi per PPKOM <span class="muted">— ${periodeTxt()} · ${S.sel?"rekening pilihan Anda":"semua rekening"}${S.tkInduk?" di bawah "+S.tkInduk:""} · klik untuk memfilter</span></h3>
    <div class="ppgrid">${kartu}</div><div style="margin-top:10px">${sv}</div>
    <div class="note">Jumlah ${L.length} PPKOM: ${LT("pagu").toLowerCase()} ${rp(tp)} · realisasi ${rp(tr)}. PPKOM dan PPTK diambil dari Master Rekening per rekening rinci.</div></div>`;
}
function filterGrup(k){ if (S.tingkat <= 3){ drillTurun(k); go("rekening"); return; } S.rekGrup=k; S.rekStatus=""; renderRekening(); go("rekening"); }
function filterStatus(k){ S.rekStatus=k; S.rekGrup=""; renderRekening(); go("rekening"); }

/* ---------------- REKENING */
function sortRows(rows, s){ const k=s.k, d=s.d; return rows.sort((a,b)=>{ const x=a[k], y=b[k];
  if (x===y) return 0; if (x===null) return 1; if (y===null) return -1; return (x>y?1:-1)*d; }); }
function th(lbl, key, s, cls="", fn="sortRek"){ const ar = s.k===key ? (s.d>0?" ▲":" ▼") : ""; return `<th class="${cls}" onclick="${fn}('${key}')">${lbl}${ar}</th>`; }
function sortRek(k){ S.rekSort = {k, d: S.rekSort.k===k ? -S.rekSort.d : (["kode","nama","status"].includes(k)?1:-1)}; renderRekening(); }
function rekFiltered(){
  const q = S.rekQ.toLowerCase();
  return rekapRows().filter(r=> (!S.rekGrup || Tingkat.diBawah(r.kode, S.rekGrup)) && (!S.rekStatus || r.status===S.rekStatus)
     && (!q || r.kode.includes(q) || r.nama.toLowerCase().includes(q)));
}
function renderRekening(){
  if (!S.model) return;
  const rows = sortRows(rekFiltered(), S.rekSort);
  const grp = [...new Set(S.model.rekening.map(r=>r.kode.split(".").slice(0,3).join(".")))].sort();
  const T = k => rows.reduce((a,r)=>a+r[k],0);
  const tp=T("pagu"), tr=T("real");
  const focus = document.activeElement && document.activeElement.id;
  const tk = S.tingkat, TM = TKMAX(), cnt = REKT().length;
  const ppKol = ppSiap() && tk === TM;   // v2.3.0: kolom PPKOM pada rekening rinci
  $("#rekening").innerHTML = `<h2>Realisasi per ${tk===TM?"Rekening":"Kode "+tkNama(tk)} — ${periodeTxt()} ${S.model.meta.tahun}</h2>${selBanner()}
  <div class="filters">
    <input type="search" id="rekQ" placeholder="Cari kode / nama rekening…" value="${esc(S.rekQ)}">
    ${tk>3?`<select id="rekGrup"><option value="">Semua kelompok</option>${grp.map(g=>`<option value="${g}" ${g===S.rekGrup?"selected":""}>${g} · ${esc(grupNama(g))}</option>`).join("")}</select>`:""}
    <select id="rekStatus"><option value="">Semua status</option>${Object.keys(STATUS_PILL).map(k=>`<option ${k===S.rekStatus?"selected":""}>${k}</option>`).join("")}</select>
    <span class="count">${rows.length} dari ${tk===TM?S.model.rekening.length+" rekening":cnt+" kode tingkat "+tk} · klik baris untuk analisis langkah demi langkah${tk<TM?" · ⤵ = telusuri ke tingkat "+(tk+1):""}</span>
  </div>
  <div class="tw"><table><thead><tr>${th("Kode","kode",S.rekSort)}${th("Nama Rekening","nama",S.rekSort)}${th(LT("pagu"),"pagu",S.rekSort,"n")}${isPend()?"":th(LT("ls"),"ls",S.rekSort,"n")+th(LT("gu"),"gu",S.rekSort,"n")}${th("Realisasi","real",S.rekSort,"n")}${th("%","pct",S.rekSort,"n")}${th("Sisa","sisa",S.rekSort,"n")}${th("Status","status",S.rekSort)}${ppKol?th("PPKOM","ppkom",S.rekSort):""}</tr></thead>
  <tbody>${rows.map(r=>`<tr class="clk" onclick="bukaKode('${r.kode}')"><td style="white-space:nowrap">${r.kode}${tk<TM&&!isRinci(r.kode)?` <button class="btn sm ghost drill" title="Telusuri ke tingkat ${tk+1}" onclick="event.stopPropagation();drillTurun('${r.kode}')">⤵</button>`:""}</td><td>${namaK(r)}${tk<TM?` <small class="muted" style="margin:0">(${r.n_rinci} rinci)</small>`:""}</td><td class="n">${fmt(r.pagu)}</td>${isPend()?"":`<td class="n">${fmt(r.ls)}</td><td class="n">${fmt(r.gu)}</td>`}<td class="n"><b>${fmt(r.real)}</b></td>
     <td class="n">${pct(r.pct)}<span class="mini"><i class="${r.real>r.pagu?"over":""}" style="width:${Math.min(r.pct||0,100)}%"></i></span></td><td class="n">${fmt(r.sisa)}</td><td><span class="pill ${STATUS_PILL[r.status]}">${r.status}</span></td>${ppKol?`<td><small>${esc(r.ppkom)}</small></td>`:""}</tr>`).join("")}</tbody>
  <tfoot><tr><td colspan="2">JUMLAH (${unitTxt(rows.length)})</td><td class="n">${fmt(tp)}</td>${isPend()?"":`<td class="n">${fmt(T("ls"))}</td><td class="n">${fmt(T("gu"))}</td>`}<td class="n">${fmt(tr)}</td><td class="n">${pct(tp?tr/tp*100:null)}</td><td class="n">${fmt(T("sisa"))}</td><td></td>${ppKol?"<td></td>":""}</tr></tfoot></table></div>`;
  $("#rekQ").oninput = e=>{ S.rekQ=e.target.value; renderRekening(); };
  if ($("#rekGrup")) $("#rekGrup").onchange = e=>{ S.rekGrup=e.target.value; renderRekening(); };
  $("#rekStatus").onchange = e=>{ S.rekStatus=e.target.value; renderRekening(); };
  if (focus==="rekQ"){ const i=$("#rekQ"); i.focus(); i.setSelectionRange(i.value.length,i.value.length); }
}

/* ---------------- DRAWER */
function openDrawer(head, body, wide){ $("#drawer").classList.toggle("wide", !!wide); $("#dTitle").innerHTML=head; $("#dBody").innerHTML=body; $("#dBody").scrollTop=0;
  $("#drawer").classList.add("show"); $("#overlay").classList.add("show"); $("#drawer").setAttribute("aria-hidden","false"); }
function closeDrawer(){ $("#drawer").classList.remove("show"); $("#overlay").classList.remove("show"); $("#drawer").setAttribute("aria-hidden","true"); }
function steps(list){ return list.map((s,i)=>`<div class="step" style="animation-delay:${i*90}ms"><div class="no">${i+1}</div><div class="bd"><div class="tt">${s.t}</div>${s.d?`<div class="ds">${s.d}</div>`:""}${s.f?`<div class="formula">${s.f}</div>`:""}${s.r?`<div class="res">${s.r}</div>`:""}${s.x||""}</div></div>`).join(""); }

function rekDrawer(kode){
  const m=S.model, r=m.rekening.find(x=>x.kode===kode); if(!r){ if (!isRinci(kode)) tingkatDrawer(kode); return; }
  const [a,b]=range(); const row = rowOf(REK().find(x=>x.kode===kode) || r);
  const txs = S.tx.filter(t=>t.kode===kode && (t.jenis==="LS"||t.jenis==="GU") && inPer(t));
  const txAll = S.tx.filter(t=>t.kode===kode && (t.jenis==="LS"||t.jenis==="GU"));
  const nls = txs.filter(t=>t.jenis==="LS"), ngu = txs.filter(t=>t.jenis==="GU");
  const sumK = l=>l.reduce((s,t)=>s+t.keluar,0);
  const ls=sumK(nls), gu=sumK(ngu), real=ls+gu;
  const ok = ls===row.ls && gu===row.gu;   // silang: transaksi vs agregat
  const path = parents(kode).filter(p=>m.grup[p]).map(p=>`${p} ${esc(m.grup[p].nama)}`).join(" › ");
  const mx = Math.max(...r.ls.map((v,i)=>v+r.gu[i]),1);
  const tren = `<svg viewBox="0 0 600 120" width="100%">${r.ls.map((v,i)=>{ const g=r.gu[i], x=10+i*49, hl=v/mx*90, hg=g/mx*90, inR=(i+1)>=a&&(i+1)<=b;
     return `<g opacity="${inR?1:.3}"><title>${BLN[i]}: ${rp(v+g)}</title><rect x="${x}" y="${100-hl}" width="34" height="${hl}" fill="var(--ls)"/><rect x="${x}" y="${100-hl-hg}" width="34" height="${hg}" fill="var(--gu)"/></g><text x="${x+17}" y="115" font-size="10" text-anchor="middle" fill="#66758a">${BLS[i]}</text>`; }).join("")}</svg>`;
  const top = [...txs].sort((x,y)=>y.keluar-x.keluar).slice(0,5);
  const lpjCek = m.checks.filter(c=>c.id.startsWith("lpj")).map(c=>{ const d=c.data.find(x=>x.kode===kode); const bl=+c.id.slice(3);
     return `${BLN[bl-1]}: ${d?`<span class="pill p-fail">BEDA</span> BKU LS ${fmt(d.bku_ls)}/GU ${fmt(d.bku_gu)} vs LPJ ${fmt(d.lpj_ls)}/${fmt(d.lpj_gu)}`:`<span class="pill p-ok">COCOK</span> LS ${fmt(r.ls[bl-1])} · GU ${fmt(r.gu[bl-1])}`}`; }).join("<br>");
  const acuanTxt = S.acuanManual ? `acuan manual ${pct(S.acuan)}` : isTgl() ? `acuan linier ${Tingkat.hari(S.tglA,S.tglB)} hari ÷ ${Tingkat.hariTahun(m.meta.tahun)} hari × 100% = ${pct(S.acuan)}` : `acuan linier ${b-a+1}/12 × 100% = ${pct(S.acuan)}`;
  const st = row.status;
  const kes = {
    "Melebihi pagu":"Realisasi melampaui pagu: periksa apakah ada pergeseran anggaran/RBA perubahan yang belum tercatat atau salah kode rekening.",
    "Belum ada realisasi":"Belum ada belanja pada periode ini. Pastikan kegiatan memang belum berjalan atau belum ditagihkan.",
    "Rendah":"Serapan jauh di bawah acuan. Perlu klarifikasi ke PPTK: jadwal pengadaan, tagihan tertunda, atau potensi sisa anggaran.",
    "Sedikit di bawah acuan":"Serapan sedikit di bawah acuan; pantau tagihan bulan berikutnya.",
    "Sesuai/di atas acuan":"Serapan sesuai/di atas acuan waktu. Pastikan sisa pagu cukup untuk kebutuhan sampai akhir tahun.",
    "Tanpa pagu":"Kode ini ada di BKU tetapi tidak ada pagunya di sumber pagu: periksa kode rekening atau DPA/RBA."}[st];
  const body = steps([
    {t:"Identitas rekening", d:path||"-", r:`${kode}`, x:`<div>${esc(r.nama)}</div>${ppSiap()?`<div class="ds">PPKOM: <b>${esc(r.ppkom||TANPA_PP)}</b> · PPTK: <b>${esc(r.pptk||"-")}</b> <small class="muted">(dari Master Rekening)</small></div>`:""}`},
    {t:"Ambil pagu", d:`Dari ${esc(m.meta.pagu_sumber)}, kolom “Jumlah Anggaran”.`, r:rp(r.pagu)},
    {t:"Kumpulkan transaksi BKU", d:`Baris sheet “${esc(m.meta.sheet)}” dengan Kode Rekening = ${kode} dan kolom Pengeluaran &gt; 0, tanggal ${isTgl()?`${tglID(S.tglA)} s.d. ${tglID(S.tglB)} (inklusif)`:periodeTxt()}.`,
       r:`${txs.length} transaksi`, x:`<div class="ds">Seluruh tahun: ${txAll.length} transaksi. Baris 5.x yang hanya berisi Penerimaan (SP2D GU) tidak dihitung karena itu penggantian kas, bukan belanja.</div>`},
    {t:"Pisahkan LS dan UP/GU", d:"LS: Penerimaan = Pengeluaran (dibayar langsung lewat SP2D). UP/GU: hanya Pengeluaran (dibayar dari kas bendahara).",
       f:`LS    = Σ Pengeluaran (${nls.length} baris) = ${fmt(ls)}<br>UP/GU = Σ Pengeluaran (${ngu.length} baris) = ${fmt(gu)}`},
    {t:"Hitung realisasi", f:`Realisasi = LS + UP/GU = ${fmt(ls)} + ${fmt(gu)}`, r:rp(real),
       x:`<div class="ds">${ok?`<span class="pill p-ok">COCOK</span> sama dengan agregat aplikasi`:`<span class="pill p-fail">TIDAK COCOK</span> agregat ${fmt(row.real)}`}</div>`},
    {t:"Hitung % serapan", f: r.pagu?`% = Realisasi ÷ Pagu × 100 = ${fmt(real)} ÷ ${fmt(r.pagu)} × 100`:"Pagu = 0 → tidak dapat dihitung", r:pct(row.pct)},
    {t:"Hitung sisa pagu", f:`Sisa = Pagu − Realisasi = ${fmt(r.pagu)} − ${fmt(real)}`, r:rp(r.pagu-real)},
    {t:"Bandingkan dengan acuan", d:`${acuanTxt}; toleransi ${S.tol} poin.`, f: r.pagu?`${pct(row.pct)} vs ${pct(S.acuan)} → selisih ${pct((row.pct||0)-S.acuan)} poin`:"-",
       x:`<div style="margin-top:6px"><span class="pill ${STATUS_PILL[st]}">${st}</span></div>`},
    {t:"Tren bulanan (seluruh tahun)", x:tren+`<div class="legend"><span style="--c:var(--ls)">LS</span><span style="--c:var(--gu)">UP/GU</span></div>`},
    {t:"Lima transaksi terbesar", x: top.length? `<table>${top.map(t=>`<tr class="clk" onclick="txDrawer(${t.idx})"><td>${tglID(t.tanggal)}</td><td>${esc(t.uraian)}</td><td class="n">${fmt(t.keluar)}</td></tr>`).join("")}</table>` : `<div class="ds">Tidak ada.</div>`},
    {t:"Rekonsiliasi dengan LPJ", d:"Per bulan yang LPJ-nya ada di file:", x:`<div style="margin-top:4px">${lpjCek||"Tidak ada sheet LPJ."}</div>`},
    {t:"Kesimpulan", d:kes},
  ]) + `<div style="margin:6px 0 4px"><button class="btn" onclick="analisisRek('${kode}')">✨ Analisis biaya & grafik beranimasi</button></div><h3 style="margin-top:10px">Semua transaksi ${periodeTxt()} (${txs.length})</h3>
    <div class="tw" style="max-height:340px"><table><thead><tr><th class="nosort">No</th><th class="nosort">Tanggal</th><th class="nosort">Uraian</th><th class="nosort">Jenis</th><th class="n nosort">Pengeluaran</th></tr></thead>
    <tbody>${txs.map(t=>`<tr class="clk" onclick="txDrawer(${t.idx})"><td>${t.no}</td><td>${tglID(t.tanggal)}</td><td>${esc(t.uraian)}</td><td><span class="pill ${t.jenis==="LS"?"p-ls":"p-gu"}">${t.jenis}</span></td><td class="n">${fmt(t.keluar)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="4">JUMLAH</td><td class="n">${fmt(real)}</td></tr></tfoot></table></div>
    <div style="margin-top:12px;display:flex;gap:8px"><button class="btn sm" onclick="ekspor('rekening_excel','${kode}')">⬇ Excel rekening ini</button><button class="btn sm ghost" onclick="ekspor('rekening_pdf','${kode}')">⬇ PDF rekening ini</button>
    <button class="btn sm ghost" onclick="tingkatDrawer('${parents(kode).slice(-1)[0]}')">⤴ Induk ${parents(kode).slice(-1)[0]}</button></div>`;
  openDrawer(`<div class="t1">${esc(r.nama)}</div><div class="t2">${kode} · ${tkNama(TKMAX())} · ${periodeTxt()} ${m.meta.tahun}</div>`, body);
}

/* v1.5.0: langkah perhitungan untuk kode induk (tingkat 1–5) */
function tingkatDrawer(kode){
  const m=S.model, r=rekObj(kode); if(!r){ toast(`Kode ${kode} tidak punya rekening rinci terpilih.`); return; }
  const n=Tingkat.tingkatKode(kode), row=rowOf(r), [a,b]=range();
  const anak = n<TKMAX() ? Tingkat.agregasi(REK().filter(x=>inPick(x.kode) && Tingkat.diBawah(x.kode,kode)), n+1, m.grup).map(rowOf) : [];
  const sA = k=>anak.reduce((s,x)=>s+x[k],0), g = m.grup[kode];
  const cekAnak = sA("pagu")===row.pagu && sA("real")===row.real && sA("ls")===row.ls && sA("gu")===row.gu;
  const path = parents(kode).map(p=>`${p} ${esc(grupNama(p)===p?"":grupNama(p))}`).join(" › ");
  const acuanTxt = S.acuanManual ? `acuan manual ${pct(S.acuan)}` : isTgl() ? `acuan linier ${Tingkat.hari(S.tglA,S.tglB)} hari ÷ ${Tingkat.hariTahun(m.meta.tahun)} hari × 100% = ${pct(S.acuan)}` : `acuan linier ${b-a+1}/12 × 100% = ${pct(S.acuan)}`;
  const body = steps([
    {t:"Identitas kode", d:path||"(tingkat teratas)", r:kode, x:`<div>${namaK(r)}</div><div class="ds">${tkNama(n)} · ${r.n_rinci} rekening rinci di bawahnya${selAda()?" (hanya yang Anda pilih"+(ppAktif()?" / PPKOM "+esc(S.ppkom):"")+")":""}. Nama ${r.nama_ada?"dari "+esc(m.meta.pagu_sumber):"tidak ada di Master Rekening/LPJ, jadi hanya kode yang ditampilkan"}.</div>`},
    {t:`${LT("pagu")} = Σ ${LT("pagu").toLowerCase()} rekening rinci`, f:`Σ ${r.n_rinci} rekening rinci = ${fmt(r.pagu)}`, r:rp(r.pagu),
       x: g && !selAda() ? `<div class="ds">Pagu tercetak di sumber pagu untuk ${kode}: ${fmt(g.pagu)} ${g.pagu===r.pagu?`<span class="pill p-ok">COCOK</span>`:`<span class="pill p-fail">BEDA ${fmt(g.pagu-r.pagu)}</span>`}</div>` : ""},
    {t:isPend()?"Realisasi = Σ penerimaan":`Realisasi = ${LT("ls")} + ${LT("gu")}`, d:`Transaksi BKU berkode di bawah ${kode}, ${isTgl()?`tanggal ${tglID(S.tglA)} s.d. ${tglID(S.tglB)}`:periodeTxt()}.`, f:isPend()?`Σ ${fmt(row.real)}`:`${fmt(row.ls)} + ${fmt(row.gu)}`, r:rp(row.real)},
    {t:`% ${LT("serap").toLowerCase()} & sisa`, f: r.pagu?`${fmt(row.real)} ÷ ${fmt(r.pagu)} × 100 = ${pct(row.pct)}<br>Sisa = ${fmt(r.pagu)} − ${fmt(row.real)} = ${fmt(row.sisa)}`:"Pagu = 0 → tidak dapat dihitung"},
    {t:"Bandingkan dengan acuan", d:`${acuanTxt}; toleransi ${S.tol} poin.`, x:`<div style="margin-top:6px"><span class="pill ${STATUS_PILL[row.status]}">${row.status}</span></div>`},
    ...(n<TKMAX() ? [{t:`Rincian tingkat ${n+1} (${Tingkat.NAMA_TINGKAT[n+1]}) · ${anak.length} kode`, x:`<table><thead><tr><th class="nosort">Kode</th><th class="nosort">Nama</th><th class="n nosort">Pagu</th><th class="n nosort">Realisasi</th><th class="n nosort">%</th><th class="n nosort">Kontribusi</th></tr></thead>
       <tbody>${[...anak].sort((x,y)=>y.real-x.real).map(x=>`<tr class="clk" onclick="bukaKode('${x.kode}')"><td>${x.kode}</td><td>${namaK(x)}</td><td class="n">${fmt(x.pagu)}</td><td class="n">${fmt(x.real)}</td><td class="n">${pct(x.pct)}</td><td class="n">${pct(row.real?x.real/row.real*100:null)}</td></tr>`).join("")}</tbody>
       <tfoot><tr><td colspan="2">Σ tingkat ${n+1}</td><td class="n">${fmt(sA("pagu"))}</td><td class="n">${fmt(sA("real"))}</td><td></td><td></td></tr></tfoot></table>
       <div class="ds">${cekAnak?`<span class="pill p-ok">COCOK</span> jumlah tingkat ${n+1} = ${kode} (${isPend()?"target, realisasi":"pagu, LS, UP/GU"})`:`<span class="pill p-fail">TIDAK COCOK</span> periksa data`}</div>`}] : []),
  ]) + `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
     ${n<TKMAX()?`<button class="btn" onclick="drillTurun('${kode}')">⤵ Telusuri ke tingkat ${n+1}</button>`:""}
     <button class="btn" onclick="analisisRek('${kode}')">✨ Analisis biaya tingkat ${n}</button>
     ${n>1?`<button class="btn sm ghost" onclick="tingkatDrawer('${parents(kode).slice(-1)[0]}')">⤴ Induk ${parents(kode).slice(-1)[0]}</button>`:""}
     <button class="btn sm ghost" onclick="ekspor('rekening_excel','${kode}')">⬇ Excel</button><button class="btn sm ghost" onclick="ekspor('rekening_pdf','${kode}')">⬇ PDF</button></div>`;
  openDrawer(`<div class="t1">${esc(namaT(r))}</div><div class="t2">${kode} · ${tkNama(n)} · ${periodeTxt()} ${m.meta.tahun}</div>`, body);
}

function txDrawer(i){
  const t=S.tx[i], m=S.model; if(!t) return;
  const prev = i>0 ? S.tx[i-1].saldo : (m.meta.saldo_awal||0);
  const pot = (m.meta.potongan||[]).find(p=>p.id===t.potongan);
  const calc = prev + t.terima - t.keluar;
  const same = S.tx.filter(x=>x.bukti===t.bukti);
  const rek = m.rekening.find(r=>r.kode===t.kode);
  const alasan = {LS:"Kode 5.x dengan Penerimaan = Pengeluaran → belanja LS (SP2D langsung ke pihak ketiga, dicatat masuk-keluar di BKU).",
    GU:"Kode 5.x hanya Pengeluaran → belanja dibayar dari kas UP/GU bendahara.",
    SP2D_GU:"Kode 5.x hanya Penerimaan → SP2D GU (penggantian uang persediaan). Bukan belanja; tidak dihitung realisasi.",
    SP2D_UP:"Kode 1.1.x Penerimaan → SP2D Uang Persediaan awal.",
    PAJAK_LS:"Kode 2.1.x dengan Penerimaan = Pengeluaran → pajak/iuran atas LS yang langsung dipotong & disetor.",
    PAJAK_PUNGUT:"Kode 2.1.x hanya Penerimaan → pajak dipungut dari belanja GU, belum disetor.",
    PAJAK_SETOR:"Kode 2.1.x hanya Pengeluaran → setoran pajak yang dipungut sebelumnya.",
    SETOR_UP:"Kode 1.1.x hanya Pengeluaran → setoran sisa UP/GU ke kas (akhir tahun). Bukan belanja.",
    CP_LS:"No Bukti …/CP/… atau …/KP/… (Contra Pos) dengan Penerimaan = Pengeluaran → setor kembali belanja LS. Mengurangi realisasi rekening ini (seperti 'Setor Kembali' di LPJ).",
    CP_GU:"No Bukti …/CP/… atau …/KP/… (Contra Pos) hanya Penerimaan → setor kembali belanja UP/GU. Mengurangi realisasi rekening ini.", LAIN:"Pola tidak dikenali — perlu dicek manual.",
    TERIMA:"Kode 4.x hanya Penerimaan → penerimaan pendapatan (TBP/SKRD). Dihitung sebagai realisasi rekening ini.",
    SA:"No Bukti …/SA/… = saldo awal tahun (sisa dari tahun lalu). Dihitung sebagai penerimaan, sama dengan kolom 'Sampai dengan Bulan Lalu' di LPJ Pendapatan SIPD.",
    SETOR:"Kode 4.x hanya Pengeluaran → penyetoran penerimaan ke kas daerah (STS). Bukan pengurang realisasi; mengurangi saldo kas bendahara.",
    NOL:"Baris bernilai 0 (placeholder sub-kode)."}[t.jenis];
  const body = steps([
    {t:"Lokasi di file sumber", x:`<div class="kv">${pot && m.meta.potongan.length>1 ? `<div>File</div><div>${esc(pot.nama)} <small class="muted">(${tglID(pot.tgl_awal)}–${tglID(pot.tgl_akhir)})</small></div>` : ""}<div>Sheet</div><div>${esc(m.meta.sheet)}</div><div>Baris Excel</div><div>${t.row}</div><div>Halaman BKU</div><div>${t.halaman}</div><div>No urut BKU</div><div>${t.no}${t.no_asli && t.no_asli!==t.no ? ` <small class="muted">(No di file asal: ${t.no_asli})</small>` : ""}</div></div>`},
    {t:"Isi baris", x:`<div class="kv"><div>Tanggal</div><div>${tglID(t.tanggal)}</div><div>No Bukti</div><div>${esc(t.bukti)}</div><div>Uraian</div><div>${esc(t.uraian)}</div><div>Kode Rekening</div><div>${esc(kodeTampil(t))}${t.kode_asli&&t.kode_asli!==t.kode?` <small class="muted">(rekening master ${esc(t.kode)})</small>`:""}${rek?` · <a href="#" onclick="rekDrawer('${t.kode}');return false">${esc(rek.nama)}</a>`:""}</div><div>Penerimaan</div><div>${rp(t.terima)}</div><div>Pengeluaran</div><div>${rp(t.keluar)}</div></div>`},
    {t:"Klasifikasi", r:m.jenis_label[t.jenis], d:alasan},
    {t:"Uji saldo berjalan", f:`Saldo sebelumnya + Penerimaan − Pengeluaran<br>= ${fmt(prev)} + ${fmt(t.terima)} − ${fmt(t.keluar)} = ${fmt(calc)}`,
       x:`<div style="margin-top:6px">Saldo tercetak: <b>${fmt(t.saldo)}</b> ${calc===t.saldo?`<span class="pill p-ok">COCOK</span>`:`<span class="pill p-fail">SELISIH ${fmt(t.saldo-calc)}</span>`}</div>`},
    {t:`Baris lain dengan No Bukti yang sama (${same.length})`, x:`<table>${same.map(x=>`<tr class="clk ${x.idx===i?"hl":""}" onclick="txDrawer(${x.idx})"><td>${x.no}</td><td>${esc(x.uraian)}<br><small class="muted">${x.kode} · ${m.jenis_label[x.jenis]}</small></td><td class="n">${x.terima?"+"+fmt(x.terima):""}<br>${x.keluar?"−"+fmt(x.keluar):""}</td></tr>`).join("")}</table>
       <div class="ds">Σ Penerimaan ${fmt(same.reduce((a,x)=>a+x.terima,0))} · Σ Pengeluaran ${fmt(same.reduce((a,x)=>a+x.keluar,0))}</div>`},
  ]);
  openDrawer(`<div class="t1">Transaksi No ${t.no}</div><div class="t2">${tglID(t.tanggal)} · ${esc(t.bukti)}</div>`, body);
}

function bulanDrawer(b){
  const m=S.model, x=bulananP()[b-1];
  const sb = selBulanan(); const xs = sb.b[b-1];
  let kum=0; for(let i=0;i<b;i++) kum+=sb.b[i].ls+sb.b[i].gu;
  const rows = REK().filter(r=>inSel(r.kode)).map(r=>({kode:r.kode,nama:r.nama,v:r.ls[b-1]+r.gu[b-1]})).filter(r=>r.v).sort((p,q)=>q.v-p.v);
  const body = steps([
    {t:"Belanja LS bulan ini", d:selAda()?esc(filtTxt()):"", r:rp(xs.ls)}, {t:"Belanja UP/GU bulan ini", r:rp(xs.gu)},
    {t:"Total belanja bulan ini", f:`${fmt(xs.ls)} + ${fmt(xs.gu)}`, r:rp(xs.ls+xs.gu)},
    {t:"Kumulatif s.d. bulan ini", f:`Σ ${isTgl()?tglID(S.tglA):"Januari"}..${BLN[b-1]} = ${fmt(kum)}; ÷ pagu ${fmt(sb.pagu)} × 100`, r:pct(sb.pagu?kum/sb.pagu*100:null)},
    {t:"Arus kas bendahara (semua rekening)", x:`<div class="kv"><div>SP2D UP</div><div>${rp(x.sp2d_up)}</div><div>SP2D GU diterima</div><div>${rp(x.sp2d_gu)}</div><div>Pajak dipungut (GU)</div><div>${rp(x.pajak_pungut)}</div><div>Pajak disetor (GU)</div><div>${rp(x.pajak_setor)}</div><div>Pajak atas LS</div><div>${rp(x.pajak_ls)}</div><div>Saldo akhir bulan</div><div>${x.saldo_akhir===null?"-":rp(x.saldo_akhir)}</div><div>Jumlah baris BKU</div><div>${x.n}</div></div>`},
    {t:`Rekening dengan belanja bulan ini (${rows.length})`, x:`<table>${rows.map(r=>`<tr class="clk" onclick="rekDrawer('${r.kode}')"><td>${r.kode}</td><td>${esc(r.nama)}</td><td class="n">${fmt(r.v)}</td></tr>`).join("")}</table>`},
  ]);
  openDrawer(`<div class="t1">${BLN[b-1]} ${m.meta.tahun}</div><div class="t2">Rincian bulanan${isTgl()?` · hanya transaksi ${tglID(S.tglA)} s.d. ${tglID(S.tglB)}`:""}</div>`, body);
}

/* ---------------- TRANSAKSI */
function sortTx(k){ S.txSort = {k, d: S.txSort.k===k ? -S.txSort.d : 1}; renderTransaksi(); }
function renderTransaksi(){
  if (!S.model) return;
  const q=S.txQ.toLowerCase(), min = S.txMin? Math.round(parseFloat(S.txMin)*100):0;
  const [a,b] = range();
  let rows = S.tx.filter(t=>{
    if (S.txJenis==="BELANJA" ? !isReal(t) : (S.txJenis && t.jenis!==S.txJenis)) return false;
    if (S.txBulan==="periode" ? !inPer(t) : (S.txBulan && t.bulan!==+S.txBulan)) return false;
    if (S.txKode && !t.kode.startsWith(S.txKode)) return false;
    if ((selAda() || S.tkInduk) && !inSel(t.kode)) return false;
    if (min && Math.max(t.terima,t.keluar)<min) return false;
    if (q && !(t.uraian.toLowerCase().includes(q) || t.bukti.toLowerCase().includes(q) || t.kode.includes(q) || String(t.no)===q)) return false;
    return true; });
  rows = sortRows(rows, S.txSort);
  S.txFiltered = rows;
  const show = rows.slice(0, S.txLimit);
  const sT = rows.reduce((s,t)=>s+t.terima,0), sK = rows.reduce((s,t)=>s+t.keluar,0);
  const focus = document.activeElement && document.activeElement.id;
  const jen = Object.entries(S.model.jenis_label);
  $("#transaksi").innerHTML = `<h2>Transaksi BKU</h2>${selBanner()}
  <div class="filters">
    <input type="search" id="txQ" placeholder="Cari uraian / no bukti / kode / no…" value="${esc(S.txQ)}">
    <select id="txJenis"><option value="">Semua jenis</option><option value="BELANJA" ${S.txJenis==="BELANJA"?"selected":""}>${isPend()?"Penerimaan (TBP/SKRD + saldo awal)":"Belanja (LS + UP/GU)"}</option>${jen.map(([k,v])=>`<option value="${k}" ${k===S.txJenis?"selected":""}>${v}</option>`).join("")}</select>
    <select id="txBulan"><option value="">Semua bulan</option><option value="periode" ${S.txBulan==="periode"?"selected":""}>Periode terpilih (${periodeTxt()})</option>${BLN.map((x,i)=>`<option value="${i+1}" ${String(i+1)===String(S.txBulan)?"selected":""}>${x}</option>`).join("")}</select>
    <input id="txKode" placeholder="Awalan kode, mis. 5.1.02" value="${esc(S.txKode)}" style="width:170px">
    <input id="txMin" type="number" placeholder="Nilai min (Rp)" value="${esc(S.txMin)}" style="width:130px">
    <span class="count">${rows.length.toLocaleString("id-ID")} baris · Σ Penerimaan ${fmt(sT)} · Σ Pengeluaran ${fmt(sK)}</span>
  </div>
  <div class="tw"><table><thead><tr>${th("No","no",S.txSort,"","sortTx")}${th("Tanggal","tanggal",S.txSort,"","sortTx")}${th("No Bukti","bukti",S.txSort,"","sortTx")}${th("Uraian","uraian",S.txSort,"","sortTx")}${th("Kode","kode",S.txSort,"","sortTx")}${th("Jenis","jenis",S.txSort,"","sortTx")}${th("Penerimaan","terima",S.txSort,"n","sortTx")}${th("Pengeluaran","keluar",S.txSort,"n","sortTx")}${th("Saldo","saldo",S.txSort,"n","sortTx")}</tr></thead>
  <tbody>${show.map(t=>`<tr class="clk" onclick="txDrawer(${t.idx})"><td>${t.no}</td><td>${tglID(t.tanggal)}</td><td>${esc(t.bukti)}</td><td>${esc(t.uraian)}</td><td>${kodeTampil(t)}</td><td><span class="pill ${t.jenis==="LS"||t.jenis==="TERIMA"?"p-ls":t.jenis==="GU"||t.jenis==="SA"?"p-gu":"p-x"}">${t.jenis}</span></td><td class="n">${t.terima?fmt(t.terima):""}</td><td class="n">${t.keluar?fmt(t.keluar):""}</td><td class="n">${fmt(t.saldo)}</td></tr>`).join("")}</tbody>
  <tfoot><tr><td colspan="6">JUMLAH ${rows.length.toLocaleString("id-ID")} baris${rows.length>show.length?` (ditampilkan ${show.length}) <button class="btn sm ghost" onclick="S.txLimit+=1000;renderTransaksi()">Tampilkan 1.000 lagi</button>`:""}</td><td class="n">${fmt(sT)}</td><td class="n">${fmt(sK)}</td><td></td></tr></tfoot></table></div>`;
  const bind=(id,key,ev="oninput")=>{ $(id)[ev]=e=>{ S[key]=e.target.value; S.txLimit=300; renderTransaksi(); }; };
  bind("#txQ","txQ"); bind("#txJenis","txJenis","onchange"); bind("#txBulan","txBulan","onchange"); bind("#txKode","txKode"); bind("#txMin","txMin");
  if (focus && ["txQ","txKode","txMin"].includes(focus)){ const i=$("#"+focus); i.focus(); try{i.setSelectionRange(i.value.length,i.value.length);}catch(e){} }
}

/* ---------------- BULANAN */
function renderBulanan(){
  const m=S.model; let kum=0; const sb = selBulanan(), all = !selAda() && !S.tkInduk;
  const rows = bulananP().map((b,i)=>{ const ls=sb.b[i].ls, gu=sb.b[i].gu; kum+=ls+gu;
     return all ? {...b, tot:ls+gu, kum} : {bulan:b.bulan, nama:b.nama, ls, gu, tot:ls+gu, kum, sp2d_gu:0, pajak_pungut:0, pajak_setor:0, pajak_ls:0, n:sb.b[i].n, saldo_akhir:null}; });
  const tpagu = sb.pagu;
  const T=k=>rows.reduce((a,r)=>a+r[k],0);
  $("#bulanan").innerHTML = `<h2>Rekap Bulanan ${m.meta.tahun}${isTgl()?` — hanya transaksi ${periodeTxt()}`:""}</h2>${selBanner()}${isTgl()?`<p class="note">Mode Tanggal: setiap bulan hanya berisi transaksi bertanggal ${tglID(S.tglA)} s.d. ${tglID(S.tglB)}; kumulatif dihitung sejak ${tglID(S.tglA)}.</p>`:""}${all?"":`<p class="note">Kolom kas & pajak hanya tersedia untuk semua rekening; kolom “Baris” = jumlah rekening terpilih yang ada belanja.</p>`}<div class="card" style="margin-bottom:14px">${chartBulanan(m, 1000, 260)}</div>
  <div class="tw"><table><thead><tr><th class="nosort">Bulan</th><th class="n nosort">LS</th><th class="n nosort">UP/GU</th><th class="n nosort">Total Belanja</th><th class="n nosort">Kumulatif</th><th class="n nosort">% Kum.</th><th class="n nosort">SP2D GU</th><th class="n nosort">Pajak dipungut</th><th class="n nosort">Pajak disetor</th><th class="n nosort">Pajak LS</th><th class="n nosort">Baris</th><th class="n nosort">Saldo akhir</th></tr></thead>
  <tbody>${rows.map(r=>`<tr class="clk" onclick="bulanDrawer(${r.bulan})"><td>${r.nama}</td><td class="n">${fmt(r.ls)}</td><td class="n">${fmt(r.gu)}</td><td class="n"><b>${fmt(r.tot)}</b></td><td class="n">${fmt(r.kum)}</td><td class="n">${pct(tpagu?r.kum/tpagu*100:null)}</td><td class="n">${fmt(r.sp2d_gu)}</td><td class="n">${fmt(r.pajak_pungut)}</td><td class="n">${fmt(r.pajak_setor)}</td><td class="n">${fmt(r.pajak_ls)}</td><td class="n">${r.n}</td><td class="n">${r.saldo_akhir===null?"-":fmt(r.saldo_akhir)}</td></tr>`).join("")}</tbody>
  <tfoot><tr><td>JUMLAH</td><td class="n">${fmt(T("ls"))}</td><td class="n">${fmt(T("gu"))}</td><td class="n">${fmt(T("tot"))}</td><td></td><td></td><td class="n">${fmt(T("sp2d_gu"))}</td><td class="n">${fmt(T("pajak_pungut"))}</td><td class="n">${fmt(T("pajak_setor"))}</td><td class="n">${fmt(T("pajak_ls"))}</td><td class="n">${T("n")}</td><td></td></tr></tfoot></table></div>`;
}

/* ---------------- PAJAK */
function renderPajak(){
  const m=S.model; const T=k=>m.pajak.reduce((a,r)=>a+r[k],0);
  $("#pajak").innerHTML = `<h2>Pajak & Iuran (kode 2.1.x)</h2>
  <p class="note">Pajak/iuran bukan belanja: nilainya sudah termasuk di dalam nilai bruto belanja. Di BKU, pajak atas LS dicatat masuk = keluar; pajak atas GU dicatat “Utang …” (dipungut) lalu disetor.</p>
  <div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Kode</th><th class="nosort">Jenis</th><th class="n nosort">Dipungut (GU)</th><th class="n nosort">Disetor (GU)</th><th class="n nosort">Belum disetor</th><th class="n nosort">Atas LS</th></tr></thead>
  <tbody>${m.pajak.map(p=>`<tr><td>${p.kode}</td><td>${esc(p.nama)}</td><td class="n">${fmt(p.pungut)}</td><td class="n">${fmt(p.setor)}</td><td class="n">${p.sisa?`<span class="pill p-fail">${fmt(p.sisa)}</span>`:"0"}</td><td class="n">${fmt(p.ls)}</td></tr>`).join("")}</tbody>
  <tfoot><tr><td colspan="2">JUMLAH</td><td class="n">${fmt(T("pungut"))}</td><td class="n">${fmt(T("setor"))}</td><td class="n">${fmt(T("sisa"))}</td><td class="n">${fmt(T("ls"))}</td></tr></tfoot></table></div>
  <h3 style="margin-top:18px">Per bulan (dipungut / disetor / atas LS)</h3>
  <div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Jenis</th>${BLS.map(b=>`<th class="n nosort">${b}</th>`).join("")}</tr></thead>
  <tbody>${Object.entries(m.pajak_bulan).map(([k,a])=>`<tr><td>${esc(m.pajak_nama[k]||k)}</td>${a.map(v=>`<td class="n" title="dipungut / disetor / LS">${v[0]?fmt(v[0]):"–"}<br>${v[1]?fmt(v[1]):"–"}<br><small class="muted">${v[2]?fmt(v[2]):"–"}</small></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

/* ---------------- INTEGRITAS */
function renderIntegritas(){
  const m=S.model;
  const cell = v => typeof v==="number" && Math.abs(v)>=100 && Number.isInteger(v) ? fmt(v) : esc(Array.isArray(v)?v.join(", "):v);
  const dataTbl = d => { if(!d.length) return ""; const ks=Object.keys(d[0]).filter(k=>k!=="idx");
     return `<details><summary>Lihat ${d.length} baris data</summary><div class="tw" style="max-height:320px;margin-top:6px"><table><thead><tr>${ks.map(k=>`<th class="nosort">${k}</th>`).join("")}</tr></thead><tbody>${d.map(r=>`<tr ${r.idx!==undefined?`class="clk" onclick="txDrawer(${r.idx})"`:r.kode&&S.model.rekening.find(x=>x.kode===r.kode)?`class="clk" onclick="rekDrawer('${r.kode}')"`:""}>${ks.map(k=>`<td>${cell(r[k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`; };
  $("#integritas").innerHTML = `<h2>Integritas Data & Rekonsiliasi</h2>
  ${kotakMutu(m)}
  <p class="note">Aplikasi tidak memperbaiki data sumber. Setiap pemeriksaan dihitung ulang dari baris BKU dan dibandingkan dengan angka yang tercetak di file. Status “CEK” berarti perlu verifikasi manual, belum tentu salah.</p>
  ${m.meta.warnings.length?`<div class="alert warn"><b>Peringatan pembacaan:</b><br>${m.meta.warnings.map(esc).join("<br>")}</div>`:""}
  ${m.checks.map(c=>`<div class="card" style="margin-bottom:10px"><div style="display:flex;gap:10px;align-items:flex-start"><span class="pill p-${c.status}">${{ok:"LULUS",warn:"CEK",fail:"GAGAL"}[c.status]}</span><div style="flex:1"><b>${esc(c.judul)}</b><div class="ds" style="color:var(--mut);margin-top:3px">${esc(c.detail)}</div>${dataTbl(c.data)}</div></div></div>`).join("")}`;
}

/* ---------------- PANDUAN */
function renderPanduan(){
  const m=S.model;
  $("#panduan").innerHTML = `<div class="card panduan"><h2>Cara aplikasi menghitung</h2>
  <ol>
   <li><b>Sumber transaksi</b>: sheet “${esc(m.meta.sheet)}”. Baris transaksi = baris yang kolom No berisi angka. Judul kolom & nomor kolom (1 2 3 …) yang berulang tiap halaman dilewati. Angka teks “1.234,00” dibaca sebagai Rp 1.234 tanpa pembulatan (disimpan dalam sen).</li>
   <li><b>Klasifikasi</b>: kode 5.x dengan Penerimaan = Pengeluaran → <b>LS</b>; kode 5.x hanya Pengeluaran → <b>UP/GU</b>; kode 5.x hanya Penerimaan → <b>SP2D GU</b> (penggantian kas, bukan belanja); kode 2.1.x → pajak/iuran; kode 1.1.x Penerimaan → SP2D UP.</li>
   <li><b>Realisasi</b> rekening = Σ Pengeluaran baris LS + UP/GU dengan kode tersebut pada periode terpilih. Dicocokkan dengan LPJ fungsional bulan yang ada (Januari–Maret di file ini) dan hasilnya 100% sama per rekening.</li>
   <li><b>Pagu</b> = kolom “Jumlah Anggaran” dari sheet LPJ paling akhir (${esc(m.meta.pagu_sumber)}). Jika ada perubahan anggaran setelah bulan itu, pagu di aplikasi belum mencerminkannya.</li>
   <li><b>% Serapan</b> = Realisasi ÷ Pagu × 100. <b>Sisa</b> = Pagu − Realisasi.</li>
   <li><b>Acuan</b> default = linier (jumlah bulan dalam periode ÷ 12 × 100%). Ini asumsi monev sederhana; bisa diganti manual di kotak “Acuan %”. Status: Melebihi pagu (&gt;100%), Belum ada realisasi (0), Sesuai/di atas acuan (≥ acuan), Sedikit di bawah (≥ acuan − toleransi), Rendah (lebih kecil).</li>
   <li><b>Periode</b>: “s.d. bulan” = Januari sampai bulan terpilih (kumulatif); “hanya bulan” = bulan itu saja; “rentang bulan” = dari bulan A sampai bulan B. % serapan selalu dibagi pagu setahun.</li>
   <li><b>Mode Tanggal</b> (v1.5.0): tombol <i>Tanggal</i> di bilah filter. Isi tanggal awal dan akhir (rentang inklusif; satu hari = tanggal awal sama dengan akhir). Tanggal dibaca dari kolom Tanggal BKU (teks dd/mm/yyyy, hari dulu) dan disimpan sebagai yyyy-mm-dd, jadi tidak tertukar dengan format bulan/hari. Mode Tanggal menggantikan pilihan bulan (bukan filter tambahan): realisasi = transaksi bertanggal di dalam rentang saja. Acuan default = jumlah hari ÷ ${Tingkat.hariTahun(m.meta.tahun)} hari × 100%. Serapan s.d. tanggal & proyeksi akhir tahun memakai transaksi 1 Januari s.d. tanggal akhir. Tanggal akhir sebelum tanggal awal atau di luar tahun anggaran ditolak; tanggal di luar rentang data BKU diterima dengan catatan.</li>
   <li><b>Tingkat rekening 1–6</b> (v1.5.0): 1 Akun (5), 2 Kelompok (5.1), 3 Jenis (5.1.01), 4 Objek (5.1.01.01), 5 Rincian Objek (5.1.01.01.001), 6 Sub Rincian Objek = rekening rinci (5.1.01.01.001.00001). Pagu, LS, UP/GU tiap kode tingkat = jumlah rekening rinci di bawahnya, jadi total setiap tingkat selalu sama dengan total rinci (diperiksa di halaman Peringatan). Nama kode induk diambil dari Master Rekening (atau LPJ); bila tidak ada, hanya kode yang ditampilkan. Klik ⤵ untuk menelusuri ke tingkat di bawahnya, ⤴ untuk naik.</li>
   <li><b>Pilih rekening</b> (tombol 📁 di atas): satu, beberapa, atau semua rekening. Berlaku untuk dashboard, tabel, transaksi, rekap bulanan, dan ekspor.</li>
   <li><b>Perbandingan & Analisis</b>: membandingkan rekening pilihan (atau N terbesar) pada periode terpilih. Proyeksi akhir tahun: metode <i>tren</i> = realisasi s.d. bulan akhir + median 3 bulan terakhir × sisa bulan (bila periode memuat tanggal data BKU terbaru, ditambah perkiraan yang masih akan dibukukan pada bulan itu); <i>musiman</i> (aktif &lt; separuh bulan, mis. THR/gaji-13) dan <i>kontrak</i> (belanja modal 5.2) tidak diekstrapolasi. Lonjakan = bulan &gt; 2× median bulan aktif; bulan rendah = &lt; ¼ median. Status: proyeksi &gt; 100% pagu = risiko melampaui; ≥95% tepat sasaran; ≥85% sisa kecil; selain itu sisa besar. Ekspor menghitung ulang semua angka di Python dan mencocokkannya dengan layar.</li>
   <li><b>Master Rekening</b>: bila diimpor, pagu & nama rekening diambil dari master (menggantikan LPJ). Impor divalidasi dulu; data baru disimpan hanya setelah Anda menekan “Terapkan”.</li>
  </ol>
  <p class="note">${esc(m.app.nama)} v${esc(m.app.versi)}</p></div>`;
}

/* ---------------- pilih bulan & rekening */
function showDari(){ const md = $("#selMode").value, r = md === "rentang", tg = md === "tanggal"; $("#selDari").hidden = !r; $("#sdTxt").hidden = !r; $("#sdTo").hidden = !r;
  $("#selBulan").hidden = tg; $("#tglBox").hidden = !tg; updPerAktif();
  document.querySelectorAll("#segMode button").forEach(b=>b.classList.toggle("on", b.dataset.m===md));
  $("#selBulan").title = r ? "Bulan akhir" : (md==="bulan" ? "Bulan" : "Sampai bulan"); renderMChips(); }
/* chip 12 bulan: menyorot bulan yang masuk periode; klik = pilih bulan (Rentang: klik awal lalu akhir) */
function renderMChips(){
  const el = $("#mChips"); if (!el || !S.model) return;
  const md = $("#selMode").value, b = +$("#selBulan").value, d = +$("#selDari").value;
  let a = md==="sd" ? 1 : md==="bulan" ? b : Math.min(d,b), z = md==="rentang" ? Math.max(d,b) : b;
  if (md==="tanggal" && S.tglA){ a = +S.tglA.slice(5,7); z = +S.tglB.slice(5,7); }
  const ada = S.model.bulanan ? S.model.bulanan.map(x=>(x.ls||0)+(x.gu||0)>0) : [];
  el.innerHTML = BLS.map((n,i)=>`<button data-b="${i+1}" class="${i+1>=a&&i+1<=z?"in":""}${i+1===a||i+1===z?" ed":""}${ada.length&&!ada[i]?" kosong":""}"${S.mAwal===i+1?' data-awal="1"':""} title="${BLN[i]} ${S.model.meta.tahun}${ada.length&&!ada[i]?" (belum ada belanja)":""}">${n}</button>`).join("");
  el.querySelectorAll("button").forEach(x=>x.onclick=()=>klikBulan(+x.dataset.b));
}
function klikBulan(n){
  const md = $("#selMode").value;
  if (md==="tanggal"){ const y=S.model.meta.tahun, last=new Date(y, n, 0).getDate(), mm=String(n).padStart(2,"0");
    $("#tglA").value=`${y}-${mm}-01`; $("#tglB").value=`${y}-${mm}-${last}`; terapkanTgl(); return; }
  if (md==="rentang"){
    if (!S.mAwal){ S.mAwal = n; $("#selDari").value = n; $("#selBulan").value = n; }
    else { const a=Math.min(S.mAwal,n), z=Math.max(S.mAwal,n); $("#selDari").value=a; $("#selBulan").value=z; S.mAwal=null; }
  } else { $("#selBulan").value = n; S.mAwal = null; }
  updPeriode();
}
/* label periode aktif (selalu terlihat di bilah filter) */
function updPerAktif(){ const el=$("#perAktif"); if(!el) return; if(!S.model){ el.textContent=""; return; }
  const md = {sd:"kumulatif s.d. bulan", bulan:"satu bulan", rentang:"rentang bulan", tanggal:"tanggal"}[S.mode];
  el.innerHTML = `Periode aktif: <b>${esc(periodeTxt())} ${S.model.meta.tahun}</b> <small>(${md}${isTgl()?`, ${Tingkat.hari(S.tglA,S.tglB)} hari, inklusif`:""})</small>`; }
/* mode Tanggal: validasi dulu; bila tidak valid, periode lama tetap dipakai dan pesan merah tampil */
function terapkanTgl(){
  const v = Tingkat.validasi($("#tglA").value, $("#tglB").value, S.model.meta), msg = $("#tglMsg");
  if (!v.ok){ msg.innerHTML = `<span class="terr">✖ ${esc(v.err)} Periode tetap ${esc(periodeTxt())}.</span>`; return false; }
  S.tglA = v.a; S.tglB = v.b; S.tglCat = v.cat;
  msg.innerHTML = v.cat.map(c=>`<span class="twarn">ⓘ ${esc(c)}</span>`).join(" ");
  updPeriode(); return true;
}
function updTingkatBar(){ const el=$("#segTk"); if(!el) return;
  el.querySelectorAll("button").forEach(b=>{ b.classList.toggle("on", +b.dataset.t===S.tingkat); b.hidden = +b.dataset.t > TKMAX(); if (+b.dataset.t===6) b.textContent = isPend() ? "6 Sub Rincian" : "6 Rinci"; });
  const p=$("#tkPath"); if(!p) return;
  if (!S.tkInduk){ p.innerHTML = `<span class="muted" style="margin:0">contoh kode: ${isPend()?(CONTOH_P[S.tingkat]||""):Tingkat.CONTOH[S.tingkat]}</span>`; return; }
  p.innerHTML = `di bawah <b>${S.tkInduk}</b> ${esc(grupNama(S.tkInduk)===S.tkInduk?"":grupNama(S.tkInduk))} <i title="Hapus fokus induk" onclick="setTingkat(S.tingkat,null)">×</i>`; }
function updPPBar(){ // v2.3.0: baris PPKOM di bilah filter (hanya Tahun Berjalan Belanja)
  const row=$("#ppRow"), el=$("#ppChips"); if(!row||!el) return;
  const tampil = !!S.model && !isPend() && !S.gab && TB_BELANJA.has(S.page);
  row.hidden = !tampil; if (!tampil) return;
  if (!ppSiap()){ el.innerHTML = `<span class="muted" style="margin:0">Master Rekening yang aktif belum memuat kolom PPKOM/PPTK. Impor master format baru di <a href="#" onclick="go('master');return false">Data & Mutu → Master Rekening</a> untuk memakai filter ini.</span>`; return; }
  const L = ppDaftar(), [a,b] = range();
  const realP = k => { let v=0; for (const r of REK()) if ((r.ppkom||TANPA_PP)===k) for(let i=a-1;i<b;i++) v+=r.ls[i]+r.gu[i]; return v; };
  el.innerHTML = `<button class="rchip ppc ${!S.ppkom?"on":""}" onclick="setPP(null)">Semua PPKOM <small>(${S.model.rekening.length} rek)</small></button>` +
    L.map(x=>{ const rr = realP(x.ppkom); return `<button class="rchip ppc ${S.ppkom===x.ppkom?"on":""} ${x.ppkom===TANPA_PP?"pptanpa":""}" data-pp="${esc(x.ppkom)}" title="${esc(x.ppkom)}${x.pptk.length?" · PPTK "+esc(x.pptk.join(", ")):""} · ${x.n} rekening · pagu ${rp(x.pagu)} · realisasi ${periodeTxt()} ${rp(rr)}">${esc(x.ppkom)} <small>(${x.n} rek · ${pct(x.pagu?rr/x.pagu*100:null)})</small></button>`; }).join("");
  el.querySelectorAll("button[data-pp]").forEach(btn=>btn.onclick = ()=>setPP(S.ppkom===btn.dataset.pp ? null : btn.dataset.pp));
}
function updBtnRek(){ const el=$("#rekChips"); if(!el||!S.model) return;
  $("#btnRekAll").disabled = !S.sel;
  if (!S.sel){ el.innerHTML = ppAktif() ? `<span class="rchip all">✔ Semua rekening PPKOM ini (${S.model.rekening.filter(r=>inPP(r.kode)).length})</span>` : `<span class="rchip all">✔ Semua rekening (${S.model.rekening.length})</span>`; return; }
  const ks = [...S.sel], nm = k=>{ const r=S.model.rekening.find(x=>x.kode===k); return r?r.nama:""; };
  el.innerHTML = ks.slice(0,6).map(k=>`<span class="rchip" title="${esc(k+" "+nm(k))}"><b>${esc(k)}</b> ${esc(nm(k).length>38?nm(k).slice(0,37)+"…":nm(k))}<i data-k="${esc(k)}" title="Buang dari pilihan">×</i></span>`).join("")
    + (ks.length>6 ? `<span class="rchip more" id="rcMore">+${ks.length-6} lainnya</span>` : "");
  el.querySelectorAll("i[data-k]").forEach(i=>i.onclick=e=>{ e.stopPropagation(); pickOne(i.dataset.k,false); });
  const mo=$("#rcMore"); if (mo) mo.onclick=e=>{ e.stopPropagation(); togglePop(true); };
}
function setSel(set){ S.sel = (set && set.size) ? new Set(set) : null; S.txLimit = 300; renderAll(); if (!$("#rekPop").hidden) renderPop(); }
function togglePop(buka){ const p=$("#rekPop"); if(!S.model) return; p.hidden = buka===undefined ? !p.hidden : !buka; if(!p.hidden){ renderPop(); } }
function renderPop(){
  const m=S.model, q=S.popQ.toLowerCase();
  const list = m.rekening.filter(r=>inPP(r.kode) && (!q || r.kode.includes(q) || r.nama.toLowerCase().includes(q)));   // v2.3.0: hanya rekening PPKOM terpilih
  const grp = {}; list.forEach(r=>{ const g=r.kode.split(".").slice(0,3).join("."); (grp[g] ||= []).push(r); });
  const cur = S.sel || new Set();
  $("#rekPop").innerHTML = `<div class="ph"><span class="muted" style="margin:0;flex:1">${S.popQ?`${list.length} rekening cocok dengan “${esc(S.popQ)}”`:`${list.length} rekening${ppAktif()?" PPKOM "+esc(S.ppkom):""} · ketik di kotak cari untuk menyaring`}</span>
     <button class="btn sm" onclick="setSel(null)">Semua rekening</button>
     <button class="btn sm ghost" onclick="pickAll(true)" title="Tambahkan semua hasil pencarian">+ Hasil cari</button>
     <button class="btn sm ghost" onclick="pickAll(false)" title="Buang semua hasil pencarian dari pilihan">− Hasil cari</button></div>
   <div class="pl">${Object.entries(grp).map(([g,rs])=>{ const allIn = rs.every(r=>cur.has(r.kode));
      return `<label class="it grp"><input type="checkbox" ${allIn?"checked":""} onchange="pickGrp('${g}',this.checked)"><span>${g} · ${esc(grupNama(g))} <small>(${rs.length})</small></span></label>`+
      rs.map(r=>`<label class="it"><input type="checkbox" ${cur.has(r.kode)?"checked":""} onchange="pickOne('${r.kode}',this.checked)"><span>${r.kode}<br><small>${esc(r.nama)}</small></span></label>`).join(""); }).join("") || `<div class="note" style="padding:10px">Tidak ada rekening cocok.</div>`}</div>
   <div class="pf"><span>${S.sel ? S.sel.size+" dipilih" : "Semua rekening ("+m.rekening.length+")"} · centang satu untuk analisis per rekening</span><button class="btn sm" onclick="$('#rekPop').hidden=true">Selesai</button></div>`;
}
function pickOne(k, on){ const s = new Set(S.sel || []); on ? s.add(k) : s.delete(k); setSel(s); }
function pickGrp(g, on){ const q=S.popQ.toLowerCase(); const s = new Set(S.sel || []);
  S.model.rekening.filter(r=>r.kode.startsWith(g+".") && inPP(r.kode) && (!q || r.kode.includes(q) || r.nama.toLowerCase().includes(q))).forEach(r=> on ? s.add(r.kode) : s.delete(r.kode)); setSel(s); }
function pickAll(on){ const q=S.popQ.toLowerCase(); const s = new Set(S.sel || []);
  S.model.rekening.filter(r=>inPP(r.kode) && (!q || r.kode.includes(q) || r.nama.toLowerCase().includes(q))).forEach(r=> on ? s.add(r.kode) : s.delete(r.kode)); setSel(s); }

/* ---------------- MASTER REKENING */
async function loadMaster(){ const r = await api("master_info"); S.master = (r && r.ok) ? r : {aktif:false, demo:!(r&&r.ok)}; renderMaster(); }
function renderMaster(){
  const el = $("#master"); if (!el) return;
  const mi = S.master || {aktif:false}, m = S.model;
  $("#navMaster").textContent = mi.aktif ? "aktif" : "";
  const q = (S.masterQ||"").toLowerCase();
  const rows = (mi.rows||[]).filter(r=>!q || r.kode.includes(q) || (r.nama||"").toLowerCase().includes(q) || (r.ppkom||"").toLowerCase().includes(q) || (r.pptk||"").toLowerCase().includes(q));
  el.innerHTML = `<h2>Master Rekening</h2>
  <div class="grid g2"><div class="card">
    <h3>Sumber pagu yang dipakai sekarang</h3>
    <div class="res" style="font-size:14px">${m ? esc(m.meta.pagu_sumber) : (mi.aktif ? "Master Rekening" : "-")}</div>
    ${mi.aktif ? `<div class="kv" style="margin-top:8px"><div>File impor</div><div>${esc(mi.file)}</div><div>Sheet</div><div>${esc(mi.sheet)}</div><div>Diimpor</div><div>${esc(mi.diimpor)}</div><div>Rekening rinci</div><div>${(mi.rows||[]).filter(r=>r.rinci).length}</div><div>Total pagu</div><div><b>${rp(mi.total)}</b></div>${!isPend()?`<div>PPKOM / PPTK</div><div>${mi.ada_ppkom?`ada · ${new Set((mi.rows||[]).filter(r=>r.rinci&&r.ppkom).map(r=>r.ppkom)).size} PPKOM, ${(mi.rows||[]).filter(r=>r.rinci&&!r.ppkom).length} rinci tanpa PPKOM`:`<span style="color:#9a5c0c">tidak ada (format lama) — filter PPKOM tidak tersedia</span>`}</div>`:""}<div>Disimpan di</div><div><small>${esc(mi.path)}</small></div></div>`
      : `<p class="note">Belum ada Master Rekening. Pagu diambil dari sheet LPJ di file BKU (bila ada). Bila file BKU tidak punya sheet LPJ, semua rekening akan berstatus “Tanpa pagu”.</p>`}
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
      <button class="btn" onclick="masterImpor()">📥 Impor Excel</button>
      <button class="btn ghost" onclick="masterTemplate()">⬇ ${mi.aktif||m ? "Ekspor master / template" : "Unduh template"}</button>
      ${mi.aktif ? `<button class="btn ghost" onclick="masterHapusTanya()">🗑 Hapus master</button>` : ""}
    </div></div>
   <div class="card"><h3>Format file impor (baku)</h3>
    <ul style="margin:0;padding-left:18px">
     <li>Format baku (v2.3.0) = <b>Master rekening.xlsx</b>: LPJ Fungsional Pengeluaran BLUD dari SIPD + kolom <b>PPKOM</b> dan <b>PPTK</b> di paling kanan. File itu bisa langsung diimpor tanpa diubah.</li>
     <li>Yang dibaca: <b>Kode Rekening</b>, <b>Nama Rekening</b>, <b>Jumlah Anggaran</b> (= pagu), <b>PPKOM</b>, <b>PPTK</b> (per rekening rinci). Kolom lain (SPJ-LS, UP/GU, TU, Total SPJ, %, Sisa Pagu) diabaikan.</li>
     <li>PPKOM dipakai untuk filter di <b>Tahun Berjalan Belanja</b> (Ringkasan, Per Rekening, Pola per Bulan, Analisis Grafik, Transaksi BKU, Kebutuhan & Hutang). Banding Tahun tidak berubah.</li>
     <li>Judul kolom dua tingkat yang berulang tiap halaman, nomor halaman, dan kaki laporan dilewati; semuanya dilaporkan per baris di laporan impor.</li>
     <li>Rekening rinci = kode 6 segmen, mis. <code>5.1.02.01.001.00024</code>. Baris induk (5, 5.1, 5.1.02, …) dan baris <i>Jumlah</i> dipakai untuk cek jumlah. Tombol Ekspor menghasilkan susunan yang sama.</li>
     <li>Ditolak bila: kode ganda, kode tidak valid, pagu kosong/bukan angka/negatif, atau ada dua kolom Jumlah Anggaran/Pagu. Format lama tanpa PPKOM/PPTK (LPJ SIPD saja, atau baris 1: Kode Rekening | Nama Rekening | Pagu) tetap diterima; filter PPKOM saja yang tidak tersedia.</li>
    </ul></div></div>
  ${mi.aktif ? `<div class="filters" style="margin-top:14px"><input type="search" id="mQ" placeholder="Cari kode / nama / PPKOM / PPTK…" value="${esc(S.masterQ||"")}"><span class="count">${rows.length} baris</span></div>
   <div class="tw"><table><thead><tr><th class="nosort">Kode</th><th class="nosort">Nama Rekening</th><th class="nosort">Tingkat</th><th class="n nosort">Jumlah Anggaran</th><th class="n nosort">Realisasi (${m?periodeTxt():"-"})</th>${mi.ada_ppkom||mi.ada_pptk?`<th class="nosort">PPKOM</th><th class="nosort">PPTK</th>`:""}</tr></thead>
   <tbody>${rows.map(r=>{ const rk = m && m.rekening.find(x=>x.kode===r.kode); const rr = rk ? rekapRowsAll().get(r.kode) : null;
     return `<tr ${rk?`class="clk" onclick="rekDrawer('${r.kode}')"`:""} style="${r.rinci?"":"font-weight:600;background:#f7f9fc"}"><td>${r.kode}</td><td>${esc(r.nama)}</td><td>${r.rinci?"Rinci":"Induk"}</td><td class="n">${fmt(r.pagu)}</td><td class="n">${rr?fmt(rr):""}</td>${mi.ada_ppkom||mi.ada_pptk?`<td>${r.rinci?(r.ppkom?esc(r.ppkom):`<span class="muted" style="margin:0">${TANPA_PP}</span>`):""}</td><td>${r.rinci?esc(r.pptk||""):""}</td>`:""}</tr>`; }).join("")}</tbody></table></div>` : ""}`;
  const i=$("#mQ"); if(i){ i.oninput = e=>{ S.masterQ=e.target.value; renderMaster(); const j=$("#mQ"); j.focus(); j.setSelectionRange(j.value.length,j.value.length); }; }
}
function rekapRowsAll(){ const [a,b]=range(); const mp=new Map(); for(const r of REK()){ let v=0; for(let i=a-1;i<b;i++) v+=r.ls[i]+r.gu[i]; mp.set(r.kode,v); } return mp; }
async function masterImpor(){
  loading(true, "Membaca & memvalidasi file master…");
  let r; try{ r = await api("master_impor"); } finally{ loading(false); }
  if (!r || r.batal) return;
  if (!r.ok){ alertBox("Impor gagal", r.error); return; }
  laporanImpor(r.laporan);
}
function laporanImpor(L){
  const P = L.perubahan || {};
  const li = a => a.map(x=>`<li>${esc(x)}</li>`).join("");
  const body = `
   <div class="alert ${L.ok?"warn":"fail"}" style="${L.ok?"background:#dff5e1;color:#17703d":""}"><b>${L.ok ? "Validasi lulus — belum disimpan." : `Impor DITOLAK: ${L.errors.length} error.`}</b> ${L.ok ? "Periksa ringkasan di bawah, lalu tekan Terapkan." : "Perbaiki file lalu impor ulang. Tidak ada data yang diubah."}</div>
   <div class="kv"><div>File</div><div>${esc(L.file)}</div><div>Sheet dipakai</div><div>${esc(L.sheet||"-")}</div><div>Baris judul</div><div>${L.baris_judul||"-"}</div>
     <div>Kolom terbaca</div><div>${Object.entries(L.kolom||{}).map(([k,v])=>`${k}: <b>${v||"—"}</b>`).join(" · ")}</div>
     <div>Rekening rinci</div><div>${(L.rinci||[]).length}</div><div>Baris induk</div><div>${(L.induk||[]).length}</div><div>Baris diabaikan</div><div>${L.dilewati}</div><div>Rinci ber-pagu 0</div><div>${L.n_nol||0}</div>
     <div>Cek baris “Jumlah”</div><div>${(L.cek_jumlah||[]).length ? L.cek_jumlah.map(c=>`baris ${c.baris}: ${rp(c.nilai)} ${c.cocok?"✔ cocok":"✖ TIDAK cocok"}`).join("; ") : "tidak ada baris Jumlah"}</div>
     <div>Total pagu (rinci)</div><div><b>${rp(L.total_pagu||0)}</b>${P.total_lama!=null?` <small class="muted">(sebelumnya ${rp(P.total_lama)}, selisih ${rp((L.total_pagu||0)-P.total_lama)})</small>`:""}</div></div>
   ${L.catatan_baca?`<div class="note" style="margin-top:8px">ℹ ${esc(L.catatan_baca)}</div>`:""}
   ${(L.info||[]).map(t=>`<div class="note" style="margin-top:6px">ℹ ${esc(t)}</div>`).join("")}
   ${(L.ppkom||[]).length?`<h3 style="margin-top:14px">PPKOM dan PPTK terbaca (${L.ppkom.length} PPKOM)</h3><table><thead><tr><th class="nosort">PPKOM</th><th class="nosort">PPTK</th><th class="n nosort">Rekening rinci</th><th class="n nosort">Jumlah Anggaran</th></tr></thead><tbody>${L.ppkom.map(g=>`<tr><td>${esc(g.ppkom)}</td><td>${esc(g.pptk.join(", ")||"-")}</td><td class="n">${g.n}</td><td class="n">${fmt(g.pagu)}</td></tr>`).join("")}</tbody><tfoot><tr><td colspan="2">JUMLAH</td><td class="n">${L.ppkom.reduce((a,g)=>a+g.n,0)}</td><td class="n">${fmt(L.ppkom.reduce((a,g)=>a+g.pagu,0))}</td></tr></tfoot></table>
     ${L.bku_tanpa_ppkom?(L.bku_tanpa_ppkom.length?`<div class="alert warn" style="margin-top:8px">${L.bku_tanpa_ppkom.length} rekening BKU berrealisasi tanpa PPKOM: ${L.bku_tanpa_ppkom.map(x=>`${x.kode} (${esc(x.alasan)})`).join(", ")}</div>`:`<div class="note" style="margin-top:8px">✔ Semua rekening BKU yang ada realisasinya punya PPKOM di file ini.</div>`):""}`:""}
   ${L.errors.length?`<h3 style="margin-top:14px;color:var(--fail)">Error (${L.errors.length})</h3><ul>${li(L.errors.slice(0,200))}</ul>${L.errors.length>200?`<div class="note">… ${L.errors.length-200} lainnya</div>`:""}`:""}
   ${L.warnings.length?`<h3 style="margin-top:14px;color:#8a6100">Peringatan (${L.warnings.length})</h3><ul>${li(L.warnings.slice(0,200))}</ul>`:""}
   ${L.ok?`<h3 style="margin-top:14px">Perubahan dibanding pagu yang berlaku sekarang</h3>
     <div class="kv"><div>Pagu berubah</div><div>${(P.berubah||[]).length} rekening</div><div>Kode baru</div><div>${(P.baru||[]).length}</div><div>Kode hilang</div><div>${(P.dihapus||[]).length}</div></div>
     ${(P.berubah||[]).length?`<details open><summary>Rincian pagu berubah</summary><table><thead><tr><th class="nosort">Kode</th><th class="n nosort">Lama</th><th class="n nosort">Baru</th><th class="n nosort">Selisih</th></tr></thead><tbody>${P.berubah.map(x=>`<tr><td>${x.kode}</td><td class="n">${fmt(x.lama)}</td><td class="n">${fmt(x.baru)}</td><td class="n">${fmt(x.baru-x.lama)}</td></tr>`).join("")}</tbody></table></details>`:""}
     ${(P.baru||[]).length?`<details><summary>Kode baru (${P.baru.length})</summary><div class="note">${P.baru.map(esc).join(", ")}</div></details>`:""}
     ${(P.dihapus||[]).length?`<details><summary>Kode hilang (${P.dihapus.length})</summary><div class="note">${P.dihapus.map(esc).join(", ")}</div></details>`:""}`:""}
   ${(L.diabaikan||[]).length?`<details><summary>Baris diabaikan beserta alasannya (${L.diabaikan.length})</summary><table><thead><tr><th class="nosort">Baris</th><th class="nosort">Isi</th><th class="nosort">Alasan</th></tr></thead><tbody>${L.diabaikan.map(x=>`<tr><td>${x.baris}</td><td>${esc(x.isi)}</td><td>${esc(x.alasan)}</td></tr>`).join("")}</tbody></table></details>`:""}
   ${(L.bku_tanpa_pagu||[]).length?`<details><summary>Kode di BKU tanpa pagu di file ini (${L.bku_tanpa_pagu.length})</summary><table><tbody>${L.bku_tanpa_pagu.map(x=>`<tr><td>${x.kode}</td><td>${esc(x.nama)}</td><td class="n">${fmt(x.realisasi)}</td></tr>`).join("")}</tbody></table></details>`:""}
   <div style="display:flex;gap:8px;margin-top:16px">
     <button class="btn" ${L.ok?"":"disabled"} onclick="masterTerapkan()">✔ Terapkan & simpan</button>
     <button class="btn ghost" onclick="api('master_batal');closeDrawer()">Batal</button></div>`;
  openDrawer(`<div class="t1">Laporan impor Master Rekening</div><div class="t2">${L.ok?"Menunggu konfirmasi":"Ditolak"}</div>`, body);
}
async function masterTerapkan(){
  loading(true, "Menyimpan master & menghitung ulang…");
  try{ const r = await api("master_terapkan");
    if (!r.ok){ alertBox("Gagal menerapkan", r.error); return; }
    closeDrawer(); await loadMaster(); if (r.model) setModelKeep(r.model); toast("Master Rekening diterapkan. Pagu dihitung ulang.");
  } finally{ loading(false); }
}
function masterHapusTanya(){
  openDrawer(`<div class="t1">Hapus Master Rekening?</div>`, `<p>Pagu akan kembali diambil dari sheet LPJ di file BKU (bila ada). File impor asli Anda tidak terhapus.</p>
   <div style="display:flex;gap:8px"><button class="btn" style="background:var(--fail)" onclick="masterHapus()">Ya, hapus</button><button class="btn ghost" onclick="closeDrawer()">Batal</button></div>`);
}
async function masterHapus(){
  loading(true, "Menghapus master…");
  try{ const r = await api("master_hapus"); if (!r.ok){ alertBox("Gagal", r.error); return; }
    closeDrawer(); await loadMaster(); if (r.model) setModelKeep(r.model); toast("Master Rekening dihapus."); }
  finally{ loading(false); }
}
async function masterTemplate(){
  const r = await api("master_template");
  if (r && r.ok) toast(`Tersimpan (${r.n} baris): ${r.path}`, 5000); else if (r && !r.batal) alertBox("Gagal", r.error);
}
function setModelKeep(m){ // ganti model tapi pertahankan periode, pilihan, & halaman
  const keep = {mode:S.mode, bulan:S.bulan, dari:S.dari, acuan:S.acuan, man:S.acuanManual, page:S.page, tglA:S.tglA, tglB:S.tglB, tglCat:S.tglCat};
  setModel(m); Object.assign(S, {mode:keep.mode, bulan:keep.bulan, dari:keep.dari, acuanManual:keep.man, tglA:keep.tglA, tglB:keep.tglB, tglCat:keep.tglCat});
  $("#tglA").value=S.tglA; $("#tglB").value=S.tglB;
  S.acuan = keep.man ? keep.acuan : acuanDefault();
  $("#selMode").value=S.mode; $("#selBulan").value=S.bulan; $("#selDari").value=S.dari; $("#inpAcuan").value=S.acuan; showDari();
  renderAll(); go(keep.page || "dashboard");
}

/* ---------------- ekspor: opsi periode/tingkat yang sama dengan layar (Python menghitung ulang) */
function opsiDasar(kode){
  const [a,b] = range();
  const o = {dari:a, sampai:b, acuan:S.acuan, toleransi:S.tol, rinci: selAda() ? S.model.rekening.filter(r=>inPick(r.kode)).map(r=>r.kode) : null,
    tingkat: kode ? Tingkat.tingkatKode(kode) : S.tingkat, induk: kode ? null : S.tkInduk};
  if (isTgl()){ o.tgl_dari = S.tglA; o.tgl_sampai = S.tglB; }
  return o;
}
/* ---------------- ekspor */
async function ekspor(jenis, kode){
  if (!S.model) return;
  const [a,b]=range();
  const rows = rekFiltered();
  const filt = [filtTxt(), S.tkInduk && `di bawah ${S.tkInduk}`, S.rekGrup && `kelompok ${S.rekGrup}`, S.rekStatus && `status ${S.rekStatus}`, S.rekQ && `cari "${S.rekQ}"`].filter(Boolean).join(", ");
  const opsi = {...opsiDasar(kode), judul_filter: filt || "semua rekening",
    kodes: filt ? rows.map(r=>r.kode) : null, kode,
    tx_idx: (S.page==="transaksi") ? S.txFiltered.map(t=>t.idx) : null,
    nama_file: kode ? `Rekening_${kode}_${periodeTxt().replace(/[^\w]+/g,"_")}.${jenis.endsWith("pdf")?"pdf":"xlsx"}`
                    : `Monev_P3A_${isPend()?"Pendapatan_":""}${S.model.meta.tahun}_${periodeTxt().replace(/[^\w]+/g,"_")}.${jenis==="pdf"?"pdf":"xlsx"}`};
  loading(true, "Menyiapkan file ekspor…");
  try{ const r = await api("ekspor", jenis, opsi);
    if (r && r.ok) toast("Tersimpan: " + r.path, 5000); else if (r && !r.batal) alertBox("Ekspor gagal", r.error); }
  finally{ loading(false); }
}

/* ---------------- event */
document.addEventListener("DOMContentLoaded", async ()=>{
  const gerbangP = gerbangLogin();   // penutup login tampil seketika
  document.querySelectorAll("nav a").forEach(a=>{ if (a.dataset.page !== "tanya") a.classList.add("disabled"); a.onclick=()=>go(a.dataset.page); });
  $("#btnOpen").onclick = $("#btnOpen2").onclick = ()=>openFile();
  $("#btnXls").onclick = ()=>ekspor("excel"); $("#btnPdf").onclick = ()=>ekspor("pdf");
  $("#dClose").onclick = closeDrawer; $("#overlay").onclick = closeDrawer;
  document.addEventListener("keydown", e=>{ if(e.key==="Escape"){ closeDrawer(); $("#rekPop").hidden=true; } });
  const upd = window.updPeriode = ()=>{ S.mode=$("#selMode").value; S.bulan=+$("#selBulan").value; S.dari=+$("#selDari").value; showDari();
     if (S.mode !== "tanggal") $("#tglMsg").innerHTML = "";
     if(!S.acuanManual){ S.acuan = acuanDefault(); $("#inpAcuan").value=S.acuan; }
     renderAll(); };
  $("#selMode").onchange = upd; $("#selBulan").onchange = upd; $("#selDari").onchange = upd;
  $("#btnRek").onclick = e=>{ e.stopPropagation(); togglePop(); };
  $("#btnRekAll").onclick = ()=>{ $("#fRekQ").value=""; S.popQ=""; setSel(null); };
  const rq = $("#fRekQ");
  rq.onfocus = ()=>togglePop(true);
  rq.oninput = ()=>{ S.popQ = rq.value.trim(); togglePop(true); };
  rq.onkeydown = e=>{ if (e.key==="Enter"){ const q=S.popQ.toLowerCase(); const hit=S.model.rekening.filter(r=>!q||r.kode.includes(q)||r.nama.toLowerCase().includes(q));
      if (q && hit.length===1){ pickOne(hit[0].kode, true); rq.value=""; S.popQ=""; renderPop(); } }
    else if (e.key==="Escape"){ $("#rekPop").hidden=true; rq.blur(); } };
  document.querySelectorAll("#segMode button").forEach(b=>b.onclick=()=>{
    if (b.dataset.m==="tanggal" && S.model && S.mode!=="tanggal"){ // mulai dari bulan-bulan periode sekarang (tidak dipotong ke data)
      const [a,z] = range(), y = S.model.meta.tahun; $("#tglA").value = `${y}-${String(a).padStart(2,"0")}-01`;
      $("#tglB").value = `${y}-${String(z).padStart(2,"0")}-${new Date(y, z, 0).getDate()}`;
      const v = Tingkat.validasi($("#tglA").value, $("#tglB").value, S.model.meta); S.tglA=v.a; S.tglB=v.b; S.tglCat=v.cat;
      $("#tglMsg").innerHTML = v.cat.map(c=>`<span class="twarn">ⓘ ${esc(c)}</span>`).join(" "); }
    $("#selMode").value=b.dataset.m; S.mAwal=null; upd(); });
  $("#tglA").onchange = $("#tglB").onchange = ()=>{ if (S.model) terapkanTgl(); };
  $("#tgl1Hari").onclick = ()=>{ if (!S.model) return; $("#tglB").value = $("#tglA").value; terapkanTgl(); };
  document.querySelectorAll("#segTk button").forEach(b=>b.onclick=()=>{ if (S.model) setTingkat(+b.dataset.t); });
  document.addEventListener("click", e=>{ const p=$("#rekPop"); if(!p.hidden && !p.contains(e.target) && !e.target.closest(".rekpick") && e.target.id!=="btnRek") p.hidden=true; });
  $("#inpAcuan").onchange = e=>{ const v=parseFloat(e.target.value); if(isFinite(v)){ S.acuan=v; S.acuanManual=true; } else { S.acuanManual=false; upd(); return; } renderAll(); };
  $("#inpTol").onchange = e=>{ const v=parseFloat(e.target.value); if(isFinite(v)) S.tol=v; renderAll(); };
  window.muatUlangData = async ()=>{   // web: setelah admin mengambil data dari folder desktop
    loading(true, "Memuat data…");
    try{ await loadMaster(); const r = await api("bku_data"); if (r && r.ok) terimaModel(r); else alertBox("Data tidak terbaca", r ? r.error : ""); }
    finally{ loading(false); }
  };
  const start = async ()=>{
    await gerbangP;
    const inf = await api("info");
    await loadMaster(); $("nav a[data-page=master]").classList.remove("disabled"); $("nav a[data-page=databku]").classList.remove("disabled");
    $("#sideFoot").textContent = `${inf.nama} v${inf.versi}`;
    if ((inf.potongan||[]).length){   // v1.6.0: data tersimpan langsung dimuat
      loading(true, "Memuat data BKU tersimpan…");
      try{ const r = await api("bku_data"); if (r && r.ok) terimaModel(r); else alertBox("Data tersimpan tidak terbaca", r ? r.error : ""); }
      finally{ loading(false); }
    } else {
      if (window.muatDaftarBku) muatDaftarBku();
      if (inf.file_terakhir){ $("#btnLast").hidden=false; $("#lastFile").textContent="Terakhir: "+inf.file_terakhir; $("#btnLast").onclick=()=>openFile(inf.file_terakhir); }
    }
    if (!hasApi() && location.search.includes("demo")) openFile();
  };
  let started = false; const once = ()=>{ if (!started){ started = true; start(); } };
  if (hasApi()) once(); else { window.addEventListener("pywebviewready", once); setTimeout(()=>{ if(!hasApi() && location.protocol.startsWith("http")) once(); }, 3000); }
});
