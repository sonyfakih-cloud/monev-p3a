/* Monev P3A v2.0.0 — ruang kerja PENDAPATAN (Bendahara Penerimaan).
   Konsep identik dengan Belanja: master rekening (kode, nama, pagu = target) → BKU → realisasi per rekening.
   Perbedaan: realisasi = Penerimaan (TBP/SKRD) + Saldo awal; Penyetoran (STS) dilacak terpisah (bukan pengurang realisasi). */
"use strict";

const STATUS_BEL = Object.assign({}, STATUS_PILL);
const STATUS_PEN = {"Melampaui target":"p-ok","Belum ada penerimaan":"p-x","Capaian rendah":"p-fail","Sedikit di bawah acuan":"p-warn","Sesuai/di atas acuan":"p-ok","Tanpa target":"p-fail"};
const _statusAsli = statusSerapan;
window.statusSerapan = function(pagu, real, acuan, tol){
  const s = _statusAsli(pagu, real, acuan, tol);
  if (!isPend()) return s;
  return {"Melebihi pagu":"Melampaui target","Belum ada realisasi":"Belum ada penerimaan","Rendah":"Capaian rendah","Tanpa pagu":"Tanpa target"}[s] || s;
};
function pasangStatus(){
  Object.keys(STATUS_PILL).forEach(k=>delete STATUS_PILL[k]);
  Object.assign(STATUS_PILL, isPend() ? STATUS_PEN : STATUS_BEL);
}

/* ---------------- pemilih ruang kerja */
const WS_TEKS = {
  belanja:{sub:"Realisasi Belanja", desc:"monitoring realisasi belanja berbasis BKU",
    buka:`Buka file <b>BKU Bendahara Pengeluaran (.xlsx)</b> hasil cetak SIPD. Aplikasi membaca sheet BKU (baris judul <i>No · No Bukti · Tanggal · Uraian · Kode Rekening · Penerimaan · Pengeluaran · Saldo</i>) dan sheet LPJ fungsional (kolom <i>Jumlah Anggaran</i>) sebagai sumber pagu.`},
  pendapatan:{sub:"Realisasi Pendapatan", desc:"monitoring realisasi pendapatan berbasis BKU Bendahara Penerimaan",
    buka:`Buka file <b>BKU Bendahara Penerimaan (.xlsx)</b> hasil cetak SIPD, setelah <b>Master Rekening Pendapatan</b> diimpor (kode rekening, nama rekening, dan <i>Jumlah Anggaran</i> sebagai target). Kode rekening BKU yang lebih rinci (mis. <i>4.1.02.01.001.00005.001.03</i>) otomatis dicocokkan ke rekening master terdekat.`}
};
function terapkanTeksRuang(){
  const t = WS_TEKS[S.ws];
  $("#brandSub").textContent = t.sub; $("#wsDesc").textContent = t.desc; $("#wsBuka").innerHTML = t.buka;
  document.body.classList.toggle("ws-pend", isPend());
  document.querySelectorAll("#wsw button").forEach(b=>b.classList.toggle("on", b.dataset.ws===S.ws));
  pasangStatus(); if (window.kepalaUpd) kepalaUpd();
}
async function gantiRuang(ws){
  if (ws === S.ws) return;
  loading(true, "Berpindah ruang kerja…");
  try{
    const r = await api("set_ruang", ws);
    if (!r || !r.ok){ alertBox("Gagal berpindah ruang kerja", r ? r.error : "Fitur ini perlu aplikasi desktop."); return; }
    S.ws = ws; S.model = null; S.sel = null; S.ppkom = null; S.tkInduk = null; S.tingkat = isPend() ? 8 : 6; S.rekStatus = ""; S.txJenis = ""; S.txKode = ""; S.txQ = "";
    terapkanTeksRuang(); closeDrawer();
    await loadMaster();
    $("nav a[data-page=master]").classList.remove("disabled"); $("nav a[data-page=databku]").classList.remove("disabled");
    const inf = await api("info");
    let model = r.model;
    if (!model && (inf.potongan||[]).length){ const d = await api("bku_data"); if (d && d.ok) model = d.model; }
    if (model){ setModel(model); muatDaftarBku(); }
    else { S.model = null; resetModel(); muatDaftarBku();
      const b = $("#btnLast"); b.hidden = !inf.file_terakhir;
      if (inf.file_terakhir){ $("#lastFile").textContent = "Terakhir: " + inf.file_terakhir; b.onclick = ()=>openFile(inf.file_terakhir); } }
    updTingkatBar();
  } finally{ loading(false); }
}
document.addEventListener("DOMContentLoaded", ()=>{
  document.querySelectorAll("#wsw button").forEach(b=>b.onclick = ()=>gantiRuang(b.dataset.ws));
  terapkanTeksRuang();
});

/* tingkat bawaan = tingkat terdalam master (5 untuk master lama, 8 untuk master LPJ 8 segmen) */
const _setModel = setModel;
window.setModel = function(m){
  if (isPend()){ const mx = m.meta.tingkat_maks || 5, lama = S.model ? (S.model.meta.tingkat_maks || 5) : null;
    if (lama === null || S.tingkat > mx || S.tingkat === lama) { if (lama !== mx) S.tkInduk = null; S.tingkat = mx; } }
  _setModel(m);
};

/* ---------------- render ulang: tambahkan halaman Penyetoran */
const _renderAll = renderAll;
window.renderAll = function(){ _renderAll(); if (S.model && isPend()) renderSetor(); };

/* ---------------- bantu */
function setorBulan(){   // Σ penyetoran (STS) per bulan untuk rekening terpilih; mode Tanggal ikut rentang
  const o = BLN.map(()=>0);
  for (const t of S.tx){ if (t.jenis!=="SETOR" || !inSel(t.kode)) continue; if (isTgl() && !inPer(t)) continue; o[t.bulan-1] += t.keluar; }
  return o;
}
function sumTx(kode){  // per rekening rinci: diterima & disetor dalam periode
  let ter=0, set=0;
  for (const t of S.tx){ if (t.kode!==kode || !inPer(t)) continue; if (isReal(t)) ter += t.terima; else if (t.jenis==="SETOR") set += t.keluar; }
  return {ter, set};
}

/* ---------------- Rekap Bulanan (pendapatan) */
const _renderBulanan = renderBulanan;
window.renderBulanan = function(){
  if (!isPend()) return _renderBulanan();
  const m = S.model, sb = selBulanan(), bp = bulananP(), all = !S.sel && !S.tkInduk;
  const sT = all ? bp.map(b=>b.setor||0) : setorBulan();
  let kum=0, kumS=0;
  const rows = bp.map((b,i)=>{ const ls=sb.b[i].ls, gu=sb.b[i].gu; kum += ls+gu; kumS += sT[i];
    return {bulan:b.bulan, nama:b.nama, ls, gu, tot:ls+gu, kum, set:sT[i], belum:kum-kumS, n:all?b.n:sb.b[i].n, saldo:all?b.saldo_akhir:null}; });
  const T = k=>rows.reduce((a,r)=>a+r[k],0), tpagu = sb.pagu;
  $("#bulanan").innerHTML = `<h2>Rekap Bulanan Pendapatan ${m.meta.tahun}${isTgl()?` — hanya transaksi ${periodeTxt()}`:""}</h2>${selBanner()}
  ${isTgl()?`<p class="note">Mode Tanggal: setiap bulan hanya berisi transaksi bertanggal ${tglID(S.tglA)} s.d. ${tglID(S.tglB)}; kumulatif dihitung sejak ${tglID(S.tglA)}.</p>`:""}
  ${all?"":`<p class="note">Saldo kas hanya tersedia untuk semua rekening; kolom “Baris” = jumlah rekening terpilih yang ada penerimaan.</p>`}
  <div class="card" style="margin-bottom:14px">${chartBulanan(m, 1000, 260)}</div>
  <div class="tw"><table><thead><tr><th class="nosort">Bulan</th><th class="n nosort">Pendapatan</th><th class="n nosort">Kumulatif</th><th class="n nosort">% Kum.</th><th class="n nosort">Disetor (STS)</th><th class="n nosort">Belum disetor (kum.)</th><th class="n nosort">Baris</th><th class="n nosort">Saldo kas akhir</th></tr></thead>
  <tbody>${rows.map(r=>`<tr class="clk" onclick="bulanDrawer(${r.bulan})"><td>${r.nama}</td><td class="n"><b>${fmt(r.tot)}</b></td><td class="n">${fmt(r.kum)}</td><td class="n">${pct(tpagu?r.kum/tpagu*100:null)}</td><td class="n">${fmt(r.set)}</td><td class="n">${fmt(r.belum)}</td><td class="n">${r.n}</td><td class="n">${r.saldo===null||r.saldo===undefined?"-":fmt(r.saldo)}</td></tr>`).join("")}</tbody>
  <tfoot><tr><td>JUMLAH</td><td class="n">${fmt(T("tot"))}</td><td></td><td></td><td class="n">${fmt(T("set"))}</td><td class="n">${fmt(T("tot")-T("set"))}</td><td class="n">${T("n")}</td><td></td></tr></tfoot></table></div>`;
};

const _bulanDrawer = bulanDrawer;
window.bulanDrawer = function(b){
  if (!isPend()) return _bulanDrawer(b);
  const m = S.model, x = bulananP()[b-1], sb = selBulanan(), xs = sb.b[b-1], all = !S.sel && !S.tkInduk;
  const set = all ? (x.setor||0) : setorBulan()[b-1];
  let kum=0; for (let i=0;i<b;i++) kum += sb.b[i].ls + sb.b[i].gu;
  const rows = REK().filter(r=>inSel(r.kode)).map(r=>({kode:r.kode,nama:r.nama,v:r.ls[b-1]+r.gu[b-1]})).filter(r=>r.v).sort((p,q)=>q.v-p.v);
  const body = steps([
    {t:"Pendapatan bulan ini", d:(S.sel?esc(selTxt())+". ":"")+"Seluruh penerimaan TBP/SKRD; saldo awal 1 Januari ikut dihitung (sama dengan LPJ SIPD).", f:`Σ penerimaan ${BLN[b-1]} = ${fmt(xs.ls+xs.gu)}`, r:rp(xs.ls+xs.gu)},
    {t:"Kumulatif s.d. bulan ini", f:`Σ ${isTgl()?tglID(S.tglA):"Januari"}..${BLN[b-1]} = ${fmt(kum)}; ÷ target ${fmt(sb.pagu)} × 100`, r:pct(sb.pagu?kum/sb.pagu*100:null)},
    {t:"Disetor ke kas daerah (STS) bulan ini", r:rp(set)},
    {t:"Arus kas bendahara penerimaan", x:`<div class="kv"><div>Saldo kas akhir bulan</div><div>${all&&x.saldo_akhir!==null?rp(x.saldo_akhir):"-"}</div><div>Jumlah baris BKU</div><div>${x.n}</div></div>`},
    {t:`Rekening dengan penerimaan bulan ini (${rows.length})`, x:`<table>${rows.map(r=>`<tr class="clk" onclick="rekDrawer('${r.kode}')"><td>${r.kode}</td><td>${esc(r.nama)}</td><td class="n">${fmt(r.v)}</td></tr>`).join("")}</table>`},
  ]);
  openDrawer(`<div class="t1">${BLN[b-1]} ${m.meta.tahun}</div><div class="t2">Rincian bulanan pendapatan${isTgl()?` · hanya transaksi ${tglID(S.tglA)} s.d. ${tglID(S.tglB)}`:""}</div>`, body);
};

/* ---------------- drawer rekening (pendapatan) */
const _rekDrawer = rekDrawer;
window.rekDrawer = function(kode){
  if (!isPend()) return _rekDrawer(kode);
  const m = S.model, r = m.rekening.find(x=>x.kode===kode); if (!r){ if (!isRinci(kode)) tingkatDrawer(kode); return; }
  const [a,b] = range(); const row = rowOf(REK().find(x=>x.kode===kode) || r);
  const txs = S.tx.filter(t=>t.kode===kode && isReal(t) && inPer(t));
  const txAll = S.tx.filter(t=>t.kode===kode && isReal(t));
  const sts = S.tx.filter(t=>t.kode===kode && t.jenis==="SETOR" && inPer(t));
  const nTer = txs.filter(t=>t.jenis==="TERIMA"), nSa = txs.filter(t=>t.jenis==="SA");
  const sumT = l=>l.reduce((s,t)=>s+t.terima,0);
  const ter = sumT(nTer), sa = sumT(nSa), real = ter+sa, setor = sts.reduce((s,t)=>s+t.keluar,0);
  const ok = real===row.real;
  const path = parents(kode).filter(p=>m.grup[p]).map(p=>`${p} ${esc(m.grup[p].nama)}`).join(" › ");
  const mx = Math.max(...r.ls.map((v,i)=>v+r.gu[i]),1);
  const tren = `<svg viewBox="0 0 600 120" width="100%">${r.ls.map((v,i)=>{ const g=r.gu[i], x=10+i*49, hl=(v+g)/mx*90, inR=(i+1)>=a&&(i+1)<=b;
     return `<g opacity="${inR?1:.3}"><title>${BLN[i]}: ${rp(v+g)}</title><rect x="${x}" y="${100-hl}" width="34" height="${hl}" fill="var(--ls)"/></g><text x="${x+17}" y="115" font-size="10" text-anchor="middle" fill="#66758a">${BLS[i]}</text>`; }).join("")}</svg>`;
  const top = [...txs].sort((x,y)=>y.terima-x.terima).slice(0,5);
  // rincian sub-kode (kode BKU lengkap) dalam periode
  const sub = new Map(); for (const t of txs){ const k = t.kode_asli || t.kode; sub.set(k, (sub.get(k)||0) + t.terima); }
  const subRows = [...sub.entries()].sort((x,y)=>y[1]-x[1]);
  const lpjRef = (m.lpj_ref || {})[kode];
  const acuanTxt = S.acuanManual ? `acuan manual ${pct(S.acuan)}` : isTgl() ? `acuan linier ${Tingkat.hari(S.tglA,S.tglB)} hari ÷ ${Tingkat.hariTahun(m.meta.tahun)} hari × 100% = ${pct(S.acuan)}` : `acuan linier ${b-a+1}/12 × 100% = ${pct(S.acuan)}`;
  const kes = {
    "Melampaui target":"Realisasi sudah melampaui target master. Bila target perlu direvisi (perubahan anggaran), perbarui Master Rekening Pendapatan.",
    "Belum ada penerimaan":"Belum ada penerimaan pada periode ini. Pastikan pelayanan/penagihan memang belum berjalan atau belum dicatat.",
    "Capaian rendah":"Capaian jauh di bawah acuan waktu. Periksa tren layanan, tagihan klaim yang belum cair (mis. BPJS), atau target yang terlalu tinggi.",
    "Sedikit di bawah acuan":"Capaian sedikit di bawah acuan; pantau penerimaan bulan berikutnya.",
    "Sesuai/di atas acuan":"Capaian sesuai/di atas acuan waktu.",
    "Tanpa target":"Kode ini ada di BKU tetapi tidak ada targetnya di Master Rekening Pendapatan."}[row.status];
  const body = steps([
    {t:"Identitas rekening", d:path||"-", r:`${kode}`, x:`<div>${esc(r.nama)}</div>`},
    {t:"Ambil target (pagu)", d:`Dari ${esc(m.meta.pagu_sumber)}, kolom “Jumlah Anggaran”.`, r:rp(r.pagu)},
    {t:"Kumpulkan transaksi BKU", d:`Baris BKU yang kode rekeningnya diawali ${kode} dan jenis TBP/SKRD (penerimaan) atau saldo awal, tanggal ${isTgl()?`${tglID(S.tglA)} s.d. ${tglID(S.tglB)} (inklusif)`:periodeTxt()}.`,
       r:`${txs.length} transaksi`, x:`<div class="ds">Seluruh tahun: ${txAll.length} transaksi. Baris STS (penyetoran) tidak menambah realisasi; baris bernilai nol (placeholder sub-kode) diabaikan.</div>`},
    {t:"Hitung realisasi", d:"Realisasi = jumlah kolom Penerimaan seluruh baris tersebut (termasuk bukti saldo awal …/SA/… bila ada pada rekening ini).", f:`Realisasi = Σ Penerimaan (${nTer.length+nSa.length} baris) = ${fmt(real)}`, r:rp(real),
       x:`<div class="ds">${ok?`<span class="pill p-ok">COCOK</span> sama dengan agregat aplikasi`:`<span class="pill p-fail">TIDAK COCOK</span> agregat ${fmt(row.real)}`}</div>`},
    {t:"Hitung % capaian target", f: r.pagu?`% = Realisasi ÷ Target × 100 = ${fmt(real)} ÷ ${fmt(r.pagu)} × 100`:"Target = 0 → tidak dapat dihitung", r:pct(row.pct)},
    {t:"Hitung selisih terhadap target", f:`Sisa target = Target − Realisasi = ${fmt(r.pagu)} − ${fmt(real)}`, r:rp(r.pagu-real)},
    {t:"Bandingkan dengan acuan", d:`${acuanTxt}; toleransi ${S.tol} poin.`, f: r.pagu?`${pct(row.pct)} vs ${pct(S.acuan)} → selisih ${pct((row.pct||0)-S.acuan)} poin`:"-",
       x:`<div style="margin-top:6px"><span class="pill ${STATUS_PILL[row.status]}">${row.status}</span></div>`},
    {t:"Penyetoran ke kas daerah (STS)", d:"Baris bukti STS: nilai pada kolom Pengeluaran.", f:`Disetor = Σ Pengeluaran STS (${sts.length} baris) = ${fmt(setor)}<br>Belum disetor = ${fmt(real)} − ${fmt(setor)}`, r:rp(real-setor)},
    {t:"Tren bulanan (seluruh tahun)", x:tren},
    {t:`Rincian sub-kode BKU (${subRows.length})`, d:"Kode BKU lengkap (8 segmen) yang dijumlahkan ke rekening ini.", x: subRows.length ? `<table>${subRows.slice(0,15).map(([k,v])=>`<tr><td>${k}</td><td class="n">${fmt(v)}</td></tr>`).join("")}</table>${subRows.length>15?`<div class="ds">… ${subRows.length-15} sub-kode lain</div>`:""}` : `<div class="ds">Tidak ada.</div>`},
    {t:"Lima penerimaan terbesar", x: top.length? `<table>${top.map(t=>`<tr class="clk" onclick="txDrawer(${t.idx})"><td>${tglID(t.tanggal)}</td><td>${esc(t.uraian)}</td><td class="n">${fmt(t.terima)}</td></tr>`).join("")}</table>` : `<div class="ds">Tidak ada.</div>`},
    {t:"Rekonsiliasi dengan LPJ Pendapatan", d:"Realisasi & penyetoran s.d. akhir BKU dibanding kolom LPJ pada file master:",
       x:`<div style="margin-top:4px">${lpjRef ? `Realisasi LPJ ${fmt(lpjRef[0])} · disetor LPJ ${fmt(lpjRef[1])}` : "Tidak ada kolom LPJ pada file master."}</div>`},
    {t:"Kesimpulan", d:kes},
  ]) + `<div style="margin:6px 0 4px"><button class="btn" onclick="analisisRek('${kode}')">✨ Analisis pendapatan & grafik beranimasi</button></div><h3 style="margin-top:10px">Semua transaksi ${periodeTxt()} (${txs.length})</h3>
    <div class="tw" style="max-height:340px"><table><thead><tr><th class="nosort">No</th><th class="nosort">Tanggal</th><th class="nosort">Uraian</th><th class="nosort">Jenis</th><th class="n nosort">Penerimaan</th></tr></thead>
    <tbody>${txs.map(t=>`<tr class="clk" onclick="txDrawer(${t.idx})"><td>${t.no}</td><td>${tglID(t.tanggal)}</td><td>${esc(t.uraian)}</td><td><span class="pill ${t.jenis==="TERIMA"?"p-ls":"p-gu"}">${t.jenis}</span></td><td class="n">${fmt(t.terima)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="4">JUMLAH</td><td class="n">${fmt(real)}</td></tr></tfoot></table></div>
    <div style="margin-top:12px;display:flex;gap:8px"><button class="btn sm" onclick="ekspor('rekening_excel','${kode}')">⬇ Excel rekening ini</button><button class="btn sm ghost" onclick="ekspor('rekening_pdf','${kode}')">⬇ PDF rekening ini</button>
    <button class="btn sm ghost" onclick="tingkatDrawer('${parents(kode).slice(-1)[0]}')">⤴ Induk ${parents(kode).slice(-1)[0]}</button></div>`;
  openDrawer(`<div class="t1">${kode}</div><div class="t2">${esc(r.nama)}</div>`, body);
};

/* ---------------- halaman Penyetoran (STS) */
function renderSetor(){
  const m = S.model; if (!m) return;
  const rows = REK().filter(r=>inSel(r.kode)).map(r=>{ const x = sumTx(r.kode); return {kode:r.kode, nama:r.nama, ter:x.ter, set:x.set, belum:x.ter-x.set}; });
  const T = k=>rows.reduce((a,r)=>a+r[k],0);
  const sT = setorBulan(); const sb = selBulanan();
  const stsRows = S.tx.filter(t=>t.jenis==="SETOR" && inSel(t.kode) && inPer(t));
  const bukti = new Map(); for (const t of stsRows){ const o = bukti.get(t.bukti) || {bukti:t.bukti, tanggal:t.tanggal, v:0, n:0}; o.v += t.keluar; o.n++; bukti.set(t.bukti, o); }
  const lst = [...bukti.values()].sort((p,q)=>p.tanggal<q.tanggal?-1:p.tanggal>q.tanggal?1:0);
  const persen = T("ter") ? T("set")/T("ter")*100 : null;
  $("#setor").innerHTML = `<h2>Penyetoran ke Kas Daerah (STS)</h2>${selBanner()}
  <p class="note">Penyetoran tidak mengurangi realisasi pendapatan: ia hanya memindahkan kas dari Bendahara Penerimaan ke kas daerah. Selisih penerimaan dan penyetoran = saldo kas yang masih di bendahara (harus sama dengan saldo bank). Periode: <b>${periodeTxt()}</b>.</p>
  <div class="kpi4"><div class="card"><small class="muted">Diterima (termasuk saldo awal)</small><b class="big">${rp(T("ter"))}</b></div>
    <div class="card"><small class="muted">Disetor (STS)</small><b class="big">${rp(T("set"))}</b></div>
    <div class="card"><small class="muted">Belum disetor</small><b class="big">${rp(T("belum"))}</b></div>
    <div class="card"><small class="muted">% disetor</small><b class="big">${pct(persen)}</b></div></div>
  <div class="card" style="margin-bottom:14px"><h3>Per rekening</h3><div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Kode</th><th class="nosort">Rekening</th><th class="n nosort">Diterima</th><th class="n nosort">Disetor</th><th class="n nosort">Belum disetor</th></tr></thead>
  <tbody>${rows.map(r=>`<tr class="clk" onclick="rekDrawer('${r.kode}')"><td>${r.kode}</td><td>${esc(r.nama)}</td><td class="n">${fmt(r.ter)}</td><td class="n">${fmt(r.set)}</td><td class="n">${fmt(r.belum)}</td></tr>`).join("")}</tbody>
  <tfoot><tr><td colspan="2">JUMLAH</td><td class="n">${fmt(T("ter"))}</td><td class="n">${fmt(T("set"))}</td><td class="n">${fmt(T("belum"))}</td></tr></tfoot></table></div></div>
  <div class="card" style="margin-bottom:14px"><h3>Per bulan</h3><div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Bulan</th><th class="n nosort">Diterima</th><th class="n nosort">Disetor</th></tr></thead>
  <tbody>${BLN.map((n,i)=>`<tr><td>${n}</td><td class="n">${fmt(sb.b[i].ls+sb.b[i].gu)}</td><td class="n">${fmt(sT[i])}</td></tr>`).join("")}</tbody></table></div></div>
  <div class="card"><h3>Daftar bukti STS (${lst.length})</h3><div class="tw" style="max-height:420px"><table><thead><tr><th class="nosort">Tanggal</th><th class="nosort">No Bukti</th><th class="n nosort">Baris</th><th class="n nosort">Disetor</th></tr></thead>
  <tbody>${lst.map(o=>`<tr><td>${tglID(o.tanggal)}</td><td>${esc(o.bukti)}</td><td class="n">${o.n}</td><td class="n">${fmt(o.v)}</td></tr>`).join("")}</tbody></table></div></div>`;
}

/* ---------------- halaman Master & Cara Hitung (teks pendapatan) */
const _renderMaster = renderMaster;
window.renderMaster = function(){
  _renderMaster();
  if (!isPend()) return;
  const el = $("#master"); if (!el) return;
  const mi = S.master || {aktif:false};
  const cards = el.querySelectorAll(".grid .card");
  if (cards[0]){ const h = cards[0].querySelector("h3"); if (h) h.textContent = "Sumber target (pagu) yang dipakai sekarang";
    const n = cards[0].querySelector("p.note"); if (n) n.textContent = "Belum ada Master Rekening Pendapatan. Impor file master lebih dulu: target diambil dari sana, dan BKU dicocokkan ke kode rekening master."; }
  if (cards[1]) cards[1].innerHTML = `<h3>Format file impor (Master Rekening Pendapatan)</h3><ul style="margin:0;padding-left:18px">
     <li>Format baku = <b>Laporan Pendapatan BLUD (LPJ Pendapatan SIPD)</b>, kolom <i>Kode Rekening · Uraian · Anggaran dalam DPA</i>; bisa langsung diimpor tanpa diubah. Format sederhana (Kode Rekening | Nama Rekening | Pagu) juga diterima.</li>
     <li>Yang dibaca hanya 3 isian: <b>Kode Rekening</b>, <b>Uraian / Nama Rekening</b>, dan <b>Anggaran dalam DPA / Jumlah Anggaran</b> (= target pendapatan). Kolom “Realisasi s/d Bulan Ini” dipakai hanya sebagai pembanding rekonsiliasi.</li>
     <li>Rekening rinci = kode paling bawah tiap cabang (mis. <code>4.1.02.01.001.00005.001.03</code>, 8 segmen, sama dengan kode di BKU); baris induk dan baris <i>Jumlah</i> dipakai untuk cek jumlah. Kode BKU dicocokkan ke rekening rinci dengan awalan terpanjang.</li>
     <li>Ditolak bila: kode ganda, kode bukan kode pendapatan (4.x), pagu kosong/negatif, atau jumlah induk tidak sama dengan jumlah anak.</li></ul>`;
};
const _renderPanduan = renderPanduan;
window.renderPanduan = function(){
  if (!isPend()) return _renderPanduan();
  const m = S.model;
  $("#panduan").innerHTML = `<div class="card panduan"><h2>Cara aplikasi menghitung — Pendapatan</h2><ol>
   <li><b>Sumber transaksi</b>: sheet “${esc(m.meta.sheet)}” BKU Bendahara Penerimaan (format cetak SIPD sama dengan BKU Pengeluaran). Baris judul/nomor kolom yang berulang dilewati; angka disimpan dalam sen tanpa pembulatan.</li>
   <li><b>Klasifikasi</b>: kode 4.x. Bukti TBP/SKRD dengan Penerimaan &gt; 0 → <b>Penerimaan</b>; bukti …/SA/… (1 Januari) → <b>Saldo awal</b>; bukti STS dengan Pengeluaran &gt; 0 → <b>Penyetoran</b>; baris 0/0 (placeholder sub-kode per TBP, ${fmt(m.meta.n_nol)} baris) diabaikan.</li>
   <li><b>Pencocokan rekening</b>: kode BKU 8 segmen (mis. 4.1.02.01.001.00005.001.03) dipetakan ke rekening master dengan awalan terpanjang (4.1.02.01.001). Kode BKU tanpa rekening master ditandai “kode tanpa target”.</li>
   <li><b>Realisasi pendapatan</b> = jumlah seluruh penerimaan pada periode terpilih (satu ukuran). Keputusan pengguna 18/12/2026: saldo awal ikut dihitung (sama dengan LPJ SIPD) dan ditandai di halaman Peringatan.</li>
   <li><b>Target</b> = “Jumlah Anggaran” Master Rekening Pendapatan. <b>% capaian</b> = Realisasi ÷ Target × 100; <b>sisa target</b> = Target − Realisasi. Realisasi di atas target hanya informasi (bukan kesalahan).</li>
   <li><b>Penyetoran (STS)</b> tidak mengurangi realisasi. <b>Belum disetor</b> = Realisasi − Disetor; harus sama dengan saldo kas/bank bendahara (diuji di Peringatan).</li>
   <li><b>Acuan, periode, mode Tanggal, tingkat rekening 1–8, status</b> memakai aturan yang sama dengan ruang kerja Belanja. Status: Melampaui target, Belum ada penerimaan, Sesuai/di atas acuan, Sedikit di bawah acuan, Capaian rendah, Tanpa target.</li>
   <li><b>Rekonsiliasi</b>: nomor urut, tanggal menaik, saldo berjalan per baris, kaki “Jumlah”, saldo bank, kas, LPJ Pendapatan per rekening (realisasi & penyetoran), hirarki target, total.</li>
   <li><b>Belum tersedia di Pendapatan</b>: Kebutuhan &amp; Hutang, Banding Tahun, Pajak &amp; Iuran (konsep belanja; BKU pendapatan tahun lalu belum diunggah).</li></ol></div>`;
};

/* ---------------- Banding Tahun (pendapatan): istilah belanja -> pendapatan pada teks yang dirender halaman & drawer banding */
const _KATA = [[/\bPagu\b/g,"Target"],[/\bpagu\b/g,"target"],[/\bSerapan\b/g,"Capaian"],[/\bserapan\b/g,"capaian"],
  [/\bBelanja\b/g,"Pendapatan"],[/\bbelanja\b/g,"pendapatan"],[/\bUP\/GU\b/g,"Saldo awal"],[/\bLS\b/g,"Penerimaan"],
  [/\bdibelanjakan\b/g,"diterima"],[/\bDibelanjakan\b/g,"Diterima"]];
function relabelPend(root){
  if (!isPend() || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const ns = []; while (w.nextNode()) ns.push(w.currentNode);
  for (const n of ns){ let v = n.nodeValue, o = v; for (const [re, t] of _KATA) v = v.replace(re, t); if (v !== o) n.nodeValue = v; }
}
document.addEventListener("DOMContentLoaded", ()=>{
  const pasang = (sel)=>{ const el = document.querySelector(sel); if (!el) return;
    let lock = false;
    new MutationObserver(()=>{ if (lock || !isPend() || (sel==="#tahunlalu" ? false : S.page!=="tahunlalu")) return;
      lock = true; try{ relabelPend(el); } finally{ lock = false; } }).observe(el, {childList:true, subtree:true, characterData:true}); };
  pasang("#tahunlalu"); pasang("#dBody"); pasang("#dTitle");
});
