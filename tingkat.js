/* Tingkat rekening 1–6 & periode tanggal — fungsi murni (tanpa DOM).
   HARUS sama dengan core/tingkat.py dan core/periode.py (diuji silang lewat node di tests). Uang dalam SEN. */
(function (root) {
  "use strict";
  const BLN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const NAMA_TINGKAT = {1:"Akun", 2:"Kelompok", 3:"Jenis", 4:"Objek", 5:"Rincian Objek", 6:"Sub Rincian Objek", 7:"Sub Rincian Lanjutan", 8:"Sub-kode Rinci"};
  const CONTOH = {1:"5", 2:"5.1", 3:"5.1.01", 4:"5.1.01.01", 5:"5.1.01.01.001", 6:"5.1.01.01.001.00001"};

  const kodeTingkat = (kode, n) => kode.split(".").slice(0, n).join(".");
  const tingkatKode = kode => kode.split(".").length;
  const diBawah = (kode, induk) => !induk || kode === induk || kode.startsWith(induk + ".");
  const urutKode = (a, b) => { const x = a.split("."), y = b.split(".");
    for (let i = 0; i < Math.max(x.length, y.length); i++) { if (x[i] === undefined) return -1; if (y[i] === undefined) return 1;
      const d = (+x[i]) - (+y[i]); if (d) return d; } return 0; };

  /* rekening rinci -> baris per kode tingkat n (Σ pagu, LS/GU per bulan, lsY/guY bila ada). Nama induk hanya dari grup. */
  function agregasi(rekening, n, grup) {
    grup = grup || {};
    const out = new Map();
    for (const r of rekening) {
      const k = kodeTingkat(r.kode, n);
      let g = out.get(k);
      if (!g) {
        const nama = k === r.kode ? r.nama : ((grup[k] || {}).nama || "");
        g = { kode: k, nama: nama || "", nama_ada: !!nama, tingkat: tingkatKode(k), pagu: 0, ls: Array(12).fill(0), gu: Array(12).fill(0),
              n: 0, nls: 0, ngu: 0, n_rinci: 0, rinci: [], ada_pagu: false };
        if (r.lsY) { g.lsY = Array(12).fill(0); g.guY = Array(12).fill(0); }
        out.set(k, g);
      }
      g.pagu += r.pagu; g.ada_pagu = g.ada_pagu || !!(r.ada_pagu ?? r.pagu);
      for (let i = 0; i < 12; i++) { g.ls[i] += r.ls[i]; g.gu[i] += r.gu[i]; if (g.lsY) { g.lsY[i] += r.lsY[i]; g.guY[i] += r.guY[i]; } }
      g.n += r.n || 0; g.nls += r.nls || 0; g.ngu += r.ngu || 0; g.n_rinci++; g.rinci.push(r.kode);
    }
    const rows = [...out.values()].sort((a, b) => urutKode(a.kode, b.kode));
    for (const g of rows) { g.realisasi = g.ls.reduce((s, x) => s + x, 0) + g.gu.reduce((s, x) => s + x, 0); g.sisa = g.pagu - g.realisasi; }
    return rows;
  }

  /* ---------- periode tanggal (ISO yyyy-mm-dd; rentang inklusif) */
  const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
  function urai(s) { // -> {y,m,d,iso} atau null
    const t = String(s || "").trim(); let y, m, d, x;
    if ((x = ISO.exec(t))) { y = +x[1]; m = +x[2]; d = +x[3]; }
    else if ((x = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) { d = +x[1]; m = +x[2]; y = +x[3]; }
    else return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return { y, m, d, iso: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
  }
  const tglID = iso => { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };
  const ms = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const hari = (a, b) => Math.round((ms(b) - ms(a)) / 864e5) + 1;
  const hariTahun = y => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
  const acuanTanggal = (a, b) => +((hari(a, b) / hariTahun(+a.slice(0, 4))) * 100).toFixed(2);
  const labelTanggal = (a, b) => { const f = iso => `${+iso.slice(8, 10)} ${BLN[+iso.slice(5, 7) - 1]}`; return a === b ? f(a) : `${f(a)} – ${f(b)}`; };

  /* -> {ok, err, a, b, cat[]} */
  function validasi(d1, d2, meta) {
    const A = urai(d1), B = urai(d2);
    if (!A || !B) return { ok: false, err: `Tanggal ${!A ? "awal" : "akhir"} belum diisi atau tidak valid.` };
    if (B.iso < A.iso) return { ok: false, err: `Tanggal akhir (${tglID(B.iso)}) sebelum tanggal awal (${tglID(A.iso)}).` };
    if (A.y !== meta.tahun || B.y !== meta.tahun) return { ok: false, err: `Tanggal harus di tahun anggaran ${meta.tahun}.` };
    const cat = [], x = meta.tgl_awal, y = meta.tgl_akhir;
    if (B.iso < x || A.iso > y) cat.push(`Seluruh periode di luar data BKU (${tglID(x)} s.d. ${tglID(y)}): tidak ada transaksi.`);
    else { if (A.iso < x) cat.push(`Transaksi BKU pertama ${tglID(x)}; sebelum itu tidak ada transaksi.`);
           if (B.iso > y) cat.push(`Data BKU baru sampai ${tglID(y)}; sesudah itu belum ada transaksi.`); }
    return { ok: true, a: A.iso, b: B.iso, cat };
  }

  /* v1.8.0 — cermin core/parser.belanja: sumbangan baris ke realisasi; Contra Pos mengurangi. */
  function belanja(t) {
    switch (t.jenis) {
      case "LS": return ["ls", t.keluar]; case "GU": return ["gu", t.keluar];
      case "CP_LS": return ["ls", -t.keluar]; case "CP_GU": return ["gu", -t.terima];
      case "TERIMA": case "SA": return ["ls", t.terima];   // pendapatan: satu ukuran (cermin parser.belanja)
    }
    return null;
  }
  /* rekening dipotong ke a..b; lsY/guY = 1 Januari..b. tx: objek {kode,jenis,tanggal,bulan,keluar} */
  function rekTanggal(rekening, tx, a, b) {
    const awal = b.slice(0, 4) + "-01-01", map = new Map();
    const out = rekening.map(r => { const x = { ...r, ls: Array(12).fill(0), gu: Array(12).fill(0), lsY: Array(12).fill(0), guY: Array(12).fill(0), n: 0, nls: 0, ngu: 0 }; map.set(r.kode, x); return x; });
    for (const t of tx) {
      const bl = belanja(t); if (!bl) continue;
      const r = map.get(t.kode); if (!r) continue;
      const i = t.bulan - 1;
      if (t.tanggal >= awal && t.tanggal <= b) r[bl[0] + "Y"][i] += bl[1];
      if (t.tanggal >= a && t.tanggal <= b) { r[bl[0]][i] += bl[1]; r.n++; bl[0] === "ls" ? r.nls++ : r.ngu++; }
    }
    for (const r of out) { r.realisasi = r.ls.reduce((s, v) => s + v, 0) + r.gu.reduce((s, v) => s + v, 0); r.sisa = r.pagu - r.realisasi; }
    return out;
  }
  function bulananTanggal(tx, a, b) {
    const bul = BLN.map((nama, i) => ({ bulan: i + 1, nama, ls: 0, gu: 0, sp2d_gu: 0, sp2d_up: 0, pajak_pungut: 0, pajak_setor: 0, pajak_ls: 0, setor: 0, n: 0, saldo_akhir: null }));
    for (const t of tx) {
      if (t.tanggal < a || t.tanggal > b) continue;
      const x = bul[t.bulan - 1]; x.n++; x.saldo_akhir = t.saldo;
      const bl = belanja(t); if (bl) x[bl[0]] += bl[1];
      switch (t.jenis) {
        case "SP2D_GU": x.sp2d_gu += t.terima; break; case "SP2D_UP": x.sp2d_up += t.terima; break;
        case "PAJAK_PUNGUT": x.pajak_pungut += t.terima; break; case "PAJAK_SETOR": x.pajak_setor += t.keluar; break;
        case "PAJAK_LS": x.pajak_ls += t.terima; break; case "SETOR": x.setor += t.keluar; break;
      }
    }
    return bul;
  }

  const api = { NAMA_TINGKAT, CONTOH, kodeTingkat, tingkatKode, diBawah, urutKode, agregasi, urai, validasi, hari, hariTahun,
                acuanTanggal, labelTanggal, rekTanggal, bulananTanggal, belanja };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Tingkat = api;
})(typeof window !== "undefined" ? window : globalThis);
