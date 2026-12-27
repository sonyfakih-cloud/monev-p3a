/* v2.31.0: gaya grafik "bayangan" — warna lembut, bayangan tipis, angka tebal, penanda persen naik/turun.
   Warna seri dan bayangan diatur di bayangan.css; di sini hanya alat bantu yang dipakai fungsi grafik. */
"use strict";
window.GY = (function(){
  // filter SVG dipakai bersama semua grafik (filter:url(#by) bidang, url(#bg) garis)
  const defs = `<svg id="gy-defs" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>
    <filter id="by" x="-30%" y="-30%" width="175%" height="175%"><feDropShadow dx="2" dy="1.5" stdDeviation="1.8" flood-color="#000" flood-opacity=".34"/></filter>
    <filter id="bg" filterUnits="userSpaceOnUse" x="-20" y="-20" width="1400" height="800"><feDropShadow dx="2" dy="2.5" stdDeviation="2" flood-color="#000" flood-opacity=".26"/></filter>
  </defs></svg>`;
  const pasang = () => { if (!document.getElementById("gy-defs")) document.body.insertAdjacentHTML("beforeend", defs); };
  if (document.body) pasang(); else document.addEventListener("DOMContentLoaded", pasang);
  const koma = (v, d) => v.toFixed(d).replace(".", ",");
  // nilai uang dalam sen; satu satuan untuk satu grafik supaya label pendek dan sebanding
  const satuan = mx => mx >= 1e11 ? { bagi: 1e11, d: 1, nama: "Rp miliar" } : { bagi: 1e8, d: 0, nama: "Rp juta" };
  const angka = (v, s) => { const x = v / s.bagi; return koma(x, s.d || (Math.abs(x) < 10 ? 1 : 0)); };
  const satuanTeks = (x, y, s) => `<text x="${x}" y="${y}" font-size="10" text-anchor="end" fill="#66758a">${s.nama}</text>`;
  const nilai = (x, y, t, ukuran, pudar) => `<text class="gy-angka" x="${x}" y="${y}" font-size="${ukuran || 10}" text-anchor="middle"${pudar < 1 ? ` opacity="${pudar}"` : ""}>${t}</text>`;
  // segitiga + kotak persen: hijau naik, kuning turun. y = tepi atas, tinggi 30.
  function lencana(cx, y, frac){
    if (frac === null || frac === undefined || !isFinite(frac)) return "";
    const naik = frac >= 0, p = frac * 100, t = Math.abs(p) > 999 ? (naik ? ">999%" : "<-999%") : koma(p, Math.abs(p) >= 100 ? 0 : 1) + "%";
    const L = Math.max(34, t.length * 6 + 6), w = naik ? "#22f52c" : "#fdfb4a";
    const d = naik ? `M${cx-9},${y+14} L${cx},${y} L${cx+9},${y+14}Z M${cx-L/2},${y+14}h${L}v14h${-L}z`
                   : `M${cx-L/2},${y}h${L}v14h${-L}z M${cx-9},${y+14} L${cx},${y+28} L${cx+9},${y+14}Z`;
    return `<g class="gy-lencana"><path d="${d}" fill="${w}"/><text x="${cx}" y="${y + (naik ? 24.5 : 10.5)}" font-size="9.5" text-anchor="middle">${t}</text></g>`;
  }
  return { satuan, angka, satuanTeks, nilai, lencana };
})();
