/* Monev P3A v2.1.0/v2.2.0 — tata menu v2 (Usulan_Tata_Menu_Monev_P3A_v2) + ruang kerja Gabungan & Eksekutif.
   Tidak mengubah perhitungan: menu hanya menata ulang halaman yang sudah ada dan menambah Beranda + 3 halaman Gabungan. */
"use strict";

/* ---------------- navigasi: tab Banding Tahun ikut menu, penanda aktif */
const TL_GRUP_BANDING = ["ringkas","rek","bulan","analisis","hutang"];
const TL_GRUP_MUTU = ["peta","anomali","cek"];

function navMark(){
  const p = S.page;
  document.querySelectorAll("nav a").forEach(a=>{
    let on = a.dataset.page === p;
    if (on && p === "tahunlalu" && a.dataset.tab) on = a.dataset.tab === (typeof TL!=="undefined" ? TL.tab : "");
    a.classList.toggle("active", on);
  });
}
const _go = go;
window.go = function(p){
  if (S.gab && !p.startsWith("g_") && p !== "welcome" && p !== "tanya") return;      // ruang Gabungan: 3 halaman + Tanya Analis
  _go(p); navMark();
  if (p === "beranda") renderBeranda();
  if (p.startsWith("g_")) renderGab(p);
};
const _renderTL = window.renderTahunLalu;
if (_renderTL) window.renderTahunLalu = function(){ _renderTL.apply(this, arguments); navMark(); };

document.addEventListener("DOMContentLoaded", ()=>{
  document.querySelectorAll("nav a").forEach(a=>{
    a.onclick = ()=>{
      if (a.dataset.tab && typeof TL!=="undefined"){ TL.tab = a.dataset.tab; }
      go(a.dataset.page);
      if (a.dataset.tab && typeof TL!=="undefined" && TL.tab !== a.dataset.tab){ TL.tab = a.dataset.tab; renderTahunLalu(); }   // render pertama bisa mengembalikan tab bawaan
    };
  });
  document.querySelectorAll('nav a[data-ws="g"]').forEach(a=>a.classList.remove("disabled"));
});

/* ---------------- Beranda: angka utama + peringatan mutu */
function renderBeranda(){
  const m = S.model, el = $("#beranda"); if (!m){ el.innerHTML = ""; return; }
  const P = isPend(), rows = rekapRows();
  const tp = rows.reduce((a,r)=>a+r.pagu,0), tr = rows.reduce((a,r)=>a+r.real,0), p = tp ? tr/tp*100 : null;
  const nonok = m.checks.filter(c=>c.status!=="ok").sort((a,b)=>(a.status==="fail"?0:1)-(b.status==="fail"?0:1));
  const ikon = {fail:"⛔", warn:"⚠️"};
  const lima = P
    ? `<div class="card kpi"><div class="l">Disetor ke kas daerah (STS)</div><div class="v">${rp(m.meta.total_setor)}</div><div class="s">belum disetor ${rp(m.meta.saldo_akhir)} (= saldo kas bendahara)</div></div>`
    : `<div class="card kpi"><div class="l">Saldo kas BKU akhir</div><div class="v">${rp(m.meta.saldo_akhir)}</div><div class="s">per ${tglID(m.meta.tgl_akhir)}</div></div>`;
  el.innerHTML = `<h2>Beranda ${P?"Pendapatan":"Belanja"} ${m.meta.tahun}</h2>${selBanner()}
  <div class="kpi5">
    <div class="card kpi"><div class="l">${LT("pagu")} ${LT("bel")} ${m.meta.tahun}</div><div class="v">${rp(tp)}</div><div class="s">${unitTxt(rows.length)}</div></div>
    <div class="card kpi click" onclick="go('rekening')"><div class="l">Realisasi ${periodeTxt()}</div><div class="v">${rp(tr)}</div><div class="s">klik untuk Per Rekening</div></div>
    <div class="card kpi"><div class="l">${LT("serap")}</div><div class="v">${pct(p)}</div><div class="bar"><i style="width:${Math.min(p||0,100)}%"></i><b style="left:${Math.min(S.acuan,100)}%" title="Acuan ${pct(S.acuan)}"></b></div><div class="s">acuan ${pct(S.acuan)}</div></div>
    <div class="card kpi"><div class="l">${LT("sisa")}</div><div class="v">${rp(tp-tr)}</div><div class="s">${tp?pct((tp-tr)/tp*100)+" dari "+LT("pagu").toLowerCase():""}</div></div>
    ${lima}
  </div>
  <div class="card"><h3>Peringatan mutu data</h3>${nonok.length ? nonok.slice(0,6).map(c=>`<div class="chk"><span class="pill p-${c.status}">${{warn:"CEK",fail:"GAGAL"}[c.status]}</span><div>${ikon[c.status]||""} ${esc(c.judul)}<br><small class="muted">${esc(String(c.detail||"").slice(0,200))}</small></div></div>`).join("")
      : `<div class="chk"><span class="pill p-ok">LULUS</span><div>Semua ${m.checks.length} pemeriksaan integritas lulus.</div></div>
    <div class="note">${m.checks.filter(c=>c.status==="ok").length} lulus · ${nonok.filter(c=>c.status==="warn").length} perlu dicek · ${nonok.filter(c=>c.status==="fail").length} gagal. <a href="#" onclick="go('integritas');return false">Semua pemeriksaan →</a></div></div>`}
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Tahun berjalan ${m.meta.tahun}</h3><p class="muted">Ringkasan, rekening, pola bulanan, grafik, transaksi.</p><button class="btn sm" onclick="go('dashboard')">Buka Ringkasan →</button></div>
    <div class="card"><h3>Banding tahun</h3><p class="muted">Bandingkan dengan 2025, 2024 atau tren tiga tahun.</p><button class="btn sm" onclick="TL.tab='ringkas';go('tahunlalu')">Buka Banding Tahun →</button></div>
  </div>`;
}
const _renderAll2 = window.renderAll;
window.renderAll = function(){ _renderAll2(); if (S.model){ renderBeranda(); $("#ngTh").textContent = "(" + S.model.meta.tahun + ")"; } };

/* ---------------- ruang kerja Gabungan & Eksekutif */
const _kepalaUpd = window.kepalaUpd;
window.kepalaUpd = function(){ _kepalaUpd(); if (S.gab){ $("#bBadge").hidden = true; $("#perTxt").textContent = G.b ? "S.D. "+BLN[G.b-1].toUpperCase() : "—"; } };
const G = { data:null, b:null, tab:"selisih", memuat:false };
const _gantiRuang2 = window.gantiRuang;
window.gantiRuang = async function(ws){
  const tanda = ()=>document.querySelectorAll("#wsw button").forEach(b=>b.classList.toggle("on", S.gab ? b.dataset.ws==="gabungan" : b.dataset.ws===S.ws));
  if (ws === "gabungan"){
    if (S.gab) return;
    S.gab = true; document.body.classList.add("ws-gab"); tanda(); closeDrawer();
    $("#brandSub").textContent = "Gabungan & Eksekutif";
    await muatGab(); go("g_ringkasan"); return;
  }
  const dariGab = S.gab; S.gab = false; document.body.classList.remove("ws-gab");
  if (dariGab && ws === S.ws){ terapkanTeksRuang(); tanda(); go(S.model ? "beranda" : "welcome"); return; }
  await _gantiRuang2(ws); tanda();
  go(S.model ? "beranda" : "welcome");
};
async function muatGab(){
  loading(true, "Menggabungkan data Pendapatan dan Belanja…");
  EKS.k = null; EKS.data = null;     // v2.2.0: hitung ulang panel eksekutif setiap masuk ruang Gabungan
  try{
    const r = await api("gabungan");
    G.data = r && r.ok ? r.ws : null; G.err = r && !r.ok ? r.error : null;
    if (G.data){
      const ada = ["belanja","pendapatan"].map(w=>G.data[w]).filter(x=>x.ada);
      if (ada.length){ const bln = Math.min(...ada.map(x=>+x.tgl_akhir.slice(5,7))); if (G.b===null || G.b>bln) G.b = bln; }
    }
  } finally{ loading(false); }
}
function gabSiap(){ const d = G.data; return d && d.belanja.ada && d.pendapatan.ada; }
function gabKosong(el){
  const d = G.data || {belanja:{ada:false}, pendapatan:{ada:false}};
  el.innerHTML = `<h2>Gabungan & Eksekutif</h2><div class="alert warn">Halaman ini membaca <b>kedua</b> ruang kerja, tetapi ${[!d.pendapatan.ada&&"Pendapatan",!d.belanja.ada&&"Belanja"].filter(Boolean).join(" dan ")} belum punya data BKU. Buka ruang kerja itu, impor BKU-nya, lalu kembali ke sini.${G.err?" "+esc(G.err):""}</div>
   <button class="btn" onclick="gantiRuang('pendapatan')">Ke Pendapatan</button> <button class="btn ghost" onclick="gantiRuang('belanja')">Ke Belanja</button>`;
}
const _kum = (a,b)=>a.slice(0,b).reduce((s,x)=>s+x,0);
function gabAngka(){
  const p = G.data.pendapatan, b = G.data.belanja, k = G.b;
  const pk = _kum(p.bulan,k), bk = _kum(b.bulan,k);
  return {p, b, k, pk, bk, sel: pk-bk, selBln: p.bulan.map((v,i)=>v-b.bulan[i])};
}
function gabPilihBulan(){
  const mx = Math.min(...["belanja","pendapatan"].map(w=>+G.data[w].tgl_akhir.slice(5,7)));
  return `<div class="tabseg" style="align-items:center"><span class="muted">Periode (satu-satunya filter Gabungan): Januari s.d.</span><select onchange="G.b=+this.value;go(S.page)">${BLN.slice(0,mx).map((n,i)=>`<option value="${i+1}" ${G.b===i+1?"selected":""}>${n}</option>`).join("")}</select>
   <span class="muted">· data terakhir Pendapatan ${tglID(G.data.pendapatan.tgl_akhir)}, Belanja ${tglID(G.data.belanja.tgl_akhir)}</span></div>`;
}
const CATAT_BEDA = `<div class="flag"><b>Catatan definisi.</b> Realisasi Pendapatan = seluruh penerimaan BKU termasuk saldo awal 1 Januari (sama dengan LPJ SIPD). Realisasi Belanja = LS + UP/GU neto Contra Pos. Selisih di sini adalah selisih dua angka realisasi tersebut, bukan surplus/defisit kas.</div>`;

function renderGab(p){
  const el = $("#"+p);
  if (!gabSiap()){ gabKosong(el); return; }
  const A = gabAngka();
  if (p === "g_ringkasan") return gabRingkasan(el, A);
  if (p === "g_selisih") return gabSelisih(el, A);
  if (p === "g_analisis") return gabAnalisis(el, A);
}
function peringatanGab(){
  const out = [];
  ["pendapatan","belanja"].forEach(w=>G.data[w].checks.filter(c=>c.status!=="ok").forEach(c=>out.push({w, ...c})));
  return out.sort((a,b)=>(a.status==="fail"?0:1)-(b.status==="fail"?0:1));
}
/* v2.3.1: klik angka di Gabungan -> laci Analisis Biaya beranimasi (mesin yang sama dengan Belanja/Pendapatan),
   tombol "Lihat langkah perhitungan" di dalamnya membuka detail. Mesin membaca model ruang kerja aktif, jadi ruang kerja
   target dimuat diam-diam (tampilan Gabungan tidak berubah) dan periode disamakan dengan pilihan bulan Gabungan. */
async function gabKeRuang(ws){
  if (S.ws === ws && S.model) return true;
  await _gantiRuang2(ws);                                   // memuat model ruang itu (Python ikut berpindah)
  document.body.classList.remove("ws-pend");               // tampilan tetap Gabungan
  $("#brandSub").textContent = "Gabungan & Eksekutif";
  document.querySelectorAll("#wsw button").forEach(b=>b.classList.toggle("on", b.dataset.ws==="gabungan"));
  return !!S.model;
}
async function gabBuka(ws, kode, kartu){
  if (!G.b) return;
  loading(true, "Menyiapkan analisis…");
  try{
    if (!(await gabKeRuang(ws))){ alertBox("Analisis tidak tersedia", `Ruang kerja ${ws} belum punya data BKU.`); return; }
    S.mode = "sd"; S.bulan = G.b; S.dari = 1; S.tglCat = []; S.sel = null; S.ppkom = null; S.tkInduk = null; S.tingkat = TKMAX();
    S.acuanManual = false; S.acuan = acuanDefault();
    $("#selBulan").value = S.bulan; $("#selMode").value = "sd"; showDari(); $("#inpAcuan").value = S.acuan; updBtnRek(); updTingkatBar(); renderAll();
    if (!S.model.rekening.some(r=>r.kode===kode || r.kode.startsWith(kode+"."))){ alertBox("Analisis tidak tersedia", `Kode ${esc(kode)} tidak ada di data ${ws}.`); return; }
    analisisRek(kode);
    if (kartu){ const c = (EKS.data.kartu||[]).find(x=>x.ws===ws && x.kode===kode); if (c) $("#dBody").insertAdjacentHTML("afterbegin", eksPanelTahun(c, EKS.data)); }
  } finally{ loading(false); }
}
/* panel perbandingan antar-tahun di atas analisis kartu status (bar tumbuh beranimasi, rupiah + persen tiap tahun) */
function eksPanelTahun(c, D){
  const bs = BLS[D.k-1].toUpperCase(), ag = c.ws==="pendapatan" ? "target" : "pagu";
  const baris = [{t:D.tahun, real:c.real, pagu:c.pagu, pct:c.pct, warna:c.warna}].concat(c.lalu.map(x=>({t:x.tahun, real:x.real, pagu:x.pagu, pct:x.pct, warna:x.warna})));
  const mx = Math.max(100, ...baris.map(x=>x.pct||0));
  const w = {hijau:"#34c759", kuning:"#e0a31e", merah:"#e5534b", abu:"#94a3b8"};
  const prev = baris.length>1 ? baris[1] : null, naik = prev && prev.real ? (c.real/prev.real-1)*100 : null;
  return `<div class="card gthn fade"><h3>📊 ${esc(c.nama)} — perbandingan tahun (s.d. ${bs})</h3>
   <div class="sub">Realisasi kumulatif periode yang sama; persen terhadap ${ag} LPJ tiap tahun · garis hitam = acuan waktu ${pc1(D.acuan)}</div>
   ${baris.map((x,i)=>`<div class="gth"><b>${x.t}</b><div class="gbar"><i style="--w:${Math.min((x.pct||0)/mx*100,100)}%;background:${w[x.warna]};animation-delay:${i*160}ms"></i><u style="left:${D.acuan/mx*100}%"></u></div><span style="color:${WARNA_TXT[x.warna]}"><b>${pc1(x.pct)}</b></span><small>${rp(x.real)}<br><span class="muted">dari ${ag} ${rp(x.pagu)}</span></small></div>`).join("")}
   ${naik!==null?`<div class="note">Realisasi ${D.tahun} ${naik>=0?"naik":"turun"} <b>${pct(Math.abs(naik),1)}</b> dibanding ${prev.t} pada periode sama (${rp(c.real-prev.real)}).</div>`:""}</div>`;
}
const gk = (ws,kode,kartu)=>`onclick="gabBuka('${ws}','${kode}'${kartu?",true":""})" title="Klik untuk analisis biaya beranimasi, lalu detail"`;

/* v2.2.0: Ringkasan Eksekutif diperluas (permintaan user, contoh tangkapan layar 4–8): ringkasan + narasi, 6 angka utama,
   Realisasi per Kategori Pendapatan (2024–2026), Status Realisasi per Kategori, Tren Tahunan, Perlu Perhatian.
   Angka dihitung Python (core/gabungan.py) dari model kedua ruang kerja + hasil Banding Tahun; layar hanya menata. */
const EKS = { k:null, data:null, err:null, saring:"semua", semua:false };
const KAT_WARNA = ["#93b6c6","#d9b7a6","#b9cdb6","#c3bbd6","#e6d3a8","#ecdedb","#a9bfe0"], KAT_LAIN = "#cfd3d6";
const TH_WARNA = ["#b9cdb6","#cfd3d6","#93b6c6","#ecdedb"];
const WARNA_TXT = {hijau:"#13803d", kuning:"#a15c00", merah:"#b42318", abu:"#66758a"};
const pc1 = x => pct(x, 1);
function gabRingkasan(el, A){
  const {p,b,k,pk,bk,sel} = A, per = `Januari s.d. ${BLN[k-1]}`, per2 = peringatanGab();
  const cP = p.pagu ? pk/p.pagu*100 : null, cB = b.pagu ? bk/b.pagu*100 : null;
  window.__gabRows = [
    [`Target Pendapatan ${p.tahun}`, rp(p.pagu)], [`Realisasi Pendapatan ${per}`, rp(pk)], ["% Capaian Pendapatan", pct(cP)],
    [`Pagu Belanja ${b.tahun}`, rp(b.pagu)], [`Realisasi Belanja ${per}`, rp(bk)], ["% Serapan Belanja", pct(cB)],
    [`Sisa anggaran Belanja (pagu − realisasi ${per})`, rp(b.pagu-bk)],
    [`Selisih realisasi (Pendapatan − Belanja) ${per}`, rp(sel)],
    ["Pendapatan belum disetor ke kas daerah", rp(p.saldo_akhir)], ["Saldo kas BKU Belanja akhir", rp(b.saldo_akhir)]];
  window.__gabPer = per2.map(c=>`[${c.w==="pendapatan"?"Pendapatan":"Belanja"}] ${c.judul}`);
  const mutu = `<div class="card" style="margin-top:14px"><h3>Peringatan mutu data dari kedua sisi (${per2.length})</h3>${per2.length ? per2.slice(0,10).map(c=>`<div class="chk"><span class="pill ${c.w==="pendapatan"?"pp":"pw"}">${c.w==="pendapatan"?"Pendapatan":"Belanja"}</span><span class="pill p-${c.status}">${c.status==="fail"?"GAGAL":"CEK"}</span><div>${esc(c.judul)}<br><small class="muted">${esc(c.detail.slice(0,180))}</small></div></div>`).join("") : `<div class="chk"><span class="pill p-ok">LULUS</span><div>Tidak ada peringatan.</div></div>`}
   ${per2.length>10?`<div class="note">… ${per2.length-10} peringatan lain. Lihat Uji Integritas di masing-masing ruang kerja.</div>`:""}</div>`;
  el.innerHTML = `<h2>Ringkasan Eksekutif — ${p.tahun}</h2>${gabPilihBulan()}
  <div id="eksIsi">${EKS.k===k && EKS.data ? "" : `<div class="card"><p class="muted">Menghitung ringkasan eksekutif (termasuk tahun pembanding)…</p></div>`}</div>
  ${mutu}
  <div style="margin-top:12px;display:flex;gap:8px"><button class="btn sm" onclick="gabEkspor('excel')">⬇ Excel satu halaman</button><button class="btn sm ghost" onclick="gabEkspor('pdf')">⬇ PDF satu halaman</button></div>`;
  if (EKS.k===k && EKS.data) return eksTulis();
  muatEks(k).then(()=>{ if (S.page==="g_ringkasan" && G.b===k) eksTulis(); });
}
async function muatEks(k){
  const r = await api("gabungan_eksekutif", k, 20);
  EKS.k = k; EKS.data = r && r.ok ? r.hasil : null; EKS.err = r && !r.ok ? (r.error || "gagal") : null;
}
function eksTulis(){
  const box = $("#eksIsi"); if (!box) return;
  const D = EKS.data;
  if (!D){ box.innerHTML = `<div class="alert warn">Ringkasan eksekutif tidak dapat dihitung: ${esc(EKS.err||"")}</div>`; return; }
  const per = `s.d. ${BLN[D.k-1]}`;
  window.__gabRows = window.__gabRows.concat(
    D.kpi.pendapatan.pct_lalu!==null ? [[`% Capaian Pendapatan periode sama ${D.kpi.pendapatan.tahun_lalu}`, pct(D.kpi.pendapatan.pct_lalu)]] : [],
    D.kpi.belanja.pct_lalu!==null ? [[`% Serapan Belanja periode sama ${D.kpi.belanja.tahun_lalu}`, pct(D.kpi.belanja.pct_lalu)]] : [],
    [["Perlu perhatian segera / dipantau (rekening)", `${D.n_segera} / ${D.n_pantau}`]]);
  if (D.kas) window.__gabRows = window.__gabRows.concat([[`Saldo awal ${D.kas.tahun} (SiLPA ${D.kas.tahun-1})`, rp(D.kas.awal)], ["Posisi kas (saldo awal + pendapatan − belanja)", rp(D.kas.kas)]]);
  window.__gabNarasi = D.narasi;
  box.innerHTML = eksRingkas(D, per) + eksKategori(D, per) + eksStatus(D, per) + eksTren(D, per) + eksPerhatian(D)
    + (D.catatan && D.catatan.length ? `<div class="note" style="margin-top:8px">Catatan data pembanding: ${D.catatan.map(esc).join(" · ")}</div>` : "");
}
function kpiEks(l, v, s, warna, tujuan){ return `<div class="card kpi ekpi ${tujuan?"gklik":""}" ${tujuan?RG.attr(tujuan):""}><div class="l">${l}</div><div class="v" ${warna?`style="color:${warna}"`:""}>${v}</div><div class="s">${s}</div></div>`; }
function eksRingkas(D, per){
  const P = D.kpi.pendapatan, B = D.kpi.belanja, s = D.selisih, k = D.k;
  const S_ = (ws, fokus) => ({apa:"g_sisi", ws, fokus, k});
  const banding = x => x.pct_lalu===null ? "" : ` · periode sama ${x.tahun_lalu}: ${pc1(x.pct_lalu)} (${x.poin>=0?"+":"−"}${pct(Math.abs(x.poin),1).replace("%","")} poin)`;
  return `<div class="card epanel"><h3>Ringkasan Eksekutif <span class="muted">— Tahun Anggaran ${D.tahun} (${per})</span></h3>
   <div class="enarasi">${D.narasi.map(esc).join(" ")} ${D.kas ? "" : `Saldo awal ${D.tahun} belum diisi, jadi saldo kas belum dihitung (isi di Proyeksi Akhir Tahun).`}</div>
   <div class="egrid3">
    ${kpiEks(`Total Pendapatan (${per})`, rp(P.real), `dari target ${rp(P.pagu)}`, null, S_("pendapatan","real"))}
    ${kpiEks("% Realisasi Pendapatan", pc1(P.pct), `sisa target ${rp(P.sisa)}${banding(P)}`, null, S_("pendapatan","pct"))}
    ${kpiEks(`Total Belanja (${per})`, rp(B.real), `dari pagu ${rp(B.pagu)}`, null, S_("belanja","real"))}
    ${kpiEks("% Realisasi Belanja", pc1(B.pct), `acuan waktu ${pc1(D.acuan)}${banding(B)}`, null, S_("belanja","pct"))}
    ${kpiEks("Sisa Anggaran Belanja", rp(B.sisa), `pagu dikurangi realisasi ${per}`, null, S_("belanja","sisa"))}
    ${kpiEks("Selisih Pendapatan − Belanja", `${s<0?"− ":""}${rp(Math.abs(s))}`, `${s>=0?"Pendapatan lebih besar":"Belanja lebih besar"} ${per} · bukan saldo kas`, s>=0?"#13803d":"#b42318", {apa:"g_selisih", k})}
    ${D.kas ? kpiEks(`Saldo awal ${D.kas.tahun}`, rp(D.kas.awal), `SiLPA ${D.kas.tahun-1}, diisi admin`, null, {apa:"g_kas", fokus:"awal"}) + kpiEks("Posisi kas", rp(D.kas.kas), "saldo awal + pendapatan − belanja", null, {apa:"g_kas"}) : ""}
   </div></div>`;
}
function donutGab(parts, R=46, r=30){   // v2.5.0: dulu bernama donut dan menimpa donut() viz.js
  const tot = parts.reduce((a,x)=>a+Math.max(x.v,0),0); if (!tot) return `<svg viewBox="0 0 120 120" width="120"><circle cx="60" cy="60" r="${(R+r)/2}" fill="none" stroke="#e5ebf1" stroke-width="${R-r}"/></svg>`;
  let a0 = -Math.PI/2, s = `<svg viewBox="0 0 120 120" width="120" height="120"><g class="gy-donat">`;
  parts.forEach(x=>{ const v=Math.max(x.v,0); if(!v) return; const a1 = a0 + v/tot*2*Math.PI, big = a1-a0>Math.PI?1:0;
    const P=(rad,ang)=>[60+rad*Math.cos(ang),60+rad*Math.sin(ang)];
    if (v===tot){ s+=`<circle cx="60" cy="60" r="${(R+r)/2}" fill="none" stroke="${x.c}" stroke-width="${R-r}"><title>${esc(x.l)}: 100%</title></circle>`; return; }
    const [x1,y1]=P(R,a0),[x2,y2]=P(R,a1),[x3,y3]=P(r,a1),[x4,y4]=P(r,a0);
    s+=`<path d="M${x1},${y1} A${R},${R} 0 ${big} 1 ${x2},${y2} L${x3},${y3} A${r},${r} 0 ${big} 0 ${x4},${y4} Z" fill="${x.c}" stroke="#fff" stroke-width="1"><title>${esc(x.l)}: ${pct(v/tot*100,1)}</title></path>`;
    a0 = a1; });
  return s+"</g></svg>";
}
function eksKategori(D, per){
  const K = D.kategori, ths = K.tahun.map(String);
  const kat = (kode, t) => ({apa:"g_kat", ws:"pendapatan", kode:kode||"", tahun:+t, k:D.k});
  if (!K.baris.length) return "";
  const lainAda = ths.some(t=>K.total[t].lainnya!==0);
  const kartu = ths.map(t=>{
    const T = K.total[t], parts = K.baris.map((x,i)=>({l:x.nama, v:x.y[t], c:KAT_WARNA[i%KAT_WARNA.length], kode:x.kode}));
    if (T.lainnya) parts.push({l:"Lainnya / tidak terperinci", v:T.lainnya, c:KAT_LAIN});
    const top = parts.reduce((m,x,i)=>x.v>parts[m].v?i:m,0), tot = T.total || 1;
    return `<div class="card ekat"><div class="ekh"><b>Tahun ${t}</b><small class="muted">${per}</small></div>
      <div class="ekh"><small class="muted">Total ${T.lainnya?"(7 kategori + lainnya)":"7 kategori"}</small><b>${rp(T.total)}</b></div>
      <div class="edonut">${donutGab(parts)}</div>
      ${parts.map((x,i)=>`<div class="eleg gklik ${i===top?"top":""}" ${RG.attr(kat(x.kode, t))}><span><i style="background:${x.c}"></i>${esc(x.l)}</span><b>${pct(x.v/tot*100,1)}</b></div>`).join("")}</div>`;
  }).join("");
  // grafik batang per kategori x tahun
  const rows = K.baris.map(x=>({l:x.nama, kode:x.kode, v:ths.map(t=>x.y[t])})).concat(lainAda?[{l:"Lainnya / tidak terperinci", v:ths.map(t=>K.total[t].lainnya)}]:[]);
  const W=1100,H=300,L=60,R=10,T=24,B=54, gw=(W-L-R)/rows.length, h=H-T-B, mx=nice(Math.max(1,...rows.flatMap(x=>x.v)));
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  for(let i=0;i<=4;i++){ const y=T+h-h*i/4; s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`; }
  rows.forEach((x,gi)=>{ const bw = Math.min(34,(gw*.8)/ths.length);
    x.v.forEach((v,j)=>{ const hv=Math.max(v,0)/mx*h, x0=L+gi*gw+gw/2-bw*ths.length/2+j*bw;
      s+=`<rect ${RG.attr(kat(x.kode, ths[j]))} x="${x0+2}" y="${T+h-hv}" width="${bw-4}" height="${hv}" fill="${TH_WARNA[(TH_WARNA.length-ths.length+j+TH_WARNA.length)%TH_WARNA.length]}"><title>${esc(x.l)} ${ths[j]}: ${rp(v)}</title></rect><text x="${x0+bw/2}" y="${T+h-hv-4}" font-size="9" font-weight="700" text-anchor="middle" fill="#111">${short(v)}</text>`; });
    const kata = x.l.split(" "), baris=[]; kata.forEach(w=>{ if(baris.length && (baris[baris.length-1]+" "+w).length<=18) baris[baris.length-1]+=" "+w; else baris.push(w); });
    s+=baris.slice(0,3).map((t,i)=>`<text x="${L+gi*gw+gw/2}" y="${H-B+14+i*11}" font-size="10" text-anchor="middle" fill="#475569">${esc(t)}</text>`).join("");
  });
  s+=`</svg>${legend(ths.map((t,j)=>({c:TH_WARNA[(TH_WARNA.length-ths.length+j+TH_WARNA.length)%TH_WARNA.length], l:t})))}`;
  const topRow = K.baris.reduce((m,x,i)=>x.y[ths[ths.length-1]]>K.baris[m].y[ths[ths.length-1]]?i:m,0);
  const tabel = `<div class="tw"><table><thead><tr><th class="nosort">Kategori</th>${ths.map(t=>`<th class="n nosort">${t}</th>`).join("")}</tr></thead><tbody>
    ${K.baris.map((x,i)=>`<tr class="${i===topRow?"etop":""}"><td class="gklik" ${RG.attr(kat(x.kode, D.tahun))}>${esc(x.nama)} <small class="muted">${x.kode}</small></td>${ths.map(t=>`<td class="n" ${RG.attr(kat(x.kode, t))}>${rp(x.y[t])}</td>`).join("")}</tr>`).join("")}
    <tr class="esub"><td>Jumlah 7 kategori</td>${ths.map(t=>`<td class="n"><b>${rp(K.total[t].jumlah)}</b></td>`).join("")}</tr>
    <tr><td>Lainnya / tidak terperinci per kategori</td>${ths.map(t=>`<td class="n" ${RG.attr(kat("", t))}>${rp(K.total[t].lainnya)}</td>`).join("")}</tr>
    <tr class="esub"><td>Total Pendapatan (BKU)</td>${ths.map(t=>`<td class="n" ${RG.attr({apa:"g_tren", ws:"pendapatan", tahun:+t, k:D.k})}><b>${rp(K.total[t].total)}</b></td>`).join("")}</tr></tbody></table></div>`;
  return `<div class="card epanel"><h3>Realisasi per Kategori Pendapatan <span class="muted">— realisasi kumulatif ${per} tiap tahun</span></h3>
   <div class="ekats" style="grid-template-columns:repeat(${ths.length},1fr)">${kartu}</div>
   <div class="card" style="margin-top:12px">${s}</div>${tabel}
   ${lainAda?`<div class="note">“Lainnya / tidak terperinci” = total BKU dikurangi 7 kategori. Pada BKU 2024 sebagian penerimaan dibukukan di kode induk (bukan rekening rinci) dan saldo awal kas tidak terperinci, sehingga tidak bisa dibagi ke kategori; totalnya tetap benar.</div>`:""}</div>`;
}
function eksStatus(D, per){
  const bs = BLS[D.k-1].toUpperCase();
  const kartu = D.kartu.map(c=>`<div class="card estat gklik st-${c.warna}" ${RG.attr({apa:"g_kartu", ws:c.ws, kode:c.kode, k:D.k})}>
     <div class="esh"><i></i><b>${esc(c.nama)}</b></div>
     <div class="esk">${c.ket} · ${D.tahun} S.D. ${bs}</div>
     <div class="esp" style="color:${WARNA_TXT[c.warna]}">${pc1(c.pct)} terealisasi</div>
     <div class="esr26"><b>${rp(c.real)}</b><small>dari ${c.ws==="pendapatan"?"target":"pagu"} ${rp(c.pagu)}</small></div>
     <div class="ess">Sisa ${c.ws==="pendapatan"?"target":"pagu"} ${rp(c.sisa)}</div>
     <div class="bar"><i style="width:${Math.min(c.pct||0,100)}%"></i><b style="left:${Math.min(D.acuan,100)}%" title="Acuan ${pct(D.acuan)}"></b></div>
     ${c.lalu.length?`<div class="esl">BULAN YANG SAMA (S.D. ${bs})</div>${c.lalu.map(x=>`<div class="esr" ${RG.attr({apa:"g_kartu", ws:c.ws, kode:c.kode, tahun:x.tahun, k:D.k})}><span>${x.tahun}</span><b style="color:${WARNA_TXT[x.warna]}">${pc1(x.pct)}</b><span>${rp(x.real)}</span></div>`).join("")}`:""}
   </div>`).join("");
  return `<div class="card epanel"><h3>Status Realisasi per Kategori <span class="muted">— dibanding acuan waktu ${pc1(D.acuan)} (bulan ke-${D.k} ÷ 12)</span></h3>
    <div class="estats">${kartu}</div>
    <div class="note">Warna: hijau = realisasi ≥ acuan − ${D.tol} poin; kuning = kurang ${D.tol}–${2*D.tol} poin; merah = kurang lebih dari ${2*D.tol} poin. Persen tahun lalu memakai pagu/target LPJ tahun itu. <b>Klik kartu atau angka tahun lalu</b> untuk rincian beranimasi.</div></div>`;
}
function eksTren(D, per){
  const R = D.tren; if (!R.length) return "";
  const W=1100,H=300,L=70,Rr=10,T=56,B=30, gw=(W-L-Rr)/R.length, h=H-T-B, mx=nice(Math.max(1,...R.flatMap(x=>[x.pend||0,x.bel||0])));
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  for(let i=0;i<=4;i++){ const y=T+h-h*i/4; s+=`<line x1="${L}" x2="${W-Rr}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`; }
  R.forEach((x,i)=>{ const bw=Math.min(70,gw*.28);
    [[x.pend,x.tumbuh_pend,"#93b6c6","Pendapatan","pendapatan","4"],[x.bel,x.tumbuh_bel,"#ecdedb","Belanja","belanja","5"]].forEach(([v,g,c,n,wk,kd],j)=>{ if(v===null) return;
      const hv=Math.max(v,0)/mx*h, x0=L+i*gw+gw/2-bw-6+j*(bw+12);
      s+=`<rect ${RG.attr({apa:"g_tren", ws:wk, tahun:x.tahun, k:D.k})} x="${x0}" y="${T+h-hv}" width="${bw}" height="${hv}" fill="${c}"><title>${n} ${x.tahun}: ${rp(v)}</title></rect>`;
      if (g!==null) s+=GY.lencana(x0+bw/2, T+h-hv-40, g/100);
    });
    s+=`<text x="${L+i*gw+gw/2}" y="${H-10}" font-size="11" text-anchor="middle" fill="#475569">${x.tahun}</text>`;
  });
  s+=`</svg>${legend([{c:"#93b6c6",l:"Pendapatan"},{c:"#ecdedb",l:"Belanja"}])}`;
  const tabel = `<div class="tw"><table><thead><tr><th class="nosort"></th>${R.map(x=>`<th class="n nosort">${x.tahun}</th>`).join("")}</tr></thead><tbody>
    <tr><td>Pendapatan</td>${R.map(x=>x.pend===null?`<td class="n">-</td>`:`<td class="n" ${RG.attr({apa:"g_tren", ws:"pendapatan", tahun:x.tahun, k:D.k})}>${rp(x.pend)}</td>`).join("")}</tr>
    <tr><td>Belanja</td>${R.map(x=>x.bel===null?`<td class="n">-</td>`:`<td class="n" ${RG.attr({apa:"g_tren", ws:"belanja", tahun:x.tahun, k:D.k})}>${rp(x.bel)}</td>`).join("")}</tr>
    <tr><td>Selisih (Pendapatan − Belanja)</td>${R.map(x=>`<td class="n" ${x.tahun===D.tahun?RG.attr({apa:"g_selisih", k:D.k}):""}>${x.pend===null||x.bel===null?"-":rp(x.pend-x.bel)}</td>`).join("")}</tr></tbody></table></div>`;
  return `<div class="card epanel"><h3>Tren Tahunan Pendapatan vs Belanja <span class="muted">— realisasi kumulatif periode yang sama tiap tahun (${per})</span></h3>${s}${tabel}
    <div class="note">Label di atas batang = pertumbuhan dibanding tahun sebelumnya pada periode yang sama.</div></div>`;
}
function eksPerhatian(D){
  const f = EKS.saring, xs = D.perhatian.filter(x=>f==="semua" || x.tingkat===f || x.ws===f);
  const chip = (v,l,c)=>`<button class="echip ${f===v?"on":""}" onclick="EKS.saring='${v}';eksTulis()">${c?`<i style="background:${c}"></i>`:""}${l}</button>`;
  const item = x=>`<div class="eitem gklik" ${RG.attr({apa:"g_perlu", ws:x.ws, kode:x.kode, jenis:x.jenis, k:D.k})}><span class="etag ${x.tingkat}">${x.tingkat==="segera"?"Segera":"Pantau"}</span><div><small class="muted">${x.ws_label}</small> <b>${esc(x.nama)}</b> <small class="muted">${x.kode}</small><br><small class="muted">${esc(x.teks)}</small></div></div>`;
  const seg = xs.filter(x=>x.tingkat==="segera"), pan = xs.filter(x=>x.tingkat==="pantau"), BATAS = 12;
  return `<div class="card epanel"><h3>Perlu Perhatian <span class="muted">— deteksi otomatis, bukan hasil cari manual (${D.perhatian.length} ditemukan)</span></h3>
    <div class="echips">${chip("semua","Semua")}${chip("segera",`${D.n_segera} perlu perhatian segera`,"#e5534b")}${chip("pantau",`${D.n_pantau} perlu dipantau`,"#e0a31e")}${chip("belanja","Belanja")}${chip("pendapatan","Pendapatan")}</div>
    ${seg.length?`<div class="esec">PERLU PERHATIAN SEGERA (${seg.length})</div>${seg.slice(0,EKS.semua?1e9:BATAS).map(item).join("")}`:""}
    ${pan.length?`<div class="esec">PERLU DIPANTAU (${pan.length})</div>${pan.slice(0,EKS.semua?1e9:BATAS).map(item).join("")}`:""}
    ${seg.length>BATAS||pan.length>BATAS?`<button class="btn sm ghost" onclick="EKS.semua=!EKS.semua;eksTulis()">${EKS.semua?"Ringkas (tampilkan "+BATAS+" per kelompok)":`Tampilkan semua ${xs.length} catatan`}</button>`:""}
    ${!xs.length?`<p class="muted">Tidak ada catatan untuk saringan ini.</p>`:""}
    <div class="note">Aturan: acuan = bulan ke-${D.k} ÷ 12 (${pc1(D.acuan)}). <b>Segera</b>: Belanja melebihi pagu, atau realisasi rekening kurang ≥ ${2*D.tol} poin dari acuan. <b>Pantau</b>: kurang ${D.tol}–${2*D.tol} poin, atau lonjakan bulanan terbesar ≥ +90% dibanding bulan sebelumnya. Rekening tanpa pagu/target dilewati. Pendapatan yang melampaui target tidak dianggap masalah. <b>Klik catatan</b> untuk rincian dan analisis rekening itu.</div></div>`;
}
async function gabEkspor(jenis){
  const A = gabAngka();
  loading(true, "Menyiapkan file ekspor…");
  try{
    const r = await api("gabungan_ekspor", jenis, {judul:`Ringkasan Eksekutif ${A.p.tahun} — Pendapatan dan Belanja`, sub:`Januari s.d. ${BLN[A.k-1]} ${A.p.tahun} · data Pendapatan per ${tglID(A.p.tgl_akhir)}, Belanja per ${tglID(A.b.tgl_akhir)}`,
      baris:window.__gabRows, peringatan:window.__gabPer, narasi:window.__gabNarasi||[],
      catatan:["Realisasi Pendapatan termasuk saldo awal 1 Januari; realisasi Belanja = LS + UP/GU neto Contra Pos. Selisih = selisih dua realisasi, bukan surplus/defisit kas."],
      nama_file:`Ringkasan_Eksekutif_${A.p.tahun}_sd_${BLN[A.k-1]}.${jenis==="pdf"?"pdf":"xlsx"}`});
    if (r && r.ok) toast("Tersimpan: " + r.path, 5000); else if (r && !r.batal) alertBox("Ekspor gagal", r.error);
  } finally{ loading(false); }
}
function gabBars(A, W=720, H=260){
  const L=60,R=12,T=28,B=28, w=(W-L-R)/12, h=H-T-B, mx = nice(Math.max(...A.p.bulan,...A.b.bulan,1)), sat=GY.satuan(mx);
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`+GY.satuanTeks(W-R, 9, sat);
  for(let i=0;i<=4;i++){ const y=T+h-h*i/4; s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`; }
  for(let i=0;i<12;i++){
    const inR = i+1<=A.k, x0=L+i*w+w*.12, bw=w*.37, hp=Math.max(A.p.bulan[i],0)/mx*h, hb=Math.max(A.b.bulan[i],0)/mx*h;
    s+=`<g opacity="${inR?1:.3}"><title>${BLN[i]}: Pendapatan ${rp(A.p.bulan[i])} · Belanja ${rp(A.b.bulan[i])} · selisih ${rp(A.p.bulan[i]-A.b.bulan[i])}</title>`+
       `<rect ${RG.attr({apa:"g_bulan", i, f:"pend"})} x="${x0}" y="${T+h-hp}" width="${bw}" height="${hp}" fill="#93b6c6"/><rect ${RG.attr({apa:"g_bulan", i, f:"bel"})} x="${x0+bw+2}" y="${T+h-hb}" width="${bw}" height="${hb}" fill="#ecdedb"/></g>`+
       (inR?(hp>0?GY.nilai(x0+bw/2, T+h-hp-4, GY.angka(A.p.bulan[i],sat), 9):"")+(hb>0?GY.nilai(x0+bw*1.5+2, T+h-hb-4, GY.angka(A.b.bulan[i],sat), 9):""):"")+
       `<text x="${L+i*w+w/2}" y="${H-10}" font-size="10" text-anchor="middle" fill="#66758a">${BLS[i]}</text>`;
  }
  return s+`</svg>${legend([{c:"#93b6c6",l:"Pendapatan"},{c:"#ecdedb",l:"Belanja"}])}`;
}
function gabDipakai(){   // angka yang dipakai menu Proyeksi Akhir Tahun (termasuk masukan manual)
  const x = window.MJ && MJ.status && MJ.status.proyeksi, a = x && x.pendapatan, b = x && x.belanja; if (!a || !b) return "";
  const baris = (label, u, v, m) => `<tr><td>${label}</td>${[fmt(u), fmt(v), "<b>"+fmt(u-v)+"</b>"].map((t,i)=>`<td class="n" ${RG.attr({apa:"g_proy", m, ws:["pendapatan","belanja","selisih"][i], k:G.b})}>${t}</td>`).join("")}</tr>`;
  return baris("Proyeksi otomatis (menu Proyeksi Akhir Tahun)", a.otomatis, b.otomatis, "otomatis") + (a.manual || b.manual ? baris("Proyeksi dengan masukan manual", a.dipakai, b.dipakai, "manual") : "");
}
function gabSelisih(el, A){
  const {p,b,k} = A; let kp=0,kb=0;
  const rows = BLN.map((n,i)=>{ kp+=p.bulan[i]; kb+=b.bulan[i]; return {n, p:p.bulan[i], b:b.bulan[i], s:p.bulan[i]-b.bulan[i], kp, kb, i}; });
  const tab = G.tab, tabs = [["selisih","Selisih"],["mandiri","Kemandirian"],["proyeksi","Proyeksi"]];
  let isi = "";
  if (tab === "selisih"){
    isi = `${CATAT_BEDA}<div class="card" style="margin-bottom:14px"><h3>Pendapatan dan Belanja per bulan</h3>${gabBars(A)}</div>
    <div class="tw"><table><thead><tr><th class="nosort">Bulan</th><th class="n nosort">Pendapatan</th><th class="n nosort">Belanja</th><th class="n nosort">Selisih</th><th class="n nosort">Kumulatif Pendapatan</th><th class="n nosort">Kumulatif Belanja</th><th class="n nosort">Kumulatif selisih</th></tr></thead>
    <tbody>${rows.slice(0,k).map(r=>{ const c = f => RG.attr({apa:"g_bulan", i:r.i, f}); return `<tr><td ${c("sel")}>${r.n}</td><td class="n" ${c("pend")}>${fmt(r.p)}</td><td class="n" ${c("bel")}>${fmt(r.b)}</td><td class="n" ${c("sel")} style="color:${r.s>=0?"#1a7f37":"#b42318"}">${fmt(r.s)}</td><td class="n" ${c("kp")}>${fmt(r.kp)}</td><td class="n" ${c("kb")}>${fmt(r.kb)}</td><td class="n" ${c("ks")}><b>${fmt(r.kp-r.kb)}</b></td></tr>`; }).join("")}</tbody>
    <tfoot><tr><td>JUMLAH s.d. ${BLN[k-1]}</td><td class="n" ${RG.attr({apa:"g_sisi", ws:"pendapatan", fokus:"real", k})}>${fmt(A.pk)}</td><td class="n" ${RG.attr({apa:"g_sisi", ws:"belanja", fokus:"real", k})}>${fmt(A.bk)}</td><td class="n" ${RG.attr({apa:"g_selisih", k})}>${fmt(A.sel)}</td><td></td><td></td><td></td></tr></tfoot></table></div>`;
  } else if (tab === "mandiri"){
    isi = `<div class="flag"><b>⚠ Keputusan terbuka — definisi kemandirian belum ditetapkan.</b> Rumus di bawah hanya <i>placeholder</i> dari wireframe (Pendapatan ÷ Belanja × 100%). Jangan dipakai sebagai angka resmi sebelum rumusnya (mis. pendapatan fungsional vs total belanja, atau memasukkan pendapatan APBD) diputuskan.</div>
    <div class="kpi5"><div class="card kpi" ${RG.attr({apa:"g_rasio", i:k-1, f:"kumulatif"})}><div class="l">Pendapatan ÷ Belanja (placeholder), Januari–${BLN[k-1]}</div><div class="v">${A.bk?pct(A.pk/A.bk*100):"-"}</div><div class="s">${rp(A.pk)} ÷ ${rp(A.bk)}</div></div></div>
    <div class="tw"><table><thead><tr><th class="nosort">Bulan</th><th class="n nosort">Bulanan</th><th class="n nosort">Kumulatif</th></tr></thead><tbody>${rows.slice(0,k).map(r=>`<tr><td ${RG.attr({apa:"g_rasio", i:r.i, f:"bulanan"})}>${r.n}</td><td class="n" ${RG.attr({apa:"g_rasio", i:r.i, f:"bulanan"})}>${r.b>0?pct(r.p/r.b*100):"-"}</td><td class="n" ${RG.attr({apa:"g_rasio", i:r.i, f:"kumulatif"})}>${r.kb>0?pct(r.kp/r.kb*100):"-"}</td></tr>`).join("")}</tbody></table></div>`;
  } else {
    const pr = x=>{ const v=x.bulan, ytd=_kum(v,k), r3=v.slice(Math.max(0,k-3),k).slice().sort((a,c)=>a-c), med=r3.length%2?r3[(r3.length-1)/2]:(r3[r3.length/2-1]+r3[r3.length/2])/2;
      const kn = window.KINI, t = kn && kn.tgl[x===p?"pendapatan":"belanja"], sisa = t && +t.slice(5,7)===k ? kn.total[x===p?"pendapatan":"belanja"] : 0;   // v2.35.0
      return {ytd, linier: k?ytd/k*12:0, tren: ytd+med*(12-k)+sisa}; };
    const P = pr(p), Bq = pr(b);
    const pj = (m, ...v) => ["pendapatan","belanja","selisih"].map((ws,i)=>`<td class="n" ${RG.attr({apa:"g_proy", m, ws, k})}>${v[i]}</td>`).join("");
    isi = `<div class="flag"><b>⚠ Keputusan terbuka — metode proyeksi pendapatan belum ditetapkan.</b> Angka di bawah memakai dua metode yang <i>sudah ada</i> di aplikasi untuk analisis per rekening (linier = realisasi ÷ jumlah bulan × 12; tren = realisasi + median 3 bulan terakhir × sisa bulan), diterapkan pada total kedua sisi. Ini bukan metode yang diputuskan untuk Gabungan, dan belum diuji pada pendapatan (pola penerimaan klaim berbeda dari belanja).</div>
    <div class="tw"><table><thead><tr><th class="nosort">Proyeksi 31 Desember</th><th class="n nosort">Pendapatan</th><th class="n nosort">Belanja</th><th class="n nosort">Selisih</th></tr></thead><tbody>
      <tr><td>Realisasi s.d. ${BLN[k-1]}</td>${pj("real", fmt(P.ytd), fmt(Bq.ytd), fmt(P.ytd-Bq.ytd))}</tr>
      <tr><td>Metode linier</td>${pj("linier", fmt(Math.round(P.linier)), fmt(Math.round(Bq.linier)), "<b>"+fmt(Math.round(P.linier-Bq.linier))+"</b>")}</tr>
      <tr><td>Metode tren (median 3 bulan terakhir + sisa bulan data terakhir)</td>${pj("tren", fmt(Math.round(P.tren)), fmt(Math.round(Bq.tren)), "<b>"+fmt(Math.round(P.tren-Bq.tren))+"</b>")}</tr>
      ${gabDipakai()}
      <tr><td>Target / Pagu</td>${pj("pagu", fmt(p.pagu), fmt(b.pagu), fmt(p.pagu-b.pagu))}</tr></tbody></table></div>`;
  }
  el.innerHTML = `<h2>Pendapatan vs Belanja — ${p.tahun}</h2>${gabPilihBulan()}<div class="tabseg">${tabs.map(([t,n])=>`<button class="${tab===t?"on":""}" onclick="G.tab='${t}';go('g_selisih')">${n}</button>`).join("")}</div>${isi}<div id="gabKas"></div>`;
  api("kas_posisi").then(r=>{ const box = $("#gabKas"), x = r && r.ok && r.kas; if (!box || !r || !r.ok) return;
    if (!x){ box.innerHTML = `<div class="note">Saldo awal tahun belum diisi, jadi angka di atas hanya selisih pendapatan − belanja, bukan saldo kas. Admin mengisinya di Proyeksi Akhir Tahun.</div>`; return; }
    box.innerHTML = `<div class="card" style="margin-top:14px"><h3 ${RG.attr({apa:"g_kas", fokus:"awal"})}>Posisi kas dengan saldo awal ${x.tahun}: ${rp(x.awal)}</h3><div class="tw"><table><thead><tr>${["Bulan","Saldo awal bulan","Pendapatan","Belanja","Surplus/defisit","Saldo akhir bulan"].map((h,i)=>`<th class="${i?"n ":""}nosort">${h}</th>`).join("")}</tr></thead><tbody>${x.baris.map((r,i)=>`<tr><td>${r.bulan}</td>${[r.awal,r.pend,r.bel,r.selisih,r.akhir].map((v,j)=>`<td class="n" ${RG.attr({apa:"g_kasbln", i, f:["awal","pend","bel","selisih","akhir"][j]})}>${v<0?"− ":""}${rp(Math.abs(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div><div class="note">Saldo awal = SiLPA ${x.tahun-1} isian admin.${x.sa_bku?` Baris saldo awal di BKU Penerimaan (${rp(x.sa_bku)}) tidak ditambahkan lagi.`:""}</div></div>`;
  });
}
function gabAnalisis(el, A){
  const {p,b,k} = A, W=720,H=250,L=60,R=12,T=14,B=28, w=(W-L-R)/11, h=H-T-B;
  const cp = [], cb = []; let sp=0, sb=0; for(let i=0;i<k;i++){ sp+=p.bulan[i]; sb+=b.bulan[i]; cp.push(sp); cb.push(sb); }
  const mx = nice(Math.max(...cp,...cb,1));
  const ln = (v,c)=>`<polyline fill="none" stroke="${c}" stroke-width="2.5" points="${v.map((x,i)=>`${L+i*w},${T+h-x/mx*h}`).join(" ")}"/>`+v.map((x,i)=>`<circle cx="${L+i*w}" cy="${T+h-x/mx*h}" r="3" fill="${c}"><title>${BLN[i]}: ${rp(x)}</title></circle>`).join("");
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`; for(let i=0;i<=4;i++){ const y=T+h-h*i/4; s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`; }
  s+=ln(cp,"#93b6c6")+ln(cb,"#ecdedb")+BLN.slice(0,k).map((n,i)=>`<text x="${L+i*w}" y="${H-10}" font-size="10" text-anchor="middle" fill="#66758a">${BLS[i]}</text>`).join("")+"</svg>";
  const lebih = BLN.slice(0,k).map((n,i)=>({n,i,s:p.bulan[i]-b.bulan[i]})).filter(x=>x.s<0);
  const maxP = p.bulan.slice(0,k).reduce((m,v,i)=>v>m[1]?[i,v]:m,[0,-1]), maxB = b.bulan.slice(0,k).reduce((m,v,i)=>v>m[1]?[i,v]:m,[0,-1]);
  const N = [
    `Sampai ${BLN[k-1]}, Pendapatan terealisasi <b>${rp(A.pk)}</b> dan Belanja <b>${rp(A.bk)}</b>; selisih kumulatif <b>${A.sel<0?"− ":""}${rp(Math.abs(A.sel))}</b> (${A.sel>=0?"Pendapatan lebih besar":"Belanja lebih besar"}).`,
    lebih.length ? `Belanja melebihi Pendapatan pada ${lebih.length} dari ${k} bulan: ${lebih.map(x=>`${x.n} (${rp(-x.s)})`).join(", ")}.` : `Tidak ada bulan di mana Belanja melebihi Pendapatan sampai ${BLN[k-1]}.`,
    `Bulan tertinggi: Pendapatan ${BLN[maxP[0]]} ${rp(maxP[1])}; Belanja ${BLN[maxB[0]]} ${rp(maxB[1])}.`,
    `Capaian Pendapatan ${pct(p.pagu?A.pk/p.pagu*100:null)} dari target; serapan Belanja ${pct(b.pagu?A.bk/b.pagu*100:null)} dari pagu (acuan waktu linier ${pct(k/12*100)}).`];
  el.innerHTML = `<h2>Analisis Gabungan — ${p.tahun}</h2>${gabPilihBulan()}${CATAT_BEDA}
   <div class="vgrid"><div class="card"><h3>Per bulan, kedua sisi</h3>${gabBars(A)}</div><div class="card"><h3>Kumulatif Pendapatan dan Belanja</h3>${s}${legend([{c:"#93b6c6",l:"Pendapatan"},{c:"#ecdedb",l:"Belanja"}])}</div></div>
   <div class="card" style="margin-top:14px"><h3>Narasi</h3><ul style="margin:0;padding-left:18px">${N.map(x=>`<li>${x}</li>`).join("")}</ul><div class="note">Narasi dibuat otomatis dari angka di atas; tidak ada penilaian di luar angka.</div></div>`;
}
