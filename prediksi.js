/* v2.4.0 — Banding Tahun → tab "Prediksi": prediksi probabilistik realisasi belanja untuk SEMUA rekening (total, tingkat 1–5, rinci, kelompok).
   Semua hitungan dilakukan Python (core/prediksi.py). Berkas ini hanya menampilkan. Nilai dalam sen (sama dengan tab lain): short()/fmt(). */
"use strict";

const PRD = { data: null, key: "", muat: false, err: null, kode: null, H: 3, tk: "semua", q: "", tur: "*", turH: 3, buka: false };
const PRD_Q = ["P10", "P50", "P80", "P90", "P95"];
const PRD_KELAS = { stabil: ["Stabil", "p-ok"], bergejolak: ["Bergejolak", "p-warn"], intermiten: ["Intermiten", "p-warn"], tipis: ["Data tipis", "p-bad"] };
const prdBln = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function prdNamaBulan(info, i) {
  let th = +info.bulan_akhir.slice(0, 4), m = +info.bulan_akhir.slice(5, 7) + i;
  th += Math.floor((m - 1) / 12); m = (m - 1) % 12 + 1;
  return prdBln[m - 1] + " " + th;
}
const prdKey = () => JSON.stringify([TL.th, TL.tgl || null, TL.sel ? [...TL.sel].sort() : null, S.model ? [S.model.meta.n_tx, S.model.meta.tgl_akhir] : null]);
const prdPill = k => { const p = PRD_KELAS[k] || [k, ""]; return `<span class="pill ${p[1]}">${p[0]}</span>`; };

function tlPrediksi(h) {
  setTimeout(prdMuat, 0);
  return `<div id="prdIsi"><div class="card"><div class="spin" style="margin:20px auto"></div><p class="muted" style="text-align:center">Menjalankan uji balik dan menghitung interval prediksi…</p></div></div>`;
}

async function prdMuat() {
  const key = prdKey();
  if (PRD.data && PRD.key === key) return prdRender();
  if (PRD.muat) return;
  PRD.muat = true;
  try {
    const r = await api("banding_prediksi", { tgl: TL.tgl || null, th: TL.th, sel: TL.sel ? [...TL.sel] : null });
    if (r && r.ok) { PRD.data = r.hasil; PRD.key = key; PRD.err = null; if (!PRD.data.simpul[PRD.kode]) PRD.kode = null; }
    else { PRD.data = null; PRD.err = r ? r.error : "Gagal menghitung prediksi."; }
  } finally { PRD.muat = false; }
  if (PRD.key !== prdKey() && !PRD.err) return prdMuat();
  if (TL.tab === "prediksi") prdRender();
}

function prdNode(R) {
  if (PRD.kode && R.simpul[PRD.kode]) return R.simpul[PRD.kode];
  return R.simpul[R.total_kode] || Object.values(R.simpul).sort((a, b) => b.real_ytd - a.real_ytd)[0];
}

function prdRender() {
  const el = $("#prdIsi"); if (!el) return;
  if (PRD.err) { el.innerHTML = `<div class="alert fail">${esc(PRD.err)}</div>`; return; }
  const R = PRD.data; if (!R) return;
  const n = prdNode(R), I = R.info;
  el.innerHTML = `
  <div class="alert warn" style="margin-bottom:12px"><b>Cara membaca.</b> Deret yang dipakai: ${I.bulan_awal} s.d. ${I.bulan_akhir} (${I.n_bulan} bulan lengkap; bulan berjalan ${tglID(I.tgl_ini).slice(3)} belum lengkap dan tidak dihitung).
   Prediksi memperkirakan <b>arus belanja yang akan dibukukan</b> (rupiah di BKU), bukan kebutuhan volume. Kuantil: <b>P10</b> skenario rendah · <b>P50</b> median · <b>P80</b> estimasi konservatif untuk anggaran · <b>P90</b> risiko tinggi · <b>P95</b> risiko sangat tinggi.
   ${window.kiniPrediksi ? kiniPrediksi() : ""}
   ${R.tersaring ? `<br>Tampilan disaring ke rekening terpilih; interval tetap dikalibrasi dari seluruh rekening.` : ""}</div>
  <div id="prdAtas">${prdAtas(R, n)}</div>
  <div class="card" style="margin-top:14px"><h3>Prediksi per rekening</h3>${prdKontrol(R)}<div id="prdTabel">${prdTabel(R)}</div></div>
  ${prdModel(R)}${prdKalibrasi(R)}${prdMetode(R)}`;
  prdPasang();
}

function prdAtas(R, n) {
  const I = R.info;
  let x = `<div class="card"><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><h3 style="margin:0">${esc(n.nama || n.kode)}</h3><span class="muted" style="margin:0">${n.kelompok ? n.kode.split("+").join(" + ") : n.kode}</span>
    ${prdPill(n.kelas)} ${n.model ? `<span class="pill">${esc(R.label_model[n.model])}</span>` : ""}<span style="flex:1"></span>
    <button class="btn sm" onclick="prdEkspor()">⬇ Excel prediksi</button></div>`;
  if (!n.kum) {
    return x + `<p class="muted">${esc(n.alasan || "Data tidak cukup untuk diprediksi.")} Rekening seperti ini sengaja tidak diprediksi: tebakan dari 1–2 transaksi tidak bisa dipertanggungjawabkan.</p></div>`;
  }
  x += `<div class="grid g4" style="margin-top:10px">${[1, 3, 6, 12].map(h => {
    const q = n.q[h];
    return `<div class="card kpi"><div class="l">${h} bulan ke depan (s.d. ${prdNamaBulan(I, h)})</div><div class="v">${q ? short(q[1]) : short(n.kum[h - 1])}</div>
      <div class="s">${q ? `P50 (median) · titik/rata-rata ${short(n.kum[h - 1])}<br>P80 <b>${short(q[2])}</b> · P90 ${short(q[3])} · P95 ${short(q[4])}<br>P10 ${short(q[0])}` : "interval tidak tersedia"}</div></div>`;
  }).join("")}</div>`;
  x += `<div class="grid g2" style="margin-top:12px"><div>${prdGrafikBulanan(R, n)}</div><div>${prdGrafikKipas(R, n)}</div></div>`;
  x += prdPagu(R, n);
  if (n.catatan && n.catatan.length) x += `<p class="muted" style="margin:8px 0 0">Catatan kalibrasi: ${n.catatan.map(esc).join("; ")}.</p>`;
  return x + `</div>`;
}

function prdPagu(R, n) {
  const pa = n.pagu_akhir; if (!pa || !n.pagu) return "";
  const p = pa.p_lewat, tinggi = p >= 0.5 ? "p-bad" : p >= 0.2 ? "p-warn" : "p-ok";
  return `<div class="alert ${p >= 0.5 ? "fail" : p >= 0.2 ? "warn" : ""}" style="margin-top:10px"><b>Risiko pagu akhir tahun:</b> pagu <b>${short(n.pagu)}</b>, realisasi s.d. ${tglID(R.info.tgl_ini)} <b>${short(pa.real_ytd)}</b>.
   Peluang realisasi akhir tahun melampaui pagu <span class="pill ${tinggi}">${(p * 100).toFixed(1).replace(".", ",")}%</span>
   · akhir tahun P50 ${short(pa.q[1])} · P80 ${short(pa.q[2])} · P90 ${short(pa.q[3])} · P95 ${short(pa.q[4])}.
   <span class="muted" style="margin:0">Dihitung: realisasi bulan lengkap + yang lebih besar antara prediksi sisa tahun dan yang sudah terbukukan di bulan berjalan (${short(pa.parsial)}). Pola akhir tahun (lonjakan Desember) belum dimodelkan; lihat batas model di bawah.</span></div>`;
}

/* ---- grafik: batang bulanan (riwayat 24 bln + prediksi titik) */
function prdGrafikBulanan(R, n) {
  const I = R.info, hist = n.y.slice(-24), f = n.bulanan, W = 520, Ht = 230, L = 46, B = 28, T = 14;
  const all = hist.concat(f), mx = Math.max(...all, 1), N = all.length, bw = (W - L - 8) / N;
  const y = v => T + (Ht - T - B) * (1 - v / mx);
  let s = `<svg viewBox="0 0 ${W} ${Ht}" style="width:100%;height:auto"><text x="${L}" y="10" font-size="11" fill="#555">Realisasi bulanan (biru keabuan) dan prediksi titik (merah muda)</text>`;
  for (let i = 0; i <= 3; i++) { const v = mx * i / 3, yy = y(v); s += `<line x1="${L}" x2="${W - 4}" y1="${yy}" y2="${yy}" stroke="#e5e9ef"/><text x="${L - 4}" y="${yy + 3}" font-size="9" text-anchor="end" fill="#667">${short(v)}</text>`; }
  all.forEach((v, i) => {
    const isF = i >= hist.length, x = L + i * bw + 1;
    s += `<rect x="${x}" y="${y(v)}" width="${Math.max(bw - 2, 1)}" height="${Math.max(Ht - B - y(v), 0)}" fill="${isF ? "#ecdedb" : "#93b6c6"}"><title>${isF ? prdNamaBulan(I, i - hist.length + 1) + " (prediksi)" : "riwayat"}: ${fmt(v)}</title></rect>`;
  });
  [0, 6, 12, 18, 24, 30].forEach(i => { if (i < N) s += `<text x="${L + i * bw + bw / 2}" y="${Ht - 12}" font-size="9" text-anchor="middle" fill="#667">${i < hist.length ? "t" + (i - hist.length) : prdNamaBulan(I, i - hist.length + 1).slice(0, 8)}</text>`; });
  return s + `<line x1="${L + hist.length * bw}" x2="${L + hist.length * bw}" y1="${T}" y2="${Ht - B}" stroke="#999" stroke-dasharray="3 3"/></svg>`;
}

/* ---- grafik: kipas kumulatif 1..12 bulan */
function prdGrafikKipas(R, n) {
  const I = R.info, K = n.kipas, W = 520, Ht = 230, L = 50, B = 28, T = 14;
  if (!K || !K.some(r => r)) return `<p class="muted">Kipas tidak tersedia.</p>`;
  const mx = Math.max(...K.filter(r => r).map(r => r[4]), 1) * 1.04;
  const X = h => L + (W - L - 10) * (h - 1) / 11, Y = v => T + (Ht - T - B) * (1 - v / mx);
  const pts = j => K.map((r, i) => r ? [X(i + 1), Y(r[j])] : null).filter(Boolean);
  const poly = (a, b) => pts(a).map(p => p.join(",")).join(" ") + " " + pts(b).reverse().map(p => p.join(",")).join(" ");
  const line = (j, col, dash, w = 1.6) => `<polyline fill="none" stroke="${col}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ""} points="${pts(j).map(p => p.join(",")).join(" ")}"/>`;
  let s = `<svg viewBox="0 0 ${W} ${Ht}" style="width:100%;height:auto"><text x="${L}" y="10" font-size="11" fill="#555">Kumulatif ke depan: pita P10–P90, garis P50 / P80 / P90 / P95</text>`;
  for (let i = 0; i <= 3; i++) { const v = mx * i / 3, yy = Y(v); s += `<line x1="${L}" x2="${W - 8}" y1="${yy}" y2="${yy}" stroke="#e5e9ef"/><text x="${L - 4}" y="${yy + 3}" font-size="9" text-anchor="end" fill="#667">${short(v)}</text>`; }
  s += `<polygon points="${poly(0, 3)}" fill="#93b6c6" opacity=".25"/>${line(1, "#1b4f82", "", 2.2)}${line(2, "#e8903a", "5 3")}${line(3, "#d4572f", "5 3")}${line(4, "#a3262a", "2 3")}`;
  [1, 3, 6, 9, 12].forEach(h => { s += `<text x="${X(h)}" y="${Ht - 12}" font-size="9" text-anchor="middle" fill="#667">+${h} bln</text>`; });
  [[1, "P50", "#1b4f82"], [2, "P80", "#e8903a"], [3, "P90", "#d4572f"], [4, "P95", "#a3262a"]].forEach(([j, nm, c], i) => { s += `<text x="${L + 8 + i * 48}" y="${T + 14}" font-size="10" fill="${c}">━ ${nm}</text>`; });
  [3, 6, 12].forEach(h => { const r = K[h - 1]; if (r) s += `<circle cx="${X(h)}" cy="${Y(r[1])}" r="3.5" fill="#1b4f82"><title>+${h} bln: P50 ${fmt(r[1])}; P80 ${fmt(r[2])}; P90 ${fmt(r[3])}; P95 ${fmt(r[4])}</title></circle>`; });
  return s + `</svg>`;
}

/* ---- tabel semua rekening */
function prdKontrol(R) {
  const tks = [["semua", "Semua"], ["1", "Tingkat 1"], ["2", "Tingkat 2"], ["3", "Tingkat 3"], ["4", "Tingkat 4"], ["5", "Tingkat 5"], ["6", "Rinci & kelompok"]];
  return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 10px"><b>Horizon</b>
    <div class="seg">${[1, 3, 6, 12].map(h => `<button class="${PRD.H === h ? "on" : ""}" onclick="PRD.H=${h};prdUlangTabel()">${h} bulan</button>`).join("")}</div>
    <b>Tingkat</b><select onchange="PRD.tk=this.value;prdUlangTabel()">${tks.map(([v, t]) => `<option value="${v}" ${PRD.tk === v ? "selected" : ""}>${t}</option>`).join("")}</select>
    <input type="search" placeholder="cari kode/nama…" value="${esc(PRD.q)}" oninput="PRD.q=this.value;prdUlangTabel()" style="min-width:200px">
    <span class="muted" style="margin:0">Klik baris untuk melihat grafik dan risiko pagunya di atas.</span></div>`;
}
function prdUlangTabel() { const R = PRD.data; if (R && $("#prdTabel")) $("#prdTabel").innerHTML = prdTabel(R); }
function prdPilih(kode) { PRD.kode = kode; const R = PRD.data; $("#prdAtas").innerHTML = prdAtas(R, prdNode(R)); $("#prdAtas").scrollIntoView({ behavior: "smooth", block: "start" }); }

function prdTabel(R) {
  const H = PRD.H, q = PRD.q.trim().toLowerCase();
  let rows = Object.values(R.simpul).filter(n => (PRD.tk === "semua" || (PRD.tk === "6" ? n.tingkat === 6 : String(n.tingkat) === PRD.tk)) &&
    (!q || n.kode.toLowerCase().includes(q) || (n.nama || "").toLowerCase().includes(q)));
  rows.sort((a, b) => (b.real_ytd || 0) - (a.real_ytd || 0));
  const tot = rows.slice(0, 400);
  return `<div class="tw" style="max-height:560px"><table><thead><tr><th class="nosort">Kode</th><th class="nosort">Rekening</th><th class="nosort">Kelas</th><th class="n nosort">Realisasi 12 bln terakhir</th>
    <th class="n nosort">Titik ${H} bln</th>${PRD_Q.map(p => `<th class="n nosort">${p}</th>`).join("")}<th class="n nosort">P50 vs ${H} bln terakhir</th><th class="n nosort">Peluang &gt; pagu thn ini</th></tr></thead><tbody>
    ${tot.map(n => { const a12 = n.y.slice(-12).reduce((s, v) => s + v, 0), q = n.q && n.q[H], pa = n.pagu_akhir;
      let pembanding = "-";
      const akh = n.y.slice(-H).reduce((t, v) => t + v, 0);
      if (q && akh > 0) { const d = q[1] / akh - 1; pembanding = `<span style="color:${d >= 0 ? "#b42318" : "#1a7f37"}">${d >= 0 ? "▲ +" : "▼ −"}${(Math.abs(d) * 100).toFixed(1).replace(".", ",")}%</span>`; }
      return `<tr class="clk" onclick="prdPilih('${n.kode}')"><td>${n.kelompok ? n.kode.split("+").join("<br>") : n.kode}</td><td>${esc(n.nama)}${n.kelompok ? ` <span class="pill">kelompok</span>` : ""}</td><td>${prdPill(n.kelas)}</td>
      <td class="n">${fmt(Math.round(a12))}</td><td class="n">${n.kum ? fmt(Math.round(n.kum[H - 1])) : "-"}</td>${PRD_Q.map((_, j) => `<td class="n" ${j === 2 ? 'style="font-weight:700"' : ""}>${q ? fmt(Math.round(q[j])) : "-"}</td>`).join("")}
      <td class="n">${pembanding}</td><td class="n">${pa ? (pa.p_lewat * 100).toFixed(1).replace(".", ",") + "%" : "-"}</td></tr>`; }).join("")}
    </tbody></table></div><p class="muted" style="margin:6px 0 0">${rows.length > 400 ? `Menampilkan 400 teratas dari ${rows.length}. ` : ""}Diurutkan menurut realisasi tahun berjalan. Kolom P80 ditebalkan (angka konservatif untuk anggaran). Rekening “data tipis” tidak diprediksi.</p>`;
}

/* ---- turnamen model, kalibrasi, metode */
function prdModel(R) {
  const rs = R.riset;
  let x = `<div class="card" style="margin-top:14px"><h3>Uji balik model (dijalankan sekarang di data Anda)</h3>
    <p class="muted" style="margin:2px 0 8px">Rolling-origin: model dilatih hanya dengan data sampai titik awal, lalu menebak ${"1/3/6/12"} bulan berikutnya; titik awal digeser satu bulan (maks. 18 kali). Pembanding naive, seasonal naive, dan drift wajib dikalahkan.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><b>Kelompok</b><select onchange="PRD.tur=this.value;prdTurUlang()">${Object.entries(R.label_kelas).map(([k, v]) => `<option value="${k}" ${PRD.tur === k ? "selected" : ""}>${v}</option>`).join("")}</select>
    <b>Horizon</b><div class="seg tur-h">${[1, 3, 6, 12].map(h => `<button data-h="${h}" class="${PRD.turH === h ? "on" : ""}" onclick="PRD.turH=${h};prdTurUlang()">${h} bln</button>`).join("")}</div></div><div id="prdTur">${prdTurHtml(R)}</div>
    <p class="muted" style="margin:6px 0 0">Horizon 12 bulan hanya punya ≤ 6 titik awal yang saling tumpang tindih: urutannya <b>tidak bisa dijadikan bukti</b>. Horizon 1–6 bulan paling dapat dipercaya.</p></div>`;
  if (rs) {
    const grp = { total: "Total belanja", tingkat_2_3: "Tingkat 2–3", rinci_reguler: "Rinci reguler (≥24 bulan berisi)", rinci_intermiten: "Rinci intermiten" };
    x += `<details class="card" style="margin-top:14px"><summary><b>Riset turnamen lengkap (4 kelompok × 4 horizon, 30+ model termasuk ARIMA, ETS, state space, Bayesian, LightGBM, XGBoost, Random Forest)</b></summary>
     <p class="muted">Dijalankan sekali di luar aplikasi pada data BKU 2024–2026 yang sama (rolling-origin, tanpa kebocoran). Model berat tidak lebih akurat dari model sederhana pada data sependek ini, jadi tidak dipasang di aplikasi.</p>
     <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><b>Kelompok</b><select id="rsG" onchange="prdRisetUlang()">${Object.entries(grp).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
     <b>Horizon</b><select id="rsH" onchange="prdRisetUlang()">${[1, 3, 6, 12].map(h => `<option value="${h}" ${h === 3 ? "selected" : ""}>${h} bulan</option>`).join("")}</select></div><div id="prdRiset"></div></details>`;
  }
  return x;
}
function prdTurUlang() { const R = PRD.data, e = $("#prdTur"); if (!e) return; e.innerHTML = prdTurHtml(R); document.querySelectorAll("#prdIsi .tur-h button").forEach(b => b.classList.toggle("on", +b.dataset.h === PRD.turH)); }
function prdTurHtml(R) {
  const rows = R.turnamen[PRD.tur + "|" + PRD.turH] || [];
  return `<div class="tw" style="max-height:none"><table><thead><tr><th class="nosort">Model</th><th class="n nosort">WAPE</th><th class="n nosort">Bias</th><th class="n nosort">RMSE</th><th class="n nosort">MASE (median)</th><th class="n nosort">n uji</th></tr></thead><tbody>
    ${rows.map((m, i) => `<tr ${m.model === "mt_half" ? 'style="background:#e8f0f8;font-weight:700"' : ""}><td>${i + 1}. ${esc(m.label)}</td><td class="n">${pct(m.wape * 100, 1)}</td><td class="n">${(m.bias >= 0 ? "+" : "−") + pct(Math.abs(m.bias) * 100, 1)}</td><td class="n">${short(m.rmse * 100)}</td><td class="n">${m.mase === null ? "-" : m.mase.toFixed(2).replace(".", ",")}</td><td class="n">${m.n}</td></tr>`).join("")}</tbody></table></div>`;
}
function prdRisetUlang() {
  const R = PRD.data, rs = R && R.riset, e = $("#prdRiset"); if (!rs || !e) return;
  const rows = rs.tabel[$("#rsG").value + "|" + $("#rsH").value] || [];
  e.innerHTML = `<div class="tw" style="max-height:420px"><table><thead><tr><th class="nosort">Model</th><th class="n nosort">WAPE</th><th class="n nosort">Bias</th><th class="n nosort">MASE (median)</th><th class="n nosort">n</th></tr></thead><tbody>
   ${rows.map((m, i) => `<tr ${m.model === "mt_half" ? 'style="background:#e8f0f8;font-weight:700"' : ""}><td>${i + 1}. ${esc(m.label)}</td><td class="n">${pct(m.wape * 100, 1)}</td><td class="n">${(m.bias >= 0 ? "+" : "−") + pct(Math.abs(m.bias) * 100, 1)}</td><td class="n">${m.mase === null ? "-" : m.mase.toFixed(2).replace(".", ",")}</td><td class="n">${m.n}</td></tr>`).join("")}</tbody></table></div>`;
}

function prdKalibrasi(R) {
  const ks = Object.entries(R.kalibrasi).sort();
  if (!ks.length) return "";
  const c = (v, nom) => `<td class="n" style="${Math.abs(v - nom) > 0.12 ? "color:#b42318;font-weight:700" : ""}">${(v * 100).toFixed(0)}%</td>`;
  return `<details class="card" style="margin-top:14px"><summary><b>Kalibrasi interval (uji honest secara waktu)</b></summary>
   <p class="muted">Untuk tiap prediksi, interval dibuat hanya dari galat yang sudah diketahui saat itu. Cakupan idealnya sama dengan angka nominal. Merah = menyimpang &gt; 12 poin.</p>
   <div class="tw" style="max-height:340px"><table><thead><tr><th class="nosort">Kelas / skala</th><th class="n nosort">Horizon</th><th class="n nosort">n</th><th class="n nosort">P10–P90 (nominal 80%)</th><th class="n nosort">≤ P90 (90%)</th><th class="n nosort">≤ P95 (95%)</th></tr></thead><tbody>
   ${ks.map(([k, v]) => { const [kk, h] = k.split("|"); return `<tr><td>${kk}</td><td class="n">${h} bln</td><td class="n">${v.n}</td>${c(v.c_10_90, .8)}${c(v.c_p90, .9)}${c(v.c_p95, .95)}</tr>`; }).join("")}</tbody></table></div>
   <p class="muted" style="margin:6px 0 0">Temuan: batas ATAS (P80–P95) cukup terkalibrasi untuk horizon 1–3 bulan; batas bawah (P10) cenderung terlalu tinggi karena belanja 2026 tumbuh lebih cepat daripada pola riwayat. Gunakan P80/P90 untuk anggaran, bukan P10.</p></details>`;
}

function prdMetode(R) {
  return `<details class="card" style="margin-top:14px"><summary><b>Metode, asumsi, dan batas</b></summary><ul style="line-height:1.6">
   <li><b>Model utama (Level × Tren Susut)</b>: rata-rata 12 bulan terakhir × (pertumbuhan tahunan)<sup>½ per tahun</sup>. Pertumbuhan tahunan = jumlah k bulan terakhir ÷ k bulan yang sama setahun sebelumnya (k ≤ 12), dijepit 0,5–2. Tren hanya diambil separuh (disusutkan) karena uji balik menunjukkan tren penuh terlalu agresif.</li>
   <li><b>Rekening intermiten</b> (3–8 bulan berisi dalam 12 bulan terakhir): rata-rata 12 bulan (datar). <b>Data tipis</b> (&lt;3 bulan berisi atau &lt;12 bulan data): tidak diprediksi.</li>
   <li><b>Interval</b>: rasio aktual ÷ prediksi dari uji balik rolling-origin dikelompokkan per kelas volatilitas × skala (porsi terhadap total) × horizon, dijepit ≤ 3×, lalu 4.000 undian Monte Carlo (bootstrap dihaluskan, seed tetap) menghasilkan P10–P95. Interval bersifat empiris, bukan asumsi normal.</li>
   <li><b>Belum dimodelkan</b>: lonjakan pembayaran Desember (percepatan bayar akhir tahun), kebijakan/anggaran perubahan, kenaikan tarif/inflasi, rekening baru. Bulan Desember historis cenderung jauh di atas bulan lain (lihat batang riwayat di grafik); dengan hanya 2–3 Desember teramati, pola musiman tidak bisa dibuktikan secara statistik, jadi prediksi Desember memakai interval lebar, bukan indeks musiman.</li>
   <li><b>Keterbatasan data</b>: ${R.info.n_bulan} bulan data. Hanya ${Math.min(18, R.info.n_bulan - 12)} titik awal uji; horizon 12 bulan ≤ 6 titik tumpang tindih. Tidak ada nama obat, kuantitas, atau harga, jadi prediksi adalah <b>nilai rupiah belanja</b>, bukan kebutuhan fisik.</li>
   <li>Kenaikan rupiah tidak selalu berarti kenaikan volume. Prediksi tidak boleh dipakai sebagai satu-satunya dasar penetapan anggaran; gunakan P80/P90 sebagai pembanding terhadap pagu.</li></ul></details>`;
}

async function prdEkspor() {
  loading(true, "Menulis Excel prediksi…");
  try {
    const r = await api("banding_prediksi_ekspor", { tgl: TL.tgl || null, th: TL.th, sel: TL.sel ? [...TL.sel] : null });
    if (r && r.ok) toast("Tersimpan: " + r.path, 5000); else if (r && !r.batal) alertBox("Ekspor gagal", r.error);
  } finally { loading(false); }
}

function prdPasang() { prdRisetUlang(); }
