/* Monev P3A web v2.32.0 — Saldo Kas Harian: saringan dan grafik saldo per tanggal (angka dihitung Python, saldokas.py). */
"use strict";
window.SALDOKAS = (function(){
  const BLN = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  const tg = s => `${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}`;
  const uang = s => (s < 0 ? "−" : "") + "Rp " + Math.abs(Math.round(s/100)).toLocaleString("id-ID");
  const ringkas = s => { const v = Math.abs(s)/100; return (s < 0 ? "−" : "") + (v >= 1e9 ? (v/1e9).toFixed(1).replace(".",",") + " M" : Math.round(v/1e6).toLocaleString("id-ID") + " jt"); };
  const klik = (k, d) => `data-rinci="${esc(JSON.stringify({apa:"sk", k, d}))}" tabindex="0" role="button"`;
  function saring(b){
    return `<form class="card mjform mjas" id="skSaring"><label>Bulan <select name="bulan">${b.pilihan.map(([v,n])=>`<option value="${v}" ${b.bulan===v?"selected":""}>${esc(n)}</option>`).join("")}</select></label>
      <label>Baris tabel <select name="hari"><option value="tx" ${b.hari==="tx"?"selected":""}>Hari yang ada transaksi</option><option value="semua" ${b.hari==="semua"?"selected":""}>Semua tanggal</option></select></label></form>`;
  }
  function grafik(b){
    const xs = b.x, n = xs.length, W = 900, H = 300, L = 8, R = 8, T = 26, B = 22, dasar = H - B;
    const mx = Math.max(1, ...xs.map(x=>x[1])), mn = Math.min(0, ...xs.map(x=>x[1])), r = mx - mn || 1;
    const lb = (W-L-R)/n, x = i => L + (i+.5)*lb, y = v => T + (1 - (v-mn)/r) * (dasar-T);
    const gerak = Math.max(1, ...xs.map(x=>Math.max(x[2], x[3])));
    const batang = xs.map((d,i)=>`${d[2] ? `<rect class="sk-masuk" x="${(x(i)-lb*.5).toFixed(1)}" y="${(dasar - d[2]/gerak*60).toFixed(1)}" width="${Math.max(.8,lb*.5).toFixed(1)}" height="${(d[2]/gerak*60).toFixed(1)}"/>` : ""}${d[3] > 0 ? `<rect class="sk-keluar" x="${x(i).toFixed(1)}" y="${(dasar - d[3]/gerak*60).toFixed(1)}" width="${Math.max(.8,lb*.5).toFixed(1)}" height="${(d[3]/gerak*60).toFixed(1)}"/>` : ""}`).join("");
    const garis = xs.map((d,i)=>`${i?"L":"M"}${x(i).toFixed(1)} ${y(d[1]).toFixed(1)}`).join("");
    const blnx = [], pita = [];
    xs.forEach((d,i)=>{ const m = +d[0].slice(5,7); if (d[0].slice(8) === "01") blnx.push(`<line x1="${(x(i)-lb/2).toFixed(1)}" x2="${(x(i)-lb/2).toFixed(1)}" y1="${T}" y2="${dasar}" class="sk-kisi"/><text x="${(x(i)+2).toFixed(1)}" y="${H-6}">${BLN[m-1]}</text>`); if (m === b.bulan) pita.push(i); });
    const sorot = pita.length ? `<rect class="sk-pita" x="${(x(pita[0])-lb/2).toFixed(1)}" y="${T}" width="${(pita.length*lb).toFixed(1)}" height="${dasar-T}"/>` : "";
    const titik = (i, kelas, k, teks) => `<g class="sk-titik ${kelas}" ${klik(k, xs[i][0])}><circle class="sk-denyut" cx="${x(i).toFixed(1)}" cy="${y(xs[i][1]).toFixed(1)}" r="5"/><circle cx="${x(i).toFixed(1)}" cy="${y(xs[i][1]).toFixed(1)}" r="5"/><text x="${x(i).toFixed(1)}" y="${(y(xs[i][1]) + (kelas === "lo" ? 17 : -10)).toFixed(1)}" text-anchor="${i > n*.85 ? "end" : i < n*.15 ? "start" : "middle"}">${teks} ${ringkas(xs[i][1])}</text></g>`;
    const sentuh = xs.map((d,i)=>`<rect class="sk-sentuh" x="${(x(i)-lb/2).toFixed(1)}" y="${T}" width="${lb.toFixed(2)}" height="${dasar-T}" data-rinci="${esc(JSON.stringify({apa:"sk", k:"akhir", d:d[0]}))}"><title>${tg(d[0])}: saldo ${uang(d[1])}\nmasuk ${uang(d[2])}\nkeluar ${uang(d[3])}${d[4]?"":"\n(belum lengkap)"}</title></rect>`).join("");
    return `<div class="card sk-kartu"><h3>Perjalanan saldo kas harian</h3><div class="sk-ket"><span><i class="s"></i>saldo akhir hari</span><span><i class="m"></i>kas masuk</span><span><i class="k"></i>kas keluar</span><span class="muted">Ketuk grafik pada tanggal mana pun untuk penjelasan.</span></div>
      <div class="sk-geser"><svg class="sk-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik saldo kas harian">${sorot}${blnx.join("")}${batang}
      <path class="sk-luas" d="${garis}L${x(n-1).toFixed(1)} ${y(mn).toFixed(1)}L${x(0).toFixed(1)} ${y(mn).toFixed(1)}Z"/><path class="sk-garis" d="${garis}" pathLength="100"/>
      ${sentuh}${titik(b.hi,"hi","tinggi","▲ Tertinggi")}${titik(b.lo,"lo","rendah","▼ Terendah")}${titik(n-1,"kini","akhir","● Kini")}</svg></div></div>`;
  }
  return { saring, grafik };
})();
