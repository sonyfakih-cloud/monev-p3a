/* v1.7.0 — Kebutuhan menurut BULAN PEMBELIAN & perkiraan hutang 31 Desember.
   Semua hitungan statistik dilakukan Python (core/hutang.py). Berkas ini menampilkan hasil dan
   menghitung skenario hutang = max(0, sampel belum dibayar − rencana bayar) per iterasi bootstrap. */
"use strict";
const H = { hasil:null, sk:null, model:null, kodes:null, skenario:"laju", manual:{}, lihat:"gabungan", muat:false,
  dasar:null, ppk:null, bawaan:null, kosongPP:false };   // v2.3.0: dasar = pilihan rekening pengguna (null = bawaan); ppk = PPKOM saat dihitung
const R0 = v => Math.round((v || 0) / 100) * 100;   // taksiran dibulatkan ke rupiah
const rpE = v => rp(R0(v));
const shE = v => short(R0(v));
const POLA_TIP = {"halus":"Pembelian rutin tiap bulan dengan besaran stabil (Syntetos–Boylan: ADI<1,32, CV²<0,49). Taksiran paling dapat dipercaya.",
  "tidak menentu":"Pembelian rutin tetapi besarannya sangat berubah-ubah (CV²≥0,49). Taksiran kurang andal; selang lebar.",
  "sporadis":"Ada bulan tanpa pembelian (ADI≥1,32). Taksiran kurang andal.",
  "menggumpal":"Jarang dan besarannya berubah-ubah. Taksiran tidak andal.", "sangat jarang":"Data terlalu sedikit."};

function qtl(xs, q){ if (!xs.length) return 0; const s=[...xs].sort((a,b)=>a-b); const p=(s.length-1)*q, lo=Math.floor(p), hi=Math.min(lo+1,s.length-1); return s[lo]+(s[hi]-s[lo])*(p-lo); }

function bayarAktif(){
  if (H.skenario === "manual"){ const o={}; for (const a of H.hasil.rekening) o[a.kode] = Math.max(0, Math.min(H.manual[a.kode] ?? 0, Math.max(0, a.sisa_pagu||0))); return o; }
  return H.sk[H.skenario];
}
/* sama dengan core/hutang.hutang_skenario */
function hutangSkenario(bayar){
  let tot = null; const per = [];
  for (const a of H.hasil.rekening){
    const p = Math.max(0, bayar[a.kode]||0), s = a.sampel.map(x=>Math.max(0, x-p));
    tot = tot ? tot.map((x,i)=>x+s[i]) : s;
    per.push({kode:a.kode, bayar:p, titik:Math.max(0, a.belum_dibayar-p), p10:qtl(s,.1), p50:qtl(s,.5), p90:qtl(s,.9)});
  }
  tot = tot || [0];
  return {rekening:per, total:{titik:per.reduce((x,r)=>x+r.titik,0), p10:qtl(tot,.1), p50:qtl(tot,.5), p90:qtl(tot,.9)}};
}

/* v2.3.0: filter PPKOM — rekening dianalisis = (pilihan pengguna atau bawaan) yang PPKOM-nya sama. */
const hutPP = () => (typeof ppAktif === "function" && ppAktif()) ? S.ppkom : null;
async function hutMuatPP(){
  const pp = hutPP();
  if (!pp){ H.kosongPP = false; return muatHutang(H.dasar, null); }
  if (!H.dasar && !H.bawaan){ const r = await api("hutang_bawaan"); H.bawaan = (r && r.ok) ? r.kodes : []; }
  const k = (H.dasar || H.bawaan).filter(x=>ppOf(x)===pp);
  if (!k.length){ H.kosongPP = true; H.ppk = pp; H.model = S.model; renderHutang(); return; }
  H.kosongPP = false; return muatHutang(k, pp);
}
function hutPilihPP(){
  if (typeof ppSiap !== "function" || !ppSiap()) return "";
  const L = ppDaftar();
  return `<label style="display:flex;gap:6px;align-items:center"><b>👤 PPKOM:</b><select onchange="setPP(this.value||null)"><option value="">Semua PPKOM</option>${L.map(x=>`<option value="${esc(x.ppkom)}" ${S.ppkom===x.ppkom?"selected":""}>${esc(x.ppkom)} (${x.n} rek)</option>`).join("")}</select></label>`;
}
async function muatHutang(kodes, pp){
  if (!S.model || H.muat) return;
  H.muat = true; const el = $("#hutang"); if (el && S.page==="hutang") el.innerHTML = `<div class="card"><div class="spin" style="margin:20px auto"></div><p class="muted" style="text-align:center">Menghitung pola jeda & bootstrap…</p></div>`;
  try{
    const r = await api("hutang_analisis", kodes || H.kodes || null);
    if (r && r.ok){ H.hasil = r.hasil; H.sk = r.skenario; H.model = S.model; H.kodes = r.hasil.rekening.map(a=>a.kode); H.ppk = pp || null;
      if (!pp && !H.dasar) H.bawaan = H.kodes.slice();
      if (!H.hasil.rekening.find(a=>a.kode===H.lihat)) H.lihat = "gabungan"; }
    else if (el) el.innerHTML = `<div class="alert fail">${esc(r ? r.error : "Gagal menghitung.")}</div>`;
  } finally { H.muat = false; }
  if (H.hasil) renderHutang();
}

function renderHutang(){
  const el = $("#hutang"); if (!el || !S.model) return;
  if (H.model !== S.model || H.ppk !== hutPP()){ if (S.page === "hutang") hutMuatPP(); else el.innerHTML = ""; return; }
  if (H.kosongPP){ el.innerHTML = `<div class="card" style="margin-bottom:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">${hutPilihPP()}</div>
    <div class="alert warn">PPKOM <b>${esc(S.ppkom)}</b> tidak memegang satu pun rekening yang sedang dianalisis di halaman ini (${H.dasar?"pilihan Anda":"rekening bawaan: obat, BHP, bahan kimia, natura, gas"}). Pilih “Semua PPKOM” atau PPKOM lain.</div>`; return; }
  const h = H.hasil, A = h.rekening, th = h.tahun, M = h.bulan;
  const bayar = bayarAktif(), hs = hutangSkenario(bayar), hsr = Object.fromEntries(hs.rekening.map(x=>[x.kode,x]));
  const sum = f => A.reduce((s,a)=>s+(f(a)||0),0);
  // gabungan sampel belum dibayar
  let gs = null; for (const a of A) gs = gs ? gs.map((x,i)=>x+a.sampel[i]) : [...a.sampel]; gs = gs || [0];
  const mu = sum(a=>a.mu_datar), belum = sum(a=>a.belum_dibayar), sisaPagu = sum(a=>Math.max(0,a.sisa_pagu||0));
  const kurang = sum(a=>Math.max(0, a.belum_dibayar - Math.max(0,a.sisa_pagu||0)));
  const tB = sum(a=>bayar[a.kode]||0);
  const tdk = A.filter(a=>!a.andal);
  const tgl = tglID(h.tgl_akhir);
  let x = `<div class="alert warn" style="background:#e8f0f8;color:#1d3f66">Halaman ini memakai <b>seluruh data BKU s.d. ${tgl}</b> dan mengelompokkan pembayaran menurut <b>bulan pembelian</b> yang tertulis di uraian (…/BULAN TAHUN/PEMASOK). Filter bulan & rekening tidak dipakai di halaman ini (disembunyikan)${hutPP()?`; <b>PPKOM ${esc(S.ppkom)}</b> dipakai: hanya rekening PPKOM ini yang dianalisis`:""}.</div>`;
  x += `<div class="card" style="margin-bottom:14px"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <b>Rekening dianalisis:</b> ${A.map(a=>`<span class="chip" title="${esc(a.nama)}">${esc(a.nama.replace(/^Belanja /,""))}</span>`).join(" ")}
    <button class="btn sm ghost" onclick="hutPilihRek()">Ubah rekening…</button>${hutPilihPP()}<span class="fsp" style="flex:1"></span>
    <button class="btn sm" onclick="hutEkspor()">⬇ Excel analisis ini</button></div>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><b>Rencana bayar 17–31 Des:</b>
    <div class="seg" id="hutSeg">${[["nol","Tidak bayar lagi"],["laju","Laju bulan ini berlanjut"],["pagu","Sisa pagu habis"],["manual","Isi manual"]].map(([k,t])=>`<button data-k="${k}" class="${H.skenario===k?"on":""}" onclick="hutSk('${k}')">${t}</button>`).join("")}</div>
    <span class="muted">Semua skenario dibatasi sisa pagu tiap rekening.</span></div></div>`;
  if (tdk.length) x += `<div class="alert warn">Taksiran kurang andal untuk ${tdk.map(a=>`<b>${esc(a.nama)}</b> (pola ${a.pola})`).join(", ")}: pembeliannya tidak rutin/menggumpal, jadi selangnya lebar.</div>`;
  x += `<div class="grid g4">
    <div class="card kpi"><div class="l">Kebutuhan pembelian per bulan</div><div class="v">${rpE(mu)}</div><div class="s">Cape Cod atas bulan pembelian Jan–${BLS[M-1]} ${th}. Setahun ≈ ${shE(sum(a=>a.tahunan))}</div></div>
    <div class="card kpi"><div class="l">Belum dibayar per ${tgl} (taksiran)</div><div class="v">${rpE(belum)}</div><div class="s">80% yakin di antara ${shE(qtl(gs,.1))} – ${shE(qtl(gs,.9))}</div></div>
    <div class="card kpi"><div class="l">Sisa pagu rekening ini</div><div class="v">${rpE(sisaPagu)}</div><div class="s">${kurang>0?`<b style="color:#b42318">Kurang ${shE(kurang)}</b> walau sisa pagu dibayar semua`:"cukup untuk taksiran belum dibayar"}</div></div>
    <div class="card kpi"><div class="l">Perkiraan hutang 31 Des ${th}</div><div class="v">${rpE(hs.total.titik)}</div><div class="s">80%: ${shE(hs.total.p10)} – ${shE(hs.total.p90)} · bayar ${shE(tB)}</div></div></div>`;
  // tabel ringkasan
  x += `<div class="card" style="margin-top:14px"><h3>Ringkasan per rekening</h3><div class="tw"><table><thead><tr>
    <th class="nosort">Rekening</th><th class="nosort" title="Klasifikasi Syntetos–Boylan">Pola</th><th class="n nosort">Pagu</th><th class="n nosort">Realisasi</th><th class="n nosort">Sisa pagu</th>
    <th class="n nosort" title="Pembayaran tahun ini untuk pembelian tahun lalu">Bayar hutang thn lalu</th><th class="n nosort">Kebutuhan/bulan</th><th class="n nosort">Belum dibayar</th><th class="n nosort">P10–P90</th>
    <th class="n nosort">Rencana bayar</th><th class="n nosort">Hutang 31 Des</th><th class="n nosort">Uji balik</th></tr></thead><tbody>
    ${A.map(a=>{ const r=hsr[a.kode], ub=a.uji_balik.filter(u=>u.galat!==null), g=ub.length?ub.reduce((s,u)=>s+Math.abs(u.galat),0)/ub.length*100:null;
      const inp = H.skenario==="manual" ? `<input type="number" min="0" step="1000000" style="width:120px" value="${Math.round((H.manual[a.kode]||0)/100)}" onchange="hutManual('${a.kode}', this.value)" title="Rupiah, maks. sisa pagu ${fmt(Math.max(0,a.sisa_pagu||0))}">` : shE(r.bayar);
      return `<tr><td><a href="#" onclick="hutLihat('${a.kode}');return false">${esc(a.nama)}</a><br><small class="muted">${a.kode} · ${a.n_baca}/${a.n_tx} uraian terbaca${a.n_koreksi?`, ${a.n_koreksi} dikoreksi`:""}</small></td>
       <td title="${esc(POLA_TIP[a.pola]||"")}">${esc(a.pola)}</td><td class="n">${shE(a.pagu)}</td><td class="n">${shE(a.realisasi)}</td><td class="n">${shE(a.sisa_pagu)}</td>
       <td class="n">${shE(a.hutang_lalu)}</td><td class="n">${shE(a.mu_datar)}</td><td class="n"><b>${shE(a.belum_dibayar)}</b></td><td class="n">${shE(a.belum_q.p10)}–${shE(a.belum_q.p90)}</td>
       <td class="n">${inp}</td><td class="n"><b>${shE(r.titik)}</b><br><small class="muted">${shE(r.p10)}–${shE(r.p90)}</small></td>
       <td class="n" title="Rata-rata galat mutlak taksiran pembayaran sesudah tanggal potong (lihat rincian)">${g===null?"-":pct(g,0)}</td></tr>`; }).join("")}
    </tbody></table></div><p class="muted" style="margin-top:6px">Hutang 31 Des = taksiran pembelian s.d. 31 Des yang belum dibayar sampai 31 Des = max(0, belum dibayar − rencana bayar). Pembelian Desember yang baru akan ditagih tahun depan ikut dihitung.</p></div>`;
  // grafik per bulan pembelian
  const pil = `<select onchange="hutLihat(this.value)"><option value="gabungan">Gabungan rekening terpilih</option>${A.map(a=>`<option value="${a.kode}" ${H.lihat===a.kode?"selected":""}>${esc(a.nama)}</option>`).join("")}</select>`;
  x += `<div class="grid g2" style="margin-top:14px"><div class="card"><h3>Kebutuhan menurut bulan pembelian ${pil}</h3>${chartKohor(h)}
     <p class="muted">Biru = sudah dibayar (menurut bulan pembelian, bukan bulan bayar). Jingga = taksiran belum dibayar. ${H.lihat!=="gabungan"?"Garis tipis = rentang 80% (P10–P90). ":""}Garis putus = kebutuhan per bulan (Cape Cod).</p></div>
     <div class="card"><h3>Pola jeda bayar</h3>${chartJeda(A)}<p class="muted">Porsi nilai pembelian yang sudah lunas setelah j bulan. Mis. 0,75 di bulan ke-3 = 75% pembelian bulan X lunas paling lambat bulan X+3.</p></div></div>`;
  x += rincianRek(h);
  x += `<div class="card" style="margin-top:14px"><h3>Metode, asumsi & batas keyakinan</h3>
    <ol>${h.asumsi.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>
    <details><summary>Rumus ringkas</summary><div class="formula" style="white-space:normal">
    F(j) dari hazard balik: h<sub>j</sub> = Σ bayar pada jeda j ÷ Σ bayar kumulatif s.d. jeda j (kohor yang jeda j-nya sudah lengkap); F(j−1) = F(j)·(1−h<sub>j</sub>), F(jeda terpanjang)=1.<br>
    Porsi terpapar kohor c pada ${tgl}: F<sub>c</sub> = F(bulan lengkap) + ${pct(h.frac*100,0)} × kenaikan F bulan berjalan.<br>
    Kebutuhan/bulan (Cape Cod) μ = Σ dibayar<sub>c</sub> ÷ Σ F<sub>c</sub>. Untuk tiap kohor dipakai μ<sub>c</sub> berbobot 0,85<sup>|c−k|</sup>.<br>
    Belum dibayar<sub>c</sub> = (1 − F<sub>c</sub>) × μ<sub>c</sub>; pembelian bulan c = dibayar<sub>c</sub> + belum dibayar<sub>c</sub> (Bornhuetter–Ferguson).<br>
    Selang: bootstrap residual Pearson (${h.B} kali) + Gamma(mean, φ·mean). Uji balik: data dipotong akhir Agu/Sep/Okt, taksiran pembayaran sesudahnya dibandingkan dengan yang terjadi.</div></details></div>`;
  el.innerHTML = x;
}

function _kohorView(h){
  const A = h.rekening;
  if (H.lihat !== "gabungan"){ const a = A.find(r=>r.kode===H.lihat); return {kohor:a.kohor, mu:a.mu_datar, band:true}; }
  const k = []; for (let c=1;c<=h.bulan;c++) k.push({bulan:c, dibayar:A.reduce((s,a)=>s+a.kohor[c-1].dibayar,0), sisa:A.reduce((s,a)=>s+a.kohor[c-1].sisa,0)});
  return {kohor:k, mu:A.reduce((s,a)=>s+a.mu_datar,0), band:false};
}
function chartKohor(h, W=640, HH=260){
  const v = _kohorView(h), K = v.kohor, pl=56, pr=10, pt=12, pb=28, iw=W-pl-pr, ih=HH-pt-pb;
  const mx = Math.max(v.mu, ...K.map(k=>v.band ? k.p90 : k.dibayar+k.sisa)) * 1.08 || 1;
  const y = val => pt + ih - val/mx*ih, bw = iw/K.length*0.66;
  let s = `<svg viewBox="0 0 ${W} ${HH}" class="chart" role="img" aria-label="Kebutuhan menurut bulan pembelian">`;
  for (let i=0;i<=4;i++){ const val=mx*i/4; s += `<line x1="${pl}" x2="${W-pr}" y1="${y(val)}" y2="${y(val)}" stroke="#e6ebf1"/><text x="${pl-6}" y="${y(val)+4}" text-anchor="end" font-size="10" fill="#667">${shE(val)}</text>`; }
  K.forEach((k,i)=>{ const cx = pl + iw*(i+.5)/K.length, x0 = cx-bw/2;
    s += `<rect x="${x0}" y="${y(k.dibayar)}" width="${bw}" height="${ih+pt-y(k.dibayar)}" fill="#1f6fb2"><title>${BLN[k.bulan-1]}: dibayar ${rpE(k.dibayar)}</title></rect>`;
    if (k.sisa > 0) s += `<rect x="${x0}" y="${y(k.dibayar+k.sisa)}" width="${bw}" height="${y(k.dibayar)-y(k.dibayar+k.sisa)}" fill="#f59e0b" opacity=".75"><title>${BLN[k.bulan-1]}: taksiran belum dibayar ${rpE(k.sisa)}</title></rect>`;
    if (v.band && k.p90 > k.dibayar + 1) s += `<line x1="${cx}" x2="${cx}" y1="${y(k.p10)}" y2="${y(k.p90)}" stroke="#7a4b00" stroke-width="1.2"/><line x1="${cx-4}" x2="${cx+4}" y1="${y(k.p90)}" y2="${y(k.p90)}" stroke="#7a4b00"/><line x1="${cx-4}" x2="${cx+4}" y1="${y(k.p10)}" y2="${y(k.p10)}" stroke="#7a4b00"/>`;
    s += `<text x="${cx}" y="${HH-10}" text-anchor="middle" font-size="10" fill="#445">${BLS[k.bulan-1]}</text>`; });
  s += `<line x1="${pl}" x2="${W-pr}" y1="${y(v.mu)}" y2="${y(v.mu)}" stroke="#0f4c81" stroke-dasharray="5 4"/><text x="${W-pr}" y="${y(v.mu)-4}" text-anchor="end" font-size="10" fill="#0f4c81">μ ${shE(v.mu)}/bln</text>`;
  return s + `</svg>`;
}
function chartJeda(A, W=420, HH=260){
  const col = ["#1f6fb2","#e8590c","#2f9e44","#9c36b5","#c92a2a","#495057"], pl=36, pr=10, pt=12, pb=40, J = Math.max(...A.map(a=>a.F.length));
  const iw=W-pl-pr, ih=HH-pt-pb, x = j => pl + iw*j/Math.max(1,J-1), y = v => pt + ih*(1-v);
  let s = `<svg viewBox="0 0 ${W} ${HH}" class="chart" role="img" aria-label="Pola jeda bayar">`;
  for (let i=0;i<=4;i++) s += `<line x1="${pl}" x2="${W-pr}" y1="${y(i/4)}" y2="${y(i/4)}" stroke="#e6ebf1"/><text x="${pl-4}" y="${y(i/4)+4}" text-anchor="end" font-size="10" fill="#667">${i*25}%</text>`;
  for (let j=0;j<J;j++) s += `<text x="${x(j)}" y="${HH-pb+14}" text-anchor="middle" font-size="10" fill="#445">${j}</text>`;
  s += `<text x="${pl+iw/2}" y="${HH-pb+27}" text-anchor="middle" font-size="10" fill="#667">bulan sesudah bulan pembelian</text>`;
  A.forEach((a,i)=>{ s += `<polyline fill="none" stroke="${col[i%col.length]}" stroke-width="2" points="${a.F.map((v,j)=>`${x(j)},${y(v)}`).join(" ")}"><title>${esc(a.nama)}</title></polyline>`; });
  s += `</svg><div style="display:flex;flex-wrap:wrap;gap:8px;font-size:11px">${A.map((a,i)=>`<span><i style="display:inline-block;width:10px;height:3px;background:${col[i%col.length]};vertical-align:middle"></i> ${esc(a.nama.replace(/^Belanja /,""))}</span>`).join("")}</div>`;
  return s;
}
function rincianRek(h){
  const a = h.rekening.find(r=>r.kode===H.lihat); if (!a) return `<p class="muted" style="margin-top:10px">Pilih satu rekening (klik namanya di tabel atau pilih di grafik) untuk melihat segitiga bulan beli × bulan bayar, pemasok, dan uji balik.</p>`;
  const M = h.bulan, th = h.tahun;
  const seg = `<div class="tw"><table class="tri"><thead><tr><th class="nosort">Bulan beli \\ bayar</th>${BLS.slice(0,M).map(b=>`<th class="n nosort">${b}</th>`).join("")}<th class="n nosort">Dibayar</th><th class="n nosort">Taksiran belum</th><th class="n nosort">Pembelian (taksiran)</th></tr></thead><tbody>
    ${a.hutang_lalu_rinci.map(r=>`<tr class="muted"><td>${BLS[r.bulan-1]} ${r.tahun}</td><td colspan="${M}">pembelian tahun lalu, dibayar tahun ini</td><td class="n">${shE(r.nilai)}</td><td></td><td></td></tr>`).join("")}
    ${a.kohor.map(k=>`<tr><td>${BLN[k.bulan-1]}</td>${Array.from({length:M},(_,b)=>{ const j=b+1-k.bulan; return `<td class="n">${j>=0&&k.sel[j]?shE(k.sel[j]):(j<0?"":"·")}</td>`; }).join("")}<td class="n"><b>${shE(k.dibayar)}</b></td><td class="n">${k.sisa>0.5?shE(k.sisa):"-"}</td><td class="n">${shE(k.akhir)}<br><small class="muted">${shE(k.p10)}–${shE(k.p90)}</small></td></tr>`).join("")}
    </tbody></table></div>`;
  const pem = a.pemasok.length ? `<div class="tw"><table><thead><tr><th class="nosort">Pemasok langganan</th><th class="nosort">Terakhir dibayar utk</th><th class="nosort">Belum muncul</th><th class="n nosort">Median/bln</th><th class="n nosort">Taksiran</th></tr></thead><tbody>
    ${a.pemasok.map(p=>`<tr><td>${esc(p.nama)}</td><td>${BLN[p.terakhir-1]}</td><td>${p.belum.map(c=>BLS[c-1]).join(", ")||"-"}</td><td class="n">${shE(p.median)}</td><td class="n">${shE(p.taksir)}</td></tr>`).join("")}</tbody></table></div>
    <p class="muted">Jumlah ${shE(a.pemasok.reduce((s,p)=>s+p.taksir,0))} = batas bawah (hanya pemasok langganan, tagihan sebagian tidak terhitung). Pakai daftar ini untuk mencocokkan faktur di gudang farmasi.</p>` : `<p class="muted">Tidak ada pemasok yang menagih rutin (≥60% bulan matang).</p>`;
  const ub = `<table><thead><tr><th class="nosort">Data dipotong</th><th class="n nosort">Taksiran dibayar sesudahnya</th><th class="n nosort">Aktual</th><th class="n nosort">Galat</th></tr></thead><tbody>
    ${a.uji_balik.map(u=>`<tr><td>${tglID(u.potong)}</td><td class="n">${shE(u.prediksi)}</td><td class="n">${shE(u.aktual)}</td><td class="n">${u.galat===null?"-":pct(u.galat*100,0)}</td></tr>`).join("")}</tbody></table>`;
  const kor = (a.koreksi.length||a.gagal.length||a.aneh.length) ? `<ul>${a.koreksi.map(k=>`<li>No ${k.no} (${tglID(k.tanggal)}): ${esc(k.catatan)} — <small>${esc(k.uraian)}</small></li>`).join("")}
    ${a.gagal.map(k=>`<li style="color:#b42318">No ${k.no} (${tglID(k.tanggal)}) TIDAK TERBACA, tidak dipakai (${rp(k.nilai)}): <small>${esc(k.uraian)}</small></li>`).join("")}
    ${a.aneh.map(k=>`<li style="color:#b42318">No ${k.no}: dibayar sebelum bulan pembelian, tidak dipakai: <small>${esc(k.uraian)}</small></li>`).join("")}</ul>` : `<p class="muted">Semua uraian terbaca tanpa koreksi.</p>`;
  return `<div class="card" style="margin-top:14px"><h3>${esc(a.nama)} <small class="muted">${a.kode}</small> <button class="btn sm ghost" onclick="hutLihat('gabungan')">tutup rincian</button></h3>
    <p>Pola permintaan: <b>${esc(a.pola)}</b> (ADI ${a.adi?a.adi.toFixed(2).replace(".",","):"-"}, CV² ${a.cv2!==null?a.cv2.toFixed(2).replace(".",","):"-"}). ${esc(POLA_TIP[a.pola]||"")}
    Tren pembelian ${a.tren_per_bulan===null?"-":(a.tren_per_bulan>=0?"+":"")+shE(a.tren_per_bulan)+"/bulan"} (Theil–Sen; uji Mann–Kendall p = ${a.p_tren===null?"-":a.p_tren.toFixed(3).replace(".",",")}${a.p_tren!==null&&a.p_tren<0.05?", bermakna":", belum bermakna"}).
    Pembayaran bulan berjalan s.d. ${tglID(h.tgl_akhir)}: ${shE(a.bayar_bulan_ini)}.</p>
    <h4>Segitiga bulan pembelian × bulan bayar</h4>${seg}
    <div class="grid g2" style="margin-top:10px"><div><h4>Pemasok langganan yang bulan terakhirnya belum muncul</h4>${pem}</div>
    <div><h4>Uji balik</h4>${ub}<h4 style="margin-top:10px">Uraian yang dikoreksi / tidak terbaca</h4>${kor}</div></div></div>`;
}

function hutSk(k){ H.skenario = k; if (k==="manual" && !Object.keys(H.manual).length) H.manual = {...H.sk.laju}; renderHutang(); }
function hutManual(kode, v){ const a = H.hasil.rekening.find(r=>r.kode===kode); let s = Math.max(0, Math.round(parseFloat(String(v).replace(/\./g,"").replace(",","."))*100) || 0);
  const mx = Math.max(0, a.sisa_pagu||0); if (s > mx){ s = mx; toast("Rencana bayar dibatasi sisa pagu " + rp(mx)); } H.manual[kode] = s; renderHutang(); }
function hutLihat(k){ H.lihat = k; renderHutang(); }
function hutPilihRek(){
  const c = H.hasil.cakupan.filter(r=>!hutPP() || ppOf(r.kode)===hutPP()), on = new Set(H.kodes);
  openDrawer(`<div class="t1">Pilih rekening untuk analisis</div><small class="muted">Hanya rekening yang uraiannya memuat bulan pembelian. % = porsi nilai yang terbaca.</small>`,
   `<div class="tw" style="max-height:62vh"><table><thead><tr><th class="nosort"></th><th class="nosort">Rekening</th><th class="n nosort">Terbaca</th><th class="n nosort">Nilai</th></tr></thead><tbody>
    ${c.map(r=>`<tr><td><input type="checkbox" class="hutcb" value="${r.kode}" ${on.has(r.kode)?"checked":""}></td><td>${esc(r.nama)}<br><small class="muted">${r.kode}${r.bawaan?" · bawaan":""}</small></td>
      <td class="n" style="${r.pct<95?"color:#b42318":""}">${pct(r.pct,1)}<br><small class="muted">${r.n_baca}/${r.n}</small></td><td class="n">${short(r.nilai)}</td></tr>`).join("")}</tbody></table></div>
    <p class="muted">Rekening dengan porsi terbaca &lt; 95% (merah) kurang cocok: pembayaran yang tidak terbaca tidak ikut dihitung.</p>
    <button class="btn" onclick="hutTerapkanRek()">Terapkan</button> <button class="btn ghost" onclick="hutTerapkanRek(true)">Kembali ke bawaan</button>`, true);
}
function hutTerapkanRek(bawaan){
  const k = bawaan ? null : [...document.querySelectorAll(".hutcb:checked")].map(e=>e.value);
  if (k && !k.length){ toast("Pilih minimal satu rekening."); return; }
  closeDrawer(); H.model = null; H.kodes = k; H.dasar = k; H.manual = {}; H.kosongPP = false; hutMuatPP();
}
async function hutEkspor(){
  const opsi = {kodes:H.kodes, skenario:H.skenario, bayar:bayarAktif(), nama_file:`Kebutuhan_Hutang_${H.hasil.tgl_akhir}.xlsx`};
  loading(true, "Menyiapkan Excel…");
  try{ const r = await api("hutang_ekspor", opsi); if (r && r.ok) toast("Tersimpan: " + r.path, 5000); else if (r && !r.batal) alertBox("Ekspor gagal", r.error); }
  finally{ loading(false); }
}
window.renderHutang = renderHutang;
