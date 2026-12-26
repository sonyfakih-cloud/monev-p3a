/* Monev P3A v2.8.0 — menu manajemen. Angka dihitung core/manajemen.py sebagai daftar blok; layar ini hanya menampilkan,
   menambah isian (catatan, tagihan, kalender), slider skenario, saldo awal arus kas, dan tombol unduh. */
"use strict";
(function(){
  const MJ = { opsi:{}, blok:null, status:null, no:0 };
  window.MJ = MJ;
  const GAB = ["g_pimpinan","mj_kemandirian","mj_arus","mj_skenario","mj_kalender"];
  const adalah = p => p === "g_pimpinan" || /^mj_/.test(p || "");
  const bolehUbah = () => !akunTamu();
  const rpS = s => { const v = Math.round(s/100)*100; return (v < 0 ? "-" : "") + rp(Math.abs(v)); };

  /* ---- tabel & blok -> HTML */
  const sel = c => Array.isArray(c) ? {t:c[0], n:c[1]} : {t:c, n:1};
  function tabel(b, i){
    const td = (tag, r, ri, isi) => "<tr" + (isi && b.tuju ? ` class="klik" data-tuju="${esc(b.tuju[ri])}"` : "") + ">" + r.map((c,j)=>{
      const x = sel(c); let v = esc(x.t);
      if (isi && b.bar === j){ const p = parseFloat(String(x.t).replace(/\./g,"").replace(",", ".")); if (!isNaN(p)) v += `<div class="mjbar"><i style="width:${Math.max(0,Math.min(p,100))}%"></i></div>`; }
      if (isi && b.tanda === j) v = `<span class="pill ${/Lewat|Segera|akan|Proyeksi/.test(x.t) ? "p-fail" : /Hampir|Pantau/.test(x.t) ? "p-warn" : "p-ok"}">${v}</span>`;
      return `<${tag} class="${b.kanan[j]?"n":""}${tag==="th"?" nosort":""}"${x.n>1?` colspan="${x.n}"`:""}>${v}</${tag}>`;
    }).join("") + (b.edit && bolehUbah() ? (isi ? `<td class="mjaksi"><button class="btn sm ghost" data-edit="${esc(b.edit)}" data-id="${b.ids[ri]}">Ubah</button></td>` : `<${tag}></${tag}>`) : "") + "</tr>";
    return `<div class="tw mjtw"${b.arus?' id="mjArusTabel"':""}><table><thead>${b.kepala.map((r,k)=>td("th",r,k)).join("")}</thead><tbody>${b.isi.map((r,k)=>td("td",r,k,true)).join("")}</tbody>${b.kaki.length?`<tfoot>${b.kaki.map((r,k)=>td("td",r,k)).join("")}</tfoot>`:""}</table></div>`;
  }
  function html(blok){
    let h = "", buka = false;
    const tutup = () => { if (buka){ h += "</div>"; buka = false; } };
    blok.forEach((b,i)=>{
      if (b.t === "h" && b.lv <= 2){ tutup(); h += `<h2>${esc(b.s)}</h2>`; return; }
      if (b.t === "h"){ tutup(); h += `<div class="card mjkartu"><h3>${esc(b.s)}</h3>`; buka = true; return; }
      if (b.t === "p") h += b.g ? `<div class="alert ${b.g==="fail"?"fail":"warn"} mjp">${esc(b.s)}</div>` : `<p class="mjp">${esc(b.s)}</p>`;
      else if (b.t === "kpi") h += `<div class="kpi5">${b.x.map(x=>`<div class="card kpi"><div class="l">${esc(x[0])}</div><div class="v">${esc(x[1])}</div><div class="s">${esc(x[2])}</div></div>`).join("")}</div>`;
      else if (b.t === "tabel"){ if (!b.cetak) h += tabel(b, i); }
      else if (b.t === "lampu") h += `<div class="mjlampu">${b.x.map(x=>`<div class="card mjl ${x[1]}"><i></i><div><b>${esc(x[0])}</b><small>${esc(x[2])}</small></div></div>`).join("")}</div>`;
      else if (b.t === "arus") h += `<div class="card mjform"><label>Saldo awal rekening kas (Rp) <input id="mjSaldo" type="number" step="1000000" value="${Math.round((MJ.opsi.saldo ?? b.saldo/100))}"></label><span class="muted">0 = tampilkan perubahan kumulatif saja. Perubahan di sini hanya untuk layar ini; untuk disimpan dan dipakai semua menu, isi di Proyeksi Akhir Tahun.</span></div>`;
      else if (b.t === "skenario") h += skenarioHtml(b.dasar);
      else if (b.t === "sejak") h += `<div class="card mjform"><label>Tanggal transaksi setelah <input id="mjSejak" type="date" value="${esc(b.sejak)}"></label>
        ${b.potret.length > 1 ? `<label>Terbitan lama <select id="mjA">${opsiPotret(b, b.a ?? b.potret[b.potret.length-2].id)}</select></label><label>Terbitan baru <select id="mjB">${opsiPotret(b, b.b ?? b.potret[b.potret.length-1].id)}</select></label>` : ""}</div>`;
      else if (b.t === "saring"){ tutup(); h += saringHtml(b); }
      else if (b.t === "koreksi_hutang" && bolehUbah()) h += `<form class="card mjform mjas" id="mjKh">
        <label>Rekening <select name="kode">${b.rek.map(([k,n])=>`<option value="${esc(k)}">${esc(n)}</option>`).join("")}</select></label>
        <label>Hutang yang Anda ketahui (Rp) <input name="nilai" inputmode="numeric" autocomplete="off" placeholder="1.500.000.000"></label>
        <button class="btn sm" type="submit">Pakai angka ini</button>
        ${b.ids.length ? `<div class="mjbalik"><span>Kembali ke taksiran:</span> ${b.ids.map(([i,n])=>`<button type="button" class="btn sm ghost" data-balik="${i}">✕ ${esc(n)}</button>`).join(" ")}</div>` : ""}</form>`;
      else if (b.t === "asumsi" && bolehUbah()) h += asumsiHtml(b);
    });
    tutup();
    return h;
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
      <label>Saldo awal rekening kas (Rp) <input id="mjAsSaldo" inputmode="numeric" autocomplete="off"></label><button class="btn sm ghost" type="button" data-simpan="saldo">Simpan saldo</button>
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
    f.querySelectorAll("[data-simpan]").forEach(t=>t.onclick = ()=>kirimAsumsi({jenis:t.dataset.simpan, nilai:$(t.dataset.simpan==="saldo"?"#mjAsSaldo":"#mjAsHutang").value}));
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
  const opsiPotret = (b, pilih) => b.potret.map(p=>`<option value="${p.id}" ${+pilih===p.id?"selected":""}>${esc(p.waktu.replace("T"," ").slice(0,16))} · ${esc(p.sebab)}</option>`).join("");

  /* ---- skenario (dihitung di layar dari dasar yang dikirim Python) */
  const SK = { pend:0, obat:0, pegawai:0, modal:0, lain:0, bayar:0, mode:"depan", saldo:null };
  const SLIDER = [["pend","Pendapatan"],["obat","Belanja obat, BHP, kimia"],["pegawai","Belanja pegawai"],["modal","Belanja modal"],["lain","Barang dan jasa lain"]];
  function skenarioHtml(d){
    MJ.dasar = d;
    return `<div class="card mjform mjsk"><div class="seg" id="mjMode"><button data-m="depan" class="${SK.mode==="depan"?"on":""}">Tahun depan (${d.tahun+1})</button><button data-m="sisa" class="${SK.mode==="sisa"?"on":""}">Sisa tahun ${d.tahun}</button></div>
      ${SLIDER.map(([k,l])=>`<label class="mjsl"><span>${l}</span><input type="range" min="-30" max="30" step="1" value="${SK[k]}" data-k="${k}"><b id="mjv_${k}"></b></label>`).join("")}
      <label class="mjsl"><span>Tambahan pelunasan hutang</span><input type="range" min="0" max="100" step="5" value="${SK.bayar}" data-k="bayar"><b id="mjv_bayar"></b></label>
      <label class="mjsl"><span>Saldo awal kas (Rp)</span><input id="mjSkSaldo" type="number" step="1000000" value="${Math.round((SK.saldo ?? d.saldo/100))}"></label>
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
    const saldo = (SK.saldo ?? d.saldo/100) * 100, s0 = saldo + P[0] - b0, s1 = saldo + P[1] - b1 - hut;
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
    const r = await api("mj_halaman", p, o);
    if (no !== MJ.no || S.page !== p) return;
    if (!r || !r.ok){ el.innerHTML = `<div class="alert warn">${esc(r ? r.error : "Gagal menghitung.")}</div>`; return; }
    const ubah = bolehUbah();
    const tambah = { mj_umur:["tagihan","Tambah tagihan"], mj_kalender:["kalender","Tambah kewajiban"], mj_catatan:["catatan","Tambah catatan"] }[p];
    el.innerHTML = `<div class="mjalat">
        ${p === "mj_ppkom" ? `<div class="seg" id="mjKolom"><button data-v="ppkom" class="${(o.kolom||"ppkom")==="ppkom"?"on":""}">Per PPKOM</button><button data-v="pptk" class="${o.kolom==="pptk"?"on":""}">Per PPTK</button></div>` : ""}
        ${tambah && ubah ? `<button class="btn sm" data-tambah="${tambah[0]}">＋ ${tambah[1]}</button>` : ""}
        <span class="fsp"></span><span class="muted">Unduh halaman ini:</span>
        ${["pdf","docx","xlsx"].map(f=>`<button class="btn sm ghost" data-unduh="${f}">⬇ ${f.toUpperCase()}</button>`).join("")}
      </div>
      ${p === "g_pimpinan" ? `<div class="card mjpaket"><div><b>Paket rapat sekali klik</b><br><small class="muted">Ringkasan, proyeksi, kemandirian, arus kas, pagu, PPKOM, hutang, efisiensi, kalender, dan catatan dalam satu berkas.</small></div>${["pdf","docx","xlsx"].map(f=>`<button class="btn sm" data-paket="${f}">Paket ${f.toUpperCase()}</button>`).join("")}</div>` : ""}
      ${html(r.blok)}`;
    el.dataset.isi = p;
    pasang(el, p);
    asumsiPasang(el);
    saringPasang(el, p);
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
      const t = e.target.closest("[data-unduh],[data-paket],[data-tambah],[data-edit],[data-tuju],#mjKolom button,#mjMode button,#mjReset");
      if (!t) return;
      if (t.dataset.unduh) return unduhMj(t.dataset.unduh, [p]);
      if (t.dataset.paket) return unduhMj(t.dataset.paket, null);
      if (t.dataset.tambah) return formulir(t.dataset.tambah, null);
      if (t.dataset.edit) return formulir(t.dataset.edit, +t.dataset.id);
      if (t.dataset.tuju) return tuju(t.dataset.tuju);
      if (t.parentElement.id === "mjKolom"){ MJ.opsi.kolom = t.dataset.v; return render(p); }
      if (t.parentElement.id === "mjMode"){ SK.mode = t.dataset.m; t.parentElement.querySelectorAll("button").forEach(b=>b.classList.toggle("on", b===t)); return skenarioHitung(); }
      if (t.id === "mjReset"){ SLIDER.forEach(([k])=>SK[k]=0); SK.bayar = 0; SK.saldo = null; return render(p); }
    };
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
