/* v2.33.0 — laci yang lebih hidup dan bersusun: daftar isi bernomor, bab yang muncul saat digulir, tindakan,
   cara membuktikan sendiri, dan adegan bergerak per tema. Tidak ada angka baru; semua teks data diambil dari jawabannya. */
"use strict";
(function(){
  const BAB = [["inti","💡","Intinya"],["analogi","🧩","Analogi"],["gambar","🎬","Gambar bergerak"],["asal","🧮","Asal dan cara hitung"],
    ["banding","📊","Perbandingan"],["konteks","📍","Tempatnya di jawaban"],["waspada","⚠️","Yang diwaspadai"],["tindak","✅","Artinya untuk keputusan"],
    ["bukti","🔍","Buktikan sendiri"],["ingat","🧠","Supaya diingat"]];
  const tenang = ()=> matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- adegan per tema (SVG + CSS) */
  const ulang = (n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
  const svg = (isi, ket)=>`<svg class="lh-svg" viewBox="0 0 320 160" role="img" aria-label="${ket}">${isi}</svg>`;
  const ADEG = {
    prediksi: ()=>svg(`<rect width="320" height="160" rx="14" fill="url(#lhL)"/><circle class="lh-putar" cx="262" cy="40" r="20" fill="#fbbf24" stroke="#fde68a" stroke-width="8" stroke-dasharray="3 7"/>
      <g class="lh-geser"><ellipse cx="110" cy="48" rx="52" ry="22" fill="#fff"/><ellipse cx="140" cy="38" rx="30" ry="22" fill="#fff"/>${ulang(7,i=>`<path class="lh-hujan" style="--i:${i}" d="M${72+i*14} 72 l-5 14" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>`)}</g>
      <path class="lh-garis" pathLength="1" d="M20 140 C70 130 90 100 140 112 S220 120 300 74" fill="none" stroke="#0f766e" stroke-width="4"/><path class="lh-kipas" d="M180 112 L300 54 L300 100 Z" fill="#0f766e" opacity=".18"/>`,"Awan bergerak dan garis perkiraan yang melebar ke depan"),
    diagnostik: ()=>svg(`<rect width="320" height="160" rx="14" fill="#f5f3ff"/>${ulang(6,i=>`<rect class="lh-tumbuh" style="--i:${i}" x="${30+i*45}" y="${140-[40,55,48,104,60,52][i]}" width="28" height="${[40,55,48,104,60,52][i]}" rx="5" fill="${i===3?"#f472b6":"#a5b4fc"}"/>`)}
      <g class="lh-cari"><circle cx="60" cy="60" r="30" fill="rgba(255,255,255,.45)" stroke="#4338ca" stroke-width="6"/><path d="M82 82 l26 26" stroke="#4338ca" stroke-width="9" stroke-linecap="round"/></g>`,"Kaca pembesar menyusuri batang sampai berhenti di yang menonjol"),
    deskriptif: ()=>svg(`<rect width="320" height="160" rx="14" fill="#ecfeff"/>${ulang(12,i=>{const t=[30,44,38,70,52,92,60,48,80,56,100,34][i];return `<rect class="lh-tumbuh" style="--i:${i}" x="${16+i*25}" y="${140-t}" width="17" height="${t}" rx="4" fill="#22a7bd"/>`;})}<rect class="lh-pindai" x="0" y="8" width="14" height="140" fill="#fff" opacity=".65"/>`,"Pemindai memotret dua belas bulan"),
    banding: ()=>svg(`<rect width="320" height="160" rx="14" fill="#fefce8"/>${[[70,70,"#93b6c6"],[150,96,"#d9b7a6"],[230,118,"#4d9e8a"]].map((a,i)=>`<g class="lh-tumbuh" style="--i:${i*3}"><rect x="${a[0]}" y="${140-a[1]}" width="34" height="${a[1]}" rx="17" fill="${a[2]}"/><circle cx="${a[0]+17}" cy="${140-a[1]+17}" r="9" fill="#fff"/></g>`).join("")}<path class="lh-garis" pathLength="1" d="M87 62 L167 36 L247 14" stroke="#ca8a04" stroke-width="3" fill="none" stroke-dasharray="1"/><path d="M30 20 V142 M30 30 h12 M30 58 h8 M30 86 h12 M30 114 h8" stroke="#78716c" stroke-width="3"/>`,"Tiga tinggi badan diukur berdampingan"),
    hutang: ()=>svg(`<rect width="320" height="160" rx="14" fill="#fff7ed"/>${ulang(5,i=>`<g class="lh-jatuh" style="--i:${i}"><rect x="${96+(i%2)*8}" y="${118-i*20}" width="110" height="24" rx="4" fill="#fff" stroke="#fb923c" stroke-width="2"/><path d="M${108+(i%2)*8} ${130-i*20}h62" stroke="#fdba74" stroke-width="4"/></g>`)}<g class="lh-ayun"><circle cx="260" cy="66" r="30" fill="#fff" stroke="#9a3412" stroke-width="5"/><path class="lh-jarum" d="M260 66 V44 M260 66 h15" stroke="#9a3412" stroke-width="5" stroke-linecap="round"/></g>`,"Bon bertumpuk sementara jam terus berjalan"),
    kendali: ()=>svg(`<rect width="320" height="160" rx="14" fill="#f0fdf4"/><rect x="188" y="20" width="12" height="122" fill="#166534"/><rect x="262" y="20" width="12" height="122" fill="#166534"/><rect x="188" y="14" width="86" height="14" rx="5" fill="#166534"/>
      ${ulang(5,i=>`<g class="lh-antre" style="--i:${i}"><rect x="0" y="92" width="34" height="44" rx="5" fill="#fff" stroke="${i===2?"#dc2626":"#86efac"}" stroke-width="3"/><text x="17" y="121" text-anchor="middle" font-size="20">${i===2?"❗":"✔"}</text></g>`)}<rect class="lh-laser" x="200" y="30" width="62" height="4" fill="#22c55e"/>`,"Dokumen melewati pemindai dan satu ditandai"),
    rasio: ()=>svg(`<rect width="320" height="160" rx="14" fill="#f8fafc"/><g class="lh-timbang"><path d="M70 54 H250" stroke="#334155" stroke-width="7" stroke-linecap="round"/><path d="M70 54 l-26 46 h52z M250 54 l-26 46 h52z" fill="none" stroke="#94a3b8" stroke-width="2"/><rect x="42" y="96" width="56" height="12" rx="6" fill="#22a7bd"/><rect x="222" y="96" width="56" height="12" rx="6" fill="#f59e0b"/><circle cx="70" cy="88" r="9" fill="#22a7bd"/><circle cx="240" cy="90" r="7" fill="#f59e0b"/><circle cx="258" cy="90" r="7" fill="#f59e0b"/></g><path d="M160 54 L140 142 h40z" fill="#334155"/>`,"Timbangan bergoyang mencari seimbang"),
    skenario: ()=>svg(`<rect width="320" height="160" rx="14" fill="#eef2ff"/>${[["#dc2626","M20 118 C110 112 200 66 300 30"],["#4f46e5","M20 118 C110 112 210 92 300 78"],["#16a34a","M20 118 C110 116 210 118 300 122"]].map((a,i)=>`<path class="lh-garis" style="animation-delay:${i*.5}s" pathLength="1" d="${a[1]}" fill="none" stroke="${a[0]}" stroke-width="5" stroke-linecap="round"/>`).join("")}<g class="lh-dadu"><rect x="42" y="24" width="44" height="44" rx="10" fill="#fff" stroke="#4f46e5" stroke-width="3"/>${[[54,36],[74,56],[64,46]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#4f46e5"/>`).join("")}</g><text class="lh-apung" x="150" y="52" font-size="34">☂️</text>`,"Tiga jalan kemungkinan bercabang"),
    tindakan: ()=>svg(`<rect width="320" height="160" rx="14" fill="#fff1f2"/>${[60,42,24,9].map((r,i)=>`<circle cx="210" cy="80" r="${r}" fill="${i%2?"#fff":"#fb7185"}"/>`).join("")}<g class="lh-panah"><path d="M40 80 H206" stroke="#1e293b" stroke-width="5"/><path d="M212 80 l-18-9 v18z" fill="#1e293b"/><path d="M40 80 l-16-12 M40 80 l-16 12 M56 80 l-16-12 M56 80 l-16 12" stroke="#1e293b" stroke-width="4"/></g>${ulang(8,i=>`<circle class="lh-ledak" style="--x:${Math.round(Math.cos(i*.785)*52)}px;--y:${Math.round(Math.sin(i*.785)*52)}px" cx="212" cy="80" r="4" fill="#f59e0b"/>`)}`,"Anak panah tepat mengenai sasaran"),
    mutu: ()=>svg(`<rect width="320" height="160" rx="14" fill="#f0f9ff"/>${ulang(18,i=>`<g class="lh-cek" style="--i:${i}"><rect x="${28+(i%6)*46}" y="${22+Math.floor(i/6)*42}" width="34" height="30" rx="7" fill="#fff" stroke="#7dd3fc" stroke-width="2"/><path d="M${37+(i%6)*46} ${37+Math.floor(i/6)*42} l6 6 l11-12" fill="none" stroke="${i===10?"#dc2626":"#16a34a"}" stroke-width="4"/></g>`)}`,"Pemeriksaan satu per satu"),
    gabungan: ()=>svg(`<rect width="320" height="160" rx="14" fill="#ecfeff"/><path d="M40 20 h50 v20 h-14" fill="none" stroke="#475569" stroke-width="10"/>${ulang(4,i=>`<circle class="lh-tetes" style="--i:${i}" cx="76" cy="46" r="5" fill="#0ea5e9"/>`)}<svg x="60" y="52" width="180" height="92"><g class="lh-air"><path class="lh-ombak" d="M-180 34 q22-12 45 0 t45 0 t45 0 t45 0 t45 0 t45 0 t45 0 t45 0 V100 H-180z" fill="#38bdf8"/></g></svg><path d="M60 50 V144 H240 V50" fill="none" stroke="#334155" stroke-width="7" stroke-linejoin="round"/>${ulang(3,i=>`<circle class="lh-keluar" style="--i:${i}" cx="248" cy="134" r="5" fill="#0369a1"/>`)}<text x="270" y="40" font-size="28" class="lh-apung">🏥</text>`,"Bak diisi keran dan dialirkan keluar"),
  };
  const DEFS = `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="lhL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bae6fd"/><stop offset="1" stop-color="#f0fdfa"/></linearGradient></defs></svg>`;
  const adegan = t => `<div class="lh-adegan">${DEFS}${(ADEG[t]||ADEG.gabungan)()}</div>`;

  /* ---------------- laci angka: susun per bab */
  function babDari(el){
    const c = el.classList, h = (el.querySelector(":scope > h4")||{}).textContent || "";
    if (c.contains("rchero") || c.contains("tl-inti") || /Intinya/.test(h)) return "inti";
    if (c.contains("tl-analogi")) return "analogi";
    if (c.contains("ad") || c.contains("tl-cincin") || c.contains("tl-koin") || c.contains("tl-bintik") || c.contains("tl-garis") || el.querySelector(":scope > .ad")) return "gambar";
    if (c.contains("tl-alur") || /Dari mana|Urutan lengkap|dipakai|Rumus|Angka terkait|Sumber data|Batas penjelasan/.test(h)) return "asal";
    if (el.querySelector(":scope > .rcb")) return "banding";
    if (/Di kalimat|juga muncul/.test(h)) return "konteks";
    if (/diwaspadai|perlu diingat/.test(h)) return "waspada";
    if (c.contains("tl-ingat")) return "ingat";
    return "gambar";
  }
  function kotak(judul, isi){ const d = document.createElement("div"); d.className = "rcan lh-tambah"; d.innerHTML = `<h4>${judul}</h4>${isi}`; return d; }
  function tindak(j){
    const li = a => a.map((x,i)=>`<li style="--i:${i}">${esc(x)}</li>`).join("");
    return kotak("✅ Jawaban utuh dan tindakannya", `<p><b>Jawaban:</b> ${esc(j.ringkasan)}</p>${j.rekomendasi.length?`<ol class="lh-langkah">${li(j.rekomendasi)}</ol>`:""}${j.risiko.length?`<p><b>Bila diabaikan:</b> ${esc(j.risiko[0])}</p>`:""}`);
  }
  function bukti(j){
    const ws = j.ws === "pendapatan" ? "Pendapatan" : j.ws === "gabungan" ? "Gabungan" : "Belanja";
    const s = [`Buka ruang kerja ${ws}.`, j.jenis === "rinci" || j.jenis === "induk" ? `Cari kode rekening ${j.kode} (${j.nama}).` : j.jenis === "ppkom" ? `Saring menurut PPKOM ${j.nama}.` : "Lihat angka total di Ringkasan.",
      "Cocokkan tanggal potong datanya dengan yang tertulis di Batas data.", "Jumlahkan transaksi penyusunnya, lalu bandingkan dengan angka di laci ini.", "Bila berbeda, periksa BKU asli dan pemetaan kode sebelum memakai angkanya."];
    return kotak("🔍 Cara membuktikan angka ini sendiri", `<ol class="lh-langkah">${s.map((x,i)=>`<li style="--i:${i}">${esc(x)}</li>`).join("")}</ol><small>${esc(j.sumber)}</small>`);
  }
  function susun(tl){
    const j = TL_A.j; if (!j || tl.dataset.lh) return; tl.dataset.lh = 1;
    const atas = [...tl.children].filter(x=>x.matches(".tl-mundur, .btn")), isi = [...tl.children].filter(x=>!atas.includes(x));
    const g = {}; isi.forEach(x=>(g[babDari(x)] = g[babDari(x)] || []).push(x));
    g.tindak = [tindak(j)]; g.bukti = [bukti(j)];
    g.gambar = g.gambar || []; const a = document.createElement("div"); a.innerHTML = adegan(j.tema); g.gambar.unshift(a.firstElementChild);
    const ada = BAB.filter(b=>g[b[0]] && g[b[0]].length);
    const nav = document.createElement("nav"); nav.className = "lh-nav";
    nav.innerHTML = `<i class="lh-maju"></i><div>${ada.map((b,i)=>`<button type="button" data-b="${b[0]}"><b>${i+1}</b>${b[1]} ${b[2]}</button>`).join("")}</div>`;
    tl.append(...atas, nav);
    ada.forEach((b,i)=>{ const s = document.createElement("section"); s.className = "lh-bab"; s.dataset.b = b[0];
      s.innerHTML = `<h3><span>${i+1}</span>${b[1]} ${b[2]}</h3>`; s.append(...g[b[0]]); tl.appendChild(s); });
    nav.addEventListener("click", e=>{ const t = e.target.closest("button[data-b]"); if (!t) return; e.stopPropagation();
      tl.querySelector(`.lh-bab[data-b="${t.dataset.b}"]`).scrollIntoView({ behavior: tenang() ? "auto" : "smooth", block:"start" }); });
    hidupkan(tl);
  }
  let pengamat = null;
  function hidupkan(tl){
    const badan = $("#dBody"), bab = [...tl.querySelectorAll(".lh-bab")];
    if (pengamat) pengamat.disconnect();
    if (tenang() || !window.IntersectionObserver) bab.forEach(b=>b.classList.add("tampak"));
    else { pengamat = new IntersectionObserver(es=>es.forEach(e=>{ if (e.isIntersecting) e.target.classList.add("tampak"); }), { root:badan, threshold:0.04 }); bab.forEach(b=>pengamat.observe(b)); }
    badan.onscroll = ()=>{ const m = tl.querySelector(".lh-maju"); if (!m) return;
      m.style.width = Math.min(100, (badan.scrollTop + badan.clientHeight) / badan.scrollHeight * 100) + "%";
      let kini = bab[0]; bab.forEach(b=>{ if (b.offsetTop - badan.scrollTop < badan.clientHeight * 0.4) kini = b; });
      tl.querySelectorAll(".lh-nav button").forEach(t=>t.classList.toggle("kini", t.dataset.b === kini.dataset.b)); };
    badan.onscroll();
    const hero = tl.querySelector(".rchero");
    if (hero && !tenang()) hero.insertAdjacentHTML("beforeend", `<span class="lh-kembang" aria-hidden="true">${ulang(14,i=>`<i style="--i:${i};--x:${(i*47)%100}%;--d:${(i%7)*.18}s">${["✨","•","◆"][i%3]}</i>`)}</span>`);
  }
  /* cerita "Jelaskan jawaban ini": adegan bergerak sesuai tema */
  function cerita(el){
    const p = el.querySelector(".cj-panggung"); if (!p || !TL_A.j || el.dataset.lh) return; el.dataset.lh = 1;
    p.insertAdjacentHTML("afterend", adegan(TL_A.j.tema)); p.remove();
  }
  const _buka = window.openDrawer;
  window.openDrawer = function(){
    _buka.apply(this, arguments);
    const badan = $("#dBody"); badan.onscroll = null;
    const tl = badan.querySelector(".tl"), cj = badan.querySelector(".cj");
    try { if (tl) susun(tl); if (cj) cerita(cj); } catch (e){ console.error("laci_hidup", e); }
  };
})();
