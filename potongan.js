/* v1.6.0 — Data BKU per potongan periode: pratinjau gabung, daftar periode tersimpan, hapus/kosongkan.
   Semua hitungan dilakukan Python (core/potongan.py); berkas ini hanya menampilkan & meneruskan pilihan. */

function fN(n){ return Number(n||0).toLocaleString("id-ID"); }

/* ---- pratinjau sebelum menerapkan */
function laporanGabung(R){
  S.bkuPratinjau = R;
  const T = R.tumpang || {}, ss = R.sesudah, sb = R.sebelum;
  const tolak = (R.ditolak||[]).length > 0;
  const li = a => a.map(x=>`<li>${esc(x)}</li>`).join("");
  const tabel = (rows, judul) => rows && rows.length ? `<details><summary>${judul} (${fN(rows.length)}${rows.length>=300?"+":""})</summary>
     <div class="tw" style="max-height:260px"><table><thead><tr><th class="nosort">Tanggal</th><th class="nosort">No Bukti</th><th class="nosort">Uraian</th><th class="nosort">Kode</th><th class="n nosort">Penerimaan</th><th class="n nosort">Pengeluaran</th></tr></thead>
     <tbody>${rows.map(x=>`<tr><td>${tglID(x.tanggal)}</td><td>${esc(x.bukti)}</td><td>${esc(x.uraian)}</td><td>${esc(x.kode)}</td><td class="n">${fmt(x.terima)}</td><td class="n">${fmt(x.keluar)}</td></tr>`).join("")}</tbody></table></div></details>` : "";
  const beda = ss && sb ? ss.realisasi - sb.realisasi : 0;
  const body = `
   ${tolak ? `<div class="alert fail"><b>Tidak dapat digabung.</b><ul style="margin:6px 0 0">${li(R.ditolak)}</ul></div>`
           : `<div class="alert warn" style="background:#e8f0f8;color:#1d3f66"><b>Belum ada yang diubah.</b> Periksa ringkasan, lalu pilih <b>Gabungkan</b>. Pada tanggal yang tumpang tindih, isi file baru yang dipakai.</div>`}
   ${R.identik_dengan ? `<div class="alert warn">File ini identik (byte demi byte) dengan potongan tersimpan <b>${esc(R.identik_dengan)}</b>. Menggabungkan tidak mengubah angka; rekaman lama diganti rekaman ini.</div>` : ""}
   ${(R.peringatan||[]).length ? `<div class="alert warn"><b>Peringatan (${R.peringatan.length})</b><ul style="margin:6px 0 0">${li(R.peringatan)}</ul></div>` : ""}
   <div class="kv"><div>File baru</div><div>${esc(R.nama)}</div>
     <div>Periode file</div><div><b>${tglID(R.tgl_awal)} s.d. ${tglID(R.tgl_akhir)}</b> · ${fN(R.n_baru)} baris</div>
     <div>Saldo awal file</div><div>${R.saldo_awal_tercetak ? rp(R.saldo_awal)+" (baris Saldo Sebelumnya)" : "tidak ada baris Saldo Sebelumnya (dianggap 0)"}</div>
     ${sb ? `<div>Data tersimpan</div><div>${tglID(sb.tgl_awal)} s.d. ${tglID(sb.tgl_akhir)} · ${fN(sb.n)} baris</div>` : ""}</div>
   <h3 style="margin-top:14px">Perbandingan baris</h3>
   <div class="grid g4 bkuang">
     <div class="card"><small>Tumpang tindih${T.dari?` (${tglID(T.dari)}–${tglID(T.sampai)})`:""}</small><b>${fN(T.n_baru)}</b><span class="muted">baris file baru pada tanggal yang sudah ada (data lama ${fN(T.n_lama)} baris)</span></div>
     <div class="card"><small>Identik</small><b>${fN(T.sama)}</b><span class="muted">dihitung sekali</span></div>
     <div class="card"><small>Berbeda</small><b>${fN((T.beda_baru||0)+(T.beda_lama||0))}</b><span class="muted">${fN(T.beda_baru)} hanya di file baru · ${fN(T.beda_lama)} hanya di data lama (diganti)</span></div>
     <div class="card"><small>Baris baru</small><b>${fN(R.baris_baru)}</b><span class="muted">${R.baru_dari?`tanggal ${tglID(R.baru_dari)}–${tglID(R.baru_sampai)} yang belum ada`:"tidak ada tanggal baru"}</span></div>
   </div>
   ${tabel(T.contoh_baru, "Baris yang hanya ada di file baru (tanggal tumpang tindih)")}
   ${tabel(T.contoh_lama, "Baris data lama yang tidak ada di file baru (akan diganti)")}
   ${ss ? `<h3 style="margin-top:14px">Hasil bila digabung</h3>
   <div class="kv"><div>Periode data</div><div>${tglID(ss.tgl_awal)} s.d. ${tglID(ss.tgl_akhir)}</div>
     <div>Jumlah baris</div><div>${fN(ss.n)} <small class="muted">(sekarang ${fN(sb.n)})</small></div>
     <div>${isPend()?"Realisasi pendapatan":"Realisasi belanja"}</div><div><b>${rp(ss.realisasi)}</b> <small class="muted">(sekarang ${rp(sb.realisasi)}; ${beda===0?"tidak berubah":"selisih "+rp(beda)})</small></div>
     <div>Saldo akhir</div><div>${rp(ss.saldo_akhir)}</div>
     <div>Saldo berjalan</div><div>${ss.saldo_putus ? `<span class="pill p-fail">${ss.saldo_putus} baris tidak cocok</span>` : `<span class="pill p-ok">bersambung di semua baris</span>`}
       · ${(ss.sambungan||[]).length} titik sambungan antar-file</div>
     <div>Celah tanggal</div><div>${(ss.celah||[]).length ? ss.celah.map(c=>`${tglID(c.dari)}–${tglID(c.sampai)}`).join("; ") : "tidak ada"}</div></div>` : ""}
   ${(R.warnings_file||[]).length ? `<details><summary>Catatan pembacaan file (${R.warnings_file.length})</summary><ul>${li(R.warnings_file.slice(0,100))}</ul></details>` : ""}
   <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
     <button class="btn" id="bkuGabung" ${tolak?"disabled":""} onclick="bkuTerapkan('gabung')">✔ Gabungkan</button>
     <button class="btn ghost" onclick="bkuGantiTanya()" title="Hapus semua potongan tersimpan, lalu pakai file ini saja">Ganti semua dengan file ini</button>
     <button class="btn ghost" onclick="bkuBatal()">Batal</button></div>`;
  openDrawer(`<div class="t1">Tambah data BKU: ${esc(R.nama)}</div><div class="t2">${tolak?"Ditolak":"Menunggu konfirmasi"}</div>`, body, true);
}
function bkuGantiTanya(){
  const R = S.bkuPratinjau || {};
  openDrawer(`<div class="t1">Ganti semua data BKU?</div>`, `<p>Semua potongan periode yang tersimpan akan dihapus dari aplikasi, lalu hanya <b>${esc(R.nama||"file ini")}</b>
    (${R.tgl_awal?tglID(R.tgl_awal)+" s.d. "+tglID(R.tgl_akhir):""}) yang dipakai. File Excel asli di komputer Anda tidak terhapus.</p>
    <div style="display:flex;gap:8px"><button class="btn" style="background:var(--fail)" onclick="bkuTerapkan('ganti')">Ya, ganti semua</button>
    <button class="btn ghost" onclick="laporanGabung(S.bkuPratinjau)">Kembali</button></div>`);
}
async function bkuTerapkan(mode){
  loading(true, mode==="ganti" ? "Mengganti data BKU…" : "Menggabungkan & merekonsiliasi ulang…");
  try{ const r = await api("bku_terapkan", mode);
    if (!r || !r.ok){ alertBox("Gagal", r ? r.error : "tidak ada jawaban"); return; }
    closeDrawer(); S.bkuPratinjau = null; terimaModel(r);
    toast(mode==="ganti" ? "Data BKU diganti dengan file ini." : "File digabung ke data BKU tersimpan.", 4000);
  } finally{ loading(false); }
}
async function bkuBatal(){ await api("bku_batal"); S.bkuPratinjau = null; closeDrawer(); }

/* ---- model baru dari server (atau kosong) */
function terimaModel(r){
  if (r.kosong || !r.model){ resetModel(); muatDaftarBku(); return; }
  const hal = S.page; setModel(r.model);          // data berubah: periode kembali ke data terbaru
  if (hal === "databku") go("databku");
  muatDaftarBku();
}
function resetModel(){
  S.model = null; S.tx = [];
  $("#fileName").textContent = ""; $("#fileMeta").textContent = "";
  $("#btnXls").disabled = $("#btnPdf").disabled = true; $("#btnRek").disabled = true;
  $("#navBadge").textContent = "";
  document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("disabled", !["master","databku"].includes(a.dataset.page)));
  document.querySelectorAll(".page").forEach(e=>{ if (!["welcome","master","databku"].includes(e.id)) e.innerHTML = ""; });
  $("#btnLast").hidden = true; $("#lastFile").textContent = "";
  go(S.page === "databku" ? "databku" : "welcome");
}

/* ---- halaman Data BKU per periode */
async function muatDaftarBku(){
  const r = await api("bku_daftar");
  S.bkuDaftar = (r && r.ok) ? r : {potongan:[], gagal: r ? r.error : ""};
  renderDataBku();
}
function renderDataBku(){
  const el = $("#databku"); if (!el) return;
  const D = S.bkuDaftar || {potongan:[]}, P = D.potongan || [];
  $("#navData").textContent = P.length || "";
  const m = S.model;
  const urut = [...P].sort((a,b)=> a.tgl_awal < b.tgl_awal ? -1 : a.tgl_awal > b.tgl_awal ? 1 : a.urut - b.urut);
  const samb = D.sambungan || [], celah = D.celah || [];
  el.innerHTML = `<h2>Data BKU per Periode</h2>
   ${D.gagal ? `<div class="alert fail">${esc(D.gagal)}</div>` : ""}
   <div class="grid g2"><div class="card">
     <h3>Data yang dipakai sekarang</h3>
     ${m ? `<div class="kv"><div>Periode</div><div><b>${tglID(m.meta.tgl_awal)} s.d. ${tglID(m.meta.tgl_akhir)}</b></div>
       <div>Jumlah baris</div><div>${fN(m.meta.n_tx)}</div><div>Dari</div><div>${P.length} file potongan</div>
       <div>${isPend()?"Realisasi pendapatan":"Realisasi belanja"}</div><div><b>${rp(m.meta.total_realisasi)}</b></div>
       <div>Titik sambungan</div><div>${samb.length ? `${samb.length} · ${samb.filter(x=>!x.cocok).length ? `<span class="pill p-fail">${samb.filter(x=>!x.cocok).length} tidak bersambung</span>` : `<span class="pill p-ok">saldo bersambung</span>`}` : "—"}</div>
       <div>Celah tanggal</div><div>${celah.length ? `<span class="pill p-warn">${celah.map(c=>tglID(c[0])+"–"+tglID(c[1])).join("; ")}</span>` : "tidak ada"}</div>
       ${D.folder ? `<div>Disimpan di</div><div><small>${esc(D.folder)}</small></div>` : ""}</div>`
       : `<p class="note">Belum ada data BKU tersimpan. Tekan <b>📂 Buka File BKU</b> untuk mengimpor file pertama.</p>`}
     <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
       <button class="btn" onclick="openFile()">➕ Tambah file BKU (periode)</button>
       ${P.length ? `<button class="btn ghost" onclick="bkuKosongTanya()">🗑 Kosongkan semua</button>` : ""}</div>
   </div>
   <div class="card"><h3>Cara kerja</h3><ul style="margin:0;padding-left:18px">
     <li>Unduh BKU dari SIPD <b>cukup untuk periode yang belum ada</b> (mis. 17–20 Desember), lalu tambahkan di sini. Tidak perlu mengunduh ulang dari 1 Januari.</li>
     <li>Setiap file disimpan sebagai satu <b>potongan</b>. Periodenya = tanggal transaksi pertama s.d. terakhir di file itu.</li>
     <li>Bila tanggal tumpang tindih, <b>file yang diimpor paling akhir dipakai</b> untuk tanggal itu; baris lama pada tanggal itu diganti. Transaksi yang sama tidak terhitung dua kali.</li>
     <li>Sebelum digabung, aplikasi menampilkan jumlah baris tumpang tindih, identik, berbeda, dan baru, serta mengecek saldo berjalan di titik sambungan.</li>
     <li>Menghapus satu potongan menghitung ulang dari potongan sisanya (data lama pada tanggal itu kembali dipakai bila ada).</li>
   </ul></div></div>
   ${P.length ? `<h3 style="margin-top:16px">Potongan tersimpan (${P.length})</h3>
   <div class="tw"><table><thead><tr><th class="nosort">#</th><th class="nosort">File</th><th class="nosort">Periode</th><th class="n nosort">Baris</th><th class="n nosort">Dipakai</th><th class="nosort">Diimpor</th><th class="nosort"></th></tr></thead>
   <tbody>${urut.map(p=>`<tr><td>${p.urut}</td><td title="${esc(p.file||"")}">${esc(p.nama)}</td><td>${tglID(p.tgl_awal)} s.d. ${tglID(p.tgl_akhir)}</td>
     <td class="n">${fN(p.n)}</td><td class="n">${p.dipakai===p.n ? fN(p.dipakai) : p.dipakai===0 ? `<span class="pill p-warn" title="Semua tanggalnya sudah ditimpa file yang lebih baru">0 (tertutup)</span>` : `${fN(p.dipakai)} <small class="muted">(sisanya ditimpa file lebih baru)</small>`}</td>
     <td>${esc(p.diimpor||"")}</td><td><button class="btn sm ghost" onclick="bkuHapusTanya('${esc(p.id)}')">Hapus</button></td></tr>`).join("")}</tbody></table></div>
   <p class="note"># = urutan impor (makin besar makin baru). “Dipakai” = jumlah baris file itu yang masuk data gabungan.</p>` : ""}`;
}
function bkuHapusTanya(id){
  const p = ((S.bkuDaftar||{}).potongan||[]).find(x=>x.id===id); if (!p) return;
  openDrawer(`<div class="t1">Hapus potongan ${esc(p.nama)}?</div>`, `<p>Periode ${tglID(p.tgl_awal)} s.d. ${tglID(p.tgl_akhir)} (${fN(p.n)} baris) dikeluarkan dari data.
    Angka dihitung ulang dari potongan lain; bila ada potongan lama yang mencakup tanggal itu, barisnya kembali dipakai. File Excel asli tidak terhapus.</p>
    <div style="display:flex;gap:8px"><button class="btn" style="background:var(--fail)" onclick="bkuHapus('${esc(id)}')">Ya, hapus</button><button class="btn ghost" onclick="closeDrawer()">Batal</button></div>`);
}
async function bkuHapus(id){
  loading(true, "Menghapus potongan & menghitung ulang…");
  try{ const r = await api("bku_hapus", id); if (!r || !r.ok){ alertBox("Gagal", r ? r.error : ""); return; }
    closeDrawer(); terimaModel(r); toast("Potongan dihapus."); }
  finally{ loading(false); }
}
function bkuKosongTanya(){
  openDrawer(`<div class="t1">Kosongkan semua data BKU?</div>`, `<p>Semua potongan periode yang tersimpan di aplikasi dihapus. Master Rekening, profil, dan file Excel asli tidak terhapus.</p>
    <div style="display:flex;gap:8px"><button class="btn" style="background:var(--fail)" onclick="bkuKosong()">Ya, kosongkan</button><button class="btn ghost" onclick="closeDrawer()">Batal</button></div>`);
}
async function bkuKosong(){
  loading(true, "Mengosongkan data…");
  try{ const r = await api("bku_kosongkan"); if (!r || !r.ok){ alertBox("Gagal", r ? r.error : ""); return; }
    closeDrawer(); S.page = "databku"; terimaModel(r); toast("Data BKU dikosongkan."); }
  finally{ loading(false); }
}
