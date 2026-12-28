/* Monev P3A v2.27.0 — laci penjelasan untuk setiap angka di jawaban Tanya Analis.
   Asal angka hanya diambil dari data jawaban itu sendiri (kotak data, cara hitung, tabel, grafik, fakta).
   Bila angka tidak tersimpan sebagai hasil hitung, laci mengatakannya terus terang; tidak ada asal yang dikarang. */
"use strict";
const TL_A = { j:null, kand:[], tumpuk:[] };
const TL_BLN = "Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember";
const TL_RE = new RegExp(
  "(\\d{1,2}\\s(?:" + TL_BLN + "|(?:Jan|Feb|Mar|Apr|Jun|Jul|Agu|Sep|Okt|Nov|Des)(?![a-z]))(?:\\s20\\d\\d)?|\\d{1,2}[/-]\\d{1,2}[/-]20\\d\\d)" +           // 1 tanggal
  "|((?<![\\w.,/])\\d+/[A-Z]{2,}[\\w./-]*|(?<![\\w.,])[1-9](?:\\.\\d{1,4}){3,}(?!\\w)|(?<![\\w.,])[1-9](?:\\.\\d{1,2})+(?!\\d))" + // 2 nomor bukti & kode rekening (dilewati)
  "|((?<![\\w.,])0\\.\\d+)" +                                                                      // desimal bertitik (rumus)
  "|((?:[−-]\\s?)?Rp\\s?[−-]?\\d+(?:\\.\\d{3})*(?:,\\d+)?(?:\\s?(?:triliun|miliar|juta|ribu|jt|rb|M|T)(?![\\w]))?" +  // 3 rupiah
  "|(?:(?<!\\d)[−-])?(?<![\\w,.])\\d+(?:\\.\\d{3})*(?:,\\d+)?(?:\\s?%|\\s?(?:triliun|miliar|juta|ribu|jt|rb|M)(?![\\w]))?)", "g");  // 3 angka
const TL_KALI = { triliun:1e12, T:1e12, miliar:1e9, M:1e9, juta:1e6, jt:1e6, ribu:1e3, rb:1e3 };

function tlUrai(s){
  s = s.replace(/^0\.(\d+)$/, "0,$1");
  const rp = /Rp/.test(s), pct = /%/.test(s), m = /(\d+(?:\.\d{3})*)(?:,(\d+))?\s?(triliun|miliar|juta|ribu|jt|rb|M|T)?/.exec(s);
  if (!m) return null;
  const kali = TL_KALI[m[3]] || 1, des = (m[2]||"").length;
  const v = parseFloat(m[1].replace(/\./g,"") + (m[2] ? "." + m[2] : "")) * kali;
  return { v, tol: 0.5 * Math.pow(10,-des) * kali + 1e-9, u: pct ? "pct" : (rp || kali > 1) ? "rp" : "n", neg: /[−-]/.test(s), bulat: kali > 1 || des > 0 };
}
function tlSatuanCocok(a, b){ return a === "rp" ? b === "rp" : a === "pct" ? b === "pct" : b !== "rp" && b !== "pct"; }

/* ---- daftar semua angka yang punya asal ---- */
function tlKandidat(j){
  const K = [], t = (o)=>{ if (typeof o.nilai === "number" && isFinite(o.nilai)) K.push(o); };
  j.hitung.langkah.forEach(x=>t({ j:"langkah", pri:0, nama:x.nama, label:x.label, nilai:x.nilai, u:x.u||"rp", x }));
  j.hitung.masuk.forEach(x=>t({ j:"masuk", pri:1, nama:x.nama, label:x.label, nilai:x.nilai, u:x.u||"rp", x }));
  j.data.forEach((x,i)=>t({ j:"data", pri:2, ref:"d"+i, label:x.label, nilai:x.nilai, u:x.u||"rp" }));
  (j.fakta||[]).forEach(x=>t({ j:"fakta", pri:3, label:x.label, nilai:x.nilai, u:x.u, asal:x.asal }));
  j.tabel.forEach((tb,a)=>tb.isi.forEach((r,b)=>r.forEach((v,c)=>{ if (tb.u[c] !== "s") t({ j:"tabel", pri:4, ref:`t${a}.${b}.${c}`, label:`${tb.kepala[c]} · ${r[0]}`, nilai:v, u:tb.u[c], tb:a, baris:b, kol:c }); })));
  j.grafik.forEach((g,a)=>{ g.seri.forEach((s,k)=>s.nilai.forEach((v,i)=>t({ j:"grafik", pri:5, ref:`g${a}.${k}.${i}`, label:`${s.nama} · ${g.label[i]}`, nilai:v, u:/%|persen/i.test(g.judul)?"pct":"rp", g:a, seri:k, i })));
    if (g.garis) t({ j:"grafik", pri:5, ref:`g${a}.g`, label:g.garis.nama, nilai:g.garis.nilai, u:/%|persen/i.test(g.judul)?"pct":"rp", g:a }); });
  return K;
}
function tlCari(p, kalimat){
  const kata = new Set(String(kalimat||"").toLowerCase().match(/[a-z]{4,}/g) || []);
  const skor = k=>{ const w = String(k.label).toLowerCase().match(/[a-z]{4,}/g) || []; return w.filter(x=>kata.has(x)).length; };
  return TL_A.kand.filter(k=>tlSatuanCocok(p.u, k.u) && Math.abs(Math.abs(k.nilai) - p.v) <= (k.u === "rp" ? Math.max(p.tol, 1) : k.u === "pct" || !Number.isInteger(k.nilai) ? Math.max(p.tol, 0.0501) : p.tol))
    .map(k=>({ k, s: skor(k), d: Math.abs(Math.abs(k.nilai) - p.v), n: (k.nilai < 0) === p.neg ? 0 : 1 }))
    .sort((a,b)=> (a.d > p.tol/2) - (b.d > p.tol/2) || b.s - a.s || a.n - b.n || a.k.pri - b.k.pri || a.d - b.d).map(x=>x.k);
}

function tlKata4(s){ return String(s||"").toLowerCase().match(/[a-z]{4,}/g) || []; }
function tlSejalan(label, kalimat){ const k = new Set(tlKata4(kalimat)); return tlKata4(label).some(x=>k.has(x)); }
/* angka yang memang bukan hasil hitung data: pengandaian di pertanyaan, jendela pengamatan, ambang, skala */
function tlKetetapan(el, teks, kalimat){
  if (el.closest("h2.tn-h")) return "tanya";
  const td = el.closest("td");
  if (td){ const tb = [...document.querySelectorAll("article.tn-jawab .tw table")].indexOf(td.closest("table")); if (tb >= 0 && TL_A.j.tabel[tb].u[td.cellIndex] === "s") return "uraian"; }
  const h2 = document.querySelector("article.tn-jawab h2.tn-h");
  if (h2 && [...h2.querySelectorAll(".tnA")].some(x=>x.textContent === teks) && /%|hari|Rp/.test(kalimat)) return "tanya";
  const i = kalimat.indexOf(teks), sesudah = i < 0 ? "" : kalimat.slice(i + teks.length, i + teks.length + 30), sebelum = i < 0 ? "" : kalimat.slice(Math.max(0,i-30), i);
  if (/^\s*(hari|bulan|minggu|tahun)(\s\w+)?\s(terakhir|ke depan)|^\s*minggu|^\s*(rekening\s)?terbesar/i.test(sesudah)) return "jendela";
  if (/(ambang|di bawah|di atas|rentang|maks\.?|minimal|maksimal|lebih dari|dibatasi|batas|≤|≥|<|>|s\.d\.)\s*[−-]?$/i.test(sebelum)) return "ambang";
  if (/ambang[^.;]{0,30}$/i.test(sebelum) || (/^Ambang/i.test(kalimat) && /^0,\d+$/.test(teks))) return "ambang";
  if ((/dari\s*$/i.test(sebelum) && teks === "100") || (/\(0[–-]100\)/.test(kalimat) && (teks === "0" || teks === "100"))) return "skala";
  if (teks === "Rp 1.000" && /per\s*$/i.test(sebelum)) return "skala";
  if (teks === "Rp 1.000" && /setiap/i.test(sebelum)) return "skala";
  return null;
}

/* ---- bungkus angka di jawaban ---- */
function tlPasang(box, j){
  TL_A.j = j; TL_A.kand = tlKandidat(j); TL_A.tumpuk = [];
  const art = box.querySelector("article.tn-jawab"); if (!art) return;
  const tandai = (el, ref)=>{ if (el) el.dataset.ref = ref; };
  art.querySelectorAll(".tn-data > .tn-kotak b").forEach((e,i)=>tandai(e, "d"+i));
  art.querySelectorAll(".tn-masuk .tn-kotak b").forEach((e,i)=>tandai(e, "m:"+j.hitung.masuk[i].nama));
  art.querySelectorAll(".tn-langkah li > b").forEach((e,i)=>tandai(e, "l:"+j.hitung.langkah[i].nama));
  art.querySelectorAll(".tw table").forEach((tb,a)=>tb.querySelectorAll("tbody tr").forEach((tr,b)=>[...tr.children].forEach((td,c)=>{ if (j.tabel[a] && j.tabel[a].u[c] !== "s") tandai(td, `t${a}.${b}.${c}`); })));
  const simpul = [], w = document.createTreeWalker(art, NodeFilter.SHOW_TEXT);
  while (w.nextNode()){ const n = w.currentNode; if (!n.parentElement.closest("svg,button,.tn-meta,h4 button")) simpul.push(n); }
  simpul.forEach(n=>{
    const s = n.nodeValue; TL_RE.lastIndex = 0; let m, akhir = 0; const f = document.createDocumentFragment();
    while ((m = TL_RE.exec(s))){
      if (m[2]) continue;
      f.appendChild(document.createTextNode(s.slice(akhir, m.index)));
      const e = document.createElement("span"); e.className = "tnA" + (m[1] ? " tgl" : ""); e.textContent = m[0]; e.tabIndex = 0; e.setAttribute("role","button"); e.title = "Klik untuk penjelasan";
      f.appendChild(e); akhir = m.index + m[0].length;
    }
    if (akhir){ f.appendChild(document.createTextNode(s.slice(akhir))); n.parentNode.replaceChild(f, n); }
  });
  /* batang & titik grafik */
  art.querySelectorAll("figure.tn-fig").forEach(fig=>{
    const cap = fig.querySelector("figcaption"), a = j.grafik.findIndex(g=>cap && g.judul === cap.textContent.trim()); if (a < 0) return;
    const g = j.grafik[a];
    fig.querySelectorAll("svg rect, svg circle").forEach(el=>{ const t = el.querySelector("title"); if (!t) return;
      for (let k=0;k<g.seri.length;k++) for (let i=0;i<g.label.length;i++)
        if (g.seri[k].nilai[i] !== null && t.textContent === `${g.label[i]} · ${g.seri[k].nama}: ${tnAngka(g.seri[k].nilai[i],2)}`){ el.dataset.ref = `g${a}.${k}.${i}`; el.classList.add("tnA-g"); el.setAttribute("tabindex","0"); return; } });
  });
  art.insertAdjacentHTML("afterbegin", `<div class="tnA-petunjuk"><span>👆</span> Setiap angka yang bergaris bawah bisa diklik untuk melihat asal, arti, dan analoginya.</div>`);
  const klik = ev=>{
    const el = ev.target.closest(".tnA, .tnA-g, [data-ref]"); if (!el || !art.contains(el)) return;
    ev.preventDefault(); TL_A.tumpuk = []; tlBuka(tlDariElemen(el));
  };
  art.addEventListener("click", klik);
  art.addEventListener("keydown", e=>{ if ((e.key === "Enter" || e.key === " ") && e.target.closest(".tnA,.tnA-g")) klik(e); });
}
function tlKalimat(el){
  const blok = el.closest("li, p, h2, figcaption, .tn-kotak, td, .tn-simpul") || el.parentElement;
  let s = blok.textContent.replace(/\s+/g," ").trim();
  if (blok.matches(".tn-langkah li")){ const c = [...blok.children].map(x=>x.textContent.trim()); return `${c[0]}: ${c[1]} ${c[2]}`; }
  if (blok.matches(".tn-kotak")) return `${blok.firstElementChild.textContent}: ${blok.lastElementChild.textContent}`;
  if (blok.tagName === "TD"){ const tr = blok.parentElement; s = `${tr.firstElementChild.textContent}: ${blok.textContent}`; }
  const teks = el.textContent;
  const bagian = s.split(/(?<=[.;!?])\s+(?=[A-Z(])/); return bagian.find(x=>x.includes(teks)) || s;
}
function tlDariElemen(el){
  const j = TL_A.j, sec = el.closest("section"), judul = sec && sec.querySelector("h4") ? sec.querySelector("h4").textContent : "Pertanyaan";
  if (el.classList.contains("tnA-g")){ const k = TL_A.kand.find(x=>x.ref === el.dataset.ref); return { teks: tnNilai(k.nilai, k.u), k, lain:[], bagian:"Grafik", kalimat:k.label }; }
  const host = el.closest("[data-ref]"), teks = (el.classList.contains("tnA") ? el : host).textContent.trim(), kalimat = tlKalimat(el.classList.contains("tnA") ? el : host);
  if (el.classList.contains("tgl")) return { teks, tgl:true, bagian:judul, kalimat };
  const p = tlUrai(teks);
  let k = null, lain = [];
  if (host){ const r = host.dataset.ref; k = r.startsWith("m:") || r.startsWith("l:") ? TL_A.kand.find(x=>x.nama === r.slice(2) && x.j === (r[0]==="m"?"masuk":"langkah")) : TL_A.kand.find(x=>x.ref === r);
    /* pastikan angka yang diklik memang nilai kotak itu (label bisa memuat angka lain) */
    if (k && p && !(tlSatuanCocok(p.u, k.u) && Math.abs(Math.abs(k.nilai)-p.v) <= Math.max(p.tol, k.u==="rp"?1:0.0501))) k = null; }
  if (!k && p && p.u === "n" && /^20\d\d$/.test(teks)) return { teks, tahun:+teks, bagian:judul, kalimat };
  const kode = el.closest(".tn-langkah code");
  if (p && kode){      // angka di dalam rumus: hanya boleh berasal dari bahan rumus itu; selain itu ia bilangan tetap
    const li = kode.closest("li"), lk = TL_A.kand.find(x=>x.j === "langkah" && x.nama === li.querySelector(":scope > b").dataset.ref.slice(2));
    k = tlOperand(lk).find(x=>tlSatuanCocok(p.u, x.u) && Math.abs(Math.abs(x.nilai)-p.v) <= Math.max(p.tol, x.u==="rp"?1:0.0501)) || null;
    if (!k) return { teks, tetap:"rumus", langkah:lk, bagian:judul, kalimat };
    return { teks, k, p, lain:[], bagian:judul, kalimat };
  }
  if (p){
    const kecil = p.u === "n" && p.v <= 100 && !p.bulat;
    const c = tlCari(p, kalimat).filter(x=>!kecil || tlSejalan(x.label, kalimat));
    if (!k) k = c[0] || null; lain = c.filter(x=>x !== k);
  }
  if (!k){ const t = tlKetetapan(el, teks, kalimat); if (t) return { teks, tetap:t, bagian:judul, kalimat }; }
  /* kotak data yang sama persis dengan hasil hitung: tampilkan rumusnya */
  if (k && (k.j === "data" || k.j === "tabel" || k.j === "grafik" || k.j === "fakta")){
    const h = TL_A.kand.find(x=>(x.j==="langkah"||x.j==="masuk") && x.u === k.u && Math.abs(x.nilai - k.nilai) < 0.005);
    if (h){ lain = [k, ...lain.filter(x=>x!==h)]; k = h; }
  }
  return { teks, k, p, lain, bagian:judul, kalimat };
}

/* ---- isi laci ---- */
function tlPenuh(v,u){
  if (u === "rp") return (v<0?"−":"") + "Rp " + Math.abs(v).toLocaleString("id-ID",{maximumFractionDigits:0});
  return tnNilai(v,u);
}
function tlAnalogi(label, v, u){
  const l = String(label||"").toLowerCase();
  const A = [
    [/kumulatif/, "📒", "Seperti buku catatan berjalan: selisih tiap bulan dijumlahkan sejak Januari. Uang yang sudah ada sebelum Januari (saldo awal) belum masuk hitungan ini."],
    [/saldo|kas\b|kas /, "🛁", "Kas itu seperti air di bak mandi. Pendapatan adalah keran yang mengisi, belanja adalah lubang yang mengalirkan keluar, saldo awal adalah air yang sudah ada sejak kemarin. Yang menentukan bak kering atau tidak adalah tinggi air, bukan deras keran pada satu jam saja."],
    [/sisa|belum terpakai|ruang/, "📶", "Seperti sisa kuota internet: yang penting bukan hanya berapa sisanya, tetapi cukup atau tidak sampai masa aktifnya habis (31 Desember)."],
    [/proyeksi|perkiraan|batas (bawah|atas)|rentang|taksiran/, "🗺️", "Seperti perkiraan jam tiba di peta digital: dihitung dari perjalanan sejauh ini dan bisa berubah bila jalan macet. Ini taksiran, bukan kepastian."],
    [/hutang|utang/, "🧾", "Seperti bon warung: barang sudah dipakai, uangnya belum keluar. Selama belum dibayar, ia tetap harus disiapkan."],
    [/pagu|anggaran|target/, "🏁", u==="rp" && /target/.test(l) ? "Target itu garis finis pelari: menunjukkan sejauh mana harus sampai, bukan berapa yang sudah ditempuh." : "Pagu itu isi amplop belanja yang sudah disepakati: batas paling banyak yang boleh dipakai, bukan uang yang sudah keluar."],
    [/peringkat|urutan/, "🏆", "Seperti klasemen lomba: nomor 1 berarti paling besar. Peringkat menunjukkan posisi, bukan baik atau buruk."],
    [/transaksi|kali|frekuensi/, "🧾", "Seperti menghitung lembar struk belanja: banyaknya struk belum tentu sama dengan besarnya uang."],
    [/selisih|surplus|defisit|−|pendapatan.*belanja/, "⚖️", "Seperti timbangan: di satu sisi uang masuk, di sisi lain uang keluar. Selisih satu bulan hanya menggambarkan bulan itu, bukan isi dompet keseluruhan."],
    [/rata/, "🍚", "Seperti takaran beras harian: rata-rata meratakan hari ramai dan hari sepi, jadi satu bulan bisa jauh di atas atau di bawahnya."],
    [/waktu|hari|bulan utuh/, "📅", "Seperti kalender yang dicoret satu per satu: menunjukkan sejauh mana tahun sudah berjalan."],
    [/triwulan|(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)|bulanan|per bulan/, "⚡", "Seperti meteran listrik yang dibaca per periode: angka ini hanya mencatat pemakaian dalam rentang waktu yang disebut. Bandingkan dengan rentang yang sama panjang, jangan dengan setahun penuh."],
    [/pendapatan|penerimaan|diterima|setor/, "🚰", "Seperti air yang sudah tertampung dari keran: ini uang yang tercatat masuk, bukan janji atau tagihan yang belum dibayar pihak lain."],
    [/realisasi|terpakai|dibayar|pembayaran|belanja|nilai/, "🛒", "Seperti total di struk belanja: ini uang yang sudah tercatat keluar di buku kas. Rencana beli yang belum dibayar belum ada di struk."],
  ];
  A.push(
    [/median|p10|p90|jarak khas/, "📏", "Seperti berdiri di tengah antrean yang diurutkan dari yang terkecil: median ada tepat di tengah, P10 dekat ujung kecil, P90 dekat ujung besar. Satu nilai raksasa tidak menggesernya jauh."],
    [/variasi|pencilan|skor z/, "🎢", "Seperti naik wahana: makin besar angkanya, makin jauh naik turunnya dari kebiasaan. Yang menonjol perlu dilihat buktinya, belum tentu salah."],
    [/penyangga|skenario/, "☂️", "Seperti membawa payung saat cuaca belum pasti: disiapkan untuk kemungkinan yang lebih buruk, bukan ramalan bahwa itu pasti terjadi."],
    [/penghematan/, "🫙", "Seperti uang receh yang masuk toples: baru nyata bila benar-benar tidak jadi dikeluarkan. Sebelum itu masih perkiraan."],
    [/skor|tingkat/, "🩺", "Seperti skor pemeriksaan kesehatan: membantu menentukan siapa diperiksa lebih dulu, bukan vonis."],
    [/pemeriksaan|lulus|gagal|perlu dicek|bukti/, "🧳", "Seperti memeriksa barang satu per satu sebelum berangkat: yang dihitung adalah jumlah yang sudah dicocokkan dan yang masih perlu dilihat ulang."],
    [/tanggal|dibukukan|bergeser|menunggu/, "📅", "Seperti cap pos di amplop: yang dicatat adalah kapan dibukukan, belum tentu kapan barang atau jasanya diterima."],
    [/rekening|jumlah|banyak/, "🗂️", "Seperti menghitung map di rak arsip: angka ini banyaknya atau gabungan isi beberapa map. Buka mapnya untuk tahu mana yang paling berat."],
    [/kebutuhan/, "⛽", "Seperti memperkirakan bensin untuk sisa perjalanan: dihitung dari pemakaian sebelumnya, jadi perlu dicek lagi bila jalurnya berubah."],
    [/naik|turun|perubahan|posisi/, "🌡️", "Seperti termometer yang dibaca dua kali: yang dilihat adalah geraknya. Naik atau turun belum tentu baik atau buruk sebelum tahu sebabnya."]
  );
  /* v2.39.0: angka hitungan (kali, hari, banyaknya) tidak boleh diberi analogi uang */
  const cacah = u && u !== "rp" && u !== "pct";
  if (cacah && /berulang|kembar/.test(l)) return ["🧾", "Seperti menemukan beberapa struk bernominal persis sama: belum tentu tagihan ganda, jadi buktinya perlu dicocokkan satu per satu."];
  const c = A.find(a=>a[0].test(l) && !(cacah && (a[1] === "🛒" || a[1] === "🚰")));
  if (c) return [c[1], c[2]];
  if (u === "pct") return ["🔋", "Persen itu seperti indikator baterai HP: 100% berarti penuh, 50% separuh. Selalu tanyakan: baterai yang mana, alias dibagi apa."];
  if (u === "rp") return ["👛", "Bayangkan dompet rumah sakit: angka ini satu lembar catatan tentang uang yang berpindah atau direncanakan. Baca labelnya untuk tahu lembar yang mana."];
  return ["🔢", "Seperti angka di papan skor: maknanya tergantung pertandingan yang sedang dihitung. Baca labelnya lebih dulu."];
}
function tlDasar(k){
  if (!k || k.u !== "rp") return null;
  const F = TL_A.j.fakta || [], pend = TL_A.j.ws === "pendapatan", l = k.label.toLowerCase();
  const cari = re=>F.find(x=>re.test(x.label) && x.nilai > 0);
  let b = TL_A.j.ws === "gabungan" ? cari(/^Total pendapatan 20/) : cari(pend ? /^Target 20\d\d$/ : /^Pagu 20\d\d$/);
  if (!b || /^(pagu|target) /.test(l)) b = cari(/^Total (penerimaan|belanja) seluruh|^Total pendapatan 20/);
  if (!b || Math.abs(k.nilai) > b.nilai * 1.0001 || Math.abs(Math.abs(k.nilai) - b.nilai) < 1) return null;
  return b;
}
function tlVisual(k, v, u){
  if (u === "pct"){
    const a = Math.min(100, Math.abs(v));
    return `<div class="tl-cincin"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" class="dasar"/><circle cx="60" cy="60" r="50" class="isi" pathLength="100" style="--p:${a}"/><text x="60" y="66">${esc(tnNilai(v,"pct"))}</text></svg>
      <p>${Math.abs(v) > 100 ? "Lebih dari 100%: cincinnya penuh dan masih ada kelebihan." : `Dari 100 bagian yang sama besar, kira-kira <b>${Math.round(a)}</b> bagian.`}</p></div>`;
  }
  const b = tlDasar(k);
  if (b){
    const n = Math.abs(v) / b.nilai * 100, penuh = Math.floor(n), sebagian = n - penuh;
    let kotak = ""; for (let i=0;i<100;i++) kotak += `<i class="${i<penuh?"on":i===penuh&&sebagian>0.05?"sebagian":""}" style="--i:${i}"></i>`;
    return `<div class="tl-koin"><div class="kisi">${kotak}</div><p>Andaikan <b>${esc(b.label)}</b> (${tlPenuh(b.nilai,"rp")}) diperkecil menjadi <b>Rp 100.000</b>, maka angka ini tinggal <b class="tl-besar">Rp ${tnAngka(Math.round(n*1000),0)}</b>. Setiap kotak bernilai Rp 1.000.</p></div>`;
  }
  if (u === "n" && v >= 1 && v <= 60 && Number.isInteger(v)) return `<div class="tl-bintik">${Array.from({length:v},(_,i)=>`<i style="--i:${i}"></i>`).join("")}</div>`;
  return "";
}
function tlAcuan(nama){ return TL_A.kand.find(x=>x.nama === nama && (x.j === "masuk" || x.j === "langkah")); }
function tlOperand(k){ return [...new Set((k.x.rumus.match(/[A-Za-z_]\w*/g) || []))].map(tlAcuan).filter(Boolean); }
function tlKata(rumus){
  if (/max\s*\(/.test(rumus)) return "ambil yang terbesar";
  if (/min\s*\(/.test(rumus)) return "ambil yang terkecil";
  const a = [];
  if (/\*\*/.test(rumus)) a.push("pangkatkan"); if (/(?<!\*)\*(?!\*)/.test(rumus)) a.push("kalikan");
  if (/\//.test(rumus)) a.push("bagi"); if (/\+/.test(rumus)) a.push("jumlahkan"); if (/-/.test(rumus)) a.push("kurangkan");
  return a.join(", lalu ") || "pakai nilainya apa adanya";
}
function tlRantai(k){
  const urut = [], lihat = new Set();
  const jalan = x=>{ if (lihat.has(x.nama)) return; lihat.add(x.nama); if (x.j === "langkah") tlOperand(x).forEach(jalan); urut.push(x); };
  jalan(k); return urut;
}
function tlTombol(k){ const i = TL_A.kand.indexOf(k); return `<button type="button" class="tl-lompat" data-i="${i}">${esc(tnNilai(k.nilai,k.u))}</button>`; }
function tlBatang(judul, baris){
  const mx = Math.max(...baris.map(b=>Math.abs(b.v)), 1e-9);
  return `<div class="rcan" style="animation-delay:.3s"><h4>📊 ${esc(judul)}</h4>${baris.map((b,i)=>`<div class="rcb ${b.ini?"tl-ini":""}"><span>${esc(b.l)}</span><div><i class="${b.v<0?"neg":""}" style="width:${Math.max(1.5,Math.abs(b.v)/mx*100)}%;animation-delay:${i*70}ms"></i></div><small>${esc(tnNilai(b.v,b.u))}</small></div>`).join("")}</div>`;
}
function tlDeret(k){
  const j = TL_A.j;
  if (k.j === "grafik" && k.seri !== undefined){ const g = j.grafik[k.g], s = g.seri[k.seri]; return [`${s.nama}: ${g.judul}`, g.label.map((l,i)=>({ l, v:s.nilai[i], u:k.u, ini:i===k.i })).filter(b=>typeof b.v === "number")]; }
  if (k.j === "tabel"){ const t = j.tabel[k.tb]; if (t.isi.length > 1) return [`${t.kepala[k.kol]} dalam tabel "${t.judul}"`, t.isi.slice(0,24).map((r,i)=>({ l:r[0], v:r[k.kol], u:k.u, ini:i===k.baris })).filter(b=>typeof b.v === "number")]; }
  const m = new RegExp("^(.*?)\\s*(" + TL_BLN + ")\\s*(20\\d\\d)?$").exec(k.label);
  if (m && k.j === "fakta"){ const seri = (j.fakta||[]).filter(x=>{ const y = new RegExp("^(.*?)\\s*(" + TL_BLN + ")\\s*(20\\d\\d)?$").exec(x.label); return y && y[1] === m[1] && y[3] === m[3]; });
    if (seri.length > 1) return [`${m[1] || "Bulan demi bulan"} ${m[3]||""}`, seri.map(x=>({ l:x.label.replace(m[1],"").trim(), v:x.nilai, u:x.u, ini:x.label===k.label }))]; }
  const sama = TL_A.kand.filter(x=>x.j === (k.j === "langkah" ? "masuk" : k.j) && x.u === k.u && x !== k).slice(0,6);
  return sama.length ? ["Dibandingkan angka lain di jawaban ini (satuan sama)", [k, ...sama].map(x=>({ l:x.label, v:x.nilai, u:x.u, ini:x===k }))] : null;
}
function tlKutip(o){ const i = o.kalimat.indexOf(o.teks); return i < 0 ? esc(o.kalimat) : esc(o.kalimat.slice(0,i)) + `<mark>${esc(o.teks)}</mark>` + esc(o.kalimat.slice(i+o.teks.length)); }
function tlAn(ikon, judul, isi, tunda){ return isi ? `<div class="rcan" style="animation-delay:${tunda||0}s"><h4>${ikon} ${judul}</h4>${isi}</div>` : ""; }
function tlAnalogiKotak(ikon, teks){ return `<div class="mtanalogi tl-analogi"><span>${ikon}</span><div><b>Analogi sederhana</b><p>${esc(teks)}</p></div></div>`; }
function tlWaspada(label){
  const l = label.toLowerCase(), j = TL_A.j, a = [];
  if (/proyeksi|perkiraan|batas (bawah|atas)|rentang|taksiran|desember/.test(l)) a.push("Angka ini taksiran model dari data sampai tanggal potong. Kenyataan bisa berbeda.");
  if (/saldo|kas/.test(l)) a.push("Saldo kas memakai saldo awal yang diisi admin. Bila saldo awal keliru, angka kas ikut keliru.");
  if (/selisih|pendapatan − belanja|surplus|defisit/.test(l) && !/saldo/.test(l)) a.push("Selisih pendapatan dan belanja bukan saldo kas. Selisih negatif pada satu bulan belum berarti kas habis.");
  return a.concat(j.batas.slice(0,3));
}
function tlDaftar(a){ return a.length ? `<ul>${a.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>` : ""; }

const TL_TETAP = {
  tanya: ["Angka pengandaian", "Ditetapkan oleh pertanyaan", "🎬", "Seperti aturan main sebelum permainan dimulai: “andaikan hujan turun 3 hari”. Angkanya dipilih untuk menguji akibat, bukan diambil dari catatan.", "Angka ini bagian dari pertanyaannya sendiri (skenario atau satuan pembanding). Ia bukan hasil hitung dari BKU; yang dihitung dari BKU adalah akibatnya, di kotak Data dan Cara hitung."],
  jendela: ["Jendela pengamatan", "Seberapa jauh data dilihat", "🔭", "Seperti lebar jendela: makin lebar makin banyak yang terlihat, tetapi kejadian terbaru jadi kurang menonjol.", "Angka ini menentukan berapa banyak data yang dipakai (misalnya sekian hari, bulan, atau rekening). Ia pilihan cara analisis, bukan hasil hitung."],
  ambang: ["Ambang atau patokan", "Garis pembatas penilaian", "🚦", "Seperti garis pada termometer demam: angkanya sendiri bukan suhu pasien, hanya batas untuk memberi penilaian.", "Angka ini patokan yang ditetapkan aplikasi untuk menilai hasil. Ia bukan data BKU dan bukan ketentuan peraturan, kecuali kalimatnya menyebut demikian."],
  skala: ["Skala pembanding", "Ukuran penuh yang dipakai", "📏", "Seperti nilai rapor dari 100: angka penuhnya tetap, yang berubah adalah skornya.", "Angka ini ukuran penuh atau satuan pembanding, sehingga nilai lain mudah dibaca."],
  uraian: ["Bagian dari keterangan transaksi", "Teks asli pencatatan", "🏷️", "Seperti tulisan di bon belanja: nomor atau tanggal di keterangan membantu mengenali bonnya, bukan jumlah uang yang dibayar.", "Angka ini tertulis di dalam uraian atau keterangan baris tabel, disalin dari BKU. Ia bukan hasil hitung; nilai uangnya ada di kolom rupiah baris yang sama."],
  rumus: ["Bilangan tetap dalam rumus", "Alat hitung, bukan data", "🧰", "Seperti angka 12 saat mengubah tahun menjadi bulan: ia alat ubah satuan atau bobot, bukan uang.", "Angka ini tertulis tetap di dalam rumus dan tidak berasal dari BKU."],
};
function tlIsi(o){
  const j = TL_A.j, di = `<p class="tl-kutip">“${tlKutip(o)}”</p><small>Tertulis di bagian <b>${esc(o.bagian)}</b> pada pertanyaan “${esc(j.tanya)}”.</small>`;
  const hero = (lencana, besar, ket)=>`<div class="rchero"><span class="tl-lencana">${esc(lencana)}</span><div class="rcangka" id="tlAngka">${esc(besar)}</div><div>${esc(ket)}</div></div>`;
  const ad = jenis => window.ADEGAN ? ADEGAN.html({ jenis, teks:o.teks }) : "";
  if (o.tgl) return hero("Tanggal", o.teks, "Penanda waktu, bukan jumlah uang") + ad("kalender") + tlAnalogiKotak("📸", "Tanggal seperti cap waktu pada foto. Angka di jawaban memotret keadaan sampai tanggal potong data; yang terjadi sesudahnya belum ikut terlihat.")
    + `<div class="tl-garis"><span>1 Januari</span><div><i style="--p:${tlPosisi(o.teks)}%"></i></div><span>31 Desember</span></div>` + tlAn("📍","Di kalimat mana", di) + tlAn("⚠️","Yang perlu diingat", tlDaftar(j.batas.concat("Sumber: "+j.sumber)), .15);
  if (o.tahun) return hero("Tahun anggaran", o.teks, "Penanda tahun, bukan jumlah uang") + ad("kalender") + tlAnalogiKotak("📚", "Tahun seperti nomor jilid buku kas. Angka dari jilid berbeda boleh dibandingkan, asalkan rentang tanggalnya sepadan.")
    + tlAn("📍","Di kalimat mana", di) + tlAn("🗂️","Sumber data jawaban ini", `<p>${esc(j.sumber)}</p>`, .15);
  if (o.tetap){
    const [a,b,ik,an,p] = TL_TETAP[o.tetap], lk = o.langkah;
    const persen = lk && o.teks === "100" ? "Dikali 100 untuk mengubah pecahan menjadi persen: 0,25 × 100 = 25%." : "";
    return hero(a, o.teks, b) + tlAnalogiKotak(ik, an) + tlAn("💡","Intinya", `<p>${esc(p)}${persen ? " " + esc(persen) : ""}</p>`)
      + (lk ? tlAn("🧮","Rumus tempat ia dipakai", `<p><b>${esc(lk.label)}</b></p><div class="formula">${esc(lk.x.teks)}</div><p>Hasil: ${tlTombol(lk)}</p>`, .1) : "")
      + tlAn("📍","Di kalimat mana", di, .2);
  }
  const k = o.k;
  if (!k){
    const p = o.p, u = p ? p.u : "n", [ik, an] = tlAnalogi(o.kalimat, p ? p.v : 0, u);
    const dekat = TL_A.kand.filter(x=>(x.j==="langkah"||x.j==="masuk"||x.j==="data") && tlSejalan(x.label, o.kalimat)).slice(0,8);
    return hero("Angka dalam kalimat", o.teks, u === "pct" ? "Persentase yang disebut dalam analisis" : u === "rp" ? "Nilai rupiah yang disebut dalam analisis" : "Jumlah yang disebut dalam analisis")
      + tlAn("💡","Intinya", `<p>Angka <b>${esc(o.teks)}</b> menerangkan kalimat di bawah ini.</p>${di}`)
      + tlAnalogiKotak(ik, an) + (window.ADEGAN ? ADEGAN.dariTanya(o.kalimat, p ? p.v : 0, u, o.teks) : "")
      + tlAn("🧭","Batas penjelasan ini", "<p>Aplikasi memakai angka ini untuk menyusun kalimat, tetapi tidak menyimpan rincian langkah hitungnya pada jawaban ini. Karena itu rumusnya tidak ditampilkan, daripada ditebak.</p>", .1)
      + (dekat.length ? tlAn("🔗","Angka terkait yang punya rincian", dekat.map(x=>`<div class="tl-baris"><span>${esc(x.label)}</span>${tlTombol(x)}</div>`).join(""), .2) : "")
      + tlAn("⚠️","Yang perlu diingat", tlDaftar(j.batas.concat("Sumber: "+j.sumber)), .3);
  }
  const v = k.nilai, u = k.u, [ik, an] = tlAnalogi(k.label, v, u);
  const penuh = tlPenuh(v,u), singkat = o.p && o.p.bulat && penuh.replace(/^−/,"") !== o.teks.replace(/^−/,"");
  let asal = "", alur = "", rantai = "";
  if (k.j === "langkah"){
    const op = tlOperand(k);
    asal = `<p><b>${esc(k.label)}</b> adalah hasil hitung.${k.x.arti ? ` Artinya: ${esc(k.x.arti)}.` : ""} Caranya: ${esc(tlKata(k.x.rumus))}.</p><div class="formula">${esc(k.x.teks)}</div>`;
    alur = `<div class="tl-alur">${op.map((x,i)=>`<div class="rcsimpul" style="animation-delay:${i*.25}s"><span>${x.j==="masuk"?"📥":"⚙️"}</span><div><b>${esc(x.label)}</b><small>${tlTombol(x)}</small></div></div>`).join('<div class="tl-op">dengan</div>')}
      <div class="rcpipa" style="animation-delay:${op.length*.25}s"><i></i></div><div class="tl-mesin" style="animation-delay:${op.length*.25}s"><span>⚙️</span> ${esc(tlKata(k.x.rumus))}</div><div class="rcpipa" style="animation-delay:${op.length*.25+.2}s"><i></i></div>
      <div class="rcsimpul akhir" style="animation-delay:${op.length*.25+.4}s"><span>🎯</span><div><b>${esc(k.label)}</b><small>${esc(penuh)}</small></div></div></div>`;
    const r = tlRantai(k);
    if (r.length > 1) rantai = `<div class="rcan" style="animation-delay:.2s"><h4>🪜 Urutan lengkap, dari angka mentah sampai hasil</h4>${steps(r.map(x=>({ t:esc(x.label), d:x.j==="masuk" ? esc("Angka masukan" + (x.x.sumber ? " · sumber: "+x.x.sumber : "")) : esc(x.x.teks), r:esc(tnNilai(x.nilai,x.u)) })))}</div>`;
  } else {
    const teks = { masuk: `Angka masukan: dipakai apa adanya sebagai bahan hitung.${k.x && k.x.sumber ? " Sumber: " + k.x.sumber + "." : ""}`,
      data: "Angka ringkas di kotak Data jawaban ini.", fakta: k.asal || "Dihitung dari data BKU yang sama dengan jawaban ini.",
      tabel: k.j === "tabel" ? `Sel pada tabel "${j.tabel[k.tb].judul}".` : "", grafik: k.j === "grafik" ? `Titik data pada grafik "${j.grafik[k.g].judul}".` : "" }[k.j];
    const dipakai = k.nama ? TL_A.kand.filter(x=>x.j==="langkah" && tlOperand(x).includes(k)) : [];
    asal = `<p><b>${esc(k.label)}</b>. ${esc(teks)}</p><p><small>${esc(j.sumber)}</small></p>`;
    alur = `<div class="tl-alur"><div class="rcsimpul"><span>📚</span><div><b>Catatan sumber</b><small>${esc(k.j==="masuk" && k.x.sumber ? k.x.sumber : "BKU, master rekening, dan isian admin")}</small></div></div><div class="rcpipa"><i></i></div>
      <div class="rcsimpul akhir" style="animation-delay:.35s"><span>🎯</span><div><b>${esc(k.label)}</b><small>${esc(penuh)}</small></div></div></div>`;
    if (dipakai.length) rantai = tlAn("➡️","Angka ini dipakai untuk menghitung", dipakai.map(x=>`<div class="tl-baris"><span>${esc(x.label)}</span>${tlTombol(x)}</div>`).join(""), .2);
  }
  const d = tlDeret(k), kembar = o.lain.filter(x=>x.label !== k.label).filter((x,i,a)=>a.findIndex(y=>y.label===x.label)===i).slice(0,4);
  const tanda = v < 0 ? "Tanda minus berarti arahnya berkurang atau lebih kecil daripada pembandingnya." : "";
  return hero(k.label, o.teks, u === "pct" ? "Persentase" : u === "rp" ? "Nilai rupiah" : u === "hari" ? "Lama waktu" : "Jumlah atau hitungan")
    + `<div class="rcan tl-inti"><h4>💡 Intinya</h4><p><b>${esc(k.label)}</b> bernilai <b>${esc(penuh)}</b>.${singkat ? ` Di kalimat ditulis ringkas menjadi <b>${esc(o.teks)}</b> (pembulatan).` : ""} ${esc(tanda)}</p></div>`
    + tlAnalogiKotak(ik, an) + tlAdegan(o, k, v, u) + tlVisual(k, v, u)
    + tlAn("🧮","Dari mana angkanya", asal, .05) + alur + rantai
    + (d ? tlBatang(d[0], d[1]) : "")
    + tlAn("📍","Di kalimat mana", di, .35)
    + (kembar.length ? tlAn("👯","Nilai yang sama juga muncul sebagai", tlDaftar(kembar.map(x=>x.label)) + "<small>Bila label utama di atas terasa tidak pas dengan kalimatnya, periksa daftar ini. Penautannya berdasarkan kesamaan nilai.</small>", .4) : "")
    + tlAn("⚠️","Yang perlu diwaspadai", tlDaftar(tlWaspada(k.label)), .45)
    + `<div class="tl-ingat"><span>🧠</span><div><b>Cara mengingatnya</b><p>${ik} <b>${esc(tnPendekU(v,u))}</b> = ${esc(k.label)}.</p></div></div>`;
}
function tlAdegan(o, k, v, u){
  if (!window.ADEGAN) return "";
  const d = tlDeret(k), deret = d && d[1].length <= 6 && d[1].every(b=>b.u === d[1][0].u) ? d[1].map(b=>[b.l, b.v, tnNilai(b.v, b.u)]) : null;
  return ADEGAN.dariTanya(k.label, v, u, o.teks, tlDasar(k), deret);
}
function tnPendekU(v,u){ return u === "rp" ? "Rp " + tnPendek(v) : tnNilai(v,u); }
function tlPosisi(t){
  const n = TL_BLN.split("|"), m = /(\d{1,2})[\s/-]([A-Za-z]+|\d{1,2})/.exec(t); if (!m) return 0;
  const b = isNaN(+m[2]) ? n.findIndex(x=>x.startsWith(m[2].slice(0,3))) : +m[2]-1;
  return Math.max(0, Math.min(100, (b*30.4 + +m[1]) / 365 * 100));
}
function tlBuka(o){
  TL_A.tumpuk.push(o);
  const j = TL_A.j, mundur = TL_A.tumpuk.length > 1 ? `<button type="button" class="btn ghost tl-mundur">← Kembali</button>` : "";
  openDrawer(`<div class="t1">Penjelasan angka ${esc(o.teks)}</div><div class="t2">${esc(o.k ? o.k.label : j.nama)}</div>`, `<div class="tl">${mundur}${tlIsi(o)}</div>`, false);
  const el = $("#dBody .tl");
  el.onclick = e=>{
    const b = e.target.closest(".tl-lompat"), m = e.target.closest(".tl-mundur");
    if (b){ const k = TL_A.kand[+b.dataset.i]; tlBuka({ teks: tnNilai(k.nilai,k.u), k, lain:[], bagian:o.bagian, kalimat:`${k.label}: ${tnNilai(k.nilai,k.u)}` }); }
    else if (m){ TL_A.tumpuk.pop(); tlBuka(TL_A.tumpuk.pop()); }
  };
  if (o.k) tlHitungNaik($("#tlAngka"), o);
}
function tlHitungNaik(el, o){
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const p = tlUrai(o.teks); if (!p || p.bulat) return;
  const t0 = performance.now(), awal = (p.neg ? "−" : "");
  const gerak = t=>{ const f = Math.min(1,(t-t0)/700); if (!el.isConnected) return;
    el.textContent = f < 1 ? awal + (p.u === "rp" ? "Rp " : "") + tnAngka(Math.round(p.v*(1-Math.pow(1-f,3))),0) + (p.u === "pct" ? "%" : "") : o.teks;
    if (f < 1) requestAnimationFrame(gerak); };
  requestAnimationFrame(gerak);
}
