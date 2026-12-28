/* Mesin analisis biaya — fungsi murni (tanpa DOM), dipakai UI dan diuji silang dengan core/biaya.py.
   Semua uang dalam SEN. Definisi metrik HARUS sama dengan core/biaya.py. */
(function (root) {
  "use strict";
  const BLN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

  /* tgl = null (mode bulan) atau {a, b} ISO (mode tanggal, v1.5.0). Kode boleh rinci atau induk (tingkat 1–5):
     transaksi dihitung bila kodenya sama atau di bawah kode itu. Mode tanggal: v = belanja a..b saja,
     vy = belanja 1 Januari..b (rek.lsY/guY) untuk serapan s.d. tanggal & proyeksi. */
  const REAL = t => t.jenis === "LS" || t.jenis === "GU" || t.jenis === "TERIMA" || t.jenis === "SA";
  const amt = t => (t.jenis === "TERIMA" || t.jenis === "SA") ? t.terima : t.keluar;   // v2.0.0: pendapatan = Penerimaan
  const pend = kode => String(kode).startsWith("4");
  function metrik(rek, txs, a, b, meta, tgl) {
    const v = []; for (let i = 0; i < 12; i++) v.push(rek.ls[i] + rek.gu[i]);
    const vy = rek.lsY ? rek.lsY.map((x, i) => x + rek.guY[i]) : v;
    const P = []; for (let m = a; m <= b; m++) P.push(m);
    const k = P.length;
    const per = P.map(m => v[m - 1]);
    const real = per.reduce((s, x) => s + x, 0);
    let ls = 0, gu = 0; for (const m of P) { ls += rek.ls[m - 1]; gu += rek.gu[m - 1]; }
    const aktif = per.filter(x => x > 0).length;
    const mean = real / k;
    const sd = Math.sqrt(per.reduce((s, x) => s + (x - mean) * (x - mean), 0) / k);
    const cv = mean > 0 ? sd / mean : null;
    let maksB = a, maksV = -1; for (const m of P) if (v[m - 1] > maksV) { maksV = v[m - 1]; maksB = m; }
    const nz = per.filter(x => x > 0).sort((x, y) => x - y);
    const median = nz.length ? (nz.length % 2 ? nz[(nz.length - 1) / 2] : (nz[nz.length / 2 - 1] + nz[nz.length / 2]) / 2) : 0;
    const lonjakan = aktif >= 3 ? P.filter(m => v[m - 1] > 2 * median) : [];
    const rendah = aktif >= 3 ? P.filter(m => v[m - 1] > 0 && v[m - 1] < 0.25 * median) : [];
    const jeda = []; { const act = P.filter(m => v[m - 1] > 0); if (act.length) for (let m = act[0]; m <= act[act.length - 1]; m++) if (!v[m - 1]) jeda.push(m); }
    let ytd = 0; for (let m = 1; m <= b; m++) ytd += vy[m - 1];
    const r0 = Math.max(1, b - 2); const rw = vy.slice(r0 - 1, b).sort((x, y) => x - y);
    const recent = rw.length % 2 ? rw[(rw.length - 1) / 2] : (rw[rw.length / 2 - 1] + rw[rw.length / 2]) / 2; // median 3 bln terakhir
    let aktifYtd = 0; for (let m = 1; m <= b; m++) if (vy[m - 1] > 0) aktifYtd++;
    const metode = rek.kode.startsWith("5.2") ? "kontrak" : aktifYtd * 2 < b ? "musiman" : "tren";
    const sisaBulan = 12 - b;
    const proyLinier = ytd / b * 12;
    // v2.35.0: meta.kini = {kode rinci: yang masih diperkirakan pada bulan data terakhir}; dipakai bila periode memuat tanggal data
    let kini = 0;
    if (meta && meta.kini && meta.tgl_akhir && +meta.tgl_akhir.slice(5, 7) === b && (!tgl || tgl.b >= meta.tgl_akhir))
      for (const k in meta.kini) if ((rek.kodes || [rek.kode]).some(q => k === q || k.startsWith(q + ".")) && (meta.kiniSemua || typeof inPick !== "function" || inPick(k))) kini += meta.kini[k];
    const proyTren = (metode === "tren" ? ytd + recent * sisaBulan : ytd) + kini;
    const pagu = rek.pagu;
    const sisaPagu = pagu - ytd;
    const kebutuhan = sisaBulan > 0 ? sisaPagu / sisaBulan : null;
    const rataYtd = ytd / b;
    const rasioKebutuhan = (kebutuhan !== null && rataYtd > 0) ? kebutuhan / rataYtd : null;
    const kk = rek.kode + ".";
    const tp = txs.filter(t => (t.kode === rek.kode || t.kode.startsWith(kk)) && REAL(t)
      && (tgl ? t.tanggal >= tgl.a && t.tanggal <= tgl.b : t.bulan >= a && t.bulan <= b));
    const hut = tp.filter(t => /HUTANG/i.test(t.uraian));
    const hutang = { n: hut.length, nilai: hut.reduce((s, t) => s + amt(t), 0) };
    const top = [...tp].sort((x, y) => amt(y) - amt(x) || x.no - y.no).slice(0, 3);
    const top3 = top.reduce((s, t) => s + amt(t), 0);
    const h = Math.floor(k / 2);
    let h1 = 0, h2 = 0; for (let i = 0; i < h; i++) { h1 += per[i]; h2 += per[k - h + i]; }
    const tren = (h >= 1 && h1 > 0) ? (h2 - h1) / h1 : null;
    let parsial = false, akhir = meta ? meta.tgl_akhir : null;
    if (tgl && (!akhir || tgl.b < akhir)) akhir = tgl.b;
    if (meta && akhir && +akhir.slice(5, 7) === b) { const y = +akhir.slice(0, 4), last = new Date(y, b, 0).getDate(); parsial = +akhir.slice(8, 10) < last; }
    const pp = pagu ? proyTren / pagu : null;
    const status = !pagu ? "Tanpa pagu" : pend(rek.kode)
      ? (pp > 1 ? "Proyeksi melampaui target" : pp >= 0.95 ? "Tepat sasaran" : pp >= 0.85 ? "Berpotensi kurang dari target (kecil)" : "Berpotensi kurang dari target (besar)")
      : (pp > 1 ? "Risiko melampaui pagu" : pp >= 0.95 ? "Tepat sasaran" : pp >= 0.85 ? "Berpotensi sisa kecil" : "Berpotensi sisa besar");
    return { kode: rek.kode, nama: rek.nama, pagu, a, b, k, real, ls, gu, n: tp.length, aktif, rata: mean, sd, cv,
      maks: { bulan: maksB, nilai: Math.max(maksV, 0) }, median, lonjakan, rendah, jeda, ytd, recent, aktifYtd, metode, sisaBulan,
      proyLinier, proyTren, kini, sisaPagu, kebutuhan, rataYtd, rasioKebutuhan, hutang, top3, topTx: top,
      top3Share: real > 0 ? top3 / real : null, tren, parsial,
      serapanPeriode: pagu ? real / pagu * 100 : null, serapanYtd: pagu ? ytd / pagu * 100 : null,
      tglAkhir: akhir ? akhir.split("-").reverse().join("/") : null, tgl: tgl || null,
      acuanYtd: tgl ? acuanSd(tgl.b) : b / 12 * 100, proyPct: pp === null ? null : pp * 100, status, v, vy };
  }

  function acuanSd(iso) { // acuan linier s.d. tanggal = hari ke-n ÷ hari setahun × 100
    const y = +iso.slice(0, 4), n = Math.round((Date.UTC(y, +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(y, 0, 1)) / 864e5) + 1;
    return n / (((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365) * 100;
  }

  /* ---------------- narasi (semua angka dari metrik) */
  const fRp = sen => { const s = Math.round(Math.abs(sen) / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."); return (sen < 0 ? "-Rp " : "Rp ") + s; };
  const fP = (x, d = 1) => x === null || x === undefined || !isFinite(x) ? "-" : x.toFixed(d).replace(".", ",") + "%";
  const tglTxt = iso => `${+iso.slice(8, 10)} ${BLN[+iso.slice(5, 7) - 1]}`;
  const per = M => M.tgl ? (M.tgl.a === M.tgl.b ? tglTxt(M.tgl.a) : `${tglTxt(M.tgl.a)} – ${tglTxt(M.tgl.b)}`)
    : M.a === M.b ? BLN[M.b - 1] : `${BLN[M.a - 1]}–${BLN[M.b - 1]}`;
  const sdTxt = M => M.tgl ? tglTxt(M.tgl.b) : BLN[M.b - 1];

  /* ---------- v2.0.0 narasi pendapatan: tidak ada istilah belanja/pagu habis; melampaui target = kabar baik */
  function narasiP(M) {
    const o = { pola: [], anomali: [], laju: [], proyeksi: [], risiko: [], rekomendasi: [] };
    const P = per(M);
    if (!M.real) {
      o.pola.push(`Tidak ada penerimaan pada ${P}. Rekening ini belum menerima apa pun dalam periode yang dipilih.`);
    } else {
      const pola = M.cv === null ? "-" : (M.aktif <= Math.ceil(M.k / 2) ? "sporadis (hanya terjadi di sebagian bulan)" : M.cv < 0.35 ? "rutin dan stabil" : M.cv <= 1 ? "fluktuatif" : "sangat bergerombol");
      o.pola.push(`Penerimaan ${P}: <b>${fRp(M.real)}</b> dari ${M.n} transaksi, aktif ${M.aktif} dari ${M.k} bulan, rata-rata ${fRp(M.rata)} per bulan.`);
      o.pola.push(`Pola penerimaan <b>${pola}</b> (koefisien variasi ${M.cv === null ? "-" : M.cv.toFixed(2).replace(".", ",")}). Bulan tertinggi ${BLN[M.maks.bulan - 1]} ${fRp(M.maks.nilai)} (${fP(M.maks.nilai / M.real * 100)} dari total periode).`);
      if (M.top3Share !== null) o.pola.push(`Tiga penerimaan terbesar menyumbang ${fP(M.top3Share * 100)} dari total periode${M.top3Share > 0.6 ? ": penerimaan terkonsentrasi pada sedikit transaksi besar (mis. pencairan klaim), jadi satu pencairan yang bergeser bulan akan mengubah capaian bulanan secara nyata." : "."}`);
      if (M.tren !== null) o.pola.push(`Paruh akhir periode dibanding paruh awal: ${M.tren >= 0 ? "naik" : "turun"} ${fP(Math.abs(M.tren) * 100)}.`);
    }
    if (M.lonjakan.length) o.anomali.push(`Lonjakan (lebih dari 2× median bulan aktif ${fRp(M.median)}) pada ${M.lonjakan.map(m => `${BLN[m - 1]} ${fRp(M.v[m - 1])}`).join(", ")}. Periksa apakah berasal dari pencairan yang menumpuk atau penerimaan sekali besar.`);
    if (M.rendah.length) o.anomali.push(`Bulan sangat rendah (di bawah ¼ median): ${M.rendah.map(m => `${BLN[m - 1]} ${fRp(M.v[m - 1])}`).join(", ")}.`);
    if (M.jeda.length) o.anomali.push(`Tidak ada penerimaan di ${M.jeda.map(m => BLN[m - 1]).join(", ")} padahal bulan sebelum dan sesudahnya ada. Periksa apakah ada penerimaan yang belum dicatat atau digeser ke bulan lain.`);
    if (!o.anomali.length) o.anomali.push("Tidak terdeteksi lonjakan atau jeda penerimaan pada periode ini.");
    if (M.parsial) o.anomali.push(`Data ${BLN[M.b - 1]} belum sebulan penuh (dihitung s.d. ${M.tglAkhir || "tanggal terakhir"}), ` + (M.kini ? `jadi angka bulan ini belum lengkap. Proyeksi sudah menambahkan ${fRp(M.kini)} yang masih diperkirakan dibukukan.` : "jadi angka bulan ini dan proyeksinya cenderung terlalu rendah."));
    if (M.pagu) {
      const gap = M.serapanYtd - M.acuanYtd;
      o.laju.push(`Capaian s.d. ${sdTxt(M)}: <b>${fP(M.serapanYtd)}</b> dari target ${fRp(M.pagu)}, dengan acuan waktu ${fP(M.acuanYtd)}. Posisinya ${gap >= 0 ? "di atas" : "di bawah"} acuan sebesar ${fP(Math.abs(gap))} poin.`);
      if (M.sisaBulan > 0) {
        o.laju.push(M.sisaPagu > 0
          ? `Sisa target ${fRp(M.sisaPagu)} untuk ${M.sisaBulan} bulan tersisa berarti perlu ${fRp(M.kebutuhan)} per bulan, sedangkan rata-rata sejak Januari ${fRp(M.rataYtd)} per bulan${M.rasioKebutuhan !== null ? ` (${M.rasioKebutuhan.toFixed(2).replace(".", ",")}× rata-rata)` : ""}.`
          : `Target sudah terlampaui ${fRp(-M.sisaPagu)} dan masih ada ${M.sisaBulan} bulan tersisa.`);
      } else o.laju.push(`Periode sudah sampai Desember. ${M.sisaPagu > 0 ? "Sisa target" : "Kelebihan dari target"} akhir ${fRp(Math.abs(M.sisaPagu))}.`);
      if (M.kini) o.proyeksi.push(`BKU terbaru: selain yang sudah tercatat, masih diperkirakan ${fRp(M.kini)} pada bulan data terakhir. Angka proyeksi sudah memuatnya: <b>${fRp(M.proyTren)}</b> (${fP(M.proyPct)} target).`);
      if (M.sisaBulan > 0) {
        if (M.metode === "musiman") o.proyeksi.push(`Penerimaan hanya terjadi di ${M.aktifYtd} dari ${M.b} bulan sejak Januari (pola musiman/sekali terima), jadi laju bulanan tidak diekstrapolasi. Proyeksi = realisasi s.d. ${sdTxt(M)}: <b>${fRp(M.proyTren)}</b> (${fP(M.proyPct)} target).`);
        else o.proyeksi.push(`Proyeksi akhir tahun dengan laju median 3 bulan terakhir (${fRp(M.recent)}/bulan): <b>${fRp(M.proyTren)}</b> (${fP(M.proyPct)} target). Dengan rata-rata linier sejak Januari: ${fRp(M.proyLinier)} (${fP(M.proyLinier / M.pagu * 100)}).`);
        o.proyeksi.push(M.proyTren >= M.pagu ? `Proyeksi melampaui target sebesar <b>${fRp(M.proyTren - M.pagu)}</b>.` : `Proyeksi kurang dari target: <b>${fRp(M.pagu - M.proyTren)}</b>.`);
      }
      if (M.status === "Berpotensi kurang dari target (besar)") o.risiko.push(`Proyeksi hanya ${fP(M.proyPct)} dari target. Selisih yang besar menandakan target terlalu tinggi atau penerimaan melambat; perlu penjelasan ke pimpinan sebelum akhir tahun.`);
      if (M.status === "Berpotensi kurang dari target (kecil)") o.risiko.push("Proyeksi sedikit di bawah target. Masih wajar, tetapi perlu dipantau agar tidak melebar.");
      if (M.status === "Tepat sasaran") o.risiko.push("Laju penerimaan selaras dengan target.");
      if (M.status === "Proyeksi melampaui target") o.risiko.push("Proyeksi melampaui target. Pastikan penyetoran ke kas daerah tidak tertunda dan pertimbangkan usulan perubahan target bila selisihnya material.");
    } else {
      o.laju.push("Target (pagu) tidak tersedia untuk rekening ini, jadi capaian dan proyeksi terhadap target tidak dapat dinilai. Isi lewat Master Rekening.");
      o.risiko.push("Status: <b>Tanpa pagu</b>. Penerimaan tanpa target perlu dicek kode rekeningnya.");
    }
    const R = o.rekomendasi;
    if (M.status === "Berpotensi kurang dari target (besar)") R.push(`Telusuri sumber penerimaan terbesar dan jadwal pencairan klaim/pembayaran sisa tahun. Bila memang tidak tercapai, siapkan penjelasan atas selisih ${fRp(M.pagu - M.proyTren)}.`);
    if (M.status === "Proyeksi melampaui target") R.push(`Pertimbangkan usulan penyesuaian target pada perubahan anggaran bila kelebihan ${fRp(M.proyTren - M.pagu)} bersifat berulang.`);
    if (M.jeda.length) R.push("Cocokkan bulan tanpa penerimaan dengan bukti penerimaan agar tidak ada yang tercatat di bulan lain.");
    if (!R.length) R.push("Pertahankan pola penerimaan saat ini dan lanjutkan pemantauan bulanan.");
    return o;
  }

  function narasi(M) {
    if (pend(M.kode)) return narasiP(M);
    const o = { pola: [], anomali: [], laju: [], proyeksi: [], risiko: [], rekomendasi: [] };
    const P = per(M);
    if (!M.real) {
      o.pola.push(`Tidak ada belanja pada ${P}. Rekening ini belum bergerak sama sekali dalam periode yang dipilih.`);
    } else {
      const pola = M.cv === null ? "-" : (M.aktif <= Math.ceil(M.k / 2) ? "sporadis (hanya terjadi di sebagian bulan)" : M.cv < 0.35 ? "rutin dan stabil" : M.cv <= 1 ? "fluktuatif" : "sangat bergerombol");
      o.pola.push(`Realisasi ${P}: <b>${fRp(M.real)}</b> dari ${M.n} transaksi, aktif ${M.aktif} dari ${M.k} bulan, rata-rata ${fRp(M.rata)} per bulan.`);
      o.pola.push(`Pola belanja <b>${pola}</b> (koefisien variasi ${M.cv === null ? "-" : M.cv.toFixed(2).replace(".", ",")}). Bulan tertinggi ${BLN[M.maks.bulan - 1]} ${fRp(M.maks.nilai)} (${fP(M.maks.nilai / M.real * 100)} dari total periode).`);
      o.pola.push(`Komposisi: LS ${fRp(M.ls)} (${fP(M.ls / M.real * 100)}), UP/GU ${fRp(M.gu)} (${fP(M.gu / M.real * 100)}). ${M.ls >= M.gu ? "Didominasi pembayaran langsung (LS) ke pihak ketiga, jadi jadwal tagihan vendor menentukan laju serapan." : "Didominasi belanja kas UP/GU, jadi kecepatan SPJ dan pengajuan GU menentukan laju serapan."}`);
      if (M.top3Share !== null) o.pola.push(`Tiga transaksi terbesar menyumbang ${fP(M.top3Share * 100)} dari realisasi periode${M.top3Share > 0.6 ? ": belanja terkonsentrasi pada sedikit pembayaran besar, jadi satu tagihan yang tertunda bisa menggeser serapan secara signifikan." : "."}`);
      if (M.tren !== null) o.pola.push(`Paruh akhir periode dibanding paruh awal: ${M.tren >= 0 ? "naik" : "turun"} ${fP(Math.abs(M.tren) * 100)}.`);
    }
    if (M.lonjakan.length) o.anomali.push(`Lonjakan (lebih dari 2× median bulan aktif ${fRp(M.median)}) pada ${M.lonjakan.map(m => `${BLN[m - 1]} ${fRp(M.v[m - 1])}`).join(", ")}. Periksa apakah ini rapelan, pembayaran beberapa bulan sekaligus, atau pengadaan sekali bayar.`);
    if (M.rendah.length) o.anomali.push(`Bulan sangat rendah (di bawah ¼ median): ${M.rendah.map(m => `${BLN[m - 1]} ${fRp(M.v[m - 1])}`).join(", ")}.${M.lonjakan.length ? " Bila diikuti lonjakan di bulan berikutnya, polanya tagihan yang tertunda lalu dibayar rapel." : ""}`);
    if (M.jeda.length) o.anomali.push(`Tidak ada belanja di ${M.jeda.map(m => BLN[m - 1]).join(", ")} padahal bulan sebelum dan sesudahnya ada. Untuk belanja rutin, ini biasanya tagihan yang tertunda lalu dibayar menumpuk.`);
    if (M.hutang.n) o.anomali.push(`${M.hutang.n} transaksi (${fRp(M.hutang.nilai)}, ${fP(M.hutang.nilai / M.real * 100)}) memuat kata “HUTANG” di uraian, indikasi pembayaran kewajiban periode sebelumnya. Bagian ini membebani pagu tahun berjalan tanpa menambah layanan tahun ini.`);
    if (!o.anomali.length) o.anomali.push("Tidak terdeteksi lonjakan, jeda, atau pembayaran utang pada periode ini.");
    if (M.parsial) o.anomali.push(`Data ${BLN[M.b - 1]} belum sebulan penuh (dihitung s.d. ${M.tglAkhir || "tanggal terakhir"}), ` + (M.kini ? `jadi angka bulan ini belum lengkap. Proyeksi sudah menambahkan ${fRp(M.kini)} yang masih diperkirakan dibukukan.` : "jadi angka bulan ini dan proyeksinya cenderung terlalu rendah."));
    if (M.pagu) {
      const gap = M.serapanYtd - M.acuanYtd;
      o.laju.push(`Serapan s.d. ${sdTxt(M)}: <b>${fP(M.serapanYtd)}</b> dari pagu ${fRp(M.pagu)}, dengan acuan waktu ${fP(M.acuanYtd)}. Posisinya ${gap >= 0 ? "di atas" : "di bawah"} acuan sebesar ${fP(Math.abs(gap))} poin.`);
      if (M.sisaBulan > 0) {
        o.laju.push(`Sisa pagu ${fRp(M.sisaPagu)} untuk ${M.sisaBulan} bulan tersisa berarti perlu ${fRp(M.kebutuhan)} per bulan, sedangkan rata-rata historis ${fRp(M.rataYtd)} per bulan${M.rasioKebutuhan !== null ? ` (${M.rasioKebutuhan.toFixed(2).replace(".", ",")}× laju saat ini)` : ""}.`);
      } else o.laju.push(`Periode sudah sampai Desember. Sisa pagu akhir ${fRp(M.sisaPagu)}.`);
      if (M.kini) o.proyeksi.push(`BKU terbaru: selain yang sudah tercatat, masih diperkirakan ${fRp(M.kini)} pada bulan data terakhir (pembayaran berkala yang belum muncul dan belanja sesudah tanggal data). Angka proyeksi sudah memuatnya: <b>${fRp(M.proyTren)}</b> (${fP(M.proyPct)} pagu).`);
      if (M.sisaBulan > 0) {
        if (M.metode === "kontrak") o.proyeksi.push(`Belanja modal dibayar per termin kontrak, jadi laju bulanan tidak bisa diekstrapolasi (uji balik pada data ini: ekstrapolasi meleset jauh). Proyeksi = realisasi s.d. ${sdTxt(M)}: <b>${fRp(M.proyTren)}</b> (${fP(M.proyPct)} pagu). Sisa ${fRp(M.sisaPagu)} hanya akan terserap bila ada kontrak/termin yang masih dijadwalkan: cocokkan dengan daftar kontrak PPK.`);
        else if (M.metode === "musiman") o.proyeksi.push(`Belanja hanya terjadi di ${M.aktifYtd} dari ${M.b} bulan sejak Januari (pola musiman atau sekali bayar, mis. THR, gaji ke-13, kontrak tahunan), jadi laju bulanan tidak diekstrapolasi. Proyeksi = realisasi s.d. ${sdTxt(M)}: <b>${fRp(M.proyTren)}</b> (${fP(M.proyPct)} pagu). Tambahkan sendiri pembayaran musiman yang masih dijadwalkan.`);
        else o.proyeksi.push(`Proyeksi akhir tahun dengan laju median 3 bulan terakhir (${fRp(M.recent)}/bulan): <b>${fRp(M.proyTren)}</b> (${fP(M.proyPct)} pagu). Dengan rata-rata linier sejak Januari: ${fRp(M.proyLinier)} (${fP(M.proyLinier / M.pagu * 100)}).`);
        o.proyeksi.push(M.proyTren > M.pagu ? `Proyeksi melampaui pagu: <b>kekurangan ${fRp(M.proyTren - M.pagu)}</b>.` : `Potensi tidak terserap (sisa) di akhir tahun: <b>${fRp(M.pagu - M.proyTren)}</b>.`);
      } else o.proyeksi.push(M.kini ? `Perkiraan akhir tahun ${fRp(M.proyTren)}: tercatat ${fRp(M.ytd)} ditambah ${fRp(M.kini)}.` : `Realisasi akhir tahun ${fRp(M.ytd)} (${fP(M.serapanYtd)}).`);
      o.risiko.push(`Status: <b>${M.status}</b>.`);
      if (M.status === "Risiko melampaui pagu") o.risiko.push("Jika laju belanja dipertahankan, pagu akan habis sebelum Desember. Komitmen/kontrak yang sudah berjalan bisa tidak terbayar tanpa pergeseran anggaran.");
      if (M.status === "Berpotensi sisa besar") o.risiko.push(`Proyeksi hanya ${fP(M.proyPct)} pagu. Sisa anggaran yang besar menandakan perencanaan terlalu tinggi atau kegiatan/pengadaan terlambat, dan menjadi temuan efektivitas anggaran.`);
      if (M.status === "Berpotensi sisa kecil") o.risiko.push("Serapan menuju sedikit di bawah pagu. Ini masih wajar, tetapi perlu dipantau agar tidak melebar.");
      if (M.status === "Tepat sasaran") o.risiko.push("Laju belanja selaras dengan pagu. Risiko utamanya hanyalah tagihan Desember yang lewat tutup buku.");
    } else {
      o.laju.push("Pagu tidak tersedia untuk rekening ini, jadi laju serapan dan proyeksi terhadap pagu tidak dapat dinilai. Isi lewat Master Rekening.");
      o.risiko.push("Status: <b>Tanpa pagu</b>. Belanja tanpa pagu adalah risiko kepatuhan; pastikan kode rekening sesuai DPA/RBA.");
    }
    // rekomendasi
    const R = o.rekomendasi;
    if (M.status === "Risiko melampaui pagu") R.push(`Kendalikan komitmen baru. Siapkan pergeseran/perubahan anggaran minimal ${fRp(M.proyTren - M.pagu)}, atau tunda belanja yang tidak mendesak.`);
    if (M.status === "Berpotensi sisa besar") R.push(`Minta PPTK menyusun jadwal tarik-dana sisa ${fRp(M.sisaPagu)}. Bila memang tidak dibutuhkan, usulkan pergeseran ke rekening yang berisiko kekurangan.`);
    if (M.jeda.length) R.push("Tertibkan siklus tagihan bulanan supaya tidak menumpuk (minta vendor menagih paling lambat tanggal tertentu tiap bulan).");
    if (M.rendah.length && M.lonjakan.length) R.push("Bulan rendah lalu lonjakan menandakan tagihan terlambat. Tetapkan batas waktu penyampaian tagihan/SPJ supaya realisasi bulanan mencerminkan layanan bulan itu.");
    if (M.lonjakan.length) R.push("Telusuri bukti pada bulan lonjakan untuk memastikan bukan pembayaran ganda atau rapelan yang salah periode.");
    if (M.hutang.n) R.push("Pisahkan pemantauan pembayaran utang tahun lalu agar kinerja belanja tahun berjalan tidak terdistorsi, dan cegah utang serupa di akhir tahun ini.");
    if (M.top3Share !== null && M.top3Share > 0.6) R.push("Pantau ketat jadwal tiga pembayaran terbesar, karena serapan rekening ini sangat bergantung padanya.");
    if (M.parsial) R.push(`Baca ulang analisis setelah BKU ${BLN[M.b - 1]} lengkap.`);
    if (!R.length) R.push("Pertahankan pola belanja saat ini dan lanjutkan pemantauan bulanan.");
    return o;
  }

  function metrikSet(list) { // list: metrik per rekening
    const tot = list.reduce((s, m) => s + m.real, 0), totPagu = list.reduce((s, m) => s + m.pagu, 0);
    const totYtd = list.reduce((s, m) => s + m.ytd, 0), totProy = list.reduce((s, m) => s + m.proyTren, 0);
    const shares = list.map(m => tot ? m.real / tot : 0);
    const hhi = shares.reduce((s, x) => s + x * x, 0);
    return { n: list.length, tot, totPagu, totYtd, totProy, hhi, shares };
  }

  function narasiSetP(list, S) {
    const o = [], P = per(list[0]), rank = [...list].sort((x, y) => y.real - x.real);
    o.push(`Total ${S.n} ${list[0].kode.split(".").length < 5 ? "kode" : "rekening"} pada ${P}: <b>${fRp(S.tot)}</b>${S.totPagu ? `, capaian s.d. ${sdTxt(list[0])} ${fP(S.totYtd / S.totPagu * 100)} dari target gabungan ${fRp(S.totPagu)}` : ""}.`);
    if (S.tot) {
      o.push(`Penyumbang terbesar ${rank[0].kode} ${rank[0].nama} ${fRp(rank[0].real)} (${fP(rank[0].real / S.tot * 100)}).${rank.length > 1 ? ` Disusul ${rank[1].nama} (${fP(rank[1].real / S.tot * 100)}).` : ""}`);
      const kons = S.hhi > 0.5 ? "sangat terkonsentrasi" : S.hhi > 0.25 ? "cukup terkonsentrasi" : "relatif menyebar";
      o.push(`Penerimaan kelompok ini ${kons} (indeks konsentrasi Herfindahl ${S.hhi.toFixed(2).replace(".", ",")}). Pemantauan paling efektif pada rekening-rekening teratas.`);
    }
    const kurang = list.filter(m => m.status === "Berpotensi kurang dari target (besar)"), lebih = list.filter(m => m.status === "Proyeksi melampaui target");
    if (kurang.length) o.push(`<b>Berpotensi kurang dari target:</b> ${kurang.map(m => `${m.nama} (proyeksi ${fP(m.proyPct)}, kurang ${fRp(m.pagu - m.proyTren)})`).join("; ")}.`);
    if (lebih.length) o.push(`<b>Proyeksi melampaui target:</b> ${lebih.map(m => `${m.nama} (proyeksi ${fP(m.proyPct)}, lebih ${fRp(m.proyTren - m.pagu)})`).join("; ")}.`);
    if (S.totPagu) o.push(`Proyeksi gabungan ${fRp(S.totProy)} (${fP(S.totProy / S.totPagu * 100)} dari target ${fRp(S.totPagu)}), ${S.totProy >= S.totPagu ? "melampaui" : "kurang"} ${fRp(Math.abs(S.totProy - S.totPagu))}.`);
    const naik = list.filter(m => m.tren !== null).sort((x, y) => y.tren - x.tren);
    if (naik.length >= 2) o.push(`Momentum: kenaikan tercepat pada ${naik[0].nama} (${fP(naik[0].tren * 100)}), penurunan terdalam pada ${naik[naik.length - 1].nama} (${fP(naik[naik.length - 1].tren * 100)}), membandingkan paruh akhir dengan paruh awal periode.`);
    return o;
  }

  function narasiSet(list, S) {
    const o = [];
    if (!list.length) return o;
    if (pend(list[0].kode)) return narasiSetP(list, S);
    const P = per(list[0]);
    const rank = [...list].sort((x, y) => y.real - x.real);
    o.push(`Total ${S.n} ${list[0].kode.split(".").length < 6 ? "kode" : "rekening"} pada ${P}: <b>${fRp(S.tot)}</b>${S.totPagu ? `, serapan s.d. ${sdTxt(list[0])} ${fP(S.totYtd / S.totPagu * 100)} dari pagu gabungan ${fRp(S.totPagu)}` : ""}.`);
    if (S.tot) {
      o.push(`Penyumbang terbesar ${rank[0].kode} ${rank[0].nama} ${fRp(rank[0].real)} (${fP(rank[0].real / S.tot * 100)}).${rank.length > 1 ? ` Disusul ${rank[1].nama} (${fP(rank[1].real / S.tot * 100)}).` : ""}`);
      const kons = S.hhi > 0.5 ? "sangat terkonsentrasi" : S.hhi > 0.25 ? "cukup terkonsentrasi" : "relatif menyebar";
      o.push(`Belanja kelompok ini ${kons} (indeks konsentrasi Herfindahl ${S.hhi.toFixed(2).replace(".", ",")}). Pengendalian paling efektif dilakukan pada rekening-rekening teratas.`);
    }
    const risk = list.filter(m => m.status === "Risiko melampaui pagu"), idle = list.filter(m => m.status === "Berpotensi sisa besar");
    if (risk.length) o.push(`<b>Berisiko melampaui pagu:</b> ${risk.map(m => `${m.nama} (proyeksi ${fP(m.proyPct)})`).join("; ")}.`);
    if (idle.length) o.push(`<b>Berpotensi sisa besar:</b> ${idle.map(m => `${m.nama} (proyeksi ${fP(m.proyPct)}, sisa ${fRp(m.pagu - m.proyTren)})`).join("; ")}.`);
    if (risk.length && idle.length) {
      const kurang = risk.reduce((s, m) => s + (m.proyTren - m.pagu), 0), lebih = idle.reduce((s, m) => s + (m.pagu - m.proyTren), 0);
      o.push(`Peluang pergeseran: kekurangan proyeksi ${fRp(kurang)} pada rekening berisiko dapat ditutup dari potensi sisa ${fRp(lebih)} pada rekening yang lambat (setelah dicek kesesuaian kegiatan dan aturan pergeseran).`);
    }
    const naik = list.filter(m => m.tren !== null).sort((x, y) => y.tren - x.tren);
    if (naik.length >= 2) o.push(`Momentum: kenaikan tercepat pada ${naik[0].nama} (${fP(naik[0].tren * 100)}), penurunan terdalam pada ${naik[naik.length - 1].nama} (${fP(naik[naik.length - 1].tren * 100)}), membandingkan paruh akhir dengan paruh awal periode.`);
    const hut = list.reduce((s, m) => s + m.hutang.nilai, 0);
    if (hut) o.push(`Pembayaran berlabel “HUTANG” di kelompok ini ${fRp(hut)} (${fP(hut / S.tot * 100)} dari total).`);
    return o;
  }

  const api = { metrik, narasi, metrikSet, narasiSet, BLN };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Biaya = api;
})(typeof window !== "undefined" ? window : globalThis);
