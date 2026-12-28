/* Monev P3A v2.8.0 — menu manajemen. Angka dihitung core/manajemen.py sebagai daftar blok; layar ini hanya menampilkan,
   menambah isian (catatan, tagihan, kalender), slider skenario, saldo awal arus kas, dan tombol unduh. */
"use strict";
(function(){
  const MJ = { opsi:{}, blok:null, status:null, no:0 };
  window.MJ = MJ;
  const GAB = ["g_pimpinan","mj_metode","mj_pola","mj_kemandirian","mj_saldo","mj_arus","mj_skenario","mj_kalender"];
  const adalah = p => p === "g_pimpinan" || /^mj_/.test(p || "");
  const bolehUbah = () => !akunTamu();
  const rpS = s => { const v = Math.round(s/100)*100; return (v < 0 ? "-" : "") + rp(Math.abs(v)); };

  /* ---- tabel & blok -> HTML */
  const sel = c => Array.isArray(c) ? {t:c[0], n:c[1]} : {t:c, n:1};
  function tabel(b, i){
    const rinci = (mx, ri, j) => { const k = mx && mx[ri] && mx[ri][j]; return k ? ` data-rinci="${esc(JSON.stringify(k))}" tabindex="0" role="button" title="Klik untuk penjelasan"` : ""; };
    const td = (tag, r, ri, isi, kaki) => "<tr" + (isi && b.tuju ? ` class="klik" data-tuju="${esc(b.tuju[ri])}"` : "") + (isi && b.metode ? ` class="klik" tabindex="0" data-metode="${esc(b.metode[ri])}"` : "") + ">" + r.map((c,j)=>{
      const x = sel(c); let v = esc(x.t);
      if (isi && b.bar === j){ const p = parseFloat(String(x.t).replace(/\./g,"").replace(",", ".")); if (!isNaN(p)) v += `<div class="mjbar"><i style="width:${Math.max(0,Math.min(p,100))}%"></i></div>`; }
      if (isi && b.tanda === j) v = `<span class="pill ${/Lewat|Segera|akan|Proyeksi/.test(x.t) ? "p-fail" : /Hampir|Pantau/.test(x.t) ? "p-warn" : "p-ok"}">${v}</span>`;
      const k = tag === "th" ? "" : rinci(kaki ? b.klik_kaki : b.klik, ri, j);
      return `<${tag} class="${b.kanan[j]?"n":""}${tag==="th"?" nosort":""}${k?" mjklik":""}"${x.n>1?` colspan="${x.n}"`:""}${k}>${v}</${tag}>`;
    }).join("") + (b.edit && bolehUbah() ? (isi ? `<td class="mjaksi"><button class="btn sm ghost" data-edit="${esc(b.edit)}" data-id="${b.ids[ri]}">Ubah</button></td>` : `<${tag}></${tag}>`) : "") + "</tr>";
    return `<div class="tw mjtw"${b.arus?' id="mjArusTabel"':""}><table><thead>${b.kepala.map((r,k)=>td("th",r,k)).join("")}</thead><tbody>${b.isi.map((r,k)=>td("td",r,k,true)).join("")}</tbody>${b.kaki.length?`<tfoot>${b.kaki.map((r,k)=>td("td",r,k,false,true)).join("")}</tfoot>`:""}</table></div>`;
  }
  function html(blok){
    let h = "", buka = false, tabBuka = false;
    const tutup = () => { if (buka){ h += "</div>"; buka = false; } };
    blok.forEach((b,i)=>{
      if (b.t === "dw_tab"){ tutup(); const aktif = S.gab ? (MJ.tab || "proyeksi") : "proyeksi";
        if (tabBuka) h += "</div>"; else if (S.gab) h += `<div class="dwtab" role="tablist">${blok.filter(x=>x.t==="dw_tab").map(x=>`<button type="button" role="tab" data-dwtab="${x.id}" class="${x.id===aktif?"on":""}">${esc(x.nama)}</button>`).join("")}</div>`;
        h += `<div class="dwisi" data-isi="${b.id}" ${b.id===aktif?"":"hidden"}>`; tabBuka = true; return; }
      if (b.t === "dw_jalur"){ tutup(); h += jalurHtml(b); return; }
      if (b.t === "dw_batang"){ tutup(); h += batangHtml(b); return; }
      if (b.t === "h" && b.lv <= 2){ tutup(); h += `<h2>${esc(b.s)}</h2>`; return; }
      if (b.t === "h"){ tutup(); h += `<div class="card mjkartu"><h3>${esc(b.s)}</h3>`; buka = true; return; }
      if (b.t === "p") h += b.g ? `<div class="alert ${b.g==="fail"?"fail":"warn"} mjp">${esc(b.s)}</div>` : `<p class="mjp">${esc(b.s)}</p>`;
      else if (b.t === "kpi") h += `<div class="kpi5">${b.x.map((x,j)=>`<div class="card kpi${b.klik&&b.klik[j]?` mjklik" data-rinci="${esc(JSON.stringify(b.klik[j]))}" tabindex="0" role="button`:""}"><div class="l">${esc(x[0])}</div><div class="v">${esc(x[1])}</div><div class="s">${esc(x[2])}</div></div>`).join("")}</div>`;
      else if (b.t === "tabel"){ if (!b.cetak) h += tabel(b, i); }
      else if (b.t === "lampu") h += `<div class="mjlampu">${b.x.map((x,j)=>`<div class="card mjl ${x[1]}${b.klik&&b.klik[j]?` mjklik" data-rinci="${esc(JSON.stringify(b.klik[j]))}" tabindex="0" role="button`:""}"><i></i><div><b>${esc(x[0])}</b><small>${esc(x[2])}</small></div></div>`).join("")}</div>`;
      else if (b.t === "arus") h += `<div class="card mjform"><label>Saldo pembuka kas (Rp) <input id="mjSaldo" type="number" step="1000000" value="${Math.round((MJ.opsi.saldo ?? b.saldo/100))}"></label><span class="muted">0 = tampilkan perubahan kumulatif saja. Perubahan di sini hanya untuk layar ini; untuk disimpan dan dipakai semua menu, isi di Proyeksi Akhir Tahun.</span></div>`;
      else if (b.t === "skenario") h += skenarioHtml(b.dasar);
      else if (b.t === "sejak") h += `<div class="card mjform"><label>Tanggal transaksi setelah <input id="mjSejak" type="date" value="${esc(b.sejak)}"></label>
        ${b.potret.length > 1 ? `<label>Terbitan lama <select id="mjA">${opsiPotret(b, b.a ?? b.potret[b.potret.length-2].id)}</select></label><label>Terbitan baru <select id="mjB">${opsiPotret(b, b.b ?? b.potret[b.potret.length-1].id)}</select></label>` : ""}</div>`;
      else if (b.t === "saring"){ tutup(); h += saringHtml(b); }
      else if (b.t === "metode_saring"){ tutup(); h += metodeHtml(b); }
      else if (b.t === "grafik") h += grafikHtml(b);
      else if (b.t === "metode_info") MJ.info = b.info;
      else if (b.t === "pola_saring"){ tutup(); h += polaHtml(b); }
      else if (b.t === "arus_saring"){ tutup(); h += arusSaringHtml(b); }
      else if (b.t === "grafik_tahun") h += grafikTahun(b);
      else if (b.t === "dw_kelompok"){ tutup(); h += kelompokHtml(b); }
      else if (b.t === "sk_saring"){ tutup(); h += window.SALDOKAS.saring(b); }
      else if (b.t === "sk_grafik"){ tutup(); h += window.SALDOKAS.grafik(b); }
      else if (b.t === "koreksi_hutang" && bolehUbah()) h += `<form class="card mjform mjas" id="mjKh">
        <label>Rekening <select name="kode">${b.rek.map(([k,n])=>`<option value="${esc(k)}">${esc(n)}</option>`).join("")}</select></label>
        <label>Hutang yang Anda ketahui (Rp) <input name="nilai" inputmode="numeric" autocomplete="off" placeholder="1.500.000.000"></label>
        <button class="btn sm" type="submit">Pakai angka ini</button>
        ${b.ids.length ? `<div class="mjbalik"><span>Kembali ke taksiran:</span> ${b.ids.map(([i,n])=>`<button type="button" class="btn sm ghost" data-balik="${i}">✕ ${esc(n)}</button>`).join(" ")}</div>` : ""}</form>`;
      else if (b.t === "asumsi" && bolehUbah()) h += asumsiHtml(b);
    });
    tutup();
    return h + (tabBuka ? "</div>" : "");
  }
  /* ---- v2.40.0: klasifikasi (seragam/resmi) dan pemilih rekening tiap kelompok biaya */
  const KB = { data:null, draf:null, tampil:null, grup:"bhp", cari:"", buka:false, pakai:false };
  const kbBeda = () => KB.data.rek.some(r => KB.draf[r[0]] !== r[2]) || KB.tampil.join() !== KB.data.tampil.join();
  function kelompokHtml(b){
    KB.data = b; KB.draf = Object.fromEntries(b.rek.map(r => [r[0], r[2]])); KB.tampil = b.tampil.slice(); KB.cari = "";
    const n = b.rek.filter(r => r[2] !== r[3]).length;
    return `<div class="card kb"><div class="kbatas">
      <div class="kbmode" role="group" aria-label="Cara mengelompokkan">${[["seragam","Klasifikasi seragam " + b.th],["resmi","Resmi tiap tahun"]].map(([k,t]) => `<button type="button" data-kbmode="${k}" class="${b.mode===k?"on":""}" aria-pressed="${b.mode===k}">${t}</button>`).join("")}</div>
      ${n ? `<span class="pill p-warn">${n} rekening dipindah</span>` : ""}
      ${bolehUbah() ? `<button type="button" class="btn sm ghost" id="kbAtur" aria-expanded="${KB.buka}">⚙ Atur rekening tiap kelompok</button>` : ""}</div>
      <div id="kbPanel" ${KB.buka && bolehUbah() ? "" : "hidden"}></div></div>`;
  }
  function kbNama(k){ return KB.data.grup.find(g => g.k === k).nama; }
  function kbPanel(){
    const g = KB.data.grup.find(x => x.k === KB.grup), jml = k => KB.data.rek.filter(r => KB.draf[r[0]] === k).length;
    return `<div class="kbgrup">${KB.data.grup.map(x => `<button type="button" data-kbgrup="${x.k}" class="${x.k===KB.grup?"on":""}">${x.ikon} ${esc(x.nama)} <small>${jml(x.k)}</small></button>`).join("")}</div>
      <p class="muted kbket">Centang = masuk <b>${esc(g.nama)}</b>. Satu rekening hanya ada di satu kelompok, jadi tidak terhitung dua kali. Pilihan berlaku juga untuk tahun-tahun lalu lewat konversi kode. Centang yang dilepas kembali ke kelompok bawaannya, atau ke "lainnya" bila ini kelompok bawaannya.</p>
      ${g.tetap ? "" : `<label class="kbtampil"><input type="checkbox" id="kbTampil" ${KB.tampil.includes(g.k)?"checked":""}> Tampilkan ${esc(g.nama)} sebagai baris sendiri di Ringkasan Pimpinan</label>`}
      <input type="search" id="kbCari" class="kbcari" placeholder="Cari nama atau kode rekening, mis. kimia" aria-label="Cari rekening" value="${esc(KB.cari)}">
      <div class="kbdaftar" id="kbDaftar">${kbDaftar()}</div>
      <div class="kbaksi"><button type="button" class="btn sm" id="kbSimpan" ${kbBeda()?"":"disabled"}>Simpan</button>
        <button type="button" class="btn sm ghost" id="kbAwal">Kembalikan bawaan</button>
        <span class="muted" id="kbStatus">${kbBeda() ? "Ada perubahan yang belum disimpan." : "Pejabat melihat perubahan sesudah Anda menekan Terbitkan ke pejabat."}</span></div>`;
  }
  function kbDaftar(){
    const q = KB.cari.trim().toLowerCase(), cocok = KB.data.rek.filter(r => !q || (r[0] + " " + r[1]).toLowerCase().includes(q));
    cocok.sort((a,b) => (KB.draf[b[0]] === KB.grup) - (KB.draf[a[0]] === KB.grup));
    if (!cocok.length) return `<p class="muted">Tidak ada rekening yang cocok.</p>`;
    return cocok.map(r => { const k = KB.draf[r[0]], di = k === KB.grup;
      return `<label class="kbrek"><input type="checkbox" data-kbrek="${esc(r[0])}" ${di?"checked":""} ${di && KB.grup === "luar" && r[3] === "luar" ? "disabled" : ""}>
        <span><b>${esc(r[1])}</b><small>${esc(r[0])}${di ? "" : ` · sekarang di ${esc(kbNama(k))}`}${k !== r[3] ? ` · <em>dipindah dari ${esc(kbNama(r[3]))}</em>` : ""}</small></span>
        <span class="kbrp"><b>${esc(r[4])}</b><small>${KB.data.prev ? `${KB.data.prev}: ${esc(r[5])}` : ""}</small></span></label>`; }).join("");
  }
  function kelompokPasang(el, p){
    const kartu = el.querySelector(".kb"); if (!kartu) return;
    const panel = kartu.querySelector("#kbPanel");
    const gambar = () => { const d = panel.querySelector("#kbDaftar"), y = d ? d.scrollTop : 0; panel.innerHTML = kbPanel(); panel.querySelector("#kbDaftar").scrollTop = y; };
    const simpan = async (pindah, tampil, pesan) => {
      loading(true, "Menyimpan kelompok dan menghitung ulang…");
      try{
        const r = await api("mj_ubah", "kelompok_biaya", { pindah, tampil });
        if (!r || !r.ok) return alertBox("Belum disimpan", r && r.error || "Tidak diketahui");
        toast(pesan, 6000); await render(p);
      } finally{ loading(false); }
    };
    if (!panel.hidden) gambar();
    kartu.onclick = e => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.kbmode){ if (t.dataset.kbmode !== KB.data.mode){ MJ.opsi.biaya = t.dataset.kbmode; render(p); } }
      else if (t.id === "kbAtur"){ KB.buka = panel.hidden; panel.hidden = !panel.hidden; t.setAttribute("aria-expanded", KB.buka); if (KB.buka) gambar(); }
      else if (t.dataset.kbgrup){ KB.grup = t.dataset.kbgrup; KB.cari = ""; panel.innerHTML = kbPanel(); }
      else if (t.id === "kbSimpan") simpan(Object.fromEntries(KB.data.rek.filter(r => KB.draf[r[0]] !== r[3]).map(r => [r[0], KB.draf[r[0]]])), KB.tampil, "Kelompok disimpan.");
      else if (t.id === "kbAwal") simpan({}, [], "Kelompok bawaan dipakai lagi.");
    };
    kartu.onchange = e => {
      const i = e.target;
      if (i.id === "kbTampil"){ KB.tampil = KB.data.grup.map(g => g.k).filter(k => k === KB.grup ? i.checked : KB.tampil.includes(k)); gambar(); }
      else if (i.dataset.kbrek){
        const kode = i.dataset.kbrek, def = KB.data.rek.find(r => r[0] === kode)[3];
        KB.draf[kode] = i.checked ? KB.grup : def !== KB.grup ? def : (kode.startsWith("5.1.02") && KB.grup !== "baranglain") ? "baranglain" : "luar";
        gambar();
      }
    };
    kartu.oninput = e => { if (e.target.id === "kbCari"){ KB.cari = e.target.value; panel.querySelector("#kbDaftar").innerHTML = kbDaftar(); } };
  }
  /* ---- v2.28.0: grafik saldo kas tiga skenario dan batang struktur biaya */
  const WARNA_SKN = {dasar:"#5f8fa6", pesimis:"#c9746a", optimis:"#7da077"};
  function jalurHtml(b){
    const W = 900, H = 260, t0 = Date.parse(b.tahun + "-01-01"), t1 = Date.parse(b.tahun + "-12-31");
    const semua = b.nyata.concat(...Object.values(b.seri)), mn = Math.min(0, ...semua.map(p=>p[1])), mx = Math.max(1, ...semua.map(p=>p[1]));
    const x = d => 10 + (Date.parse(d) - t0)/(t1 - t0)*(W-20), y = v => 14 + (1 - (v-mn)/(mx-mn))*(H-40);
    const garis = (pts, c, putus) => `<polyline fill="none" stroke="${c}" ${putus?'stroke-dasharray="7 5"':""} points="${pts.map(p=>x(p[0]).toFixed(1)+","+y(p[1]).toFixed(1)).join(" ")}"/>`;
    const titik = (p, c, kunci, judul) => `<g class="klik" tabindex="0" role="button" data-rinci="${esc(JSON.stringify(kunci))}"><circle cx="${x(p[0]).toFixed(1)}" cy="${y(p[1]).toFixed(1)}" r="5.5" fill="${c}" stroke="#fff" stroke-width="2"/><circle cx="${x(p[0]).toFixed(1)}" cy="${y(p[1]).toFixed(1)}" r="14" fill="transparent"/><title>${esc(judul)}: ${rpS(p[1])}</title></g>`;
    const ujung = b.nyata[b.nyata.length-1], rendah = b.nyata.reduce((m,p)=>p[1] < m[1] ? p : m, b.nyata[0]);
    const bln = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"].map((n,i)=>`<text x="${x(b.tahun+"-"+String(i+1).padStart(2,"0")+"-15").toFixed(1)}" y="${H-6}" font-size="12" fill="currentColor" text-anchor="middle">${n}</text>`).join("");
    return `<div class="card dwjalur"><div class="dwket"><span><i style="background:#64748b"></i>Nyata (BKU)</span>${Object.entries(WARNA_SKN).map(([k,c])=>`<span><i style="background:${c}"></i>${k[0].toUpperCase()+k.slice(1)}</span>`).join("")}<span class="muted">Klik titik untuk penjelasan</span></div>
      <svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Saldo kas harian dan tiga skenario"><line x1="10" x2="${W-10}" y1="${y(0)}" y2="${y(0)}" stroke="#94a3b8" stroke-dasharray="3 4"/>
      ${garis(b.nyata,"#64748b")}${Object.entries(b.seri).map(([k,p])=>p.length?garis([ujung].concat(p), WARNA_SKN[k], true):"").join("")}
      ${titik(rendah,"#7c3aed",b.klik.rendah_nyata,"Terendah yang sudah terjadi")}${Object.entries(b.seri).map(([k,p])=>p.length?titik(p[p.length-1], WARNA_SKN[k], b.klik[k], "Kas 31 Desember "+k):"").join("")}${bln}</svg></div>`;
  }
  function batangHtml(b){
    const mx = Math.max(1, ...b.baris.flatMap(r=>r[1].map(v=>v[0]))), warna = ["#cfd3d6","#93b6c6","#ecdedb"].slice(-b.tahun.length);
    return `<div class="card dwbatang"><h3>${esc(b.judul)}</h3>${b.baris.map(([nm,xs])=>`<div class="brs"><div class="nm">${esc(nm)}</div>${xs.map((v,i)=>`<button type="button" data-rinci="${esc(JSON.stringify(v[2]))}"><span>${b.tahun[i]}</span><span class="r"><i style="--w:${(v[0]/mx*100).toFixed(1)}%;background:${warna[i]}"></i></span><b>${esc(v[1])}</b></button>`).join("")}</div>`).join("")}</div>`;
  }
  /* ---- masukan manual sisa tahun (satu set untuk semua menu) */
  function asumsiHtml(b){
    MJ.asumsi = b;
    const ws = Object.keys(b.pilihan);
    return `<form class="card mjform mjas" id="mjAs">
      <label>Bidang <select name="ws">${ws.map(w=>`<option value="${w}" ${w===(MJ.asWs||ws[0])?"selected":""}>${w==="pendapatan"?"Pendapatan":"Belanja"}</option>`).join("")}</select></label>
      <label>Untuk <select name="kode"></select></label>
      <label>Cara isi <select name="cara"><option value="tambahan">Tambahan sampai 31 Des</option><option value="akhir">Angka akhir tahun</option></select></label>
      <label>Nilai (Rp) <input name="nilai" inputmode="numeric" autocomplete="off" placeholder="7.000.000.000"></label>
      <label>Keterangan <input name="catatan" maxlength="200" placeholder="jangan isi nama pasien"></label>
      <button class="btn sm" type="submit">Pakai angka ini</button>
      <div class="mjlihat muted" id="mjAsLihat"></div>
      <label>Saldo awal ${b.tahun}: SiLPA ${b.tahun-1} (Rp) <input id="mjAsSilpa" inputmode="numeric" autocomplete="off" value="${b.silpa ? rp(b.silpa/100*100).replace("Rp ","") : ""}"></label><button class="btn sm ghost" type="button" data-simpan="silpa">Simpan saldo awal</button>
      <label>Saldo rekening kas pada tanggal data (Rp) <input id="mjAsSaldo" inputmode="numeric" autocomplete="off"></label><button class="btn sm ghost" type="button" data-simpan="saldo">Simpan saldo</button>
      <label>Hutang belum dibayar (Rp) <input id="mjAsHutang" inputmode="numeric" autocomplete="off"></label><button class="btn sm ghost" type="button" data-simpan="hutang">Simpan hutang</button>
      ${b.ids.length ? `<div class="mjbalik"><span>Kembali ke otomatis:</span> ${b.ids.map(([i,n])=>`<button type="button" class="btn sm ghost" data-balik="${i}">✕ ${esc(n)}</button>`).join(" ")} <button type="button" class="btn sm" data-balik="semua">Semua ke otomatis</button></div>` : ""}
    </form>`;
  }
  const angka = v => Number(String(v).replace(/Rp|\.|\s/g,"").replace(",", ".")) || 0;
  async function kirimAsumsi(data){
    const r = await api("mj_ubah", "asumsi", data);
    if (!r || !r.ok){ toast(r ? r.error : "Gagal menyimpan", 7000); return; }
    delete MJ.opsi.saldo; SK.saldo = null; toast("Tersimpan. Angka semua menu dihitung ulang."); render(S.page); segarStatus();
  }
  function asumsiPasang(el){
    const f = el.querySelector("#mjAs"); if (!f) return;
    const b = MJ.asumsi, E = f.elements;
    const lihat = ()=>{
      const x = b.pilihan[E.ws.value], r = x.baris.find(r=>r[0]===E.kode.value), n = angka(E.nilai.value)*100, akhir = E.cara.value === "akhir";
      $("#mjAsLihat").textContent = `Realisasi s.d. ${x.tgl}: ${rpS(r[2])}.` + (E.nilai.value ? (akhir ? ` Tambahan yang diperlukan: ${rpS(n - r[2])}.` : ` Akhir tahun menjadi: ${rpS(r[2] + n)}.`) : "");
    };
    const isiKode = ()=>{ E.kode.innerHTML = b.pilihan[E.ws.value].baris.map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join(""); lihat(); };
    E.ws.onchange = ()=>{ MJ.asWs = E.ws.value; isiKode(); };
    E.kode.onchange = E.cara.onchange = E.nilai.oninput = lihat;
    isiKode();
    f.onsubmit = e=>{ e.preventDefault(); kirimAsumsi({jenis:"proyeksi", ws:E.ws.value, kode:E.kode.value, cara:E.cara.value, nilai:E.nilai.value, catatan:E.catatan.value}); };
    f.querySelectorAll("[data-simpan]").forEach(t=>t.onclick = ()=>kirimAsumsi({jenis:t.dataset.simpan, nilai:$({saldo:"#mjAsSaldo",silpa:"#mjAsSilpa",hutang:"#mjAsHutang"}[t.dataset.simpan]).value}));
    f.querySelectorAll("[data-balik]").forEach(t=>t.onclick = ()=>kirimAsumsi(t.dataset.balik === "semua" ? {reset:true} : {hapus:+t.dataset.balik}));
  }
  /* ---- saringan Hutang & Umur (dihitung Python, jadi unduhan sama dengan layar) */
  const SARING = [["bln1","Beli dari bulan"],["bln2","Sampai bulan"],["kelompok","Kelompok"],["rek","Rekening"],["umur","Umur"],["pemasok","Pemasok"],
    ["ppkom","PPKOM"],["pptk","PPTK"],["tempo","Jatuh tempo"],["andal","Keandalan"],["nmin","Nilai minimal (Rp)"],["nmax","Nilai maksimal (Rp)"]];
  function saringHtml(b){
    MJ.rek = b.pilihan.rek;
    return `<form class="card mjform mjas" id="mjSaring">${SARING.map(([k,l])=>`<label>${l} ` + (b.pilihan[k]
      ? `<select name="${k}"><option value="">Semua</option>${b.pilihan[k].map(([v,n])=>`<option value="${esc(v)}" ${b.nilai[k]===v?"selected":""}>${esc(n)}</option>`).join("")}</select>`
      : `<input name="${k}" inputmode="numeric" autocomplete="off" value="${esc(b.nilai[k])}">`) + `</label>`).join("")}
      <button type="button" class="btn sm ghost" id="mjSaringReset">Reset saringan</button></form>`;
  }
  function saringPasang(el, p){
    const f = el.querySelector("#mjSaring"); if (!f) return;
    f.onsubmit = e => e.preventDefault();
    f.onchange = () => { MJ.opsi.umur = Object.fromEntries(new FormData(f)); render(p); };
    f.onkeydown = e => { if (e.key === "Enter" && e.target.tagName === "INPUT"){ e.preventDefault(); e.target.blur(); } };
    el.querySelector("#mjSaringReset").onclick = () => { delete MJ.opsi.umur; render(p); };
  }
  /* ---- Proyeksi 10 Metode: saringan (dihitung Python) dan grafik */
  function metodeHtml(b){
    const v = b.nilai;
    MJ.opsi.metode = Object.assign({}, v);
    const pilih = (nama, label, isi, nilai) => `<label>${label} <select name="${nama}">${isi.map(([k,n])=>`<option value="${esc(k)}" ${nilai===k?"selected":""}>${esc(n)}</option>`).join("")}</select></label>`;
    return `<form class="card mjform mjas" id="mjMetode">
      ${pilih("bidang","Bidang",b.bidang,v.bidang)}${pilih("rek","Rekening",b.rek,v.rek)}
      ${pilih("metode","Metode",[["","Otomatis (meleset terkecil)"]].concat(b.metode),v.metode)}
      ${pilih("h","Jumlah bulan proyeksi",Array.from({length:12},(_,i)=>[String(i+1),`${i+1} bulan`]),v.h)}
      ${pilih("semua","Daftar rekening",[["","25 terbesar"],["1","Semua"]],v.semua)}</form>`;
  }
  function metodePasang(el, p){
    const f = el.querySelector("#mjMetode"); if (!f) return;
    f.onsubmit = e => e.preventDefault();
    f.onchange = e => { const o = Object.fromEntries(new FormData(f)); if (e.target.name === "bidang") o.rek = ""; MJ.opsi.metode = o; render(p); };
  }
  function grafikHtml(b){
    const n = b.nyata.length, N = b.label.length, W = 900, H = 220, kiri = 10, atas = 10, bawah = 22;
    const maks = Math.max(1, ...b.nyata, ...b.ramal);
    const x = i => kiri + i * (W - 2*kiri) / Math.max(1, N-1), y = v => atas + (1 - v/maks) * (H - atas - bawah);
    const garis = (xs, mulai) => xs.map((v,i)=>`${x(mulai+i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const titik = (xs, mulai, warna) => xs.map((v,i)=>`<circle cx="${x(mulai+i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="${warna}"><title>${esc(b.label[mulai+i])}: ${rpS(v)}</title></circle>`).join("");
    const tanda = b.label.map((l,i)=> (N - 1 - i) % 4 === 0 ? `<text x="${x(i).toFixed(1)}" y="${H-6}" font-size="11" fill="currentColor" text-anchor="${i===0?"start":i===N-1?"end":"middle"}">${esc(l.slice(0,3)+" "+l.slice(-2))}</text>` : "").join("");
    return `<div class="card"><div class="muted" style="font-size:12px">Garis utuh: realisasi (24 bulan terakhir). Garis putus-putus: proyeksi ${esc(b.nama)}. Tertinggi ${rpS(maks)}.</div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Grafik realisasi dan proyeksi">
      <polyline fill="none" stroke="#93b6c6" stroke-width="2.5" points="${garis(b.nyata,0)}"/>
      <polyline fill="none" stroke="#ecdedb" stroke-width="2.5" stroke-dasharray="6 4" points="${garis([b.nyata[n-1]].concat(b.ramal), n-1)}"/>
      ${titik(b.nyata,0,"#93b6c6")}${titik(b.ramal,n,"#ecdedb")}${tanda}</svg></div>`;
  }
  function laciMetode(k){
    const x = MJ.info && MJ.info[k]; if (!x) return;
    const alur = x.alur.map((s,i)=>`<div class="mtkotak" style="animation-delay:${i*350}ms"><b>${i+1}</b><span>${esc(s)}</span></div>` +
      (i < x.alur.length-1 ? `<div class="mtpanah" style="animation-delay:${i*350+200}ms"><i></i></div>` : "")).join("");
    const tabelDua = rows => `<div class="tw mjtw"><table><tbody>${rows.map(([a,v])=>`<tr><td>${esc(a)}</td><td class="n"><b>${esc(v)}</b></td></tr>`).join("")}</tbody></table></div>`;
    openDrawer(`<div class="t1">${x.ikon} ${esc(x.nama)}</div><div class="muted">Peringkat ${x.peringkat} dari 10 untuk rekening ini</div>`,
      `<div class="mt"><p class="mtringkas">${esc(x.ringkas)}</p>
      <div class="mtanalogi"><div class="mtikon">${x.ikon}</div><div><b>Analoginya</b><p>${esc(x.analogi)}</p></div></div>
      <h3>Alur kerja <button class="btn sm ghost" type="button" id="mtUlang">↻ Putar ulang</button></h3><div class="mtalur">${alur}</div>
      <h3>Penjelasan rinci</h3><ul>${x.rinci.map(s=>`<li>${esc(s)}</li>`).join("")}</ul>
      <h3>Contoh hitung dengan angka rekening ini</h3>${tabelDua(x.contoh)}${x.lantai?`<p class="muted">${esc(x.lantai)}</p>`:""}
      <h3>Seberapa meleset (uji balik)</h3>${tabelDua(x.galat)}
      <div class="mtdua"><div class="ya"><b>✔ Cocok untuk</b><p>${esc(x.cocok)}</p></div><div class="tidak"><b>✖ Kelemahannya</b><p>${esc(x.lemah)}</p></div></div></div>`);
    $("#mtUlang").onclick = ()=>{ const a = document.querySelector("#dBody .mtalur"); a.innerHTML = a.innerHTML; };
  }
  /* ---- Pola Arus Kas: saringan dan grafik antar tahun */
  function polaHtml(b){
    const v = b.nilai; MJ.opsi.pola = Object.assign({}, v);
    const pilih = (nama, label, isi) => `<label>${label} <select name="${nama}">${isi.map(([k,n])=>`<option value="${esc(k)}" ${v[nama]===k?"selected":""}>${esc(n)}</option>`).join("")}</select></label>`;
    const bln = b.bulan ? pilih("dari","Dari bulan",[["","Semua bulan"], ...b.bulan]) + (v.dari ? pilih("sampai","Sampai bulan",b.bulan) : "") : "";
    return `<form class="card mjform mjas" id="mjPola">${pilih("periode","Periode",b.periode)}${pilih("bidang","Bidang",b.bidang)}${pilih("rek","Rekening",b.rek)}${b.tahun ? pilih("tahun","Tahun",b.tahun) : ""}${bln}</form>`;
  }
  /* Arus Kas 30 Hari: periode, tahun, dan bulan untuk tabel per periode (sama seperti Pola Arus Kas) */
  function arusSaringHtml(b){
    const v = b.nilai; MJ.opsi.arus = Object.assign({}, v);
    const pilih = (nama, label, isi) => `<label>${label} <select name="${nama}">${isi.map(([k,n])=>`<option value="${esc(k)}" ${v[nama]===k?"selected":""}>${esc(n)}</option>`).join("")}</select></label>`;
    return `<form class="card mjform mjas" id="mjArusPer">${pilih("periode","Tabel arus kas per periode",b.periode)}${pilih("tahun","Tahun",b.tahun)}${pilih("dari","Dari bulan",[["","Semua bulan"], ...b.bulan])}${v.dari ? pilih("sampai","Sampai bulan",b.bulan) : ""}</form>`;
  }
  function polaPasang(el, p){
    const f = el.querySelector("#mjPola");
    if (f){ f.onsubmit = e => e.preventDefault(); f.onchange = e => { const o = Object.fromEntries(new FormData(f)); if (e.target.name === "bidang") o.rek = ""; if (e.target.name === "dari") o.sampai = o.dari; MJ.opsi.pola = o; render(p); }; }
    const a = el.querySelector("#mjArusPer");
    if (a){ a.onsubmit = e => e.preventDefault(); a.onchange = e => { const o = Object.fromEntries(new FormData(a)); if (e.target.name === "dari") o.sampai = o.dari; MJ.opsi.arus = o; render(p); }; }
  }
  function grafikTahun(b){
    const N = b.label.length, W = 900, H = 240, bawah = 22, atas = 8, warna = b.warna || ["#cfd3d6","#93b6c6","#ecdedb"].slice(-b.seri.length), bulan = b.bulan || [1,2,3,4,5,6,7,8,9,10,11,12], dua = /^Pendapatan/.test(b.seri[0][0]);
    const maks = Math.max(1, ...b.seri.flatMap(s=>s[1]));
    const lebar = W / N, w = Math.max(1.5, lebar*.8 / b.seri.length);
    const batang = b.seri.map(([th, xs], j)=>xs.map((v,i)=>{ const h = Math.max(0, v)/maks*(H-atas-bawah), kira = (b.kira_seri ? b.kira_seri[j] : (dua || j === b.seri.length-1)) && b.perkiraan != null && i >= b.perkiraan;
      return `<rect x="${(i*lebar + lebar*.1 + j*w).toFixed(1)}" y="${(H-bawah-h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${warna[j]}" ${kira?'opacity=".45"':""}><title>${esc(b.label[i])} ${th}: ${rpS(v)}${kira?" (memuat perkiraan)":""}</title></rect>`; }).join("")).join("");
    const tiap = N / bulan.length, tanda = bulan.map((bl,m)=>`<text x="${((m*tiap + tiap/2)*lebar).toFixed(1)}" y="${H-6}" font-size="11" fill="currentColor" text-anchor="middle">${["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"][bl-1]}</text>`).join("");
    return `<div class="card"><div class="muted" style="font-size:12px">${b.seri.map(([th],j)=>`<span style="display:inline-block;width:10px;height:10px;background:${warna[j]};margin:0 4px 0 10px"></span>${esc(th)}`).join("")} · batang pudar memuat perkiraan · tertinggi ${rpS(maks)}</div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Grafik pola arus kas antar tahun">${batang}${tanda}</svg></div>`;
  }
  /* ---- laci penjelasan satu angka (Pola Arus Kas) */
  let noRinci = 0;
  window.mjRinci = o => laciRinci(o);      // v2.29.0: dibuka dari kotak pencarian
  async function laciRinci(o){
    const no = ++noRinci;
    openDrawer(`<div class="t1">Menghitung…</div>`, `<div class="mt"><div class="rcmuat"><i></i><i></i><i></i></div></div>`);
    const r = await api("mj_rinci", o.apa === "a30" ? Object.assign({ saldo: MJ.opsi.saldo }, o) : o);
    if (no !== noRinci || !$("#drawer").classList.contains("show")) return;
    if (!r || !r.ok){ openDrawer(`<div class="t1">Penjelasan</div>`, `<div class="alert warn">${esc(r ? r.error : "Gagal menghitung.")}</div>`); return; }
    const x = r.rinci;
    if (x.baru) return RG.tampil(x);
    const batang = (rows, judul) => { if (!rows || !rows.length) return ""; const m = Math.max(1e-9, ...rows.map(a=>Math.abs(a[1])));
      return `<h3>${esc(judul)}</h3><div class="rcbar">${rows.map((a,i)=>`<div class="rcb"><span>${esc(a[0])}</span><div><i class="${a[1]<0?"neg":""}" style="width:${(Math.abs(a[1])/m*100).toFixed(1)}%;animation-delay:${i*90}ms"></i></div><b>${esc(a[2])}${a[3]?` <small>${esc(a[3])}</small>`:""}</b></div>`).join("")}</div>`; };
    openDrawer(`<div class="t1">${x.ikon} ${esc(x.judul)}</div><div class="muted">${esc(x.sub)}</div>`,
      `<div class="mt">
      <div class="rchero ${x.lencana==="Perkiraan"?"kira":""}"><span class="rcpil">${esc(x.lencana)}</span><div class="rcangka" id="rcAngka">${x.teks ? esc(x.teks) : rpS(x.sen)}</div><div class="rcingat">💡 ${esc(x.ingat||"")}</div></div>
      <div class="mtanalogi"><div class="mtikon">${x.ikon}</div><div><b>Bayangkan begini</b><p>${esc(x.analogi)}</p></div></div>
      ${window.ADEGAN ? ADEGAN.html(x.adegan) : ""}
      <h3>Alur terbentuknya angka</h3><div class="rcalur">${x.alur.map((a,i)=>`${i?`<div class="rcpipa" style="animation-delay:${i*220-110}ms"><i></i></div>`:""}<div class="rcsimpul${i===x.alur.length-1?" akhir":""}" style="animation-delay:${i*220}ms"><span>${a[0]}</span><div><b>${esc(a[1])}</b>${a[2]?`<small>${esc(a[2])}</small>`:""}</div></div>`).join("")}</div>
      <h3>Analisis mendalam</h3>${x.analisis.map((a,i)=>`<div class="rcan" style="animation-delay:${i*120}ms"><h4>${a[0]} ${i+1}. ${esc(a[1])}</h4><ul>${a[2].map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div>`).join("")}
      <h3>Cara hitung, langkah demi langkah</h3>${steps(x.langkah.map(s=>({t:esc(s.t), d:esc(s.d), r:esc(s.r)})))}
      ${batang(x.banding, x.banding_judul || "Dibandingkan antar tahun")}
      ${batang(x.rekening, x.rekening_judul || "Disumbang oleh rekening")}
      ${x.transaksi.length ? `<h3>Transaksi penyusunnya (${x.n_tx}${x.n_tx>x.transaksi.length?`, ditampilkan ${x.transaksi.length} terbesar`:""})</h3><div class="tw rctx"><table><thead><tr><th class="nosort">Tanggal</th><th class="nosort">No bukti dan uraian</th><th class="n nosort">Nilai</th></tr></thead><tbody>${x.transaksi.map(t=>`<tr><td>${esc(t[0])}</td><td>${esc(t[2])}<br><small class="muted">${esc(t[1])} · ${esc(t[3])}</small></td><td class="n">${esc(t[4])}</td></tr>`).join("")}</tbody></table></div>` : ""}
      ${x.catatan.map(s=>`<p class="muted">${esc(s)}</p>`).join("")}</div>`);
    const el = $("#rcAngka");
    if (!x.teks && el && !matchMedia("(prefers-reduced-motion: reduce)").matches){
      const t0 = performance.now(), akhir = el.textContent;
      (function naik(now){ if (no !== noRinci || !el.isConnected) return; const q = Math.min(1, (now - t0)/700);
        el.textContent = q < 1 ? rpS(x.sen*(1 - Math.pow(1 - q, 3))) : akhir; if (q < 1) requestAnimationFrame(naik); })(t0);
    }
  }
  const opsiPotret = (b, pilih) => b.potret.map(p=>`<option value="${p.id}" ${+pilih===p.id?"selected":""}>${esc(p.waktu.replace("T"," ").slice(0,16))} · ${esc(p.sebab)}</option>`).join("");

  /* ---- skenario (dihitung di layar dari dasar yang dikirim Python) */
  const SK = { pend:0, obat:0, pegawai:0, modal:0, lain:0, bayar:0, mode:"depan", saldo:null };
  const SLIDER = [["pend","Pendapatan"],["obat","Belanja obat, BHP, kimia"],["pegawai","Belanja pegawai"],["modal","Belanja modal"],["lain","Barang dan jasa lain"]];
  function skenarioHtml(d){
    MJ.dasar = d;
    return `<div class="card mjform mjsk"><div class="seg" id="mjMode"><button data-m="depan" class="${SK.mode==="depan"?"on":""}">Tahun depan (${d.tahun+1})</button><button data-m="sisa" class="${SK.mode==="sisa"?"on":""}">Sisa tahun ${d.tahun}</button></div>
      ${SLIDER.map(([k,l])=>`<label class="mjsl"><span>${l}</span><input type="range" min="-30" max="30" step="1" value="${SK[k]}" data-k="${k}"><b id="mjv_${k}"></b></label>`).join("")}
      <label class="mjsl"><span>Tambahan pelunasan hutang</span><input type="range" min="0" max="100" step="5" value="${SK.bayar}" data-k="bayar"><b id="mjv_bayar"></b></label>
      <label class="mjsl"><span>Saldo awal kas (Rp)</span><input id="mjSkSaldo" type="number" step="1000000" value="${Math.round(SK.saldo ?? (SK.mode==="depan" && d.saldo_akhir_th!=null ? d.saldo_akhir_th : d.saldo)/100)}"></label>
      <button class="btn sm ghost" id="mjReset">Kembalikan ke dasar</button></div><div id="mjSkHasil"></div>`;
  }
  function skenarioHitung(){
    const d = MJ.dasar; if (!d || !$("#mjSkHasil")) return;
    const sisa = SK.mode === "sisa";
    const nilai = (kunci, total, ytd) => { const dasar = sisa ? Math.max(total - ytd, 0) : total; return [dasar, dasar * (1 + SK[kunci]/100)]; };
    const lainYtd = Math.max(d.bel_ytd - d.obat_ytd - d.pegawai_ytd - d.modal_ytd, 0);
    const P = nilai("pend", d.pend, d.pend_ytd);
    const B = [nilai("obat", d.obat, d.obat_ytd), nilai("pegawai", d.pegawai, d.pegawai_ytd), nilai("modal", d.modal, d.modal_ytd), nilai("lain", d.lain, lainYtd)];
    const b0 = B.reduce((a,x)=>a+x[0],0), b1 = B.reduce((a,x)=>a+x[1],0), hut = d.hutang * SK.bayar/100;
    const saldo = SK.saldo!=null ? SK.saldo*100 : (SK.mode==="depan" && d.saldo_akhir_th!=null ? d.saldo_akhir_th : d.saldo), s0 = saldo + P[0] - b0, s1 = saldo + P[1] - b1 - hut;
    const baris = [["Pendapatan", P[0], P[1]], ["Belanja", b0, b1], ["Pendapatan − Belanja", P[0]-b0, P[1]-b1], ["Tambahan pelunasan hutang", 0, hut],
      ["Saldo akhir perkiraan", s0, s1]];
    SLIDER.concat([["bayar",""]]).forEach(([k])=>{ $("#mjv_"+k).textContent = (k!=="bayar" && SK[k]>0 ? "+" : "") + SK[k] + "%"; });
    $("#mjSkHasil").innerHTML = `<div class="tw mjtw"><table><thead><tr><th class="nosort">${sisa?`Sisa tahun ${d.tahun}`:`Tahun ${d.tahun+1}`}</th><th class="n nosort">Dasar</th><th class="n nosort">Skenario</th><th class="n nosort">Selisih</th></tr></thead><tbody>
      ${baris.map(r=>`<tr><td>${r[0]}</td><td class="n">${rpS(r[1])}</td><td class="n"><b>${rpS(r[2])}</b></td><td class="n">${rpS(r[2]-r[1])}</td></tr>`).join("")}</tbody></table></div>
      ${s1 < 0 ? `<div class="alert fail mjp">Saldo perkiraan negatif: kas tidak cukup pada skenario ini.</div>` : ""}`;
  }

  /* ---- halaman */
  async function render(p){
    const el = document.getElementById(p); if (!el) return;
    const no = ++MJ.no;
    if (!el.dataset.isi || el.dataset.isi !== p) el.innerHTML = `<div class="card"><p class="muted">Menghitung…</p></div>`;
    const o = Object.assign({}, MJ.opsi);
    if (p === "mj_proyeksi" && !S.gab) o.ws = S.ws;
    if (p === "mj_metode" && !S.gab && MJ.wsMetode !== S.ws){ MJ.wsMetode = S.ws; o.metode = MJ.opsi.metode = Object.assign({}, MJ.opsi.metode, {bidang:S.ws, rek:""}); }
    if (p === "mj_pola" && !S.gab && MJ.wsPola !== S.ws){ MJ.wsPola = S.ws; o.pola = MJ.opsi.pola = Object.assign({}, MJ.opsi.pola, (MJ.opsi.pola||{}).bidang === "semua" ? {} : {bidang:S.ws, rek:""}); }
    const r = await api("mj_halaman", p, o);
    if (no !== MJ.no || S.page !== p) return;
    if (!r || !r.ok){ el.innerHTML = `<div class="alert warn">${esc(r ? r.error : "Gagal menghitung.")}</div>`; return; }
    const ubah = bolehUbah();
    const tambah = { mj_umur:["tagihan","Tambah tagihan"], mj_kalender:["kalender","Tambah kewajiban"], mj_catatan:["catatan","Tambah catatan"] }[p];
    el.innerHTML = `<div class="mjalat">
        ${p === "mj_ppkom" ? `<div class="seg" id="mjKolom"><button data-v="ppkom" class="${(o.kolom||"ppkom")==="ppkom"?"on":""}">Per PPKOM</button><button data-v="pptk" class="${o.kolom==="pptk"?"on":""}">Per PPTK</button></div>` : ""}
        ${tambah && ubah ? `<button class="btn sm" data-tambah="${tambah[0]}">＋ ${tambah[1]}</button>` : ""}
        <span class="fsp"></span><span class="muted mj-unduhlbl">Unduh halaman ini:</span>
        ${["pdf","docx","xlsx"].map(f=>`<button class="btn sm ghost" data-unduh="${f}">⬇ ${f.toUpperCase()}</button>`).join("")}
      </div>
      ${p === "g_pimpinan" ? `<div class="card mjpaket"><div><b>Paket rapat sekali klik</b><br><small class="muted">Ringkasan, proyeksi, kemandirian, arus kas, pagu, PPKOM, hutang, efisiensi, kalender, dan catatan dalam satu berkas.</small></div>${["pdf","docx","xlsx"].map(f=>`<button class="btn sm" data-paket="${f}">Paket ${f.toUpperCase()}</button>`).join("")}</div>` : ""}
      ${html(r.blok)}`;
    el.dataset.isi = p;
    pasang(el, p);
    asumsiPasang(el);
    saringPasang(el, p);
    metodePasang(el, p);
    polaPasang(el, p);
    kelompokPasang(el, p);
    const sk = el.querySelector("#skSaring");
    if (sk){ sk.onsubmit = e => e.preventDefault(); sk.onchange = () => { MJ.opsi.saldo_kas = Object.fromEntries(new FormData(sk)); render(p); }; }
    const kh = el.querySelector("#mjKh");
    if (kh){
      kh.onsubmit = e => { e.preventDefault(); kirimAsumsi({jenis:"hutang_rek", kode:kh.elements.kode.value, nilai:kh.elements.nilai.value}); };
      kh.querySelectorAll("[data-balik]").forEach(t => t.onclick = () => kirimAsumsi({hapus:+t.dataset.balik}));
    }
    if (p === "mj_skenario") skenarioHitung();
    if (p === "mj_arus") arusUlang(r.blok);
  }
  function arusUlang(blok){
    const a = blok.find(b=>b.t==="arus"), inp = $("#mjSaldo"); if (!a || !inp) return;
    const hitung = ()=>{ MJ.opsi.saldo = +inp.value || 0; let s = MJ.opsi.saldo * 100;
      document.querySelectorAll("#mjArusTabel tbody tr").forEach((tr,i)=>{ const w = a.minggu[i]; s += w.masuk - w.keluar; const c = tr.cells[tr.cells.length-1]; c.textContent = rpS(s); c.classList.toggle("minus", s < 0); }); };
    inp.oninput = hitung; hitung();
  }
  function pasang(el, p){
    el.onclick = e=>{
      const t = e.target.closest("[data-unduh],[data-paket],[data-tambah],[data-edit],[data-tuju],[data-metode],[data-rinci],[data-dwtab],#mjKolom button,#mjMode button,#mjReset");
      if (!t) return;
      if (t.dataset.metode) return laciMetode(t.dataset.metode);
      if (t.dataset.dwtab){ MJ.tab = t.dataset.dwtab; el.querySelectorAll("[data-dwtab]").forEach(b=>b.classList.toggle("on", b === t)); el.querySelectorAll(".dwisi").forEach(d=>d.hidden = d.dataset.isi !== MJ.tab); return; }
      if (t.dataset.rinci) return laciRinci(JSON.parse(t.dataset.rinci));
      if (t.dataset.unduh) return unduhMj(t.dataset.unduh, [p]);
      if (t.dataset.paket) return unduhMj(t.dataset.paket, null);
      if (t.dataset.tambah) return formulir(t.dataset.tambah, null);
      if (t.dataset.edit) return formulir(t.dataset.edit, +t.dataset.id);
      if (t.dataset.tuju) return tuju(t.dataset.tuju);
      if (t.parentElement.id === "mjKolom"){ MJ.opsi.kolom = t.dataset.v; return render(p); }
      if (t.parentElement.id === "mjMode"){ SK.mode = t.dataset.m; t.parentElement.querySelectorAll("button").forEach(b=>b.classList.toggle("on", b===t));
        const d = MJ.dasar; if (SK.saldo == null) $("#mjSkSaldo").value = Math.round((SK.mode==="depan" && d.saldo_akhir_th!=null ? d.saldo_akhir_th : d.saldo)/100); return skenarioHitung(); }
      if (t.id === "mjReset"){ SLIDER.forEach(([k])=>SK[k]=0); SK.bayar = 0; SK.saldo = null; return render(p); }
    };
    el.onkeydown = e => { const r = e.target.closest("[data-rinci]"); if (r && r.tagName !== "BUTTON" && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); return laciRinci(JSON.parse(r.dataset.rinci)); } const t = e.target.closest("tr[data-metode]"); if (t && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); laciMetode(t.dataset.metode); } };
    el.querySelectorAll(".mjsk input[type=range]").forEach(i=>i.oninput = ()=>{ SK[i.dataset.k] = +i.value; skenarioHitung(); });
    const s = el.querySelector("#mjSkSaldo"); if (s) s.oninput = ()=>{ SK.saldo = +s.value || 0; skenarioHitung(); };
    ["mjSejak","mjA","mjB"].forEach(id=>{ const x = el.querySelector("#"+id); if (x) x.onchange = ()=>{ MJ.opsi.sejak = $("#mjSejak").value; MJ.opsi.a = $("#mjA") ? +$("#mjA").value : null; MJ.opsi.b = $("#mjB") ? +$("#mjB").value : null; render(p); }; });
  }
  async function tuju(h){
    const gab = h === "g_ringkasan" || GAB.includes(h);
    if (gab && !S.gab){ await gantiRuang("gabungan"); }
    else if ((h === "mj_pagu" || h === "mj_umur" || h === "pajak" || h === "databku") && (S.gab || S.ws !== "belanja")) await gantiRuang("belanja");
    go(h);
  }
  window.mjTuju = tuju;
  async function unduhMj(format, bagian){
    loading(true, bagian ? "Menyiapkan unduhan…" : "Menyusun paket rapat… (bisa sekitar satu menit)");
    try{
      const r = await api("mj_unduh", format, bagian, MJ.opsi);
      if (r && r.ok) toast("Tersimpan: " + r.path, 6000);
      else if (r && !r.batal) alertBox("Unduhan gagal", r.error || "");
    } finally{ loading(false); }
  }

  /* ---- isian catatan / tagihan / kalender */
  const FORM = {
    catatan:{judul:"Catatan / tindak lanjut", f:[["judul","Judul","text"],["isi","Isi / keputusan","area"],["halaman","Halaman","text"],["pj","Penanggung jawab","text"],["tenggat","Tenggat","date"],["status","Status",["terbuka","selesai","catatan"]]]},
    tagihan:{judul:"Tagihan belum dibayar", f:[["pemasok","Pemasok","text"],["uraian","Uraian (jangan isi nama pasien)","text"],["nilai","Nilai (Rp)","number"],["bulan_beli","Bulan pembelian","month"],["jatuh_tempo","Jatuh tempo","date"],["rekening","Rekening (opsional)","rek"],["status","Status",["belum","lunas"]]]},
    kalender:{judul:"Kewajiban terjadwal", f:[["nama","Nama kewajiban","text"],["tanggal","Tanggal","date"],["ulang","Berulang",["sekali","bulanan","tahunan"]],["nilai","Taksiran nilai (Rp)","number"],["catatan","Catatan","text"],["status","Status",["aktif","selesai"]]]},
  };
  async function formulir(jenis, id, awal){
    let x = awal || {};
    if (id){ const r = await api("mj_butir", jenis, id); if (!r || !r.ok){ toast(r ? r.error : "Gagal"); return; } x = r.butir; }
    const F = FORM[jenis];
    const isi = ([k,l,t])=>{ let v = x[k] ?? "";
      if (k === "nilai" && v !== "") v = v/100;
      const c = t === "rek" ? `<select name="${k}"><option value="">(tidak diisi)</option>${(MJ.rek||[]).map(([o,n])=>`<option value="${esc(o)}" ${v===o?"selected":""}>${esc(n)}</option>`).join("")}</select>`
        : Array.isArray(t) ? `<select name="${k}">${t.map(o=>`<option ${v===o?"selected":""}>${o}</option>`).join("")}</select>`
        : t === "area" ? `<textarea name="${k}" rows="4">${esc(v)}</textarea>` : `<input name="${k}" type="${t}" value="${esc(v)}">`;
      return `<label class="mjf"><span>${l}</span>${c}</label>`; };
    openDrawer(`<div class="t1">${F.judul}</div>`, `<form id="mjForm">${F.f.map(isi).join("")}<div class="mjalat"><button class="btn" type="submit">Simpan</button>${id?`<button class="btn ghost" type="button" id="mjHapus">Hapus</button>`:""}</div></form>`);
    const kirim = async data=>{
      const r = await api("mj_ubah", jenis, data);
      if (!r || !r.ok){ toast(r ? r.error : "Gagal menyimpan", 6000); return; }
      closeDrawer(); toast("Tersimpan."); if (adalah(S.page)) render(S.page); segarStatus();
    };
    $("#mjForm").onsubmit = e=>{ e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); if (id) d.id = id; if (d.ulang === "sekali") d.ulang = ""; kirim(d); };
    const h = $("#mjHapus"); if (h) h.onclick = ()=>{ if (h.dataset.yakin){ kirim({id, hapus:true}); } else { h.dataset.yakin = 1; h.textContent = "Tekan sekali lagi untuk menghapus"; } };
  }

  /* ---- lencana data basi (15), lencana peringatan (4), tombol catatan (13), riwayat (14) */
  async function segarStatus(){
    const box = $("#mjStatus"); if (!box) return;
    if (!S.model){ box.hidden = true; return; }
    const r = await api("mj_status");
    if (!r || !r.ok){ box.hidden = true; return; }
    MJ.status = r; box.hidden = false;
    const buruk = r.impor.filter(x=>x.tingkat!=="baik"), seg = r.peringatan.filter(x=>x.tingkat==="segera").length;
    box.innerHTML = `<button class="mjchip ${buruk.some(x=>x.tingkat==="buruk")?"merah":buruk.length?"kuning":"hijau"}" data-tuju="mj_riwayat" title="Hari sejak tanggal transaksi terakhir. Klik: riwayat terbitan.">${r.impor.map(x=>`${x.ws==="belanja"?"Belanja":"Pendapatan"} ${x.hari} hr`).join(" · ")}${buruk.length?" · data perlu diperbarui":""}</button>
      <button class="mjchip ${seg?"merah":"hijau"}" data-tuju="mj_peringatan">⚠ ${r.peringatan.length} peringatan</button>
      <button class="mjchip" data-catat="1">📝 Catatan</button>`;
    box.onclick = e=>{ const t = e.target.closest("button"); if (!t) return; if (t.dataset.catat){ if (bolehUbah()) formulir("catatan", null, {halaman:judulHal(S.page), status:"terbuka"}); else go("mj_catatan"); } else tuju(t.dataset.tuju); };
    beranda();
  }
  window.mjSegarStatus = segarStatus;
  window.mjTuju = tuju;
  function beranda(){
    const el = $("#beranda"); if (!el || !MJ.status || S.gab) return;
    el.querySelector("#mjBeranda")?.remove();
    const xs = MJ.status.peringatan.filter(x=>x.ws === S.ws);
    const d = document.createElement("div"); d.id = "mjBeranda"; d.className = "card"; d.style.marginTop = "14px";
    d.innerHTML = `<h3>Peringatan otomatis (${xs.length})</h3>${xs.length ? xs.slice(0,8).map(x=>`<div class="chk klik" data-tuju="${x.tuju}"><span class="pill ${x.tingkat==="segera"?"p-fail":"p-warn"}">${x.tingkat==="segera"?"Segera":"Pantau"}</span><div>${esc(x.teks)}</div></div>`).join("") : `<div class="note">Tidak ada peringatan.</div>`}`;
    d.onclick = e=>{ const t = e.target.closest("[data-tuju]"); if (t) tuju(t.dataset.tuju); };
    const kartu = el.querySelector(".kpi5");
    if (kartu){ d.style.margin = "0 0 14px"; kartu.after(d); } else el.appendChild(d);
  }

  const _go2 = window.go;
  window.go = function(p){
    const gabMj = S.gab && adalah(p);
    if (gabMj){   // halaman manajemen di ruang Gabungan
      document.querySelectorAll(".page").forEach(e=>e.classList.toggle("show", e.id===p));
      document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("active", a.dataset.page===p));
      S.page = p; $("#content").scrollTop = 0; if (window.kepalaUpd) kepalaUpd();
    } else _go2(p);
    document.body.classList.toggle("hal-mj", adalah(S.page));   // halaman ini punya tombol unduh sendiri
    if (adalah(p) && S.page === p) render(p);
  };
  const _renderAll3 = window.renderAll;
  window.renderAll = function(){ _renderAll3(); if (S.model){ const k = [S.ws, S.model.meta.dibaca, S.model.meta.total_realisasi, S.model.meta.total_pagu].join("|"); if (k !== MJ.kunci){ MJ.kunci = k; setTimeout(segarStatus, 300); } else setTimeout(beranda, 0); } };
  const _ganti3 = window.gantiRuang;
  window.gantiRuang = async function(ws){
    await _ganti3(ws);
    if (ws === "gabungan" && S.gab) go("g_pimpinan");   // halaman pertama ruang Gabungan
    else beranda();
  };
})();
