/* v1.9.0 — Banding Tahun: tampilan TREN beberapa tahun (mis. 2024 – 2025 – 2026).
   Semua hitungan dilakukan Python (core/banding.tren). Berkas ini hanya menampilkan; metrik biaya per tahun memakai
   Biaya.metrik yang sama dengan menu Perbandingan & Analisis, dan grafik memakai komponen viz.js yang sama. */
"use strict";

const t3Ys = h => h.tahun.map(String);
const t3Ini = h => String(h.tahun_ini);
const t3Tgl = (h, t) => t === t3Ini(h) ? h.tgl_ini : h.tgl[t];
const t3Bln = (h, t) => +t3Tgl(h, t).slice(5, 7);
const T3_WARNA = ["#cfd3d6", "#b9cdb6", "#93b6c6", "#ecdedb"];
const t3Warna = (h, t) => { const ys = t3Ys(h), i = ys.indexOf(t); return i === ys.length - 1 ? "#ecdedb" : (ys.length === 3 ? ["#cfd3d6", "#93b6c6"][i] : T3_WARNA[i]); };
const t3Node = (h, k) => h.simpul.find(x => x.kode === k) || (h.kelompok || []).find(g => g.kode === k);
const t3Pct = x => x === null || x === undefined || !isFinite(x) ? "-" : (x >= 0 ? "▲ +" : "▼ −") + (Math.abs(x) * 100).toFixed(1).replace(".", ",") + "%";
const t3Col = x => x === null || x === undefined || !isFinite(x) ? "" : `style="color:${x >= 0 ? "#1a7f37" : "#b42318"}"`;
const t3Rp = v => rp(tlR(v));

/* metrik satu node (rinci/induk/kelompok) untuk satu tahun; transaksi tidak dipakai (tren per tahun dari deret bulanan) */
function t3M(h, kode, t, grp) {
  const key = "3:" + (grp ? "g:" : "") + kode + "|" + t;
  if (TL.cache[key]) return TL.cache[key];
  const n = grp || t3Node(h, kode), y = n.y[t], T = t3Tgl(h, t);
  if (!grp && n.kelompok) grp = n;
  const rek = { kode: n.kode, nama: n.nama, pagu: y.pagu, ls: y.mls, gu: y.mgu, lsY: y.mls, guY: y.mgu };
  if (grp) rek.kodes = grp.kodes;
  const M = Biaya.metrik(rek, [], 1, t3Bln(h, t), { tgl_akhir: T, kini: window.kiniUntuk && kiniUntuk(T), kiniSemua: true }, { a: t + "-01-01", b: T });
  if (!M.nama) M.nama = M.kode;
  M.tingkat = grp ? 6 : Tingkat.tingkatKode(kode); M.th = t; M.rek = rek; M.y = y;
  return TL.cache[key] = M;
}
const t3Seri = (M, c, nama, v, vy, last) => ({ ...M, nama, c, v, vy, last });
/* deret bulanan satu node: tahun lama = setahun penuh (abu), tahun berjalan = s.d. tanggal banding */
function t3Seris(h, n, grp) {
  const ys = t3Ys(h), ini = t3Ini(h);
  return ys.map(t => {
    const M = t3M(h, n.kode, t, grp), y = n.y[t];
    if (t === ini) return t3Seri(M, t3Warna(h, t), `${t} (s.d. ${tglID(h.tgl_ini).slice(0, 5)})`, M.v, M.vy, t3Bln(h, t));
    const v = y.mfls.map((x, i) => x + y.mfgu[i]);
    return t3Seri(M, t3Warna(h, t), `${t} (setahun)`, v, v, 12);
  });
}

function t3Kodes(h) {
  const ys = t3Ys(h), ini = t3Ini(h);
  return tlBaris(h, TL.tingkat).filter(n => ys.some(t => n.y[t].real > 0 || (n.y[t].real_th || 0) > 0))
    .sort((x, y) => y.y[ini].real - x.y[ini].real || y.rata - x.rata).slice(0, TL.N).map(n => n.kode);
}
function t3Pasang(h, kodes) {
  const ys = t3Ys(h), ini = t3Ini(h), y0 = ys[0];
  const L = kodes.map(k => {
    const n = t3Node(h, k), M = {}; ys.forEach(t => M[t] = t3M(h, k, t));
    const d = n.y[ini].real - n.y[y0].real;
    return { kode: k, nama: M[ini].nama, n, M, d, tumbuh: n.y[y0].real > 0 ? d / n.y[y0].real : null };
  });
  const St = {}; ys.forEach(t => { St[t] = Biaya.metrikSet(L.map(x => x.M[t])); L.forEach((x, i) => x.M[t].share = St[t].shares[i]); });
  const dTot = L.reduce((s, x) => s + Math.abs(x.d), 0);
  L.forEach(x => x.shareD = dTot ? x.d / dTot : 0);
  return { L, St, dTot };
}

/* ---------------------------------------------------------- tabel tren (dipakai Ringkasan & Per Rekening) */
function t3Tabel(h, nodes, klik = true) {
  const ys = t3Ys(h), ini = t3Ini(h), yl = ys.slice(0, -1);
  return `<div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">#</th><th class="nosort">Kode</th><th class="nosort">Nama Rekening</th>
    ${ys.map(t => `<th class="n nosort">Realisasi ${t}<br><small>s.d. ${tglID(t3Tgl(h, t)).slice(0, 5)}</small></th>`).join("")}
    ${ys.slice(0, -1).map((t, j) => `<th class="n nosort">${t}→${ys[j + 1]}</th>`).join("")}<th class="n nosort">CAGR</th><th class="nosort">Arah</th>
    ${yl.map(t => `<th class="n nosort">Proyeksi ${ini}<br><small>pola ${t}</small></th>`).join("")}<th class="n nosort">Pagu ${ini}</th><th class="n nosort">Serapan ${ini}</th></tr></thead><tbody>
    ${nodes.map((n, i) => `<tr ${klik ? `class="clk" onclick="analisisRek3('${n.kode}')"` : ""}><td class="n">${i + 1}</td><td>${n.kelompok ? n.kodes.join("<br>") : n.kode}</td><td>${esc(n.nama)}${tlKelPill(n)}</td>
      ${ys.map(t => `<td class="n">${t === ini ? `<b>${fmt(n.y[t].real)}</b>` : fmt(n.y[t].real)}</td>`).join("")}
      ${n.g.map(g => `<td class="n" ${t3Col(g)}>${t3Pct(g)}</td>`).join("")}<td class="n" ${t3Col(n.cagr)}>${t3Pct(n.cagr)}</td><td>${esc(n.arah)}</td>
      ${yl.map(t => `<td class="n">${n.proyeksi[t] ? fmt(tlR(n.proyeksi[t])) : "-"}</td>`).join("")}<td class="n">${fmt(n.pagu_ini)}</td><td class="n">${n.y[ini].serap !== null ? pct(n.y[ini].serap * 100) : "-"}</td></tr>`).join("")}
    </tbody></table></div>`;
}

/* ---------------------------------------------------------- narasi: semua angka dari data */
function t3Narasi(h) {
  const ys = t3Ys(h), ini = t3Ini(h), y0 = ys[0], T = h.total, sb = h.sebanding, o = [];
  const r = t => T.y[t].real;
  o.push(`Realisasi seluruh belanja s.d. tanggal setara: ${ys.map(t => `${t} <b>${t3Rp(r(t))}</b>`).join(" → ")}; pertumbuhan ${ys.slice(0, -1).map((t, j) => `${t}→${ys[j + 1]} ${t3Pct(T.g[j])}`).join(", ")}; CAGR ${y0}–${ini} ${t3Pct(T.cagr)} (${T.arah}).`);
  if (sb && sb.real[y0] > 0) {
    const gs = ys.slice(0, -1).map((t, j) => `${t}→${ys[j + 1]} ${t3Pct((sb.real[ys[j + 1]] - sb.real[t]) / sb.real[t])}`).join(", ");
    o.push(`Hanya rekening sebanding (${sb.n} unit yang ada di semua tahun; alkes/BHP dihitung lewat kelompok banding): ${gs}. Selisih dengan angka di atas berasal dari rekening yang tidak ada padanannya di tahun pembanding (mis. rekening baru ${ini}) — bukan perubahan belanja rekening lama.`);
  }
  const t3 = h.simpul.filter(n => n.kode.split(".").length === 3).sort((a, b) => Math.abs(b.selisih) - Math.abs(a.selisih)).slice(0, 3);
  if (t3.length) o.push(`Perubahan terbesar ${y0}→${ini} per jenis belanja (tingkat 3): ${t3.map(n => `${esc(n.nama)} (${n.selisih >= 0 ? "+" : "−"}${t3Rp(Math.abs(n.selisih))}, ${t3Pct(n.y[y0].real > 0 ? n.selisih / n.y[y0].real : null)})`).join("; ")}.`);
  const pr = ys.slice(0, -1).filter(t => T.proyeksi[t]);
  if (pr.length) o.push(`Proyeksi ${ini} setahun bila pola bayar tiap tahun pembanding terulang: ${pr.map(t => `pola ${t} <b>${t3Rp(T.proyeksi[t])}</b> (${pct(T.proyeksi[t] / T.pagu_ini * 100, 1)} pagu)`).join("; ")}. Rentang ini lebih jujur daripada satu angka, karena pola akhir tahun berbeda tiap tahun.`);
  const ser = ys.map(t => `${t} ${T.y[t].serap !== null ? pct(T.y[t].serap * 100, 1) : "-"}`).join(" · ");
  o.push(`Serapan s.d. tanggal setara: ${ser}.`);
  const kw = h.kewajiban.total;
  if (!isPend()) o.push(`Pembayaran kewajiban tahun sebelumnya (hutang akhir tahun yang dibayar tahun berikutnya) s.d. tanggal setara: ${ys.map(t => `${t} ${t3Rp(kw[t] || 0)}`).join(" · ")}.`);
  return o;
}

/* ---------------------------------------------------------- Ringkasan */
function tlRingkas3(h) {
  const ys = t3Ys(h), ini = t3Ini(h), T = h.total, y0 = ys[0], sb = h.sebanding;
  const tk = TL.tingkat; TL.tingkat = 3; const nodes = h.simpul.filter(n => n.kode.split(".").length === 3 && ys.some(t => n.y[t].real > 0)).sort((a, b) => b.y[ini].real - a.y[ini].real); TL.tingkat = tk;
  const sg = sb && sb.real[y0] > 0 ? (sb.real[ini] - sb.real[y0]) / sb.real[y0] : null;
  return `<div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px">
    ${ys.map((t, j) => tlKpi(`Realisasi ${t} s.d. ${tglID(t3Tgl(h, t)).slice(0, 5)}`, rp(tlR(T.y[t].real)), j ? `${t3Pct(T.g[j - 1])} dibanding ${ys[j - 1]}` : (T.y[t].real_th ? `setahun penuh ${short(T.y[t].real_th)}` : ""))).join("")}
    ${tlKpi(`CAGR ${y0}–${ini}`, t3Pct(T.cagr), `arah: ${esc(T.arah)}`)}
    ${tlKpi("Pertumbuhan sebanding", sg === null ? "-" : t3Pct(sg), `${y0}→${ini}, ${sb.n} unit ada di semua tahun`)}
    ${tlKpi(`Proyeksi ${ini} (pola tahun lalu)`, ys.slice(0, -1).filter(t => T.proyeksi[t]).map(t => short(tlR(T.proyeksi[t]))).join(" – ") || "-", `pagu ${short(T.pagu_ini)} · pola ${ys.slice(0, -1).join(" / ")}`)}
   </div>
   ${acard("🔁", `Ringkasan tren ${y0}–${ini}`, t3Narasi(h), "y")}
   <div class="card" style="margin-top:14px"><h3>Per jenis belanja (tingkat 3)</h3><div class="sub">Klik baris untuk analisis lengkap. Tab Per Rekening menampilkan tingkat 1–${tlMax()}.</div>${t3Tabel(h, nodes)}</div>
   <div class="card" style="margin-top:14px"><h3>Kelompok banding</h3><p class="muted" style="margin:0 0 8px">Rekening yang isinya pindah kode dibandingkan sebagai satu kelompok (ubah lewat <b>Kelompok banding…</b>).</p>${h.kelompok.length ? t3Tabel(h, h.kelompok, false) : "<p class='muted'>Tidak ada kelompok.</p>"}</div>`;
}

/* ---------------------------------------------------------- Per Rekening */
function tlRek3(h) {
  const ys = t3Ys(h), ini = t3Ini(h), q = (TL.q || "").toLowerCase(), tk = TL.tingkat;
  const nodes = tlBaris(h, tk).filter(n => ys.some(t => n.y[t].real > 0 || n.y[t].pagu > 0) && (!q || (n.kode + " " + n.nama).toLowerCase().includes(q)))
    .sort((a, b) => b.y[ini].real - a.y[ini].real || a.kode.localeCompare(b.kode));
  return `<div class="card"><div class="selinfo" style="flex-wrap:wrap;margin-bottom:10px"><div class="seg">${tlNiv().map(t => `<button class="${tk === t ? "on" : ""}" onclick="TL.tingkat=${t};renderTahunLalu()">Tingkat ${t}</button>`).join("")}</div>
    <input id="tlQ" placeholder="Cari kode / nama…" value="${esc(TL.q)}" onchange="TL.q=this.value;renderTahunLalu()" style="min-width:220px">${tlGabungCek(tk)}<span class="muted" style="margin:0">${nodes.length} baris</span>
    <button class="btn ghost" style="margin-left:auto" onclick="tlEkspor()">⬇ Excel</button></div>${t3Tabel(h, nodes)}</div>`;
}

/* ---------------------------------------------------------- Pola Bulanan */
function tlBulan3(h) {
  const ys = t3Ys(h), ini = t3Ini(h), tot = t3Node(h, tlRoot());
  if (!tot) return `<div class="alert warn">Tidak ada data belanja untuk pilihan ini.</div>`;
  const S3 = t3Seris(h, tot), ab = [1, t3Bln(h, ini)];
  return `<div class="vgrid"><div class="card"><h3>Belanja bulanan ${ys[0]}–${ini}</h3><div class="sub">Seluruh belanja (kode 5) · merah muda = ${ini} s.d. ${tglID(h.tgl_ini)}</div>${chartMulti(S3, "bulan", 700, ab)}${legend(S3.map(m => ({ c: m.c, l: m.nama })))}</div>
    <div class="card"><h3>Serapan kumulatif (% pagu)</h3><div class="sub">Pagu masing-masing tahun; garis putus = acuan linier</div>${chartMulti(S3, "kum", 700, ab)}${legend(S3.map(m => ({ c: m.c, l: m.nama })))}</div></div>
   <div class="card" style="margin-top:12px"><h3>Rincian bulanan</h3><div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Bulan</th>${ys.map(t => `<th class="n nosort">Realisasi ${t}</th>`).join("")}${ys.map(t => `<th class="n nosort">Kumulatif ${t}</th>`).join("")}${ys.map(t => `<th class="n nosort">Bayar kewajiban lalu ${t}</th>`).join("")}</tr></thead><tbody>
    ${h.bulanan.map(b => `<tr><td>${b.nama}</td>${ys.map(t => `<td class="n">${fmt(b.real[t])}</td>`).join("")}${ys.map(t => `<td class="n">${fmt(b.kum[t])}</td>`).join("")}${ys.map(t => `<td class="n">${fmt(b.kw[t] || 0)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="note">Kolom ${ini} hanya terisi sampai ${tglID(h.tgl_ini)}; bulan berjalan belum penuh.</p></div>`;
}

/* ---------------------------------------------------------- Kewajiban & Hutang (uji ulang model dengan beberapa tahun) */
function tlHutang3(h) {
  const ys = t3Ys(h), ini = t3Ini(h), R = h.hutang_ringkas || {}, tw = (R.tahun || []);
  let x = "";
  if (tw.length && R.per_tahun && Object.keys(R.per_tahun).length) {
    x += `<div class="card"><h3>Uji ulang model Kebutuhan & Hutang dengan ${tw.length} tahun uji</h3>
     <p class="muted" style="margin:0 0 8px">Model v1.7.0 dijalankan pada BKU tiap tahun pembanding seolah-olah hari ini = tanggal setara. Kebenaran = pembayaran sesudah tanggal itu untuk pembelian tahun tersebut (BKU tahun itu + BKU tahun-tahun berikutnya s.d. data terakhir; pembelian yang masih belum dibayar tidak terlihat, jadi nilai sebenarnya adalah <b>batas bawah</b>).</p>
     <div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Tahun uji</th><th class="n nosort">Taksiran belum dibayar</th><th class="n nosort">Sebenarnya dibayar sesudahnya</th><th class="n nosort">Faktor</th><th class="n nosort">Unit dalam P10–P90</th><th class="n nosort">Taksiran > sebenarnya</th></tr></thead><tbody>
     ${Object.entries(R.per_tahun).map(([t, v]) => `<tr><td><b>${t}</b> <small class="muted">(per ${tglID(v.tgl)})</small></td><td class="n">${short(tlR(v.taksir))}</td><td class="n">${short(tlR(v.aktual))}</td><td class="n"><b>${v.faktor !== null ? v.faktor.toFixed(2).replace(".", ",") : "-"}</b></td><td class="n">${v.n_dalam} dari ${v.n}</td><td class="n">${v.n_taksir_tinggi} dari ${v.n}</td></tr>`).join("")}</tbody></table></div>
     ${R.faktor_min !== undefined ? `<div class="card" style="margin-top:12px;background:#f4f8fc"><b>Taksiran ${ini}</b> (mesin sama, data s.d. ${tglID(h.tgl_ini)}): <b>${t3Rp(R.taksir_ini)}</b>.
       Dikoreksi dengan faktor hasil uji: <b>${t3Rp(R.koreksi_min)}</b> (faktor ${R.faktor_min.toFixed(2).replace(".", ",")}) sampai <b>${t3Rp(R.koreksi_maks)}</b> (faktor ${R.faktor_maks.toFixed(2).replace(".", ",")}); rata-rata <b>${t3Rp(R.koreksi_rata)}</b>.</div>
       <ul style="margin:10px 0 0 18px;color:#4b5b6e;font-size:12.5px">
        <li>${R.semua_terlalu_tinggi ? `Pada <b>semua</b> tahun uji model menaksir terlalu tinggi (taksiran > sebenarnya di setiap unit)` : `Taksiran lebih tinggi dari sebenarnya pada sebagian unit saja`}; ${R.semua_di_luar ? "dan sebagian besar unit jatuh di luar selang P10–P90, jadi selang kepercayaannya terlalu sempit." : "selang P10–P90 menangkap sebagian unit."}</li>
        <li>Faktor konsisten secara arah (${Object.values(R.per_tahun).map(v => v.faktor.toFixed(2).replace(".", ",")).join(" dan ")}), tetapi hanya <b>${tw.length} tahun uji</b>: itu belum cukup untuk membuktikan pola musiman yang stabil. Gunakan angka terkoreksi sebagai <b>rentang</b>, bukan titik, dan jangan menganggap faktor 0,7 pasti berulang.</li>
        <li>Faktor per rekening berbeda jauh antar tahun (lihat tabel di bawah) — koreksi seragam untuk satu rekening tidak andal; koreksi total lebih stabil daripada koreksi per rekening.</li></ul>` : ""}
     </div>
     <div class="card" style="margin-top:12px"><h3>Per rekening / kelompok</h3><div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Rekening / kelompok</th>${tw.map(t => `<th class="n nosort">Taksiran ${t}</th><th class="n nosort">Sebenarnya ${t}</th><th class="n nosort">Faktor ${t}</th><th class="nosort">P10–P90 ${t}</th>`).join("")}</tr></thead><tbody>
      ${Object.entries(R.unit).map(([nm, d]) => `<tr><td><b>${esc(nm)}</b></td>${tw.map(t => { const v = d[t]; return v ? `<td class="n">${short(tlR(v.taksir))}</td><td class="n">${short(tlR(v.aktual))}</td><td class="n"><b>${v.faktor !== null ? v.faktor.toFixed(2).replace(".", ",") : "-"}</b></td><td>${v.dalam ? "✔ di dalam" : "✖ di luar"}</td>` : `<td colspan="4" class="muted">tidak ada padanan</td>`; }).join("")}</tr>`).join("")}</tbody></table></div></div>`;
  } else x += `<div class="alert warn">Uji model hutang belum tersedia untuk tahun-tahun ini.</div>`;
  const kw = h.kewajiban;
  x += `<div class="card" style="margin-top:12px"><h3>Pembayaran kewajiban tahun sebelumnya, per rekening</h3><div class="sub">Pembelian akhir tahun yang baru dibayar di tahun berikutnya (s.d. tanggal setara)</div>
   <div class="tw" style="max-height:420px"><table><thead><tr><th class="nosort">Kode</th><th class="nosort">Rekening</th>${ys.map(t => `<th class="n nosort">${t}</th>`).join("")}</tr></thead><tbody>
   ${kw.rows.map(e => `<tr><td>${e.kode}</td><td>${esc(e.nama)}</td>${ys.map(t => `<td class="n">${fmt(e.kw[t] || 0)}</td>`).join("")}</tr>`).join("")}
   <tr style="font-weight:700;background:#e8f0f8"><td colspan="2">Jumlah</td>${ys.map(t => `<td class="n">${fmt(kw.total[t] || 0)}</td>`).join("")}</tr></tbody></table></div></div>`;
  return x;
}

/* ---------------------------------------------------------- Konversi Kode (tiap tahun pembanding) */
function tlPeta3(h) {
  const tl = t3Ys(h).slice(0, -1);
  if (!TL.petaTh || !tl.includes(TL.petaTh)) TL.petaTh = tl[0];
  const hp = { ...h, tahun_lalu: +TL.petaTh, pemetaan: h.pemetaan[TL.petaTh], baru: h.baru[TL.petaTh], ringkas_peta: h.ringkas_peta[TL.petaTh] };
  return `<div class="card" style="margin-bottom:10px"><b>Pemetaan kode tahun</b> <div class="seg" style="display:inline-flex;margin-left:8px">${tl.map(t => `<button class="${TL.petaTh === t ? "on" : ""}" onclick="TL.petaTh='${t}';renderTahunLalu()">${t} → ${h.tahun_ini}</button>`).join("")}</div>
    <span class="muted" style="margin:0 0 0 10px">${Object.entries(hp.ringkas_peta).map(([s, n]) => `${esc(h.status_label[s] || s)}: ${n}`).join(" · ")}</span></div>${tlPeta(hp)}`;
}

/* ---------------------------------------------------------- Anomali & Integritas */
function tlAnomali3(h) {
  const q = (TL.q3 || "").toLowerCase(), th = TL.anTh || "", L = h.anomali.filter(a => (!th || String(a.tahun) === th) && (!q || (a.jenis + a.kode + a.nama + a.ket).toLowerCase().includes(q)));
  return `<div class="card"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><select onchange="TL.anTh=this.value;renderTahunLalu()"><option value="">Semua tahun pembanding (${h.anomali.length})</option>${t3Ys(h).slice(0, -1).map(t => `<option value="${t}" ${th === t ? "selected" : ""}>${t} → ${h.tahun_ini} (${h.anomali.filter(a => String(a.tahun) === t).length})</option>`).join("")}</select>
    <input placeholder="Cari…" value="${esc(TL.q3 || "")}" onchange="TL.q3=this.value;renderTahunLalu()" style="min-width:220px"><span class="muted" style="margin:0">${L.length} temuan · batas "perubahan besar": selisih ≥ Rp 100 jt dan ≥ 50%</span></div>
   <div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Tahun lalu</th><th class="nosort">Jenis</th><th class="nosort">Kode</th><th class="nosort">Rekening</th><th class="n nosort">Nilai</th><th class="nosort">Keterangan</th></tr></thead><tbody>
   ${L.map(a => `<tr><td>${a.tahun}</td><td>${esc(a.jenis)}</td><td>${a.kode}</td><td>${esc(a.nama)}</td><td class="n">${a.nilai ? fmt(a.nilai) : ""}</td><td>${esc(a.ket)}</td></tr>`).join("")}</tbody></table></div></div>`;
}
function tlCek3(h) {
  const ic = { ok: "✅", warn: "⚠️", fail: "⛔" };
  return t3Ys(h).slice(0, -1).map(t => `<h3 style="margin:14px 0 6px">Tahun pembanding ${t}</h3>` + h.cek.filter(c => String(c.tahun) === t).map(c => `<div class="card" style="margin-bottom:10px"><div><b>${ic[c.status]} ${esc(c.judul)}</b></div><div class="muted" style="margin:4px 0 0">${esc(c.detail)}</div>
    ${c.data && c.data.length ? `<details style="margin-top:6px"><summary>${c.data.length} baris rincian</summary><div class="tw" style="max-height:320px"><table><thead><tr>${Object.keys(c.data[0]).map(k => `<th class="nosort">${esc(k)}</th>`).join("")}</tr></thead><tbody>${c.data.slice(0, 300).map(r => `<tr>${Object.values(r).map(v => `<td class="${typeof v === "number" ? "n" : ""}">${typeof v === "number" ? fmt(v) : esc(Array.isArray(v) ? v.join(", ") : v === null ? "" : String(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>` : ""}</div>`).join("")).join("");
}

/* ---------------------------------------------------------- Analisis (tabel + panel grafik) */
function t3TabelAnalisis(rows, P, h) {
  const ys = t3Ys(h), ini = t3Ini(h), y0 = ys[0], ra = [1, t3Bln(h, ini)];
  return `<table><thead><tr><th class="nosort">#</th><th class="nosort">Kode</th><th class="nosort">Nama Rekening</th><th class="n nosort">Pagu ${ini}</th>${ys.map(t => `<th class="n nosort">Realisasi ${t}</th>`).join("")}<th class="n nosort">Selisih ${y0}→${ini}</th><th class="n nosort">CAGR</th><th class="n nosort">Kontribusi ${ini}</th><th class="nosort">Tren 12 bln ${ini}</th><th class="n nosort">Serapan ${ini}</th><th class="n nosort">Proyeksi ${ini}</th><th class="nosort">Status ${ini}</th></tr></thead><tbody>
   ${rows.map((x, i) => { const m = x.M[ini]; return `<tr class="clk" onclick="analisisRek3('${x.kode}')"><td class="n">${i + 1}</td><td>${x.n.kelompok ? x.n.kodes.join("<br>") : x.kode}</td><td>${esc(x.nama)}${tlKelPill(x.n)}</td><td class="n">${fmt(m.pagu)}</td>${ys.map(t => `<td class="n">${t === ini ? `<b>${fmt(x.M[t].real)}</b>` : fmt(x.M[t].real)}</td>`).join("")}
     <td class="n" ${t3Col(x.d)}>${x.d >= 0 ? "▲ +" : "▼ −"}${short(Math.abs(x.d))}</td><td class="n" ${t3Col(x.n.cagr)}>${t3Pct(x.n.cagr)}</td><td class="n">${pct(m.share * 100)}</td><td>${sparkSvg(m.v, ra[0], ra[1])}</td><td class="n">${pct(m.serapanYtd)}</td><td class="n">${pct(m.proyPct)}</td><td>${tlStatusPill(m.status)}</td></tr>`; }).join("")}
   </tbody></table>`;
}
function tlAnalisis3(h) {
  const ini = t3Ini(h), kodes = t3Kodes(h), P = t3Pasang(h, kodes), rows = [...P.L].sort((x, y) => y.M[ini].real - x.M[ini].real), unit = TL.tingkat === tlMax() ? "rekening" : `kode tingkat ${TL.tingkat}`;
  return `<div class="card"><div class="selinfo" style="flex-wrap:wrap;margin-bottom:10px"><div class="seg">${tlNiv().map(t => `<button class="${TL.tingkat === t ? "on" : ""}" onclick="TL.tingkat=${t};renderTahunLalu()">Tingkat ${t}</button>`).join("")}</div>
     📁 Ditampilkan <select onchange="TL.N=+this.value;renderTahunLalu()">${[5, 8, 10, 15, 20, 50, 500].map(n => `<option value="${n}" ${n === TL.N ? "selected" : ""}>${n === 500 ? "semua" : n}</option>`).join("")}</select> ${unit} dengan realisasi ${ini} terbesar. ${tlGabungCek(TL.tingkat)}
     <span style="margin-left:auto;display:flex;gap:6px"><button class="btn" onclick="analisisTL3()">✨ Tampilkan analisis grafik</button><button class="btn ghost" onclick="tlEkspor()">⬇ Excel</button></span></div>
   <div class="tw">${t3TabelAnalisis(rows, P, h)}</div>
   <p class="note">Metode identik dengan menu Perbandingan & Analisis Biaya, dijalankan pada setiap tahun (s.d. tanggal setara): “Proyeksi” = realisasi s.d. tanggal banding + median 3 bulan terakhir × sisa bulan, dibagi pagu (rekening musiman &amp; belanja modal tidak diekstrapolasi).</p></div>`;
}

/* grafik batang berkelompok: tiap rekening, satu batang per tahun (animasi growx yang sama) */
function chart3Bar(L, h, W = 700) {
  const ys = t3Ys(h), ini = t3Ini(h), bh = 11, gap = 6, rowH = ys.length * bh + gap + 8, Lm = 230, R = 90, H = L.length * rowH + 30;
  const mx = nice(Math.max(...L.flatMap(x => ys.map(t => x.n.y[t].real)), 1));
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  L.forEach((x, i) => {
    const y = 8 + i * rowH;
    s += `<text x="${Lm - 8}" y="${y + rowH / 2 - 2}" font-size="11" text-anchor="end" fill="#1d2733">${esc((x.nama || x.kode).slice(0, 34))}</text>`;
    ys.forEach((t, j) => {
      const v = x.n.y[t].real, wv = (W - Lm - R) * v / mx, yy = y + j * bh;
      s += `<rect class="growx" style="animation-delay:${(i * 3 + j) * 60}ms" x="${Lm}" y="${yy}" width="${Math.max(wv, 1)}" height="${bh - 2}" rx="3" fill="${t3Warna(h, t)}" data-tip="<b>${T(x.nama)}</b><br>${t}: ${T(rp(v))}"/>` +
        `<text class="fade" style="animation-delay:${.5 + (i * 3 + j) * .05}s" x="${Lm + wv + 5}" y="${yy + bh - 3}" font-size="9.5" fill="#44546a">${short(v)}</text>`;
    });
  });
  return s + "</svg>";
}

function analisisTL3() {
  const h = TL.hasil; if (!h || h.mode !== "tren") return;
  const ys = t3Ys(h), ini = t3Ini(h), y0 = ys[0], t1 = tglID(h.tgl_ini);
  const kodes = t3Kodes(h); if (!kodes.length) { toast("Tidak ada rekening untuk dibandingkan."); return; }
  const P = t3Pasang(h, kodes), { L, St } = P, Si = St[ini], S0 = St[y0];
  const rank = [...L].sort((x, y) => y.M[ini].real - x.M[ini].real); rank.forEach((x, i) => x.M[ini].c = x.c = PAL[i % PAL.length]);
  const shown = rank.slice(0, MAXLINE), Mi = rank.map(x => x.M[ini]);
  const risk = Mi.filter(m => m.status === RISK_ST()).length, idle = Mi.filter(m => m.status === IDLE_ST()).length;
  const rankD = [...L].sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 10).map(x => ({ ...x, m0: x.M[y0], m1: x.M[ini] }));
  const T = h.total, sb = h.sebanding, sg = sb && sb.real[y0] > 0 ? (sb.real[ini] - sb.real[y0]) / sb.real[y0] : null;
  const tot = t3Node(h, tlRoot()), sTot = t3Seris(h, tot), ab = [1, t3Bln(h, ini)];
  const prj = ys.slice(0, -1).filter(t => T.proyeksi[t]);
  const head = `<div class="t1">✨ Tren ${y0}–${ini} · ${L.length} ${TL.tingkat === tlMax() ? "Rekening" : "Kode " + tkNama(TL.tingkat)} · s.d. ${t1}</div><div class="t2">metode & grafik sama dengan Perbandingan & Analisis Biaya · ${ys.map(t => `${t} s.d. ${tglID(t3Tgl(h, t)).slice(0, 5)}`).join(" · ")} · semua angka dari BKU</div>`;
  const body = `<div class="hero">
     ${heroCard(`Total ${L.length} teratas · realisasi ${ini} s.d. ${t1}`, Si.tot, ys.slice(0, -1).map(t => `${t}: ${short(St[t].tot)}`).join(" · ") + (S0.tot ? ` · CAGR ${t3Pct(Math.pow(Si.tot / S0.tot, 1 / (h.tahun_ini - h.tahun_lalu)) - 1)}` : ""))}
     ${heroCard(`Pertumbuhan sebanding ${y0}→${ini}`, (sg || 0) * 100, `${sb.n} unit ada di semua tahun · seluruh belanja ${t3Pct(T.cagr)} per tahun`, "mut", "pct")}
     ${heroCard(`Proyeksi ${ini} (pola ${prj.join(" / ") || "-"})`, tlR(prj.length ? Math.min(...prj.map(t => T.proyeksi[t])) : 0), prj.length ? `sampai ${short(tlR(Math.max(...prj.map(t => T.proyeksi[t]))))} · pagu ${short(T.pagu_ini)}` : "", "alt")}
     ${heroCard(TL.tingkat === tlMax() ? (isPend() ? "Berpotensi kurang dari target" : "Rekening berisiko") : "Kode berisiko", risk, `${idle} ${isPend()?"proyeksi melampaui target":"berpotensi sisa besar"} · pagu ${ini} ${short(Si.totPagu)}`, risk ? "bad" : "alt", "n")}
   </div>
   <div class="vgrid"><div class="card"><h3>Peringkat realisasi ${ini} s.d. ${t1}</h3><div class="sub">Panjang batang = realisasi; label = nilai & kontribusi</div>${chartRank(Mi)}</div>
     <div class="card"><h3>Kontribusi</h3><div style="display:grid;place-items:center">${donut(rank.map(x => ({ l: x.M[ini].nama, v: x.M[ini].real, c: x.c })), 210)}</div>${legend(shown.map(x => ({ c: x.c, l: x.M[ini].nama.slice(0, 28) })))}</div></div>
   <div class="card" style="margin-top:12px"><h3>Realisasi tiap ${TL.tingkat === tlMax() ? "rekening" : "kode"} per tahun</h3><div class="sub">${ys.map(t => `<span style="color:${t3Warna(h, t)}">■</span> ${t}`).join(" &nbsp; ")} (s.d. tanggal setara)</div>${chart3Bar(rank.slice(0, 8), h)}</div>
   <div class="vgrid"><div class="card"><h3>Peringkat selisih ${ini} − ${y0} (tanggal setara)</h3><div class="sub">Hijau = naik · kuning = turun · label = selisih & pertumbuhan</div>${chartDelta(rankD)}</div>
     <div class="card"><h3>Kontribusi perubahan</h3><div class="sub">Besar irisan = |selisih|; warna = kode</div><div style="display:grid;place-items:center">${donut(rankD.map((x, i) => ({ l: `${x.nama} (${x.d >= 0 ? "+" : "−"}${short(Math.abs(x.d))})`, v: Math.abs(x.d), c: PAL[i % PAL.length] })), 210)}</div>${legend(rankD.slice(0, MAXLINE).map((x, i) => ({ c: PAL[i % PAL.length], l: `${x.d >= 0 ? "▲" : "▼"} ${x.nama.slice(0, 26)}` })))}</div></div>
   <div class="vgrid"><div class="card"><h3>Tren belanja bulanan ${y0}–${ini}</h3><div class="sub">Seluruh belanja (kode 5) · merah muda = ${ini} · area biru = periode banding</div>${chartMulti(sTot, "bulan", 700, ab)}${legend(sTot.map(m => ({ c: m.c, l: m.nama })))}</div>
     <div class="card"><h3>Matriks risiko pagu ${ini}</h3><div class="sub">Kanan-atas merah = cepat & akan melampaui pagu · kiri-bawah kuning = lambat & berpotensi sisa · ukuran = pagu</div>${chartMatriks(Mi, tlSdTxt())}</div></div>
   <div class="card" style="margin-top:12px"><h3>Serapan kumulatif (% pagu) vs acuan</h3><div class="sub">Gabungan seluruh belanja, tiap tahun terhadap pagunya sendiri</div>${chartMulti(sTot, "kum", 1100, ab)}${legend(sTot.map(m => ({ c: m.c, l: m.nama })))}</div>
   <div class="agrid" style="grid-template-columns:1fr">${acard("🧠", `Analisis perbandingan ${ini} (metode sama dengan menu Perbandingan)`, Biaya.narasiSet(Mi, Si), "p")}${acard("🔁", `Analisis tren ${y0}–${ini}`, t3Narasi(h), "y")}</div>
   <div class="card" style="margin-top:12px"><h3>Ringkasan per ${TL.tingkat === tlMax() ? "rekening" : "kode"} (klik untuk analisis lengkap)</h3><div class="tw" style="max-height:none">${t3TabelAnalisis(rank, P, h)}</div></div>
   <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" onclick="tlEkspor()">⬇ Excel tren (termasuk sheet Analisis Biaya)</button></div>`;
  openDrawer(head, body, true); countUp($("#dBody"));
}

/* laci: satu kode, semua tahun */
function analisisRek3(kode) {
  const h = TL.hasil; if (!h || h.mode !== "tren") return;
  const n = t3Node(h, kode) || h.kelompok.find(g => g.kode === kode); if (!n) return;
  const grp = n.kelompok ? n : null;
  const ys = t3Ys(h), ini = t3Ini(h), y0 = ys[0], t1 = tglID(h.tgl_ini), Ms = {}; ys.forEach(t => Ms[t] = t3M(h, n.kode, t, grp));
  const N = Biaya.narasi(Ms[ini]);
  const S3 = t3Seris(h, n, grp), ab = [1, t3Bln(h, ini)], M = Ms[ini];
  const prj = ys.slice(0, -1).filter(t => n.proyeksi[t]);
  const head = `<div class="t1">✨ Tren ${y0}–${ini} · ${esc(n.nama)}</div><div class="t2">${grp ? n.kodes.join(" + ") : n.kode} · ${grp ? "kelompok banding" : "Tingkat " + Tingkat.tingkatKode(n.kode)} · ${ys.map(t => `${t} s.d. ${tglID(t3Tgl(h, t)).slice(0, 5)}`).join(" · ")}</div>`;
  const body = `<div class="hero">
     ${heroCard(`Realisasi ${ini} s.d. ${t1}`, M.real, ys.slice(0, -1).map(t => `${t}: ${short(Ms[t].real)}`).join(" · ") + ` · CAGR ${t3Pct(n.cagr)}`)}
     ${heroCard(`Pagu ${ini}`, M.pagu, M.pagu ? `sisa ${rp(M.sisaPagu)} · pagu ${ys.slice(0, -1).map(t => `${t} ${short(Ms[t].pagu)}`).join(", ")}` : "tanpa pagu", "mut")}
     ${heroCard(`Proyeksi akhir tahun ${ini}`, Math.round(M.proyTren), M.proyPct !== null ? `${pct(M.proyPct)} dari pagu${prj.length ? " · pola tahun lalu: " + prj.map(t => `${t} ${short(tlR(n.proyeksi[t]))}`).join(", ") : ""}` : "", M.status === "Risiko melampaui pagu" ? "bad" : "alt")}
     <div class="card" style="display:grid;place-items:center">${M.serapanYtd !== null ? gauge(M.serapanYtd, M.acuanYtd) + `<div>${tlStatusPill(M.status)}</div>` : ""}</div></div>
   <div class="vgrid"><div class="card"><h3>Tren belanja bulanan ${y0}–${ini}</h3><div class="sub">Merah muda = ${ini}</div>${chartMulti(S3, "bulan", 700, ab)}${legend(S3.map(m => ({ c: m.c, l: m.nama })))}</div>
     <div class="card"><h3>Serapan kumulatif (% pagu)</h3><div class="sub">Garis putus abu = acuan linier</div>${chartMulti(S3, "kum", 700, ab)}${legend(S3.map(m => ({ c: m.c, l: m.nama })))}</div></div>
   <div class="vgrid">${ys.map(t => `<div class="card"><h3>Belanja per bulan ${t}${t === ini ? ` (s.d. ${t1.slice(0, 5)})` : ""}</h3><div class="sub">Metode yang sama pada data ${t}</div>${chartBarBulan(Ms[t], Ms[t].rek)}</div>`).join("")}</div>
   <div class="card" style="margin-top:12px"><h3>Angka per tahun</h3><div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Tahun</th><th class="n nosort">Pagu</th><th class="n nosort">Realisasi s.d. setara</th><th class="n nosort">Realisasi setahun</th><th class="n nosort">Serapan</th><th class="n nosort">Bayar kewajiban lalu</th><th class="nosort">Status (metode tren)</th></tr></thead><tbody>
    ${ys.map(t => { const y = n.y[t], m = Ms[t]; return `<tr><td><b>${t}</b></td><td class="n">${fmt(y.pagu)}</td><td class="n">${fmt(y.real)}</td><td class="n">${y.real_th !== null ? fmt(y.real_th) : "-"}</td><td class="n">${y.serap !== null ? pct(y.serap * 100) : "-"}</td><td class="n">${fmt(y.kw)}</td><td>${tlStatusPill(m.status)}</td></tr>`; }).join("")}</tbody></table></div></div>
   <div class="card" style="margin-top:12px"><h3>Kumulatif vs pagu & proyeksi ${ini}</h3><div class="sub">garis ungu putus = proyeksi (${M.metode === "tren" ? "median 3 bulan terakhir" : M.metode + ", tanpa ekstrapolasi"}${M.kini ? " + sisa bulan data terakhir" : ""})</div>${chartKumulatif(M)}</div>
   <div class="agrid">${acard("🔁", "Tren antar tahun", [`Realisasi s.d. tanggal setara: ${ys.map(t => `${t} <b>${t3Rp(n.y[t].real)}</b>`).join(" → ")}; ${n.g.map((g, j) => `${ys[j]}→${ys[j + 1]} ${t3Pct(g)}`).join(", ")}; CAGR ${t3Pct(n.cagr)}; arah: ${esc(n.arah)}.`,
        ...(n.status && Object.values(n.status).some(s => s === "nama") ? [`Kode pindah antar tahun (nama sama): ${Object.entries(n.asal).map(([t, a]) => `${t}: ${esc(a.join(", ") || "-")}`).join("; ")}.`] : []),
        ...(grp ? [`Kelompok banding: gabungan ${esc(n.kodes.join(" + "))}${n.asal ? "; asal " + Object.entries(n.asal).map(([t, a]) => `${t}: ${esc(a.join(", ") || "-")}`).join("; ") : ""}. Isi rekening ini pindah kode antar tahun, jadi hanya sebanding sebagai gabungan.`] : []),
        ...(!grp && (h.kelompok || []).some(g => g.kodes.includes(n.kode)) ? [`Rekening ini anggota kelompok banding ${esc(h.kelompok.find(g => g.kodes.includes(n.kode)).nama)}; angka per kode memuat pergeseran kode antar tahun.`] : [])])}
     ${acard("🔎", `Pola belanja ${ini}`, N.pola)}${acard("⚠️", "Lonjakan & anomali", N.anomali, "y")}${acard("📈", "Laju & proyeksi", N.laju.concat(N.proyeksi))}${acard("🛡️", "Risiko", N.risiko, "y")}${acard("✅", "Rekomendasi", N.rekomendasi, "g")}</div>
   <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" onclick="tlEkspor()">⬇ Excel tren</button></div>`;
  openDrawer(head, body, true); countUp($("#dBody"));
}
