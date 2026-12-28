/* Monev P3A v2.7.0 — menu Tanya Analis: daftar pertanyaan per tema → rekening, pencarian, jawaban bergambar, unduhan. */
"use strict";
const TN = { R:null, tema:null, ws:"", rek:"", q:"", n:30, buka:new Set(), id:null, urut:[], muat:0, scroll:0 };
const TN_WARNA = ["#93b6c6","#d9b7a6","#b9cdb6","#c3bbd6"];
const TN_IKON = { prediksi:"🔮", diagnostik:"🔎", deskriptif:"📊", banding:"🔁", hutang:"💊", kendali:"🛡️", rasio:"⚖️", skenario:"🧪", tindakan:"🎯", mutu:"🧹", gabungan:"🧭" };
const TN_WSN = { belanja:"Belanja", pendapatan:"Pendapatan", gabungan:"Gabungan" };

function tnAngka(v, d){ return Number(v).toLocaleString("id-ID",{maximumFractionDigits:d, minimumFractionDigits:0}); }
function tnNilai(v, u){
  if (v === null || v === undefined) return "-";
  if (typeof v === "string") return esc(v);
  const s = v < 0 ? "−" : "", a = Math.abs(v);
  if (u === "pct") return s + a.toLocaleString("id-ID",{minimumFractionDigits:2,maximumFractionDigits:2}) + "%";
  if (u === "n") return s + tnAngka(Math.round(a), 0);
  if (u === "hari") return s + tnAngka(a, 1) + " hari";
  if (u === "x") return s + tnAngka(a, 2) + " kali";
  if (u === "k") return s + tnAngka(a, 4);
  return s + "Rp " + tnAngka(Math.round(a), 0);
}
function tnPendek(v){
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 1e9) return s + tnAngka(a/1e9,1) + " M";
  if (a >= 1e6) return s + tnAngka(a/1e6,1) + " jt";
  if (a >= 1e4) return s + tnAngka(a/1e3,0) + " rb";
  return s + tnAngka(a,2);
}

async function renderTanya(){
  const el = $("#tanya"), no = ++TN.muat;
  if (!TN.R) el.innerHTML = `<div class="card tn-kosong"><div class="tn-putar"></div>Menyusun pertanyaan dari data BKU…</div>`;
  const r = await api("tanya_daftar");
  if (no !== TN.muat) return;
  if (!r || !r.ok){ TN.R = null; el.innerHTML = `<div class="card tn-kosong"><h3>Tanya Analis belum bisa dibuka</h3><p>${esc(r && r.error || "Tidak ada jawaban dari aplikasi.")}</p><p class="muted">Muat data lewat menu Impor BKU, lalu buka menu ini lagi.</p></div>`; return; }
  const baru = !TN.R;
  TN.R = r;
  if (TN.gab !== !!S.gab){ TN.gab = !!S.gab; TN.ws = S.gab ? "gabungan" : ""; TN.tema = null; TN.rek = ""; TN.id = null; }   // v2.28.0: di ruang Gabungan tampil pertanyaan gabungan dulu
  if (baru || (TN.id && !r.daftar.some(q=>q.id===TN.id))) TN.id = null;
  tnKerangka();
}
function tnSaring(tanpaTema){
  const kata = TN.q.toLowerCase().split(/\s+/).filter(Boolean), rek = TN.rek.split(" — ")[0].trim().toLowerCase();
  return TN.R.daftar.filter(q=>{
    if (TN.ws && q.ws !== TN.ws) return false;
    if (!tanpaTema && TN.tema === "baru" && !q.baru) return false;
    if (!tanpaTema && TN.tema === "tajam" && !q.tajam) return false;
    if (!tanpaTema && TN.tema && !["semua","top","baru","tajam"].includes(TN.tema) && q.tema !== TN.tema) return false;
    if (rek && !(q.kode.toLowerCase() === rek || q.kode.toLowerCase().startsWith(rek + ".") || (q.kode + " " + q.nama).toLowerCase().includes(rek) || (q.ppkom||"").toLowerCase() === rek)) return false;
    if (kata.length){ const t = (q.tanya + " " + q.nama + " " + q.kode + " " + q.pola + " " + q.ppkom).toLowerCase(); if (!kata.every(k=>t.includes(k))) return false; }
    return true;
  });
}
function tnKerangka(){
  const R = TN.R, el = $("#tanya");
  const rek = new Map(); R.daftar.forEach(q=>{ if (q.ws !== "gabungan") rek.set(q.kode === "PPKOM" ? q.ppkom : q.kode, q.nama); });
  const aktif = Object.entries(R.aktif||{}).map(([w,n])=>`${n} rekening ${TN_WSN[w]||w} aktif`).join(", ");
  el.innerHTML = `
  <div id="tnDaftar">
    <div class="card tn-atas">
      <div><h3>💬 Tanya Analis ${R.tahun}</h3><div class="muted">${tnAngka(R.n,0)} pertanyaan dari ${esc(aktif)}. Data s.d. ${Object.entries(R.tgl).map(([w,t])=>`${tglID(t)} (${TN_WSN[w]})`).join(" · ")}. Disusun ulang otomatis setiap data berubah.</div></div>
      <div class="tn-filter">
        <input id="tnQ" placeholder="Cari kata, mis. obat hutang" value="${esc(TN.q)}">
        <select id="tnWs"><option value="">Semua ruang</option>${[...new Set(R.daftar.map(q=>q.ws))].map(w=>`<option value="${w}" ${TN.ws===w?"selected":""}>${TN_WSN[w]}</option>`).join("")}</select>
        <input id="tnRek" list="tnRekList" placeholder="Rekening: kode / nama / PPKOM" value="${esc(TN.rek)}"><datalist id="tnRekList">${[...rek].sort().map(([k,n])=>`<option value="${esc(k)} — ${esc(n)}"></option>`).join("")}</datalist>
        <button class="btn ghost" id="tnBersih">Bersihkan</button>
        <button class="btn ghost" id="tnAmbangBtn">⚙ Ambang peringatan</button>
      </div>
      <div id="tnAmbang" hidden></div>
      ${R.kembar ? `<div class="muted">${tnAngka(R.kembar,0)} pertanyaan lama yang kembar sudah disaring.</div>` : ""}
      ${R.catatan.length ? `<div class="alert warn">${R.catatan.map(esc).join("<br>")}</div>` : ""}
      ${R.gagal.length ? `<div class="alert warn">${R.gagal.length} pertanyaan dilewati karena gagal dihitung: ${esc(R.gagal[0])}</div>` : ""}
    </div>
    <div class="tn-tema" id="tnTema"></div>
    <div id="tnHasil"></div>
  </div>
  <div id="tnJawab" hidden></div>`;
  const ulang = ()=>{ TN.n = 30; TN.buka.clear(); tnIsi(); };
  $("#tnAmbangBtn").onclick = ()=>{ const k = $("#tnAmbang"); k.hidden = !k.hidden; if (!k.hidden) tnAmbang(k); };
  $("#tnQ").oninput = e=>{ TN.q = e.target.value; clearTimeout(TN.t); TN.t = setTimeout(ulang, 250); };
  $("#tnWs").onchange = e=>{ TN.ws = e.target.value; ulang(); };
  $("#tnRek").onchange = e=>{ TN.rek = e.target.value; ulang(); };
  $("#tnBersih").onclick = ()=>{ TN.q = TN.rek = TN.ws = ""; TN.tema = null; $("#tnQ").value = $("#tnRek").value = ""; $("#tnWs").value = ""; ulang(); };
  tnIsi();
  if (TN.id) tnBuka(TN.id);
}
/* v2.38.0: ambang = asumsi yang dipakai pola tajam; hanya admin yang mengubah */
function tnAmbang(k){
  const A = TN.R.ambang || [], tamu = akunTamu(), angka = a=>a.satuan === "Rp" ? "Rp " + tnAngka(a.nilai,0) : `${tnAngka(a.nilai,0)} ${a.satuan}`;
  k.innerHTML = `<p class="muted">Angka ini asumsi aplikasi, bukan peraturan. ${tamu ? "Hanya admin yang dapat mengubahnya." : "Sesudah disimpan, tekan Terbitkan supaya pejabat memakai angka yang sama."}</p>
    <div class="tn-data">${A.map(a=>`<label class="tn-kotak"><small>${esc(a.label)} (${esc(a.satuan)})</small>${tamu ? `<b>${angka(a)}</b>` : `<input type="number" step="1" min="${a.min}" max="${a.maks}" data-ambang="${a.nama}" value="${a.nilai}" style="width:100%;font:inherit;padding:4px 6px"><small>bawaan ${tnAngka(a.bawaan,0)}</small>`}</label>`).join("")}</div>
    ${tamu ? "" : `<button class="btn" id="tnAmbangSimpan">Simpan ambang</button> <button class="btn ghost" id="tnAmbangAwal">Isi nilai bawaan</button>`}`;
  if (tamu) return;
  $("#tnAmbangAwal").onclick = ()=>A.forEach(a=>k.querySelector(`[data-ambang="${a.nama}"]`).value = a.bawaan);
  $("#tnAmbangSimpan").onclick = async ()=>{
    const data = {}; k.querySelectorAll("[data-ambang]").forEach(i=>data[i.dataset.ambang] = i.value);
    loading(true, "Menyimpan ambang dan menyusun ulang pertanyaan…");
    try{
      const r = await api("tanya_ambang", data);
      if (!r || !r.ok) return alertBox("Ambang belum disimpan", r && r.error || "Tidak diketahui");
      TN.id = null; await renderTanya(); toast("Ambang disimpan.");
    } finally { loading(false); }
  };
}
function tnBaris(q, pakaiRek){
  return `<a class="tn-q" data-id="${esc(q.id)}"><span class="tn-pola">${TN_IKON[q.tema]} ${esc(q.pola)}</span>${esc(q.tanya)}${pakaiRek?`<small>${esc(q.nama)}</small>`:""}</a>`;
}
function tnIsi(){
  const dasar = tnSaring(true), per = {};
  dasar.forEach(q=>per[q.tema] = (per[q.tema]||0) + 1);
  const kartu = (id, ikon, nama, ket, n)=>`<button class="tn-kartu ${TN.tema===id?"on":""}" data-tema="${id}" ${n?"":"disabled"}><i>${ikon}</i><b>${esc(nama)}</b><em>${tnAngka(n,0)}</em><small>${esc(ket)}</small></button>`;
  $("#tnTema").innerHTML = kartu("tajam","🎯","Pola tajam","Kas, pemeriksaan transaksi, akhir tahun, dan bahan rapat Dewan", dasar.filter(q=>q.tajam).length)
    + kartu("top","⭐","Paling berbobot","25 pertanyaan teratas menurut materialitas dan sinyal data",Math.min(25,dasar.length))
    + kartu("baru","🆕","Pertanyaan baru","Sudut pandang tambahan: irama bayar, kas aman, uji tekanan, dan lainnya", dasar.filter(q=>q.baru).length)
    + TN.R.tema.map(t=>kartu(t.id, TN_IKON[t.id], t.nama, t.ket, per[t.id]||0)).join("")
    + kartu("semua","📚","Semua tema","Dikelompokkan per rekening", dasar.length);
  $("#tnTema").querySelectorAll("[data-tema]").forEach(b=>b.onclick = ()=>{ TN.tema = TN.tema === b.dataset.tema ? null : b.dataset.tema; TN.n = 30; TN.buka.clear(); tnIsi(); if (TN.tema) $("#tnHasil").scrollIntoView({behavior:"smooth", block:"nearest"}); });
  const box = $("#tnHasil"), disaring = TN.q || TN.rek || TN.ws;
  if (!TN.tema && !disaring){ box.innerHTML = `<div class="card muted">Pilih tema di atas, atau ketik kata pencarian.</div>`; TN.urut = []; return; }
  let L = tnSaring(false);
  if (TN.tema === "top") L = L.slice(0, 25);
  TN.urut = L.map(q=>q.id);
  const judul = TN.tema === "tajam" ? "Pola tajam" : TN.tema === "baru" ? "Pertanyaan baru" : TN.tema && TN.tema !== "semua" && TN.tema !== "top" ? TN.R.tema.find(t=>t.id===TN.tema).nama : TN.tema === "top" ? "Paling berbobot" : "Semua tema";
  let isi = "";
  if (TN.tema === "top" || TN.tema === "tajam") isi = `<div class="card">${L.map(q=>tnBaris(q, true)).join("")}</div>`;
  else {
    const G = new Map();
    L.forEach(q=>{ const k = q.id.slice(q.id.indexOf("|")+1); if (!G.has(k)) G.set(k, []); G.get(k).push(q); });   // sudah urut bobot
    const K = [...G.entries()];
    if (K.length <= 2) K.forEach(([k])=>TN.buka.add(k));
    isi = K.slice(0, TN.n).map(([k, qs])=>{ const q = qs[0];
      return `<details class="card tn-grup" data-k="${esc(k)}" ${TN.buka.has(k)?"open":""}><summary><b>${esc(q.nama)}</b><span>${q.jenis==="rinci"?esc(q.kode):q.jenis==="ppkom"?"PPKOM":q.jenis==="induk"?"Kelompok "+esc(q.kode):q.jenis==="total"?"Total":"Gabungan"}${q.ws!=="gabungan"?" · "+TN_WSN[q.ws]:""}</span><em>${qs.length}</em></summary><div></div></details>`; }).join("")
      + (K.length > TN.n ? `<button class="btn ghost" id="tnLagi">Tampilkan rekening berikutnya (${K.length - TN.n} lagi)</button>` : "");
    TN.G = G;
  }
  box.innerHTML = `<div class="tn-bar"><b>${esc(judul)}</b><span class="muted">${tnAngka(L.length,0)} pertanyaan</span><span class="sp"></span>${tnTombol("hasil", L.length)}</div>` + (L.length ? isi : `<div class="card muted">Tidak ada pertanyaan yang cocok.</div>`);
  const isiGrup = d=>{ const w = d.querySelector("div"); if (!w.innerHTML) w.innerHTML = TN.G.get(d.dataset.k).map(q=>tnBaris(q,false)).join(""); };
  box.querySelectorAll(".tn-grup").forEach(d=>{ if (d.open) isiGrup(d); d.ontoggle = ()=>{ if (d.open){ TN.buka.add(d.dataset.k); isiGrup(d); } else TN.buka.delete(d.dataset.k); }; });
  if ($("#tnLagi")) $("#tnLagi").onclick = ()=>{ TN.n += 30; tnIsi(); };
  tnPasangUnduh(box, ()=>L.map(q=>q.id), [judul, TN.ws && TN_WSN[TN.ws], TN.rek.split(" — ")[0], TN.q].filter(Boolean).join(" "));
}
document.addEventListener("click", e=>{ const a = e.target.closest("#tanya a[data-id]"); if (a){ if (!$("#tnDaftar").hidden) TN.scroll = $("#content").scrollTop; tnBuka(a.dataset.id); } });

/* ---------------- unduhan */
function tnTombol(k, n){
  return `<span class="tn-unduh" data-unduh="${k}"><small>Unduh ${k==="hasil"?`${tnAngka(n,0)} pertanyaan ini`:"jawaban"}:</small>
    <button class="btn ghost" data-f="pdf">PDF</button><button class="btn ghost" data-f="docx">DOCX</button>
    <button class="btn ghost" data-f="xlsx" data-m="rumus" title="Perhitungan sebagai rumus Excel">XLSX rumus</button><button class="btn ghost" data-f="xlsx" data-m="angka" title="Angka jadi">XLSX angka</button></span>`;
}
function tnPasangUnduh(box, ids, judul){
  box.querySelectorAll(".tn-unduh button").forEach(b=>b.onclick = async ()=>{
    const I = ids(); if (!I.length) return toast("Tidak ada pertanyaan untuk diunduh.");
    if (I.length > 500 && b.dataset.ok !== "1"){ b.dataset.ok = "1"; toast(`${tnAngka(I.length,0)} pertanyaan akan menjadi berkas yang sangat tebal dan butuh beberapa menit. Klik sekali lagi untuk melanjutkan, atau persempit dengan tema dan rekening.`, 8000); setTimeout(()=>b.dataset.ok="", 8000); return; }
    loading(true, `Menyiapkan ${b.dataset.f.toUpperCase()} untuk ${tnAngka(I.length,0)} pertanyaan…`);
    try{
      const r = await api("tanya_unduh", b.dataset.f, { ids:I, judul, mode:b.dataset.m });
      if (r && r.batal) return;
      if (!r || !r.ok) return alertBox("Gagal mengunduh", r && r.error || "Tidak diketahui");
      toast("Tersimpan: " + r.path, 5000); api("buka_folder", r.path);
    } finally { loading(false); }
  });
}

/* ---------------- grafik (SVG beranimasi) */
function tnGrafik(g){
  const S_ = g.seri, lab = g.label;
  const semua = S_.flatMap(s=>s.nilai).filter(v=>v!==null).concat(g.garis?[g.garis.nilai]:[]);
  const mx = Math.max(0, ...semua), mn = Math.min(0, ...semua), rt = (mx - mn) || 1;
  const kunci = S_.map((s,i)=>`<span><i style="background:${TN_WARNA[i%4]}"></i>${esc(s.nama)}</span>`).join("") + (g.garis?`<span><i style="background:#c0392b"></i>${esc(g.garis.nama)}</span>`:"");
  let svg = "";
  const W = 760;
  if (g.jenis === "hbar"){
    const hb = Math.max(30, 18*S_.length+10), L = 250, R = 80, H = lab.length*hb + 8, nol = L + (0-mn)/rt*(W-L-R);
    lab.forEach((t,i)=>{
      const y = 4 + i*hb;
      svg += `<text x="${L-10}" y="${y+hb/2+4}" text-anchor="end">${esc(String(t).length>36?String(t).slice(0,35)+"…":t)}<title>${esc(t)}</title></text>`;
      S_.forEach((s,k)=>{ const v = s.nilai[i]||0, x = L + (v-mn)/rt*(W-L-R), yy = y + (hb-18*S_.length)/2 + 18*k;
        svg += `<rect class="tn-hb" x="${Math.min(nol,x)}" y="${yy}" width="${Math.max(1,Math.abs(x-nol))}" height="15" rx="3" fill="${TN_WARNA[k%4]}" style="transform-origin:${nol}px 0;animation-delay:${i*40}ms"><title>${esc(s.nama)}: ${tnAngka(v,2)}</title></rect><text x="${Math.max(nol,x)+6}" y="${yy+12}">${tnPendek(v)}</text>`; });
    });
    svg = `<svg viewBox="0 0 ${W} ${H}" width="100%">${svg}<line x1="${nol}" x2="${nol}" y1="0" y2="${H}" stroke="#9aa7b5"/></svg>`;
  } else {
    const H = 270, L = 62, R = 10, T = 18, B = 26, w = W-L-R, h = H-T-B, Y = v=>T + h - (v-mn)/rt*h, n = lab.length, sw = w/Math.max(1,n);
    for (let i=0;i<=4;i++){ const v = mn + rt*i/4; svg += `<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e5ebf1"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${tnPendek(v)}</text>`; }
    lab.forEach((t,i)=>svg += `<text x="${L+sw*i+sw/2}" y="${H-8}" text-anchor="middle">${esc(String(t).length > sw/6.5 ? String(t).slice(0,Math.max(3,Math.floor(sw/6.5)))+"." : t)}<title>${esc(t)}</title></text>`);
    if (g.jenis === "garis"){
      S_.forEach((s,k)=>{ const P = s.nilai.map((v,i)=>v===null?null:[L+sw*i+sw/2, Y(v), v, i]).filter(Boolean);
        if (P.length > 1) svg += `<polyline class="${s.putus?"tn-putus":"tn-gr"}" pathLength="1" fill="none" stroke="${TN_WARNA[k%4]}" stroke-width="2.5" points="${P.map(p=>p[0]+","+p[1]).join(" ")}"/>`;
        P.forEach(p=>svg += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${TN_WARNA[k%4]}"><title>${esc(lab[p[3]])} · ${esc(s.nama)}: ${tnAngka(p[2],2)}</title></circle>`); });
    } else {
      const bw = Math.min(46, sw*0.8/S_.length);
      lab.forEach((t,i)=>S_.forEach((s,k)=>{ const v = s.nilai[i]; if (v===null || v===undefined) return; const x = L+sw*i+sw/2 - bw*S_.length/2 + bw*k;
        svg += `<rect class="tn-vb" x="${x+1}" y="${Math.min(Y(v),Y(0))}" width="${bw-2}" height="${Math.max(1,Math.abs(Y(v)-Y(0)))}" rx="2" fill="${TN_WARNA[k%4]}" style="transform-origin:0 ${Y(0)}px;animation-delay:${i*40}ms"><title>${esc(t)} · ${esc(s.nama)}: ${tnAngka(v,2)}</title></rect>` + (n*S_.length<=12?`<text x="${x+bw/2}" y="${Math.min(Y(v),Y(0))-5}" text-anchor="middle">${tnPendek(v)}</text>`:""); }));
    }
    if (g.garis) svg += `<line x1="${L}" x2="${W-R}" y1="${Y(g.garis.nilai)}" y2="${Y(g.garis.nilai)}" stroke="#c0392b" stroke-width="1.8" stroke-dasharray="8 6"/><text x="${W-R}" y="${Y(g.garis.nilai)-5}" text-anchor="end" style="fill:#c0392b">${esc(g.garis.nama)} ${tnPendek(g.garis.nilai)}</text>`;
    svg = `<svg viewBox="0 0 ${W} ${H}" width="100%">${svg}</svg>`;
  }
  return `<figure class="tn-fig"><figcaption>${esc(g.judul)}</figcaption><div class="tn-kunci">${kunci}</div>${svg}</figure>`;
}
function tnAlur(a){
  let kena = false;
  return `<figure class="tn-fig"><figcaption>${esc(a.judul)}</figcaption><div class="tn-alur">${a.simpul.map((s,i)=>{
    const pilih = !kena && s.lewat && s.ya; kena = kena || pilih;
    return `<div class="tn-simpul ${s.lewat?"lewat":"abu"} ${pilih?"pilih":""}" style="animation-delay:${i*350}ms"><div class="t">${s.t===null?"Selain itu":esc(s.t)}</div><div class="panah">${s.t===null?"":"Ya "}→</div><div class="h">${esc(s.hasil)}</div></div>${s.t!==null && i+1<a.simpul.length?`<div class="tn-tidak">↓ Tidak</div>`:""}`; }).join("")}</div></figure>`;
}
function tnTabel(t){
  return `<h4>${esc(t.judul)}</h4><div class="tw"><table><thead><tr>${t.kepala.map((k,i)=>`<th class="${t.u[i]==="s"?"":"r"}">${esc(k)}</th>`).join("")}</tr></thead><tbody>${t.isi.map(r=>`<tr>${r.map((v,i)=>`<td class="${t.u[i]==="s"?"":"r"}">${t.u[i]==="s"?esc(v):tnNilai(v,t.u[i])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function tnHitung(H){
  if (!H.langkah.length) return "";
  return `<div class="tn-hit"><div class="tn-hh"><h4>Cara hitung, langkah demi langkah</h4><button class="btn ghost" id="tnPutar">▶ Putar langkah</button></div>
    <div class="tn-masuk">${H.masuk.map(x=>`<div class="tn-kotak" title="${esc(x.sumber||"")}"><small>${esc(x.label)}</small><b>${tnNilai(x.nilai,x.u)}</b></div>`).join("")}</div>
    <div class="tn-turun">↓</div>
    <ol class="tn-langkah">${H.langkah.map(x=>`<li><small>${esc(x.label)}${x.arti?` (${esc(x.arti)})`:""}</small><code>${esc(x.teks)}</code><b>= ${tnNilai(x.nilai,x.u)}</b></li>`).join("")}</ol></div>`;
}

async function tnBuka(id){
  const no = ++TN.muat, r = await api("tanya_jawab", id);
  if (no !== TN.muat) return;
  if (!r || !r.ok){ TN.id = null; return toast(r && r.error || "Gagal memuat jawaban", 6000); }
  const j = r.jawab; TN.id = id;
  const i = TN.urut.indexOf(id), ul = a=>a.length?`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:`<p class="muted">Tidak ada.</p>`;
  const lain = j.terkait.map(x=>TN.R.daftar.find(q=>q.id===x.id)).filter(Boolean);
  const box = $("#tnJawab");
  box.innerHTML = `<div class="tn-bar"><button class="btn ghost" id="tnKembali">← Daftar</button>
      <button class="btn ghost" id="tnSebelum" ${i>0?"":"disabled"}>‹ Sebelumnya</button><button class="btn ghost" id="tnSesudah" ${i>=0&&i<TN.urut.length-1?"":"disabled"}>Berikutnya ›</button><span class="sp"></span>${tnTombol("satu",1)}</div>
    <article class="card tn-jawab">
      <div class="tn-meta">${TN_IKON[j.tema]} ${esc(TN.R.tema.find(t=>t.id===j.tema).nama)} · ${esc(j.nama)}${j.jenis==="rinci"||j.jenis==="induk"?" · "+esc(j.kode):""}${j.ppkom?" · "+esc(j.ppkom):""}</div>
      <h2 class="tn-h">${esc(j.tanya)}</h2>
      <section class="tn-ringkas"><h4>Ringkasan</h4><p>${esc(j.ringkasan)}</p></section>
      ${j.posisi.length?`<section><h4>Posisi dalam anggaran</h4>${ul(j.posisi)}</section>`:""}
      <section><h4>Data</h4>${j.data.length?`<div class="tn-data">${j.data.map(x=>`<div class="tn-kotak"><small>${esc(x.label)}</small><b>${tnNilai(x.nilai,x.u)}</b></div>`).join("")}</div>`:""}${tnHitung(j.hitung)}</section>
      <section><h4>Analisis</h4>${ul(j.analisis)}${j.grafik.map(tnGrafik).join("")}${j.alur?tnAlur(j.alur):""}${j.tabel.map(tnTabel).join("")}</section>
      <section class="tn-risiko"><h4>Risiko</h4>${ul(j.risiko)}</section>
      <section class="tn-rekom"><h4>Rekomendasi</h4>${ul(j.rekomendasi)}</section>
      <section class="tn-batas"><h4>Batas data</h4>${ul(j.batas.concat("Sumber: "+j.sumber))}</section>
    </article>
    ${lain.length?`<div class="card"><h3>Pertanyaan lain tentang ${esc(j.nama)} (${lain.length})</h3>${lain.map(q=>tnBaris(q,false)).join("")}</div>`:""}`;
  $("#tnDaftar").hidden = true; box.hidden = false; $("#content").scrollTop = 0;
  $("#tnKembali").onclick = ()=>{ TN.id = null; TN.muat++; box.hidden = true; box.innerHTML = ""; $("#tnDaftar").hidden = false; $("#content").scrollTop = TN.scroll; };
  if (i>0) $("#tnSebelum").onclick = ()=>tnBuka(TN.urut[i-1]);
  if (i>=0 && i<TN.urut.length-1) $("#tnSesudah").onclick = ()=>tnBuka(TN.urut[i+1]);
  if ($("#tnPutar")) $("#tnPutar").onclick = ()=>{ const L = box.querySelectorAll(".tn-masuk .tn-kotak, .tn-langkah li"); L.forEach(e=>{ e.classList.remove("tn-muncul"); void e.offsetWidth; });
    L.forEach((e,k)=>{ e.style.animationDelay = k*650 + "ms"; e.classList.add("tn-muncul"); }); };
  tlPasang(box, j);
  if (window.tnCerita) tnCerita(box, j);
  tnPasangUnduh(box, ()=>[id], `${j.pola} ${j.nama}`);
}

{ const _g = window.go; window.go = function(p){ const r = _g.apply(this, arguments); if (p === "tanya" && S.page === "tanya") renderTanya(); return r; }; }
