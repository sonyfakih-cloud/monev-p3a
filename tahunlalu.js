/* v1.8.0 — Banding Tahun Lalu: BKU tahun lalu + file konversi rekening.
   Semua hitungan dilakukan Python (core/banding.py). Berkas ini hanya menampilkan & menyaring hasil. */
"use strict";
const TL = { gabung:true, th:null, sel:null, popQ:"", popBuka:false, daftar:null, ulang:false, info:null, hasil:null, model:null, tab:"analisis", tingkat:6, q:"", status:"", tgl:"", muat:false, petaQ:"", petaSt:"" };
const TL_ST_PILL = {sama:"p-ok", format:"p-ok", nama:"p-warn", ganda:"p-fail", nama_beda:"p-fail", hilang:"p-x", baru:"p-warn", induk:"p-x", kelompok:"p-warn"};
const tlPct = x => x===null||x===undefined||!isFinite(x) ? "-" : (x*100).toFixed(1).replace(".",",")+"%";
const tlGrow = x => x===null||x===undefined||!isFinite(x) ? "-" : `<span style="color:${x>=0?"#1a7f37":"#b42318"}">${x>=0?"▲":"▼"} ${tlPct(Math.abs(x))}</span>`;
const tlRoot = () => isPend() ? "4" : "5";
const tlMax = () => isPend() ? ((TL.hasil && TL.hasil.maks_tingkat) || 8) : 6;
const tlNiv = () => Array.from({length: tlMax()}, (_, i) => i + 1);
const tlR = v => Math.round((v||0)/100)*100;
/* v1.9.2 — kelompok banding dipakai otomatis. Rekening yang isinya pindah kode (mis. alkes/BHP: 2025 di Bahan Lainnya .00012,
   2026 di Obat Lainnya .00038) hanya sebanding sebagai SATU kelompok. Pada tingkat 6, anggota kelompok diganti satu baris
   kelompok (cermin core/banding.baris_rinci). TL.gabung=false menampilkan per kode apa adanya. Berlaku untuk mode berpasangan
   dan mode tren (h.simpul & h.kelompok kedua mode punya kode/rinci/kodes yang sama). */
function tlBaris(h, tk){
  const L = h.simpul.filter(n => n.kode.split(".").length === tk);
  if (tk !== 6 || isPend() || !TL.gabung || !h.kelompok || !h.kelompok.length) return L;
  const ag = {}; h.kelompok.forEach(g => g.kodes.forEach(k => ag[k] = g));
  const out = [], sudah = new Set();
  L.forEach(n => { const g = n.rinci ? ag[n.kode] : null;
    if (!g) out.push(n); else if (!sudah.has(g.kode)){ sudah.add(g.kode); out.push(g); } });
  return out;
}
const tlNode = (h, k) => h.simpul.find(x => x.kode === k) || (h.kelompok || []).find(g => g.kode === k);
const tlKodeTxt = n => n.kelompok ? n.kodes.join(" + ") : n.kode;
const tlKelPill = n => n.kelompok ? ` <span class="pill p-warn" title="Kelompok banding: ${esc(n.kodes.join(" + "))}">kelompok banding</span>` : "";
function tlGabungCek(tk){
  if (tk !== 6 || isPend() || !TL.hasil || !(TL.hasil.kelompok||[]).length) return "";
  return `<label style="display:inline-flex;gap:6px;align-items:center;font-size:12.5px" title="Rekening yang isinya pindah kode antar tahun dibandingkan sebagai satu kelompok (atur lewat Kelompok banding…)"><input type="checkbox" ${TL.gabung?"checked":""} onchange="TL.gabung=this.checked;TL.cache={};renderTahunLalu()"> Gabungkan kelompok banding</label>`;
}

async function tlInfo(){
  const r = await api("banding_info");
  if (r && r.ok){ TL.info = r; if (!TL.tgl && r.tgl_akhir) TL.tgl = r.tgl_akhir; }
  return r;
}

function tlPilihTh(t){ if (String(TL.th)===t) return; TL.th = t; TL.hasil = null; TL.cache = {}; TL.err = null; renderTahunLalu(); }

async function tlHitung(){
  if (TL.muat){ TL.ulang = true; return; }
  TL.muat = true; TL.ulang = false; const el = $("#tahunlalu");
  if (el && S.page==="tahunlalu") el.querySelector("#tlIsi") && (el.querySelector("#tlIsi").innerHTML = `<div class="card"><div class="spin" style="margin:20px auto"></div><p class="muted" style="text-align:center">Menghitung banding & menguji model hutang dengan data tahun lalu…</p></div>`);
  try{
    const r = await api("banding_hitung", {tgl: TL.tgl || null, th: TL.th, sel: TL.sel ? [...TL.sel] : null});
    if (r && r.ok){ if (typeof PRD !== "undefined") PRD.data = null; TL.daftar = r.daftar; TL.hasil = r.hasil; TL.model = S.model; TL.err = null; TL.cache = {}; TL.tx0 = null; }
    else { TL.hasil = null; TL.err = r ? r.error : "Gagal menghitung."; }
  } finally { TL.muat = false; }
  if (TL.ulang){ TL.ulang = false; return tlHitung(); }
  renderTahunLalu();
}

async function renderTahunLalu(){
  const el = $("#tahunlalu"); if (!el) return;
  if (TL.ws !== S.ws){ TL.ws = S.ws; Object.assign(TL, {th:null, sel:null, daftar:null, info:null, hasil:null, model:null, tab:"analisis", tingkat:isPend()?8:6, err:null, cache:{}}); }
  if (!TL.info) { await tlInfo(); }
  const I = TL.info || {};
  if (S.model && TL.model !== S.model && TL.hasil){ TL.hasil = null; TL.sel = null; TL.daftar = null; }
  if (S.model && TL.tgl && !TL.tgl.startsWith(String(S.model.meta.tahun))) TL.tgl = S.model.meta.tgl_akhir;
  const TH = I.tahun || {}, ada = Object.keys(TH).sort().reverse(), lk = (I.lengkap || []).map(String).sort();
  let x = `<div class="card" style="margin-bottom:14px"><h3>Data pembanding</h3>
   <p class="muted" style="margin:4px 0 8px">Satu pasang per tahun pembanding: <b>BKU tahun itu</b> (1 Jan–31 Des) + <b>file konversi rekening</b> tahun itu vs ${S.model?S.model.meta.tahun:"tahun berjalan"}. Tahun dikenali otomatis dari isi file.</p>
   ${ada.length ? `<div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Tahun</th><th class="nosort">BKU</th><th class="nosort">File konversi</th><th class="nosort"></th></tr></thead><tbody>${ada.map(t=>{ const v=TH[t], b=v.bku, k=v.konversi;
     return `<tr><td><b>${t}</b></td><td>${b?`${esc(b.nama)} · ${tglID(b.tgl_awal)} s.d. ${tglID(b.tgl_akhir)} · ${b.n.toLocaleString("id-ID")} baris · diimpor ${esc(b.diimpor)} <button class="btn sm ghost" onclick="tlHapus('bku',${t})">Hapus</button>`:`<span class="muted" style="margin:0">belum ada</span>`}</td>
      <td>${k?`${esc(String(k.file).split(/[\\/]/).pop())} · LPJ ${k.tahun_lalu} (sheet "${esc(k.sheet[k.tahun_lalu])}", ${k.n[k.tahun_lalu]} kode)${k.n[k.tahun_ini]!==undefined?` & ${k.tahun_ini} (${k.n[k.tahun_ini]} kode)`:` · LPJ ${S.model?S.model.meta.tahun:"tahun berjalan"} dari Master Rekening Pendapatan`}${k.cocok?` · sheet "${esc(k.cocok)}" dipakai sebagai cek silang`:""} <button class="btn sm ghost" onclick="tlHapus('konversi',${t})">Hapus</button>`:`<span class="muted" style="margin:0">belum ada</span>`}</td>
      <td>${b&&k?`<span class="pill p-ok">lengkap</span>`:`<span class="pill p-warn">belum lengkap</span>`}</td></tr>`; }).join("")}</tbody></table></div>` : `<span class="muted" style="margin:0">Belum ada data pembanding.</span>`}
   <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" onclick="tlImpor('bku')">📂 Impor BKU tahun lalu</button><button class="btn sm" onclick="tlImpor('konversi')">📂 Impor file konversi</button></div>
   <p class="muted" style="margin:10px 0 0">Data tahun lalu disimpan terpisah (${esc(I.folder||"")}); <b>tidak</b> digabung dengan BKU tahun berjalan. ${isPend()?"Realisasi = seluruh penerimaan BKU (termasuk saldo awal), sama dengan LPJ SIPD. LPJ tahun berjalan = Master Rekening Pendapatan aktif.":"Realisasi = LS + UP/GU dikurangi Contra Pos (setor kembali)."}</p></div>`;
  if (!lk.includes(String(TL.th)) && TL.th!=="tren"){ TL.th = lk.length>=2 ? "tren" : (lk[lk.length-1] || null); TL.hasil = null; }
  if (TL.th==="tren" && lk.length<2){ TL.th = lk[lk.length-1] || null; TL.hasil = null; }
  if (!S.model){ el.innerHTML = x + `<div class="alert warn">Muat dulu BKU tahun berjalan (menu Data BKU per Periode).</div>`; return; }
  if (!lk.length){ el.innerHTML = x + `<div class="alert warn">Impor BKU tahun lalu dan file konversinya (satu pasang per tahun) untuk melihat banding.</div>`; return; }
  const h = TL.hasil, tren = h && h.mode==="tren";
  x += `<div class="card" style="margin-bottom:14px"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><b>Tahun pembanding</b>
    <div class="seg" id="tlThSeg">${[...lk].reverse().map(t=>`<button class="${String(TL.th)===t?"on":""}" onclick="tlPilihTh('${t}')">${t}</button>`).join("")}${lk.length>=2?`<button class="${TL.th==="tren"?"on":""}" onclick="tlPilihTh('tren')">📈 Tren ${lk[0]}–${S.model.meta.tahun}</button>`:""}</div>
    <span class="muted" style="margin:0">Berlaku untuk semua tab, grafik, dan Excel.</span></div>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <b>Banding s.d. tanggal</b> <input type="date" id="tlTgl" value="${TL.tgl}" min="${S.model.meta.tahun}-01-01" max="${S.model.meta.tahun}-12-31" onchange="TL.tgl=this.value;tlHitung()">
    <span class="muted" style="margin:0">${h?(tren?`dibandingkan dengan ${h.tahun_pembanding.map(t=>`${t} s.d. <b>${tglID(h.tgl[t])}</b>`).join(" dan ")}`:`dibandingkan dengan s.d. <b>${tglID(h.tgl_lalu)}</b> dan setahun penuh ${h.tahun_lalu}`):""}</span><span style="flex:1"></span>
    <button class="btn sm" onclick="${tren?"analisisTL3":"analisisTL"}()" ${h?"":"disabled"}>✨ Tampilkan analisis grafik</button>
    ${isPend()?"":`<button class="btn sm ghost" onclick="tlKelompok()">Kelompok banding…</button>`}
    <button class="btn sm" onclick="tlEkspor()" ${h?"":"disabled"}>⬇ Excel banding</button></div>
    <div class="frow" style="margin-top:10px"><span class="flbl">📁 Rekening</span>
      <div class="pick rekpick"><label class="rekq">🔍<input id="tlRekQ" type="search" placeholder="Ketik nama atau kode rekening untuk memilih… (mis. ${isPend()?"rawat jalan, 4.1.02":"obat, 5.1.02"})" autocomplete="off"></label>
        <div id="tlRekPop" class="pop" hidden></div></div>
      <button id="btnTlRek" class="btn sm ghost" ${TL.daftar?"":"disabled"} title="Buka daftar semua rekening">Daftar ▾</button>
      <button id="btnTlRekAll" class="btn sm" ${TL.sel?"":"disabled"} title="Kembali ke semua rekening">Semua rekening</button>
      <div class="rchips" id="tlRekChips"></div></div>
    <div class="seg" style="margin-top:10px">${[["ringkas","Ringkasan Banding"],["rek","Per Rekening"],["bulan","Pola per Bulan"],["analisis","Analisis Grafik"],["prediksi","🔮 Prediksi"],["hutang","Kewajiban & Hutang"],["peta","Konversi Kode"],["anomali","Anomali"],["cek","Uji Integritas"]].filter(x=>!(isPend()&&(x[0]==="hutang"||x[0]==="prediksi"))).filter(x=>(["peta","anomali","cek"].includes(TL.tab)) === ["peta","anomali","cek"].includes(x[0])).map(([t,n])=>`<button class="${TL.tab===t?"on":""}" onclick="TL.tab='${t}';renderTahunLalu()">${n}${t==="anomali"&&h?` (${h.anomali.length})`:""}${t==="cek"&&h?` ${h.cek.some(c=>c.status==="fail")?"⛔":h.cek.some(c=>c.status==="warn")?"⚠️":"✅"}`:""}</button>`).join("")}</div></div>
    <div id="tlIsi"></div>`;
  el.innerHTML = x;
  tlPickerPasang();
  if (!h){ if (TL.err) $("#tlIsi").innerHTML = `<div class="alert fail">${esc(TL.err)}</div>`; if (!TL.err && !TL.muat) tlHitung(); return; }
  const tk = h.saring && h.saring.tambah_kelompok && h.saring.tambah_kelompok.length ? `<div class="alert warn" style="margin-bottom:10px">Ikut dipilih otomatis karena satu kelompok banding dengan rekening pilihan: ${h.saring.tambah_kelompok.map(t=>`<b>${esc(t.kode)}</b> (${esc(t.kelompok)})`).join(", ")}. Isi rekening pindah kode antar tahun, jadi hanya sebanding bila digabung.</div>` : "";
  const ctt = tk + (h.saring && (TL.tab==="hutang"||TL.tab==="cek") ? `<div class="alert warn" style="margin-bottom:10px">Tampilan disaring ke ${h.saring.n} dari ${h.saring.dari} rekening rinci. Uji integritas dan uji model hutang di tab ini memakai <b>seluruh data</b>, bukan hanya pilihan.</div>` : "");
  const R = tren ? {ringkas:tlRingkas3, analisis:tlAnalisis3, prediksi:tlPrediksi, rek:tlRek3, bulan:tlBulan3, hutang:tlHutang3, peta:tlPeta3, anomali:tlAnomali3, cek:tlCek3}
                 : {ringkas:tlRingkas, analisis:tlAnalisis, prediksi:tlPrediksi, rek:tlRek, bulan:tlBulan, hutang:tlHutang, peta:tlPeta, anomali:tlAnomali, cek:tlCek};
  const cl = isPend() ? (tren ? Object.entries(h.catatan_lalu||{}).flatMap(([t,l])=>l.map(c=>`<b>${t}</b>: ${esc(c)}`)) : (h.catatan_lalu||[]).map(c=>esc(c))) : [];
  const ctl = cl.length ? `<div class="alert warn" style="margin-bottom:10px"><b>Catatan data pembanding:</b><br>${cl.join("<br>")}</div>` : "";
  $("#tlIsi").innerHTML = ctt + ctl + (R[TL.tab] || R.ringkas)(h);
}

async function tlImpor(apa){
  loading(true, apa==="bku" ? "Membaca BKU tahun lalu…" : "Membaca file konversi…");
  try{
    const r = await api(apa==="bku" ? "banding_impor_bku" : "banding_impor_konversi");
    if (r && r.ok){
      TL.hasil = null; TL.err = null; TL.th = null; await tlInfo();
      if (apa==="bku" && r.cek){ const bad = r.cek.filter(c=>c.status!=="ok");
        toast(bad.length ? `BKU ${r.tahun} tersimpan; ${bad.length} uji perlu dicek (lihat tab Integritas).` : `BKU ${r.tahun} tersimpan; uji nomor, saldo & kaki BKU cocok.`); }
      else toast(`File konversi ${r.tahun} vs tahun berjalan tersimpan.`);
    } else if (r && !r.batal) alertBox("Impor gagal", r.error);
  } finally { loading(false); }
  renderTahunLalu();
}
async function tlHapus(apa, th){
  const r = await api("banding_hapus", apa, th || null);
  if (r && r.ok){ TL.hasil = null; TL.th = null; await tlInfo(); renderTahunLalu(); }
}
async function tlEkspor(){
  loading(true, "Menulis Excel…");
  try{ const r = await api("banding_ekspor", {tgl: TL.tgl || null, th: TL.th, sel: TL.sel ? [...TL.sel] : null});
    if (r && r.ok) toast("Tersimpan: " + r.path, 5000); else if (r && !r.batal) alertBox("Ekspor gagal", r.error); }
  finally { loading(false); }
}

/* ---------------- ringkasan */
function tlKpi(l, v, s){ return `<div class="card kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s||""}</div></div>`; }
function tlRingkas(h){
  const T = h.total, a = h.tahun_lalu, b = h.tahun_ini, t0 = tglID(h.tgl_lalu), t1 = tglID(h.tgl_ini);
  let x = `<div class="grid g4">
    ${tlKpi(`Realisasi ${b} s.d. ${t1}`, short(T.real1), `${tlPct(T.serap1)} dari pagu ${short(T.pagu1)}`)}
    ${tlKpi(`Realisasi ${a} s.d. ${t0}`, short(T.real0), `${tlPct(T.serap0)} dari pagu ${short(T.pagu0)}`)}
    ${tlKpi("Pertumbuhan (tanggal setara)", tlGrow(T.tumbuh), `selisih ${short(T.selisih)}`)}
    ${tlKpi(`Realisasi ${a} setahun`, short(T.real0_th), `${tlPct(T.serap0_th)} dari pagu · ${short(T.real0_th-T.real0)} dibayar sesudah ${t0}`)}
  </div>
  <div class="grid g4" style="margin-top:14px">
    ${tlKpi(`Porsi ${a} yang sudah terjadi s.d. ${t0}`, tlPct(T.porsi0), `${short(T.real0_th-T.real0)} sisanya dibayar sesudah ${t0}`)}
    ${tlKpi(`Proyeksi ${b} setahun bila pola ${a} terulang`, T.proyeksi?short(tlR(T.proyeksi)):"-", T.proyeksi_pct!==null?`${tlPct(T.proyeksi_pct)} dari pagu ${b}`:"")}
    ${isPend()?"":tlKpi(`Bayar kewajiban tahun lalu`, `${short(h.kewajiban.total1)} <small style="font-size:12px">(${b})</small>`, `${a}: ${short(h.kewajiban.total0)} untuk kewajiban ${a-1}`)}
    ${tlKpi("Pemetaan kode rinci", `${(h.ringkas_peta.format||0)+(h.ringkas_peta.sama||0)} cocok`, `${h.ringkas_peta.nama||0} pindah kode · ${h.ringkas_peta.hilang||0} hilang · ${h.baru.length} baru ${b}`)}
  </div>`;
  if (h.hutang){ const R = h.hutang.ringkas;
    x += `<div class="alert warn" style="margin-top:14px"><b>Uji model hutang dengan data ${a}:</b> pada ${t0} model menaksir belum dibayar <b>${short(tlR(R.taksir))}</b>, yang benar-benar dibayar sesudahnya <b>${short(R.aktual)}</b> (faktor ${R.faktor!==null?R.faktor.toFixed(2).replace(".",","):"-"}).
      Taksiran ${b} per ${t1} dengan mesin yang sama ${short(tlR(R.taksir_ini))}; dikoreksi faktor ≈ <b>${short(tlR(R.taksir_ini_koreksi))}</b>. <a href="#" onclick="TL.tab='hutang';renderTahunLalu();return false">Rincian →</a></div>`; }
  x += `<div class="card" style="margin-top:14px"><h3>Kelompok banding</h3><p class="muted" style="margin:0 0 8px">Rekening yang isinya pindah kode dibandingkan sebagai satu kelompok. Ubah lewat tombol <b>Kelompok banding…</b>.</p>${tlTabelKel(h)}</div>`;
  const top = h.anomali.slice(0, 8);
  if (top.length) x += `<div class="card" style="margin-top:14px"><h3>Temuan teratas</h3>${tlTabelAnom(top)}<p><a href="#" onclick="TL.tab='anomali';renderTahunLalu();return false">Semua ${h.anomali.length} temuan →</a></p></div>`;
  return x;
}
function tlTabelKel(h){
  if (!h.kelompok.length) return `<p class="muted">Tidak ada kelompok.</p>`;
  return `<div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Kelompok</th><th class="nosort">Kode ${h.tahun_ini}</th><th class="nosort">Asal ${h.tahun_lalu}</th><th class="n nosort">Realisasi ${h.tahun_lalu} s.d. ${tglID(h.tgl_lalu)}</th><th class="n nosort">Realisasi ${h.tahun_ini}</th><th class="n nosort">Pertumbuhan</th><th class="n nosort">${h.tahun_lalu} setahun</th></tr></thead><tbody>
    ${h.kelompok.map(g=>`<tr><td><b>${esc(g.nama)}</b>${g.catatan?`<br><small class="muted">${esc(g.catatan)}</small>`:""}${g.tidak_ada.length?`<br><small style="color:#b42318">Kode tidak ada: ${esc(g.tidak_ada.join(", "))}</small>`:""}</td>
      <td>${g.kodes.map(k=>`<small>${k}</small>`).join("<br>")}</td><td>${g.asal.map(k=>`<small>${k}</small>`).join("<br>")||"-"}</td>
      <td class="n">${fmt(g.real0)}</td><td class="n">${fmt(g.real1)}</td><td class="n">${tlGrow(g.tumbuh)}</td><td class="n">${fmt(g.real0_th)}</td></tr>`).join("")}</tbody></table></div>`;
}

/* ---------------- per rekening */
function tlRek(h){
  const L = tlBaris(h, TL.tingkat).filter(n => (!TL.q || (n.kode+" "+n.nama+" "+(n.nama0||"")+" "+n.asal.join(" ")).toLowerCase().includes(TL.q.toLowerCase()))
     && (!TL.status || n.status === TL.status));
  const st = [...new Set(tlBaris(h, TL.tingkat).map(n=>n.status))];
  const sum = f => L.reduce((s,n)=>s+(n[f]||0),0);
  let x = `<div class="card"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
    <div class="seg">${tlNiv().map(t=>`<button class="${TL.tingkat===t?"on":""}" onclick="TL.tingkat=${t};TL.status='';renderTahunLalu()">Tingkat ${t}</button>`).join("")}</div>
    <input placeholder="Cari kode / nama…" value="${esc(TL.q)}" oninput="TL.q=this.value;tlRekTabel()" id="tlQ" style="min-width:220px">
    <select onchange="TL.status=this.value;renderTahunLalu()"><option value="">Semua status</option>${st.map(s=>`<option value="${s}" ${TL.status===s?"selected":""}>${esc(h.status_label[s]||(s==="induk"?"Ada di kedua tahun":s))}</option>`).join("")}</select>
    ${tlGabungCek(TL.tingkat)}<span class="muted" style="margin:0">Struktur kode ${h.tahun_ini}. Kode ${h.tahun_lalu} tanpa padanan memakai kode format baru. Klik baris untuk rincian.</span></div>
   <div class="tw"><table><thead><tr><th class="nosort">Kode</th><th class="nosort">Rekening</th><th class="nosort">Status</th>
    <th class="n nosort">Pagu ${h.tahun_lalu}</th><th class="n nosort">Real. ${h.tahun_lalu} s.d. ${tglID(h.tgl_lalu).slice(0,5)}</th><th class="n nosort">%</th>
    <th class="n nosort">Pagu ${h.tahun_ini}</th><th class="n nosort">Real. ${h.tahun_ini} s.d. ${tglID(h.tgl_ini).slice(0,5)}</th><th class="n nosort">%</th>
    <th class="n nosort">Pertumbuhan</th><th class="n nosort">${h.tahun_lalu} setahun</th><th class="n nosort" title="Realisasi ${h.tahun_ini} ÷ porsi ${h.tahun_lalu} s.d. tanggal setara">Proyeksi pola ${h.tahun_lalu}</th></tr></thead><tbody>
    ${L.map(n=>`<tr class="clk" onclick="tlDrawer('${n.kode}')"><td>${tlKodeTxt(n)}</td><td>${esc(n.nama)||`<span class="muted" style="margin:0">(nama tidak ada)</span>`}${(n.rinci||n.kelompok)&&n.status!=="baru"&&n.asal.length&&n.asal.join()!==n.kode?`<br><small class="muted">${h.tahun_lalu}: ${esc(n.asal.join(", "))}</small>`:""}</td>
      <td><span class="pill ${TL_ST_PILL[n.status]||"p-x"}">${esc(h.status_label[n.status]||(n.status==="induk"?"Kedua tahun":n.status))}</span></td>
      <td class="n">${fmt(n.pagu0)}</td><td class="n">${fmt(n.real0)}</td><td class="n">${tlPct(n.serap0)}</td>
      <td class="n">${fmt(n.pagu1)}</td><td class="n">${fmt(n.real1)}</td><td class="n">${tlPct(n.serap1)}</td>
      <td class="n">${tlGrow(n.tumbuh)}</td><td class="n">${fmt(n.real0_th)}</td><td class="n">${n.proyeksi?fmt(tlR(n.proyeksi)):"-"}${n.proyeksi_pct!==null&&n.proyeksi_pct>1?` <span class="pill p-fail">&gt; pagu</span>`:""}</td></tr>`).join("")}
    <tr style="font-weight:700;background:#e8f0f8"><td colspan="3">Jumlah ${L.length} ${TL.tingkat===tlMax()&&L.some(n=>n.kelompok)?"baris":"kode"}</td><td class="n">${fmt(sum("pagu0"))}</td><td class="n">${fmt(sum("real0"))}</td><td></td><td class="n">${fmt(sum("pagu1"))}</td><td class="n">${fmt(sum("real1"))}</td><td></td><td></td><td class="n">${fmt(sum("real0_th"))}</td><td></td></tr>
    </tbody></table></div></div>`;
  return x;
}
function tlRekTabel(){ const p = $("#tlQ"), pos = p ? p.selectionStart : 0; $("#tlIsi").innerHTML = tlRek(TL.hasil); const q=$("#tlQ"); if (q){ q.focus(); q.setSelectionRange(pos,pos); } }

function tlDrawer(kode){
  const h = TL.hasil, n = tlNode(h, kode); if (!n) return;
  const a = h.tahun_lalu, b = h.tahun_ini;
  const asal = n.kelompok ? `Kelompok banding: ${b} ${esc(n.kodes.join(" + "))} · ${a} ${esc(n.asal.join(" + ")||"-")}${n.catatan?`<br><small class="muted">${esc(n.catatan)}</small>`:""}` : n.rinci ? (n.asal.length ? n.asal.map(k=>{ const e=h.pemetaan.find(p=>p.kode_lama===k); return `${k} — ${esc(e?e.nama_lama:"")} <span class="pill ${TL_ST_PILL[e?e.status:""]||"p-x"}">${esc(e?h.status_label[e.status]:"")}</span>`; }).join("<br>") : `Tidak ada padanan di ${a}.`) : `${n.n_rinci} rekening rinci di bawahnya.`;
  const body = steps([
    {t:"Rekening", x:`<div class="kv"><div>Kode ${b}</div><div>${tlKodeTxt(n)}</div><div>Nama</div><div>${esc(n.nama)}</div><div>Asal ${a}</div><div>${asal}</div></div>`},
    {t:`Realisasi per bulan: ${a} (abu-abu) vs ${b} (biru)`, x:tlChartBulan(n.bln0, n.bln1, a, b, 560, 210)},
    {t:"Tanggal setara", f:`${a} s.d. ${tglID(h.tgl_lalu)} = ${rp(n.real0)}<br>${b} s.d. ${tglID(h.tgl_ini)} = ${rp(n.real1)}<br>Selisih = ${rp(n.selisih)} · pertumbuhan ${n.tumbuh!==null?tlPct(n.tumbuh):"-"}`},
    {t:"Serapan", f:`${a}: ${rp(n.real0)} ÷ ${rp(n.pagu0)} = ${tlPct(n.serap0)} (setahun ${tlPct(n.serap0_th)})<br>${b}: ${rp(n.real1)} ÷ ${rp(n.pagu1)} = ${tlPct(n.serap1)}`},
    {t:`Proyeksi ${b} bila pola ${a} terulang`, d:`Porsi realisasi ${a} yang sudah terjadi s.d. tanggal setara = ${rp(n.real0)} ÷ ${rp(n.real0_th)} = ${tlPct(n.porsi0)}. Proyeksi dihitung hanya bila porsi ≥ 50%.`,
     f: n.proyeksi ? `${rp(n.real1)} ÷ ${tlPct(n.porsi0)} = ${rp(tlR(n.proyeksi))} (${tlPct(n.proyeksi_pct)} dari pagu ${b})` : "Tidak dihitung."},
    {t:"Bayar kewajiban tahun sebelumnya", f:`${a}: ${rp(n.kw0)} · ${b}: ${rp(n.kw1)}`}
  ]);
  openDrawer(`<div class="t1">${esc(n.nama||n.kode)}</div><div class="t2">${tlKodeTxt(n)}${n.kelompok?" · kelompok banding":""}</div>`, body, true);
}

/* ---------------- grafik */
function tlChartBulan(v0, v1, a, b, W=760, H=320){
  const mx = Math.max(...v0, ...v1, 1), pl=60, pb=24, pt=58, bw=(W-pl-10)/12, sat=GY.satuan(mx);
  const y = v => pt + (H-pt-pb)*(1-v/mx);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Realisasi per bulan">`+GY.satuanTeks(W-10, 9, sat);
  for (let i=0;i<=4;i++){ const v=mx*i/4; s += `<line x1="${pl}" x2="${W-10}" y1="${y(v)}" y2="${y(v)}" stroke="#e6edf5"/><text x="${pl-6}" y="${y(v)+4}" font-size="10" text-anchor="end" fill="#6b7a8c">${short(v)}</text>`; }
  for (let i=0;i<12;i++){ const x0 = pl + i*bw;
    s += `<rect x="${x0+bw*.12}" y="${y(v0[i])}" width="${bw*.38}" height="${H-pb-y(v0[i])}" fill="#93b6c6"><title>${BLN[i]} ${a}: ${rp(v0[i])}</title></rect>`;
    s += `<rect x="${x0+bw*.5}" y="${y(v1[i])}" width="${bw*.38}" height="${H-pb-y(v1[i])}" fill="#ecdedb"><title>${BLN[i]} ${b}: ${rp(v1[i])}</title></rect>`;
    if (v0[i]>0) s += GY.nilai(x0+bw*.31, y(v0[i])-4, GY.angka(v0[i],sat), 9);
    if (v1[i]>0) s += GY.nilai(x0+bw*.69, y(v1[i])-4, GY.angka(v1[i],sat), 9);
    if (v0[i]>0 && v1[i]>0) s += GY.lencana(x0+bw/2, Math.min(y(v0[i]),y(v1[i]))-46, v1[i]/v0[i]-1);
    s += `<text x="${x0+bw/2}" y="${H-8}" font-size="10" text-anchor="middle" fill="#6b7a8c">${BLS[i]}</text>`; }
  return s + `</svg>`;
}
function tlChartKum(h, W=760, H=260){
  const pl=44, pb=24, pt=10, x = i => pl + (W-pl-14)*i/12, y = v => pt + (H-pt-pb)*(1-Math.min(v,1.1)/1.1);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Kumulatif serapan">`;
  for (const v of [0,.25,.5,.75,1]) s += `<line x1="${pl}" x2="${W-14}" y1="${y(v)}" y2="${y(v)}" stroke="#e6edf5"/><text x="${pl-6}" y="${y(v)+4}" font-size="10" text-anchor="end" fill="#6b7a8c">${v*100}%</text>`;
  const line = (f, c, dash) => { const pts=[[x(0),y(0)]]; h.bulanan.forEach((b,i)=>{ const v=f(b); if (v!==null) pts.push([x(i+1),y(v)]); });
    return `<polyline fill="none" stroke="${c}" stroke-width="2.4" ${dash?`stroke-dasharray="6 4"`:""} points="${pts.map(p=>p.join(",")).join(" ")}"/>`; };
  const bAkhir = +h.tgl_ini.slice(5,7);
  s += line(b=>b.pct_pagu0, "#93b6c6") + line(b=>b.bulan<=bAkhir?b.pct_pagu1:null, "#ecdedb") + line(b=>b.porsi_th0, "#b9cdb6", true);
  for (let i=1;i<=12;i++) s += `<text x="${x(i)}" y="${H-8}" font-size="10" text-anchor="middle" fill="#6b7a8c">${BLS[i-1]}</text>`;
  return s + `</svg><div style="display:flex;gap:14px;font-size:12px;flex-wrap:wrap"><span><i style="display:inline-block;width:14px;height:3px;background:#5f8fa6;vertical-align:middle"></i> Kumulatif ÷ pagu ${h.tahun_lalu}</span><span><i style="display:inline-block;width:14px;height:3px;background:#c4938c;vertical-align:middle"></i> Kumulatif ÷ pagu ${h.tahun_ini}</span><span><i style="display:inline-block;width:14px;height:3px;background:#7da077;vertical-align:middle"></i> Kurva acuan: kumulatif ÷ realisasi setahun ${h.tahun_lalu}</span></div>`;
}
function tlBulan(h){
  const a=h.tahun_lalu, b=h.tahun_ini;
  return `<div class="grid g2"><div class="card"><h3>Realisasi per bulan</h3>${tlChartBulan(h.bulanan.map(x=>x.real0), h.bulanan.map(x=>x.real1), a, b)}
      <div style="display:flex;gap:14px;font-size:12px"><span><i style="display:inline-block;width:10px;height:10px;background:#93b6c6"></i> ${a}</span><span><i style="display:inline-block;width:10px;height:10px;background:#ecdedb"></i> ${b} (s.d. ${tglID(h.tgl_ini)})</span></div></div>
    <div class="card"><h3>Kumulatif serapan</h3>${tlChartKum(h)}</div></div>
    <div class="alert warn" style="margin-top:14px">Sesudah ${tglID(h.tgl_lalu)}, tahun ${a} masih membayar <b>${rp(h.bayar_setelah_tgl_lalu.nilai)}</b> (${h.bayar_setelah_tgl_lalu.n} baris). Kurva acuan hijau = porsi belanja setahun ${a} yang sudah terjadi tiap akhir bulan; pakai untuk menilai apakah serapan ${b} wajar menurut pola ${a}, bukan pola merata 1/12 per bulan.</div>
    <div class="card"><div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Bulan</th><th class="n nosort">Realisasi ${a}</th><th class="n nosort">Realisasi ${b}</th><th class="n nosort">Kumulatif ${a}</th><th class="n nosort">Kumulatif ${b}</th><th class="n nosort">÷ pagu ${a}</th><th class="n nosort">÷ pagu ${b}</th><th class="n nosort">Kurva acuan ${a}</th><th class="n nosort">Bayar kewajiban lalu ${a}</th><th class="n nosort">Bayar kewajiban lalu ${b}</th></tr></thead><tbody>
    ${h.bulanan.map(x=>`<tr><td>${x.nama}</td><td class="n">${fmt(x.real0)}</td><td class="n">${fmt(x.real1)}</td><td class="n">${fmt(x.kum0)}</td><td class="n">${fmt(x.kum1)}</td><td class="n">${tlPct(x.pct_pagu0)}</td><td class="n">${tlPct(x.pct_pagu1)}</td><td class="n">${tlPct(x.porsi_th0)}</td><td class="n">${fmt(x.kw0)}</td><td class="n">${fmt(x.kw1)}</td></tr>`).join("")}</tbody></table></div></div>`;
}

/* ---------------- kewajiban & hutang */
function tlHutang(h){
  const a=h.tahun_lalu, b=h.tahun_ini, t0=tglID(h.tgl_lalu), t1=tglID(h.tgl_ini), H=h.hutang;
  let x = "";
  if (H){
    x += `<div class="card"><h3>Uji model Kebutuhan & Hutang dengan data ${a}</h3><ul style="margin:6px 0 10px 18px;color:#4b5b6e;font-size:12.5px">${H.catatan.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>
      <div class="tw" style="max-height:none"><table><thead><tr><th class="nosort" style="min-width:260px">Rekening / kelompok</th><th class="n nosort">Taksiran belum dibayar per ${t0}</th><th class="n nosort">P10–P90</th><th class="n nosort">Sebenarnya dibayar sesudahnya</th><th class="n nosort">…${a} / …${b}</th><th class="n nosort">Faktor</th><th class="n nosort">Taksiran ${b} per ${t1}</th><th class="n nosort">Terkoreksi faktor</th></tr></thead><tbody>
      ${H.unit.map(u=>u.ada?`<tr><td><b>${esc(u.nama)}</b><br><small class="muted">${b}: ${esc(u.kodes.join(", "))} · ${a}: ${esc(u.lama.join(", "))}</small></td><td class="n">${short(tlR(u.taksir))}</td><td class="n">${short(tlR(u.p10))}–${short(tlR(u.p90))}</td><td class="n"><b>${short(u.aktual)}</b>${u.dalam_selang?"":` <span class="pill p-fail" title="Di luar selang P10–P90">di luar selang</span>`}</td><td class="n">${short(u.aktual_sisa_tahun)} / ${short(u.aktual_tahun_berikut)}</td><td class="n">${u.faktor!==null?u.faktor.toFixed(2).replace(".",","):"-"}</td><td class="n">${short(tlR(u.taksir_ini))}</td><td class="n"><b>${u.taksir_ini_koreksi!==null?short(tlR(u.taksir_ini_koreksi)):"-"}</b></td></tr>`
        :`<tr><td><b>${esc(u.nama)}</b></td><td colspan="7" class="muted">${esc(u.ket)}</td></tr>`).join("")}
      <tr style="font-weight:700;background:#e8f0f8"><td>Jumlah</td><td class="n">${short(tlR(H.ringkas.taksir))}</td><td></td><td class="n">${short(H.ringkas.aktual)}</td><td></td><td class="n">${H.ringkas.faktor!==null?H.ringkas.faktor.toFixed(2).replace(".",","):"-"}</td><td class="n">${short(tlR(H.ringkas.taksir_ini))}</td><td class="n">${short(tlR(H.ringkas.taksir_ini_koreksi))}</td></tr></tbody></table></div></div>`;
    const u = H.unit.filter(u=>u.ada);
    x += `<div class="card" style="margin-top:14px"><h3>Jeda bayar sebenarnya ${a} (pembelian ${a}, lunas dilihat sampai BKU ${b})</h3><p class="muted" style="margin:0 0 8px">Porsi nilai pembelian yang sudah dibayar ≤ j bulan sesudah bulan pembelian. Bila bulan-bulan akhir tahun lebih cepat lunas, pola jeda tidak tetap sepanjang tahun (musiman) dan model satu pola akan menaksir terlalu tinggi di Desember.</p>
      <div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Rekening</th><th class="nosort">Bulan pembelian</th><th class="n nosort">Nilai</th>${[0,1,2,3,4,5,6].map(j=>`<th class="n nosort">≤${j} bln</th>`).join("")}</tr></thead><tbody>
      ${u.map(r=>r.jeda.map((c,i)=>`<tr${i===0?` style="border-top:2px solid #cfe1f3"`:""}><td>${i===0?`<b>${esc(r.nama)}</b>`:""}</td><td>${BLN[c.bulan-1]} ${a}</td><td class="n">${short(c.nilai)}</td>${c.porsi.map(p=>`<td class="n" style="background:rgba(42,123,192,${(p*0.35).toFixed(2)})">${tlPct(p)}</td>`).join("")}</tr>`).join("")).join("")}</tbody></table></div></div>`;
  }
  const K = h.kewajiban;
  x += `<div class="card" style="margin-top:14px"><h3>Pembayaran kewajiban tahun sebelumnya</h3><p class="muted" style="margin:0 0 8px">Baris BKU berlabel UTANG/HUTANG atau dengan bulan pembelian bertahun lebih awal. ${a}: untuk kewajiban ${a-1} = <b>${rp(K.total0)}</b>. ${b} s.d. ${t1}: untuk kewajiban ${a} = <b>${rp(K.total1)}</b> (dibayar dari pagu ${b}).</p>
    <div class="tw" style="max-height:420px"><table><thead><tr><th class="nosort">Kode</th><th class="nosort">Rekening</th><th class="n nosort">Dibayar ${a}</th><th class="n nosort">Dibayar ${b}</th></tr></thead><tbody>
    ${K.rows.map(r=>`<tr><td>${r.kode}${r.asal.length&&r.asal.join()!==r.kode?`<br><small class="muted">${a}: ${esc(r.asal.join(", "))}</small>`:""}</td><td>${esc(r.nama)}</td><td class="n">${fmt(r.kw0)}</td><td class="n">${fmt(r.kw1)}</td></tr>`).join("")}</tbody></table></div></div>`;
  return x;
}

/* ---------------- konversi kode */
function tlPeta(h){
  const all = h.pemetaan.map(e=>({...e, lama:true})).concat(h.baru.map(b=>({kode_lama:"-", nama_lama:"", kode_pad:"", kode_baru:b.kode, nama_baru:b.nama, status:"baru", kandidat:[]})));
  const L = all.filter(e => (!TL.petaSt || e.status===TL.petaSt) && (!TL.petaQ || (e.kode_lama+" "+e.nama_lama+" "+(e.kode_baru||"")+" "+e.nama_baru).toLowerCase().includes(TL.petaQ.toLowerCase())));
  const cnt = {}; all.forEach(e=>cnt[e.status]=(cnt[e.status]||0)+1);
  return `<div class="card"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
    <select onchange="TL.petaSt=this.value;renderTahunLalu()"><option value="">Semua status (${all.length})</option>${Object.keys(cnt).map(s=>`<option value="${s}" ${TL.petaSt===s?"selected":""}>${esc(h.status_label[s]||s)} (${cnt[s]})</option>`).join("")}</select>
    <input placeholder="Cari kode / nama…" value="${esc(TL.petaQ)}" onchange="TL.petaQ=this.value;renderTahunLalu()" style="min-width:220px">
    <span class="muted" style="margin:0">Termasuk kode induk. Aturan: kode sama/ditambah nol dengan nama sama → satu nama tunggal pada tingkat yang sama → selain itu tidak dipetakan.</span></div>
   <div class="tw"><table><thead><tr><th class="nosort">Kode ${h.tahun_lalu}</th><th class="nosort">Nama ${h.tahun_lalu}</th><th class="nosort">Kode ${h.tahun_ini}</th><th class="nosort">Nama ${h.tahun_ini}</th><th class="nosort">Status</th></tr></thead><tbody>
   ${L.map(e=>`<tr><td>${e.kode_lama}</td><td>${esc(e.nama_lama)}</td><td>${e.kode_baru||"-"}${e.kandidat.length?`<br><small class="muted">kandidat: ${esc(e.kandidat.join(", "))}</small>`:""}</td><td>${esc(e.nama_baru)}</td><td><span class="pill ${TL_ST_PILL[e.status]||"p-x"}">${esc(h.status_label[e.status]||e.status)}</span></td></tr>`).join("")}</tbody></table></div></div>`;
}

/* ---------------- anomali & integritas */
function tlTabelAnom(L){
  return `<div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Jenis</th><th class="nosort">Kode</th><th class="nosort">Rekening</th><th class="n nosort">Nilai</th><th class="nosort">Keterangan</th></tr></thead><tbody>
    ${L.map(a=>`<tr class="clk" onclick="tlDrawer('${a.kode}')"><td>${esc(a.jenis)}</td><td>${a.kode}</td><td>${esc(a.nama)}</td><td class="n">${a.nilai?fmt(a.nilai):""}</td><td>${esc(a.ket)}</td></tr>`).join("")}</tbody></table></div>`;
}
function tlAnomali(h){ return `<div class="card"><p class="muted" style="margin:0 0 8px">Temuan otomatis untuk dicek; belum tentu salah. Batas "perubahan besar": selisih ≥ Rp 100 jt dan ≥ 50%.</p>${tlTabelAnom(h.anomali)}</div>`; }
function tlCek(h){
  const ic = {ok:"✅", warn:"⚠️", fail:"⛔"};
  return h.cek.map((c,i)=>`<div class="card" style="margin-bottom:10px"><div><b>${ic[c.status]} ${esc(c.judul)}</b></div><div class="muted" style="margin:4px 0 0">${esc(c.detail)}</div>
    ${c.data&&c.data.length?`<details style="margin-top:6px"><summary>${c.data.length} baris rincian</summary><div class="tw" style="max-height:320px"><table><thead><tr>${Object.keys(c.data[0]).map(k=>`<th class="nosort">${esc(k)}</th>`).join("")}</tr></thead><tbody>${c.data.slice(0,300).map(r=>`<tr>${Object.values(r).map(v=>`<td class="${typeof v==="number"?"n":""}">${typeof v==="number"&&Math.abs(v)>=1000?fmt(v):esc(Array.isArray(v)?v.join(", "):v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`:""}</div>`).join("");
}

/* ---------------- kelompok banding */
function tlKelompok(){
  const K = (TL.info && TL.info.kelompok) || [];
  const row = (g,i) => `<div class="card" style="margin-bottom:8px" data-i="${i}"><label>Nama kelompok<br><input class="tlkN" style="width:100%" value="${esc(g.nama)}"></label>
    <label style="display:block;margin-top:6px">Kode rekening ${TL.hasil?TL.hasil.tahun_ini:""} (rinci, pisahkan dengan koma; minimal 2)<br><input class="tlkK" style="width:100%" value="${esc((g.kodes||[]).join(", "))}"></label>
    <label style="display:block;margin-top:6px">Catatan<br><input class="tlkC" style="width:100%" value="${esc(g.catatan||"")}"></label>
    <button class="btn sm ghost" style="margin-top:6px" onclick="this.closest('.card').remove()">Hapus kelompok</button></div>`;
  openDrawer(`<div class="t1">Kelompok banding</div><div class="t2">Rekening yang isinya pindah kode dibandingkan sebagai satu kelompok</div>`,
    `<div id="tlkList">${K.map(row).join("")}</div><button class="btn sm ghost" onclick="tlKelTambah()">+ Kelompok</button>
     <div style="margin-top:12px"><button class="btn" onclick="tlKelSimpan()">Simpan</button></div>
     <p class="muted">Tahun lalu diambil otomatis dari pemetaan kode tiap rekening anggota. Angka per kode tetap ditampilkan apa adanya.</p>`, true);
  window._tlRow = row;
}
function tlKelTambah(){ const d=document.createElement("div"); d.innerHTML=window._tlRow({nama:"",kodes:[],catatan:""}, Date.now()); $("#tlkList").appendChild(d.firstChild); }
async function tlKelSimpan(){
  const L = [...document.querySelectorAll("#tlkList .card")].map(c=>({nama:c.querySelector(".tlkN").value, kodes:c.querySelector(".tlkK").value.split(/[\s,;]+/).filter(Boolean), catatan:c.querySelector(".tlkC").value}));
  const r = await api("banding_kelompok", L);
  if (r && r.ok){ closeDrawer(); TL.hasil=null; await tlInfo(); toast(`${r.kelompok.length} kelompok tersimpan.`); renderTahunLalu(); }
  else alertBox("Gagal menyimpan", r ? r.error : "");
}

/* =====================================================================================================
   v1.8.1 — ANALISIS GRAFIK TAHUN LALU. Memakai ulang KOMPONEN dan METODE menu Perbandingan & Analisis Biaya:
   Biaya.metrik / narasi / metrikSet / narasiSet (core/biaya.py = cerminnya) dan heroCard, chartRank, donut, legend,
   chartMulti, chartMatriks, chartBarBulan, chartKumulatif, gauge, acard, sparkSvg, countUp (viz.js). Dijalankan
   SAMA PERSIS untuk tahun berjalan (s.d. tanggal banding) dan tahun lalu (s.d. tanggal setara), jadi proyeksi,
   status, lonjakan, pola, dan narasi dihitung dengan metode yang identik.
   ===================================================================================================== */
Object.assign(TL, { N:8, cache:{}, tx0:null });

function tlTx0(h){   // tx tahun lalu sebagai objek (kode sudah dipetakan ke struktur tahun berjalan)
  if (TL.tx0 && TL.tx0._h === h) return TL.tx0;
  const c = h.tx0_cols, L = h.tx0.map((r,i)=>{ const o={idx:i}; c.forEach((k,j)=>o[k]=r[j]); return o; }); L._h = h; return TL.tx0 = L;
}
const tlBulanT = iso => +iso.slice(5,7);
/* metrik satu kode untuk satu tahun: th=1 tahun berjalan, th=0 tahun lalu (s.d. tanggal setara) */
function tlM(kode, th, grp){
  const h = TL.hasil, key = (grp?"g:":"")+kode+"|"+th; if (TL.cache[key]) return TL.cache[key];
  const n = grp || tlNode(h, kode), T = th ? h.tgl_ini : h.tgl_lalu, y = T.slice(0,4), b = tlBulanT(T);
  if (!grp && n.kelompok) grp = n;
  const ls = th ? n.m1ls : n.m0ls, gu = th ? n.m1gu : n.m0gu;
  const rek = { kode: n.kode, nama: n.nama, pagu: th ? n.pagu1 : n.pagu0, ls, gu, lsY: ls, guY: gu };
  let txs = th ? S.tx : tlTx0(h);
  if (grp){ const set = new Set(grp.kodes); txs = txs.filter(t=>set.has(t.kode)).map(t=>({...t, kode: grp.kode})); }
  if (grp) rek.kodes = grp.kodes;
  const M = Biaya.metrik(rek, txs, 1, b, { tgl_akhir: T, kini: window.kiniUntuk && kiniUntuk(T), kiniSemua: true }, { a: y+"-01-01", b: T });
  if (!M.nama) M.nama = M.kode; M.tingkat = grp ? 6 : Tingkat.tingkatKode(kode); M.th = th ? h.tahun_ini : h.tahun_lalu;
  M.rek = rek; M.real_th = n.real0_th;   // real_th: realisasi tahun lalu setahun penuh (hanya berarti untuk th=0)
  return TL.cache[key] = M;
}
function tlKodes(){   // seperti bandKodes(): N kode realisasi terbesar pada tingkat terpilih
  const h = TL.hasil;
  return tlBaris(h, TL.tingkat).filter(n=>(n.real1>0 || n.real0>0))
    .sort((x,y)=>y.real1-x.real1 || y.real0-x.real0).slice(0, TL.N).map(n=>n.kode);
}
function tlPasangan(kodes){   // [{m1, m0, d, ...}] + St
  const h = TL.hasil;
  const L = kodes.map(k=>{ const m1 = tlM(k,1), m0 = tlM(k,0), n = tlNode(h, k);
    return { kode:k, nama:m1.nama, m1, m0, n, d: m1.real - m0.real, tumbuh: m0.real>0 ? (m1.real-m0.real)/m0.real : null }; });
  const St1 = Biaya.metrikSet(L.map(x=>x.m1)), St0 = Biaya.metrikSet(L.map(x=>x.m0));
  L.forEach((x,i)=>{ x.m1.share = St1.shares[i]; x.m0.share = St0.shares[i]; });
  const dTot = L.reduce((s,x)=>s+Math.abs(x.d),0);
  L.forEach(x=>x.shareD = dTot ? x.d/dTot : 0);
  return { L, St1, St0, dTot };
}
/* uji balik metode proyeksi: proyeksi tahun lalu (s.d. tanggal setara, metode sama) vs realisasi setahun sebenarnya */
function tlUjiProy(m0, real0_th){ return { proy: m0.proyTren, aktual: real0_th, galat: real0_th>0 ? (m0.proyTren-real0_th)/real0_th : null }; }

/* ---- diverging bar: selisih realisasi (gaya chartRank, animasi growx yang sama) */
function chartDelta(L, W=700){
  const rowH=34, H=L.length*rowH+30, Lm=230, R=110, mx=nice(Math.max(...L.map(x=>Math.abs(x.d)),1)), half=(W-Lm-R)/2, x0=Lm+half;
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%"><line x1="${x0}" x2="${x0}" y1="4" y2="${H-14}" stroke="#94a3b8"/>`;
  L.forEach((x,i)=>{ const y=10+i*rowH, wv=half*Math.abs(x.d)/mx, pos=x.d>=0, col=pos?"#a9d8a0":"#f1df86";
    s+=`<text x="${Lm-8}" y="${y+15}" font-size="11" text-anchor="end" fill="#1d2733">${esc((x.nama||x.kode).slice(0,34))}</text>`+
      `<rect class="growx" style="animation-delay:${i*90}ms;transform-origin:${pos?"0":"100%"} 50%" x="${pos?x0:x0-wv}" y="${y+3}" width="${Math.max(wv,1)}" height="${rowH-12}" rx="5" fill="${col}" data-tip="<b>${T(x.nama)}</b><br>${T(String(x.m0.th))}: ${T(rp(x.m0.real))}<br>${T(String(x.m1.th))}: ${T(rp(x.m1.real))}<br>Selisih ${T(rp(x.d))}${x.tumbuh!==null?" ("+T(pct(x.tumbuh*100,1))+")":""}"/>`+
      `<text class="fade" style="animation-delay:${.6+i*.09}s" x="${pos?x0+wv+6:x0+6}" y="${y+16}" font-size="11" font-weight="700" text-anchor="start" fill="#1d2733">${pos?"+":"−"}${short(Math.abs(x.d))}${x.tumbuh!==null?" · "+(x.tumbuh>=0?"+":"−")+pct(Math.abs(x.tumbuh)*100,0):""}</text>`; });
  return s+"</svg>";
}
const tlSeri = (M, c, nama, v, vy, last) => ({ ...M, nama, c, v, vy, last });

function tlStatusPill(st){ return `<span class="pill ${st===RISK_ST()?"p-fail":st===IDLE_ST()?"p-warn":(st==="Tanpa pagu"||st==="Tanpa target")?"p-x":"p-ok"}">${esc(st)}</span>`; }
const tlSdTxt = () => tglID(TL.hasil.tgl_ini).slice(0,5);

/* ---- narasi perbandingan dua tahun: semua angka dari data */
function tlNarasi(P){
  const h = TL.hasil, a = h.tahun_lalu, b = h.tahun_ini, t0 = tglID(h.tgl_lalu), t1 = tglID(h.tgl_ini), o = [];
  const { L, St1, St0 } = P, g = St0.tot > 0 ? (St1.tot-St0.tot)/St0.tot : null;
  o.push(`Total ${L.length} ${TL.tingkat===tlMax()?"rekening":"kode"} teratas: <b>${rp(St1.tot)}</b> s.d. ${t1} (${b}) dibanding <b>${rp(St0.tot)}</b> s.d. ${t0} (${a})${g!==null?`, ${g>=0?"naik":"turun"} ${pct(Math.abs(g)*100,1)} (${rp(St1.tot-St0.tot)})`:""}.`);
  const naik = [...L].filter(x=>x.d>0).sort((x,y)=>y.d-x.d), turun = [...L].filter(x=>x.d<0).sort((x,y)=>x.d-y.d);
  if (naik.length) o.push(`Kenaikan terbesar: ${naik.slice(0,3).map(x=>`${esc(x.nama)} (+${rp(x.d)}${x.tumbuh!==null?`, ${pct(x.tumbuh*100,0)}`:""})`).join("; ")}.`);
  if (turun.length) o.push(`Penurunan terbesar: ${turun.slice(0,3).map(x=>`${esc(x.nama)} (${rp(x.d)}${x.tumbuh!==null?`, ${pct(x.tumbuh*100,0)}`:""})`).join("; ")}.`);
  const net = L.reduce((s,x)=>s+x.d,0), up = naik.reduce((s,x)=>s+x.d,0);
  if (up > 0) o.push(`Kenaikan bersih ${rp(net)}; ${esc(naik[0].nama)} menyumbang ${pct(naik[0].d/up*100,1)} dari seluruh kenaikan.`);
  const gk = L.filter(x=>x.n && x.n.kelompok);
  if (gk.length) o.push(`Kelompok banding dipakai otomatis: ${gk.map(x=>`${esc(x.nama)} (${esc(x.n.kodes.join(" + "))}; ${a} dari ${esc(x.n.asal.join(", ")||"-")})`).join("; ")}. Isi rekening ini pindah kode antar tahun, jadi dibandingkan sebagai gabungan.`);
  else if (h.kelompok && h.kelompok.some(g=>L.some(x=>g.kodes.includes(x.kode)))) o.push(`Catatan: sebagian rekening di atas anggota kelompok banding (rekening pindah kode); angka per kode memuat pergeseran kode, bukan perubahan belanja. Centang "Gabungkan kelompok banding" untuk membandingkan gabungannya.`);
  const H1 = St1.hhi, H0 = St0.hhi;
  o.push(`Konsentrasi belanja (Herfindahl) ${H0.toFixed(2).replace(".",",")} pada ${a} menjadi ${H1.toFixed(2).replace(".",",")} pada ${b}: ${H1>H0+0.02?"makin terkonsentrasi":H1<H0-0.02?"makin menyebar":"relatif sama"}.`);
  const sr1 = St1.totPagu ? St1.totYtd/St1.totPagu*100 : null, sr0 = St0.totPagu ? St0.totYtd/St0.totPagu*100 : null;
  if (sr1!==null && sr0!==null) o.push(`Serapan s.d. tanggal setara: ${pct(sr0,1)} (${a}) → ${pct(sr1,1)} (${b}); pagu ${short(St0.totPagu)} → ${short(St1.totPagu)}.`);
  const U = L.map(x=>({x, u: tlUjiProy(x.m0, x.n.real0_th)})), s = U.reduce((q,y)=>({p:q.p+y.u.proy, a:q.a+y.u.aktual}),{p:0,a:0});
  if (s.a>0) o.push(`<b>Uji balik metode proyeksi:</b> dengan metode yang sama pada ${t0} (${a}), proyeksi akhir tahun ${a} = ${rp(Math.round(s.p))}, sedangkan realisasi ${a} setahun ${rp(s.a)} (galat ${pct((s.p-s.a)/s.a*100,1)}). Proyeksi ${b} sebesar ${rp(Math.round(St1.totProy))} perlu dibaca dengan galat itu dalam benak; penyebab utamanya pola bayar akhir tahun.`);
  const sama = L.filter(x=>x.m0.status!==x.m1.status);
  if (sama.length) o.push(`Status proyeksi berubah dibanding ${a}: ${sama.slice(0,4).map(x=>`${esc(x.nama)} (${x.m0.status} → ${x.m1.status})`).join("; ")}${sama.length>4?` dan ${sama.length-4} lainnya`:""}.`);
  return o;
}

/* ---------------------------------------------------------- laci: analisis grafik tahun lalu */
function analisisTL(){
  const h = TL.hasil; if (!h) return;
  const kodes = tlKodes(); if (!kodes.length){ toast("Tidak ada rekening untuk dibandingkan."); return; }
  const P = tlPasangan(kodes), { L, St1, St0 } = P, a = h.tahun_lalu, b = h.tahun_ini, t0 = tglID(h.tgl_lalu), t1 = tglID(h.tgl_ini);
  const rank = [...L].sort((x,y)=>y.m1.real-x.m1.real); rank.forEach((x,i)=>x.m1.c = x.c = PAL[i % PAL.length]);
  const shown = rank.slice(0, MAXLINE), M1s = rank.map(x=>x.m1);
  const risk = M1s.filter(m=>m.status===RISK_ST()).length, idle = M1s.filter(m=>m.status===IDLE_ST()).length;
  const risk0 = L.filter(x=>x.m0.status===RISK_ST()).length;
  const rankD = [...L].sort((x,y)=>Math.abs(y.d)-Math.abs(x.d)).slice(0, 10);
  const dT = rankD.reduce((s,x)=>s+Math.abs(x.d),0);
  const U = L.reduce((q,x)=>{ const u = tlUjiProy(x.m0, x.n.real0_th); return {p:q.p+u.proy, a:q.a+u.aktual}; }, {p:0,a:0});
  const tot = h.simpul.find(x=>x.kode===tlRoot()), tM1 = tlM(tlRoot(),1), tM0 = tlM(tlRoot(),0);
  const sTot = [tlSeri(tM0, "#93b6c6", `${a} (setahun)`, tot.mfls.map((x,i)=>x+tot.mfgu[i]), tot.mfls.map((x,i)=>x+tot.mfgu[i]), 12),
                tlSeri(tM1, "#ecdedb", `${b} (s.d. ${t1})`, tM1.v, tM1.vy, tlBulanT(h.tgl_ini))];
  const ab = [1, tlBulanT(h.tgl_ini)];
  const head = `<div class="t1">✨ Banding ${a} vs ${b} · ${L.length} ${TL.tingkat===tlMax()?"Rekening":"Kode "+tkNama(TL.tingkat)} · s.d. ${t1}</div><div class="t2">metode & grafik sama dengan Perbandingan & Analisis Biaya · ${b} s.d. ${t1} vs ${a} s.d. ${t0} · semua angka dari BKU</div>`;
  const body = `<div class="hero">
     ${heroCard(`Total ${L.length} teratas · realisasi ${b} s.d. ${t1}`, St1.tot, `${a} setara: ${rp(St0.tot)} · ${St0.tot?(St1.tot>=St0.tot?"▲ ":"▼ ")+pct(Math.abs(St1.tot-St0.tot)/St0.tot*100,1):""}`)}
     ${heroCard(`Pagu gabungan ${b}`, St1.totPagu, St1.totPagu?`serapan s.d. ${tlSdTxt()} ${pct(St1.totYtd/St1.totPagu*100)} · pagu ${a} ${short(St0.totPagu)}`:"","mut")}
     ${heroCard(`Proyeksi gabungan ${b}`, Math.round(St1.totProy), St1.totPagu?`${pct(St1.totProy/St1.totPagu*100)} dari pagu · uji balik ${a}: ${U.a?pct((U.p-U.a)/U.a*100,1):"-"}`:"", St1.totProy>St1.totPagu?"bad":"alt")}
     ${heroCard(TL.tingkat===tlMax()?(isPend()?"Berpotensi kurang dari target":"Rekening berisiko"):"Kode berisiko", risk, `${idle} ${isPend()?"proyeksi melampaui target":"berpotensi sisa besar"} · ${a}: ${risk0} berisiko`, risk?"bad":"alt", "n")}
   </div>
   <div class="vgrid"><div class="card"><h3>Peringkat realisasi ${b} s.d. ${t1}</h3><div class="sub">Panjang batang = realisasi; label = nilai & kontribusi</div>${chartRank(rank.map(x=>x.m1))}</div>
     <div class="card"><h3>Kontribusi</h3><div style="display:grid;place-items:center">${donut(rank.map(x=>({l:x.m1.nama,v:x.m1.real,c:x.c})),210)}</div>${legend(shown.map(x=>({c:x.c,l:x.m1.nama.slice(0,28)})))}</div></div>
   <div class="vgrid"><div class="card"><h3>Peringkat selisih ${b} − ${a} (tanggal setara)</h3><div class="sub">Hijau = naik · kuning = turun · label = selisih & pertumbuhan</div>${chartDelta(rankD)}</div>
     <div class="card"><h3>Kontribusi perubahan</h3><div class="sub">Besar irisan = |selisih|; warna = kode</div><div style="display:grid;place-items:center">${donut(rankD.map(x=>({l:`${x.nama} (${x.d>=0?"+":"−"}${short(Math.abs(x.d))})`,v:Math.abs(x.d),c:x.c})),210)}</div>${legend(rankD.slice(0,MAXLINE).map(x=>({c:x.c,l:`${x.d>=0?"▲":"▼"} ${x.nama.slice(0,26)}`})))}</div></div>
   <div class="vgrid"><div class="card"><h3>Tren belanja bulanan ${a} vs ${b}</h3><div class="sub">Seluruh belanja (kode 5) · biru keabuan = ${a} setahun penuh · merah muda = ${b} · area biru = periode banding</div>${chartMulti(sTot,"bulan",700,ab)}${legend(sTot.map(m=>({c:m.c,l:m.nama})))}</div>
     <div class="card"><h3>Matriks risiko pagu ${b}</h3><div class="sub">Kanan-atas merah = cepat & akan melampaui pagu · kiri-bawah kuning = lambat & berpotensi sisa · ukuran = pagu</div>${chartMatriks(rank.map(x=>x.m1), tlSdTxt())}</div></div>
   <div class="card" style="margin-top:12px"><h3>Serapan kumulatif (% pagu) vs acuan</h3><div class="sub">Gabungan seluruh belanja: ${a} (setahun, kurva pola bayar) dan ${b}</div>${chartMulti(sTot,"kum",1100,ab)}${legend(sTot.map(m=>({c:m.c,l:m.nama})))}</div>
   <div class="card" style="margin-top:12px"><h3>Serapan kumulatif tiap kode ${b}</h3>${chartMulti(shown.map(x=>({...x.m1})),"kum",1100,ab)}${legend(shown.map(x=>({c:x.c,l:x.m1.nama.slice(0,28)})))}</div>
   <div class="agrid" style="grid-template-columns:1fr">${acard("🧠",`Analisis perbandingan ${b} (metode sama dengan menu Perbandingan)`,Biaya.narasiSet(M1s, St1),"p")}${acard("🔁",`Analisis banding dengan ${a}`,tlNarasi(P),"y")}</div>
   <div class="card" style="margin-top:12px"><h3>Ringkasan per ${TL.tingkat===tlMax()?"rekening":"kode"} (klik untuk analisis lengkap)</h3><div class="tw" style="max-height:none">${tlTabelAnalisis(rank, P, true)}</div></div>
   <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" onclick="tlEkspor()">⬇ Excel banding (termasuk sheet Analisis Biaya)</button></div>`;
  openDrawer(head, body, true); countUp($("#dBody"));
}

function tlTabelAnalisis(rows, P, drawer){
  const h = TL.hasil, a = h.tahun_lalu, b = h.tahun_ini, [ra, rb] = [1, tlBulanT(h.tgl_ini)], tk = TL.tingkat;
  return `<table><thead><tr><th class="nosort">#</th><th class="nosort">Kode</th><th class="nosort">Nama Rekening</th><th class="n nosort">Pagu ${b}</th><th class="n nosort">Realisasi ${b} s.d. ${tlSdTxt()}</th><th class="n nosort">Setara ${a}</th><th class="n nosort">Selisih</th><th class="n nosort">Pertumbuhan</th><th class="n nosort">Kontribusi</th><th class="nosort">Tren 12 bln ${b}</th><th class="n nosort">Serapan s.d. ${tlSdTxt()}</th><th class="n nosort">Tren paruh</th><th class="n nosort">Proyeksi ${b}</th><th class="nosort">Status proyeksi</th><th class="n nosort" title="Proyeksi akhir tahun ${a} (metode sama) ÷ realisasi ${a} setahun">Uji proyeksi ${a}</th>${tk<6?`<th class="nosort">Telusuri</th>`:""}</tr></thead><tbody>
   ${rows.map((x,i)=>{ const m=x.m1, u=tlUjiProy(x.m0, x.n.real0_th); return `<tr class="clk" onclick="analisisRekTL('${x.kode}')"><td class="n">${i+1}</td><td>${x.n&&x.n.kelompok?x.n.kodes.join("<br>"):x.kode}</td><td>${esc(x.nama)}${tlKelPill(x.n||{})}</td><td class="n">${fmt(m.pagu)}</td><td class="n"><b>${fmt(m.real)}</b></td><td class="n">${fmt(x.m0.real)}</td><td class="n" style="color:${x.d>=0?"#1a7f37":"#b42318"}">${x.d>=0?"▲ +":"▼ −"}${short(Math.abs(x.d))}</td><td class="n">${tlGrow(x.tumbuh)}</td><td class="n">${pct(m.share*100)}</td><td>${sparkSvg(m.v,ra,rb)}</td><td class="n">${pct(m.serapanYtd)}</td><td class="n">${m.tren===null?"-":(m.tren>=0?"▲ ":"▼ ")+pct(Math.abs(m.tren)*100)}</td><td class="n">${pct(m.proyPct)}</td><td>${tlStatusPill(m.status)}</td><td class="n" title="proyeksi ${fmt(Math.round(u.proy))} vs aktual ${fmt(u.aktual)}">${u.galat===null?"-":(u.galat>=0?"+":"−")+pct(Math.abs(u.galat)*100,1)}</td>${tk<6?`<td>${x.n.rinci||x.n.kelompok?"":`<button class="btn sm ghost" onclick="event.stopPropagation();TL.tingkat=${tk+1};TL.tab='analisis';closeDrawer();renderTahunLalu()">⤵ tingkat ${tk+1}</button>`}</td>`:""}</tr>`; }).join("")}
   </tbody></table>`;
}

/* ---- tab "Analisis": tabel identik dengan halaman Perbandingan + tombol analisis grafik */
function tlAnalisis(h){
  const kodes = tlKodes(), P = tlPasangan(kodes), rows = [...P.L].sort((x,y)=>y.m1.real-x.m1.real), unit = TL.tingkat===tlMax() ? "rekening" : `kode tingkat ${TL.tingkat}`;
  return `<div class="card"><div class="selinfo" style="flex-wrap:wrap;margin-bottom:10px">
     <div class="seg">${tlNiv().map(t=>`<button class="${TL.tingkat===t?"on":""}" onclick="TL.tingkat=${t};renderTahunLalu()">Tingkat ${t}</button>`).join("")}</div>
     📁 Ditampilkan <select onchange="TL.N=+this.value;renderTahunLalu()">${[5,8,10,15,20,50,500].map(n=>`<option value="${n}" ${n===TL.N?"selected":""}>${n===500?"semua":n}</option>`).join("")}</select> ${unit} dengan realisasi ${h.tahun_ini} terbesar. ${tlGabungCek(TL.tingkat)}
     <span style="margin-left:auto;display:flex;gap:6px"><button class="btn" onclick="analisisTL()">✨ Tampilkan analisis grafik</button><button class="btn ghost" onclick="tlEkspor()">⬇ Excel</button></span></div>
   <div class="tw">${tlTabelAnalisis(rows, P)}</div>
   <p class="note">Metode identik dengan menu Perbandingan & Analisis Biaya, dijalankan pada kedua tahun: “Proyeksi” = realisasi s.d. tanggal banding + median 3 bulan terakhir × sisa bulan, dibagi pagu (rekening musiman &amp; belanja modal tidak diekstrapolasi). “Uji proyeksi ${h.tahun_lalu}” = proyeksi akhir tahun ${h.tahun_lalu} yang akan dihasilkan metode ini pada ${tglID(h.tgl_lalu)} dibanding realisasi ${h.tahun_lalu} setahun sebenarnya; angka positif = metode menaksir terlalu tinggi.</p></div>`;
}

/* ---------------------------------------------------------- laci: analisis satu kode dua tahun */
function analisisRekTL(kode){
  const h = TL.hasil; if (!h) return;
  const n = tlNode(h, kode); if (!n) return;
  const a = h.tahun_lalu, b = h.tahun_ini, t0 = tglID(h.tgl_lalu), t1 = tglID(h.tgl_ini);
  const M1 = tlM(kode,1), M0 = tlM(kode,0), N1 = Biaya.narasi(M1), N0 = Biaya.narasi(M0), u = tlUjiProy(M0, n.real0_th);
  const d = M1.real - M0.real, g = M0.real>0 ? d/M0.real : null;
  const rekF = { ...M0.rek, ls: n.mfls, gu: n.mfgu, lsY: n.mfls, guY: n.mfgu };
  const MF = { ...M0, a:1, b:12, v: n.mfls.map((x,i)=>x+n.mfgu[i]), vy: n.mfls.map((x,i)=>x+n.mfgu[i]), lonjakan:[], rendah:[] };
  const sr = [tlSeri(M0, "#93b6c6", `${a} (setahun)`, MF.v, MF.vy, 12), tlSeri(M1, "#ecdedb", `${b}`, M1.v, M1.vy, tlBulanT(h.tgl_ini))];
  const ab = [1, tlBulanT(h.tgl_ini)];
  const head = `<div class="t1">✨ Banding ${a} vs ${b} · ${esc(M1.nama)}</div><div class="t2">${tlKodeTxt(n)} · ${n.kelompok?"kelompok banding":tkNama(M1.tingkat)} · ${b} s.d. ${t1} vs ${a} s.d. ${t0} · semua angka dari BKU${n.asal&&n.asal.length&&(n.rinci||n.kelompok)?` · kode ${a}: ${esc(n.asal.join(", "))}`:""}</div>`;
  const body = `<div class="hero">
     ${heroCard(`Realisasi ${b} s.d. ${t1}`, M1.real, `${a} setara ${rp(M0.real)}${g!==null?` · ${g>=0?"▲":"▼"} ${pct(Math.abs(g)*100,1)}`:""}`)}
     ${heroCard(`Pagu ${b}`, M1.pagu, M1.pagu?`sisa ${rp(M1.sisaPagu)} · pagu ${a} ${short(M0.pagu)}`:"belum ada pagu","mut")}
     ${heroCard(`Proyeksi akhir tahun ${b}`, Math.round(M1.proyTren), M1.pagu?`${pct(M1.proyPct)} dari pagu`:"", STATUS_CLS[M1.status])}
     <div class="card" style="background:#fff;color:var(--ink);display:grid;place-items:center">${gauge(M1.serapanYtd, M1.acuanYtd)}<div>${tlStatusPill(M1.status)}</div></div>
   </div>
   <div class="vgrid">
     <div class="card"><h3>Tren belanja bulanan ${a} vs ${b}</h3><div class="sub">Biru keabuan = ${a} setahun penuh · merah muda = ${b} · area biru = periode banding</div>${chartMulti(sr,"bulan",700,ab)}${legend(sr.map(m=>({c:m.c,l:m.nama})))}</div>
     <div class="card"><h3>Serapan kumulatif (% pagu)</h3><div class="sub">Garis putus abu = acuan linier</div>${chartMulti(sr,"kum",700,ab)}${legend(sr.map(m=>({c:m.c,l:m.nama})))}</div>
   </div>
   <div class="vgrid">
     <div class="card"><h3>Belanja per bulan ${b}</h3><div class="sub">▲ = lonjakan · ▼ = bulan sangat rendah · garis ungu = rata-rata</div>${chartBarBulan(M1, M1.rek)}${isPend()?"":legend([{c:"#93b6c6",l:"LS"},{c:"#d9a9a0",l:"UP/GU"}])}</div>
     <div class="card"><h3>Belanja per bulan ${a} (s.d. ${t0})</h3><div class="sub">Metode yang sama pada data ${a}</div>${chartBarBulan(M0, M0.rek)}${isPend()?"":legend([{c:"#93b6c6",l:"LS"},{c:"#d9a9a0",l:"UP/GU"}])}</div>
   </div>
   <div class="vgrid">
     <div class="card"><h3>Kumulatif vs pagu & proyeksi ${b}</h3><div class="sub">garis ungu putus = proyeksi (${M1.metode==="tren"?"median 3 bulan terakhir":M1.metode+", tanpa ekstrapolasi"}${M1.kini?" + sisa bulan data terakhir":""})</div>${chartKumulatif(M1)}</div>
     <div class="card"><h3>Kumulatif vs pagu & proyeksi ${a} (uji balik)</h3><div class="sub">Proyeksi pada ${t0}: ${rp(Math.round(u.proy))} · realisasi ${a} setahun sebenarnya ${rp(u.aktual)}${u.galat!==null?` · galat ${u.galat>=0?"+":"−"}${pct(Math.abs(u.galat)*100,1)}`:""}</div>${chartKumulatif(M0)}</div>
   </div>
   <div class="vgrid" style="grid-template-columns:${isPend()?"1fr":"1fr 1.3fr"}">
     ${isPend()?"":`<div class="card"><h3>Komposisi pembayaran</h3><div style="display:flex;gap:14px;align-items:center">${donut([{l:`LS ${b}`,v:M1.ls,c:"#93b6c6"},{l:`UP/GU ${b}`,v:M1.gu,c:"#d9a9a0"}],150)}${donut([{l:`LS ${a}`,v:M0.ls,c:"#93b6c6"},{l:`UP/GU ${a}`,v:M0.gu,c:"#d9a9a0"}],150)}</div>
       ${legend([{c:"#93b6c6",l:`LS ${b} ${pct(M1.real?M1.ls/M1.real*100:null)} · ${a} ${pct(M0.real?M0.ls/M0.real*100:null)}`},{c:"#d9a9a0",l:`UP/GU ${b} ${pct(M1.real?M1.gu/M1.real*100:null)} · ${a} ${pct(M0.real?M0.gu/M0.real*100:null)}`}])}<div class="note">Kiri ${b}, kanan ${a}.${M1.hutang.n||M0.hutang.n?` Berlabel HUTANG: ${b} ${rp(M1.hutang.nilai)} · ${a} ${rp(M0.hutang.nilai)}`:""}</div></div>`}
     <div class="card"><h3>Tiga pembayaran terbesar ${b}</h3>${M1.topTx.length?`<table>${M1.topTx.map(t=>`<tr class="clk" onclick="txDrawer(${t.idx})"><td>${tglID(t.tanggal)}</td><td>${esc(t.uraian)}</td><td class="n"><b>${fmt(t.keluar)}</b><br><small class="muted">${pct(M1.real?t.keluar/M1.real*100:null)}</small></td></tr>`).join("")}</table>`:`<div class="note">Tidak ada transaksi.</div>`}</div>
   </div>
   <div class="agrid">
     ${acard("🔁",`Banding dengan ${a}`,tlNarasiKode(M1, M0, n, u))}
     ${acard("🔎",`Pola belanja ${b}`,N1.pola)}
     ${acard("⚠️","Lonjakan & anomali",N1.anomali,"y")}
     ${acard("⏱️","Laju serapan vs sisa waktu",N1.laju)}
     ${acard("📈",`Proyeksi akhir tahun ${b}`,N1.proyeksi,"p")}
     ${acard("🛡️","Risiko pagu",N1.risiko,"r")}
     ${acard("✅","Rekomendasi tindakan",N1.rekomendasi,"g")}
     ${acard("🕘",`Pola belanja ${a} (metode sama)`,N0.pola.concat(N0.anomali))}
   </div>
   <p class="note">Metode identik dengan menu Perbandingan & Analisis Biaya, dijalankan pada ${b} (s.d. ${t1}) dan ${a} (s.d. ${t0}). Lonjakan = bulan &gt; 2× median bulan aktif. Proyeksi adalah perkiraan, bukan kepastian. Grafik batang ${a} dan kumulatif ${a} memakai data s.d. ${t0}; kurva ${a} setahun penuh dipakai hanya pada grafik tren.</p>
   <div style="display:flex;gap:8px"><button class="btn sm ghost" onclick="tlDrawer('${kode}')">🧮 Rincian angka & kode asal</button>${!n.rinci&&!n.kelompok&&M1.tingkat<tlMax()?`<button class="btn sm ghost" onclick="closeDrawer();TL.tingkat=${M1.tingkat+1};TL.tab='analisis';renderTahunLalu()">⤵ Telusuri ke tingkat ${M1.tingkat+1}</button>`:""}<button class="btn sm" onclick="tlEkspor()">⬇ Excel banding</button></div>`;
  openDrawer(head, body, true); countUp($("#dBody"));
}
function tlNarasiKode(M1, M0, n, u){
  const h = TL.hasil, a = h.tahun_lalu, b = h.tahun_ini, o = [], d = M1.real - M0.real;
  if (n.kelompok) o.push(`Kelompok banding: ${b} ${esc(n.kodes.join(" + "))}; ${a} dari ${esc(n.asal.join(", ")||"-")}. Angka di bawah adalah gabungan seluruh anggota.`);
  else { const g = (h.kelompok||[]).find(g=>g.kodes.includes(n.kode));
    if (g) o.push(`Rekening ini anggota kelompok banding <b>${esc(g.nama)}</b>; angka per kode memuat pergeseran kode antar tahun. Gabungan: ${a} ${rp(g.real0)} → ${b} ${rp(g.real1)}.`); }
  if (!M0.real && !M1.real) o.push(`Tidak ada realisasi pada kedua tahun hingga tanggal setara.`);
  else if (!M0.real) o.push(`Tahun ${a} belum ada realisasi sampai tanggal setara${n.real0_th?` (baru ${rp(n.real0_th)} sampai akhir tahun)`:""}; ${b} sudah ${rp(M1.real)}.`);
  else o.push(`Realisasi ${b} <b>${rp(M1.real)}</b> dibanding ${a} ${rp(M0.real)} pada tanggal setara: ${d>=0?"naik":"turun"} <b>${rp(Math.abs(d))}</b> (${pct(Math.abs(d)/M0.real*100,1)}).`);
  if (M1.pagu && M0.pagu) o.push(`Pagu ${a} ${rp(M0.pagu)} → ${b} ${rp(M1.pagu)} (${pct((M1.pagu-M0.pagu)/M0.pagu*100,1)}); serapan s.d. tanggal setara ${pct(M0.serapanYtd,1)} → ${pct(M1.serapanYtd,1)}.`);
  else if (M1.pagu && !M0.pagu) o.push(`Tidak ada pagu ${a} yang berpadanan, jadi serapan tidak dapat dibandingkan.`);
  o.push(`Realisasi ${a} setahun penuh ${rp(n.real0_th)}; ${pct(n.porsi0===null?null:n.porsi0*100,1)} di antaranya sudah terjadi pada tanggal setara${n.real0_th>M0.real?`, sisa ${rp(n.real0_th-M0.real)} dibayar sesudahnya`:""}.`);
  if (u.galat!==null) o.push(`Uji balik: metode proyeksi pada tanggal setara ${a} akan menaksir ${rp(Math.round(u.proy))} untuk akhir tahun, sedangkan hasil sebenarnya ${rp(u.aktual)} (${u.galat>=0?"terlalu tinggi":"terlalu rendah"} ${pct(Math.abs(u.galat)*100,1)}). ${Math.abs(u.galat)>0.15?"Galat besar: proyeksi rekening ini kurang dapat diandalkan.":"Galat kecil: proyeksi rekening ini cukup andal."}`);
  if (M1.status!==M0.status) o.push(`Status proyeksi: ${a} <b>${M0.status}</b> → ${b} <b>${M1.status}</b>.`);
  if (!isPend() && (n.kw0||n.kw1)) o.push(`Pembayaran kewajiban tahun sebelumnya (berlabel UTANG/bulan beli lama): ${a} ${rp(n.kw0)} · ${b} ${rp(n.kw1)}.`);
  return o;
}


/* ---------------- v1.8.2: pemilih rekening (komponen & gaya sama dengan menu utama) — memengaruhi semua submenu, grafik, dan Excel */
const tlCocok = (r, q) => !q || r.kode.includes(q) || (r.nama||"").toLowerCase().includes(q);
function tlSetSel(set){
  TL.sel = (set && set.size) ? new Set(set) : null;
  clearTimeout(TL._t); TL._t = setTimeout(()=>{ TL.cache = {}; tlHitung(); }, 250);
  tlChips(); const b = $("#btnTlRekAll"); if (b) b.disabled = !TL.sel;
  if (TL.popBuka) tlPop();
}
function tlChips(){
  const el = $("#tlRekChips"); if (!el || !TL.daftar) return;
  const D = TL.daftar.rinci, nm = k => (D.find(r=>r.kode===k)||{}).nama || "";
  if (!TL.sel){ el.innerHTML = `<span class="rchip all">✔ Semua rekening (${D.length})</span>`; return; }
  const ks = [...TL.sel];
  el.innerHTML = ks.slice(0,6).map(k=>`<span class="rchip" title="${esc(k+" "+nm(k))}"><b>${esc(k)}</b> ${esc(nm(k).length>38?nm(k).slice(0,37)+"…":nm(k))}<i data-k="${esc(k)}" title="Buang dari pilihan">×</i></span>`).join("")
    + (ks.length>6 ? `<span class="rchip more" id="tlRcMore">+${ks.length-6} lainnya</span>` : "");
  el.querySelectorAll("i[data-k]").forEach(i=>i.onclick=e=>{ e.stopPropagation(); tlPickOne(i.dataset.k,false); });
  const mo = $("#tlRcMore"); if (mo) mo.onclick = e=>{ e.stopPropagation(); tlPopToggle(true); };
}
function tlPopToggle(buka){ const p = $("#tlRekPop"); if (!p || !TL.daftar) return; TL.popBuka = buka===undefined ? p.hidden : buka; p.hidden = !TL.popBuka; if (TL.popBuka) tlPop(); }
function tlPop(){
  const p = $("#tlRekPop"); if (!p || !TL.daftar) return;
  const q = TL.popQ.toLowerCase(), D = TL.daftar, list = D.rinci.filter(r=>tlCocok(r,q)), cur = TL.sel || new Set(), grp = {};
  list.forEach(r=>{ const g = r.kode.split(".").slice(0,3).join("."); (grp[g] ||= []).push(r); });
  const top = p.querySelector(".pl") ? p.querySelector(".pl").scrollTop : 0;
  p.innerHTML = `<div class="ph"><span class="muted" style="margin:0;flex:1">${TL.popQ?`${list.length} rekening cocok dengan “${esc(TL.popQ)}”`:`${list.length} rekening · ketik di kotak cari untuk menyaring`}</span>
     <button class="btn sm" onclick="tlSetSel(null)">Semua rekening</button>
     <button class="btn sm ghost" onclick="tlPickAll(true)" title="Tambahkan semua hasil pencarian">+ Hasil cari</button>
     <button class="btn sm ghost" onclick="tlPickAll(false)" title="Buang semua hasil pencarian dari pilihan">− Hasil cari</button></div>
   <div class="pl">${Object.entries(grp).map(([g,rs])=>{ const allIn = rs.every(r=>cur.has(r.kode));
      return `<label class="it grp"><input type="checkbox" ${allIn?"checked":""} onchange="tlPickGrp('${g}',this.checked)"><span>${g} · ${esc(D.grup[g]||"")} <small>(${rs.length})</small></span></label>`+
      rs.map(r=>{ const g = TL.hasil && (TL.hasil.kelompok||[]).find(g=>g.kodes.includes(r.kode));
        return `<label class="it"><input type="checkbox" ${cur.has(r.kode)?"checked":""} onchange="tlPickOne('${r.kode}',this.checked)"><span>${r.kode}<br><small>${esc(r.nama)}</small>${g?`<br><small style="color:#b26b00" title="Dipilih bersama anggota kelompok lainnya">⛓ kelompok banding: ${esc(g.kodes.filter(k=>k!==r.kode).join(", "))}</small>`:""}</span></label>`; }).join(""); }).join("") || `<div class="note" style="padding:10px">Tidak ada rekening cocok.</div>`}</div>
   <div class="pf"><span>${TL.sel ? TL.sel.size+" dipilih" : "Semua rekening ("+D.rinci.length+")"} · pilihan berlaku untuk semua submenu & Excel</span><button class="btn sm" onclick="tlPopToggle(false)">Selesai</button></div>`;
  const pl = p.querySelector(".pl"); if (pl) pl.scrollTop = top;
}
function tlPickOne(k, on){ const s = new Set(TL.sel || []); on ? s.add(k) : s.delete(k); tlSetSel(s); }
function tlPickGrp(g, on){ const q = TL.popQ.toLowerCase(), s = new Set(TL.sel || []);
  TL.daftar.rinci.filter(r=>r.kode.startsWith(g+".") && tlCocok(r,q)).forEach(r=> on ? s.add(r.kode) : s.delete(r.kode)); tlSetSel(s); }
function tlPickAll(on){ const q = TL.popQ.toLowerCase(), s = new Set(TL.sel || []);
  TL.daftar.rinci.filter(r=>tlCocok(r,q)).forEach(r=> on ? s.add(r.kode) : s.delete(r.kode)); tlSetSel(s); }
function tlPickerPasang(){
  const q = $("#tlRekQ"); if (!q) return;
  q.value = TL.popQ; tlChips();
  $("#btnTlRek").onclick = e=>{ e.stopPropagation(); tlPopToggle(); };
  $("#btnTlRekAll").onclick = ()=>{ q.value = ""; TL.popQ = ""; tlSetSel(null); };
  q.oninput = ()=>{ TL.popQ = q.value.trim(); tlPopToggle(true); };
  q.onkeydown = e=>{ if (e.key==="Enter"){ const t = TL.popQ.toLowerCase(), hit = TL.daftar ? TL.daftar.rinci.filter(r=>tlCocok(r,t)) : [];
    if (t && hit.length===1){ tlPickOne(hit[0].kode, true); q.value = ""; TL.popQ = ""; tlPop(); } } };
  if (TL.popBuka && TL.daftar){ $("#tlRekPop").hidden = false; tlPop(); if (TL.popFokus) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  q.onfocus = ()=>{ TL.popFokus = true; }; q.onblur = ()=>{ TL.popFokus = false; };
}
document.addEventListener("click", e=>{ const p = $("#tlRekPop"); if (p && !p.hidden && document.contains(e.target) && !p.contains(e.target) && !e.target.closest(".rekpick") && e.target.id!=="btnTlRek"){ p.hidden = true; TL.popBuka = false; } });
