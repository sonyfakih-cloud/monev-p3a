/* Monev P3A v2.6.0 — kotak "Analisis Biaya" dan "Cara Hitung" ikut di unduhan PDF, DOCX, dan XLSX.
   Isi kotak diambil dari kotak yang sama dengan di layar (analisisRek, rekDrawer, tingkatDrawer): digambar di luar layar lalu dibaca,
   jadi kalimat dan angkanya tidak ditulis ulang di tempat lain.
   PDF/DOCX : blok berwarna + grafik (core/unduh_kotak_dok.py).   XLSX : angka & teks per kode (core/unduh_kotak.py). */
"use strict";
const KTK = { akhir:null, pilih:(()=>{ try{ return localStorage.getItem("monev_kotak261") || "semua"; }catch(e){ return "semua"; } })() };

/* ---------------- menggambar kotak di luar layar */
function ktkGambar(fn, kode, lebar){
  const d = document.createElement("div"); d.className = "ktk-luar"; d.style.width = lebar + "px";
  const asli = window.openDrawer, hitung = window.countUp;
  let kepala = "", isi = "";
  window.openDrawer = (h, b)=>{ kepala = h; isi = b; }; window.countUp = ()=>{};
  try{ fn(kode); } finally { window.openDrawer = asli; window.countUp = hitung; }
  if (!isi) return null;
  d.innerHTML = `<div class="dhead"><div>${kepala}</div></div><div class="ktk-isi">${isi}</div>`;
  d.querySelectorAll("[data-count]").forEach(e=>{ e.textContent = uHitung(e); });
  return d;
}
const ktkCara = kode => ktkGambar(isRinci(kode) ? rekDrawer : tingkatDrawer, kode, 900);
const ktkAnalisis = kode => ktkGambar(analisisRek, kode, 1411);

/* ---------------- kode mana saja */
function ktkLingkup(){ return S.model.rekening.filter(r=>inPick(r.kode)).map(r=>r.kode); }
function ktkSemua(){   // rinci dalam lingkup + semua induknya
  const s = new Set(); for (const k of ktkLingkup()){ const p = k.split("."); for (let i=1;i<=p.length;i++) s.add(p.slice(0,i).join(".")); }
  return [...s].sort(Tingkat.urutKode);
}
function ktkKodes(o, pilih){   // kode yang dibuatkan kotak Analisis Biaya
  if (pilih === "0") return [];
  const TB = TB_BELANJA.has(S.page), t = TB ? S.tingkat : TKMAX(), lk = new Set(ktkLingkup());
  let R = (TB ? REKT() : Tingkat.agregasi(REK().filter(r=>lk.has(r.kode)), t, S.model.grup)).map(rowOf);
  if (TB && o && o.dipilih) R = R.filter(r=>o.dipilih.some(k=>Tingkat.diBawah(k, r.kode)));
  R.sort((x,y)=>y.real-x.real || y.pagu-x.pagu);
  let K = R.map(r=>r.kode);
  if (pilih === "semua") return K.sort(Tingkat.urutKode);       // v2.6.1: semua rekening di layar, urut kode
  if (KTK.akhir && ktkAda(KTK.akhir)) K = [KTK.akhir, ...K.filter(k=>k !== KTK.akhir)];
  return K.slice(0, +pilih || 10);
}
const ktkAda = k => !!rekObj(k);

/* ---------------- data untuk XLSX */
const ktkPolos = h => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent; };
function ktkLangkah(kode){
  const d = ktkCara(kode), out = [];
  d.querySelectorAll(".step").forEach(s=>{
    const b = s.querySelector(".bd"), g = {t:"", d:"", f:[], r:"", x:[]}; let tt = 0;
    for (const e of b.children){
      if (e.matches(".tt")) g.t = e.textContent;
      else if (e.matches(".ds") && !g.f.length && !g.r && !tt && !g.x.length && !g.d) g.d = e.textContent;
      else if (e.matches(".formula")) g.f = e.innerHTML.split(/<br\s*\/?>/).map(ktkPolos);
      else if (e.matches(".res")) g.r = e.textContent;
      else if (!e.matches("table,svg,.legend")){ const L = e.innerHTML.split(/<br\s*\/?>/).map(x=>ktkPolos(x).trim()).filter(Boolean); g.x.push(...L); }
      tt = 1;
      if (e.matches(".tt")) tt = 0;
    }
    out.push(g);
  });
  return out;
}
function ktkXlsx(kodes){
  const m = S.model, [a,b] = range(), semua = ktkSemua(), p2 = x=>String(x).padStart(2,"0"), baris = {};
  for (const k of semua){
    const r = rekObj(k); if (!r) continue;
    const M = M_(k), N = Biaya.narasi(M), w = rowOf(r), rinci = isRinci(k), f = rinci ? m.rekening.find(x=>x.kode===k) : null;
    const X = { nama:r.nama || "", nama_ada:rinci ? !!r.nama : !!r.nama_ada, tk:M.tingkat, rinci, n_rinci:r.n_rinci || 1, pagu:r.pagu, ls:r.ls, gu:r.gu, vy:M.vy, ppkom:f ? f.ppkom || "" : "", pptk:f ? f.pptk || "" : "",
      M:{}, pct:w.pct, sisa:w.sisa, status:w.status, N:{}, L:ktkLangkah(k), top:M.topTx.map(t=>t.idx) };
    if (f){ X.fls = f.ls; X.fgu = f.gu; X.tx = S.tx.filter(t=>t.kode===k && isReal(t) && inPer(t)).map(t=>t.idx); X.ntx = S.tx.filter(t=>t.kode===k && isReal(t)).length;
      X.top5 = X.tx.map(i=>S.tx[i]).sort((x,y)=>amtT(y)-amtT(x)).slice(0,5).map(t=>t.idx); }
    for (const q of ["real","ls","gu","n","aktif","k","rata","cv","median","ytd","recent","aktifYtd","metode","sisaBulan","proyLinier","proyTren","kini","sisaPagu","kebutuhan","rataYtd","rasioKebutuhan","top3","top3Share","tren","parsial","serapanYtd","acuanYtd","proyPct","status","lonjakan","rendah","jeda"]) X.M[q] = M[q];
    X.M.maksB = M.maks.bulan; X.M.maksV = M.maks.nilai; X.M.hutN = M.hutang.n; X.M.hutV = M.hutang.nilai;
    for (const q in N) X.N[q] = N[q];
    if (!rinci && M.tingkat < TKMAX()){
      const kids = Tingkat.agregasi(REK().filter(x=>inPick(x.kode) && Tingkat.diBawah(x.kode, k)), M.tingkat+1, m.grup).map(x=>M_(x.kode)), St = Biaya.metrikSet(kids);
      X.anak = kids.map((q,i)=>[q.kode, q.real, i]).sort((x,y)=>y[1]-x[1] || x[2]-y[2]).map(x=>x[0]);
      X.S = Biaya.narasiSet(kids, St);
    }
    baris[k] = X;
  }
  const akhirB = new Date(m.meta.tahun, b, 0).getDate();
  return { baris, kodes:kodes.filter(k=>baris[k]), a, b, tgl:isTgl(), dari:isTgl() ? S.tglA : `${m.meta.tahun}-${p2(a)}-01`, sampai:isTgl() ? S.tglB : `${m.meta.tahun}-${p2(b)}-${p2(akhirB)}`,
    acuan:S.acuan, manual:!!S.acuanManual, tol:S.tol, saring:selAda(), ppkom:ppAktif() ? S.ppkom : "", pp:ppSiap(), periode:periodeTxt(), sd:sdTxt(),
    sumber:m.meta.pagu_sumber || "", sheet:m.meta.sheet || "", tgl_akhir:m.meta.tgl_akhir };
}

/* ---------------- membaca kotak menjadi blok berwarna untuk PDF/DOCX */
const ktkHex = c => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c || ""); if (!m || m[4] === "0") return ""; const a = m[4] === undefined ? 1 : +m[4];
  return [1,2,3].map(i=>Math.round(+m[i]*a + 255*(1-a)).toString(16).padStart(2,"0")).join("").toUpperCase(); };
function ktkSeg(e, awal){   // teks kaya: potongan {s teks, b tebal, c warna, g latar, z ukuran px, m huruf mesin}
  const o = awal ? [...awal] : [];
  const tambah = (s, el)=>{ const g = getComputedStyle(el), pil = el.closest(".pill"), x = { s, b:+g.fontWeight >= 600 ? 1 : 0, c:ktkHex(g.color), g:pil ? ktkHex(getComputedStyle(pil).backgroundColor) : "", z:Math.round(parseFloat(g.fontSize)*10)/10, m:/Consolas|monospace/i.test(g.fontFamily) ? 1 : 0 };
    const l = o[o.length-1]; if (l && l.b === x.b && l.c === x.c && l.g === x.g && l.z === x.z && l.m === x.m) l.s += s; else o.push(x); };
  const jalan = n=>{
    if (n.nodeType === 3){ const pre = getComputedStyle(n.parentElement).whiteSpace.startsWith("pre"); let s = pre ? n.nodeValue : n.nodeValue.replace(/\s+/g," "); if (s) tambah(s, n.parentElement); return; }
    if (n.nodeType !== 1 || n.matches("svg,button,script,style,input,select,.btn")) return;
    if (n.tagName === "BR"){ tambah("\n", n.parentElement); return; }
    const blok = !/^inline/.test(getComputedStyle(n).display) && !(n.parentElement && n.parentElement.matches(".legend")); if (blok && o.length && !/\n$/.test(o[o.length-1].s)) tambah("\n", n);
    if (n.parentElement && n.parentElement.matches(".legend")){ if (o.length) o.push({s:"    ", b:0, c:"", g:"", z:12, m:0}); o.push({ s:"■ ", b:0, c:ktkHex(ktkWarna(n.style.getPropertyValue("--c"))), g:"", z:12, m:0 }); }
    else if (n.style && n.style.borderRadius === "3px" && n.style.background && !n.textContent) o.push({ s:"■", b:0, c:ktkHex(getComputedStyle(n).backgroundColor), g:"", z:12, m:0 });
    n.childNodes.forEach(jalan);
  };
  jalan(e);
  while (o.length && !o[o.length-1].s.trim()) o.pop();
  if (o.length){ o[0].s = o[0].s.replace(/^\s+/,""); o[o.length-1].s = o[o.length-1].s.replace(/\s+$/,""); }
  return o.filter(x=>x.s);
}
function ktkWarna(v){ const d = document.createElement("i"); d.style.color = v; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; }
function ktkTabel(t){
  const brs = (R, kp)=>[...R].map(r=>[...r.cells].map(c=>({ g:ktkSeg(c), n:c.classList.contains("n") ? 1 : 0, sp:c.colSpan })));
  return { t:"tb", kepala:t.tHead ? brs(t.tHead.rows) : [], isi:brs([...t.tBodies].flatMap(b=>[...b.rows])), kaki:t.tFoot ? brs(t.tFoot.rows) : [] };
}
const ktkLatar = e => { const g = getComputedStyle(e), w = (g.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(ktkHex); return w.length > 1 ? w : [ktkHex(g.backgroundColor) || "FFFFFF"]; };
async function ktkBlok(akar){
  const jalan = async e=>{
    const o = [];
    for (const n of e.childNodes){
      if (n.nodeType === 3){ if (n.nodeValue.trim()) o.push({ t:"r", g:[{ s:n.nodeValue.trim(), b:0, c:"", g:"", z:13, m:0 }] }); continue; }
      if (n.nodeType !== 1 || n.matches("button,.btn,script,style")) continue;
      if (n.matches("svg")){ const g = await uGambar(n); if (g) o.push({ ...g, t:"g", lebar:n.getBoundingClientRect().width }); continue; }
      if (n.matches("table")){ o.push(ktkTabel(n)); continue; }
      if (n.matches(".step")){ o.push({ t:"st", no:n.querySelector(".no").textContent, isi:await jalan(n.querySelector(".bd")) }); continue; }
      const g = getComputedStyle(n);
      if (n.matches(".hero,.vgrid,.agrid")){
        const kol = g.gridTemplateColumns.split(" ").map(parseFloat), K = [...n.children].filter(c=>c.matches(".card"));
        for (let i=0; i<K.length; i+=kol.length){ const c = K.slice(i, i+kol.length), r = [];
          for (const x of c){ const y = getComputedStyle(x); r.push({ latar:ktkLatar(x), kiri:x.matches(".acard") ? ktkHex(y.borderLeftColor) : "", tengah:y.display === "grid" && y.placeItems.includes("center") ? 1 : 0, isi:await jalan(x) }); }
          o.push({ t:"row", w:kol, kol:r }); }
        continue;
      }
      if (g.display === "flex" && n.querySelector("svg") && !n.querySelector(".step")){
        const w = [...n.children].map(c=>c.getBoundingClientRect().width), r = []; for (const c of n.children) r.push({ latar:[], kiri:"", isi:c.matches("svg") ? await jalan({ childNodes:[c] }) : await jalan(c) });
        const tot = n.getBoundingClientRect().width; w[w.length-1] = Math.max(60, tot - w.slice(0,-1).reduce((s,x)=>s+x,0)); o.push({ t:"row", w, kol:r }); continue; }
      if (n.matches("ul")){ for (const li of n.children) o.push({ t:"r", li:1, g:ktkSeg(li) }); continue; }
      if (n.querySelector("svg,table,ul,.step,.hero,.card")){ o.push(...await jalan(n)); continue; }
      const s = ktkSeg(n); if (!s.length) continue;
      o.push({ t:"r", g:s, ...(n.matches(".formula") ? { kotak:1 } : {}), ...(n.matches("h3") ? { h:1 } : {}) });
    }
    return o;
  };
  return jalan(akar);
}
async function ktkDok(kodes, maju){
  const B = [];
  for (const [i,k] of kodes.entries()){
    if (maju) maju(i, kodes.length);
    for (const [jenis, buat] of [["Analisis Biaya", ktkAnalisis], ["Cara Hitung", ktkCara]]){
      const d = buat(k); if (!d) continue;
      document.body.appendChild(d);
      try{ B.push({ t:"kotak", jenis, kode:k, judul:ktkSeg(d.querySelector(".t1")), sub:ktkSeg(d.querySelector(".t2")), isi:await ktkBlok(d.querySelector(".ktk-isi")) }); } finally { d.remove(); }
    }
    if (i % 3 === 2) await new Promise(r=>setTimeout(r, 0));
  }
  return B;
}

/* ---------------- tombol unduh di dalam kotak */
{ const _o = window.openDrawer;
  window.openDrawer = function(h, b, l){ const r = _o.apply(this, arguments);
    const m = />\s*(\d[\d.]*) · Tingkat \d/.exec(h), k = m && m[1], bar = $("#ktkBar"); if (!bar) return r;
    const ya = !!k && !S.gab && ktkAda(k) && !!unduhMenu(); bar.hidden = !ya; if (ya){ KTK.akhir = k; bar.dataset.kode = k; }
    return r; }; }
async function unduhKotak(format, mode){ const k = $("#ktkBar").dataset.kode; await unduh(format, mode, k); }
document.addEventListener("DOMContentLoaded", ()=>{
  const s = $("#uKotak"); s.value = KTK.pilih; if (!s.value) s.value = KTK.pilih = "semua";
  s.onchange = ()=>{ KTK.pilih = s.value; try{ localStorage.setItem("monev_kotak261", s.value); }catch(e){} };
  $("#ktkBar").addEventListener("click", e=>{ const b = e.target.closest("[data-f]"); if (b) unduhKotak(b.dataset.f, b.dataset.m); });
});
