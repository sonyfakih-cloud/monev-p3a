/* Monev P3A v2.28.0 — adegan beranimasi untuk laci penjelasan. Setiap adegan bercerita dalam tiga babak
   (keterangan berganti bersamaan dengan gerak gambar) dan bisa diputar ulang. Angka berasal dari pemanggil; di sini tidak ada hitungan baru
   selain ukuran gambar. */
"use strict";
window.ADEGAN = (function(){
  const e = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const jepit = (v, a, b) => Math.max(a, Math.min(b, v));
  const bingkai = (judul, isi, babak) => `<div class="ad" data-ad><div class="ad-atas"><b>🎬 ${e(judul)}</b><button type="button" class="ad-ulang">↻ Putar ulang</button></div>
    <div class="ad-panggung">${isi}</div>
    <ol class="ad-babak">${babak.map((s,i)=>`<li style="--d:${(0.3 + i*2.1).toFixed(1)}s"><span>${i+1}</span><p>${e(s)}</p></li>`).join("")}</ol></div>`;

  /* 100 koin: berapa dari tiap Rp 100 yang dipakai */
  function seratus(a){
    const n = jepit(a.persen, 0, 100), utuh = Math.floor(n), sisa = n - utuh;
    let k = "";
    for (let i=0;i<100;i++){ const on = i < utuh || (i === utuh && sisa > 0.05);
      k += `<i class="ad-koin ${on ? "pergi" : ""}" style="--i:${i};--o:${i === utuh && sisa > 0.05 ? sisa.toFixed(2) : 1}"></i>`; }
    return bingkai(a.umum ? "100 koin, berapa yang menyala?" : "Dari setiap Rp 100 pendapatan", `<div class="ad-seratus"><div class="ad-kisi">${k}</div><div class="ad-toples"><div class="ad-isi" style="--h:${n}%"></div><span>${e(a.ikon||"🧺")}</span><em>${a.umum ? "" : "Rp "}${e(n.toLocaleString("id-ID",{maximumFractionDigits:1}))}</em></div></div>`,
      [a.umum ? "Bayangkan seluruh pembandingnya dipecah menjadi 100 koin yang sama besar." : "Bayangkan 100 koin Rp 1 masuk sebagai pendapatan.", `${n.toLocaleString("id-ID",{maximumFractionDigits:1})} koin menyala: itulah porsi ${a.nama}.`, a.umum ? `Jadi angkanya ${a.teks}, atau ${n.toLocaleString("id-ID",{maximumFractionDigits:1})} dari 100.` : `Jadi porsinya ${a.teks}. Makin penuh toples, makin sedikit sisa untuk yang lain.`]);
  }
  /* bak mandi: kas = isi sekarang + keran − gayung */
  function bak(a){
    const mx = Math.max(1, a.awal + Math.max(0, a.masuk), a.awal, a.akhir), t = v => jepit(v / mx * 82 + 4, 3, 90);
    const h0 = t(a.awal), h1 = t(a.awal + a.masuk), h2 = t(a.akhir), minus = a.akhir < 0;
    return bingkai("Bak air kas", `<div class="ad-bak ${minus ? "minus" : ""}" style="--h0:${h0}%;--h1:${h1}%;--h2:${h2}%">
      <div class="ad-keran ${a.masuk > 0 ? "" : "mati"}">🚰<i></i></div><div class="ad-wadah"><div class="ad-air"><u></u><u></u></div></div>
      <div class="ad-buang ${a.keluar > 0 ? "" : "mati"}"><i></i><i></i><i></i></div>
      <div class="ad-label">${a.label.map((l,i)=>`<div class="c${i}"><small>${e(l)}</small><b>${e(a.teks[i])}</b></div>`).join("")}</div></div>`,
      [`${a.label[0]}: air yang sudah ada di bak, ${a.teks[0]}.`, `Keran mengisi ${a.teks[1]}, lalu dipakai ${a.teks[2]}.`, minus ? `Bak kering: kurang ${a.teks[3].replace("-","")}.` : `Yang tersisa di bak: ${a.teks[3]}.`]);
  }
  /* tiga jalan: skenario */
  function tiga(a){
    const mx = Math.max(1, ...a.x.map(x=>Math.abs(x[3] || 0)));
    const rupa = { dasar:["⛅","#2563eb"], pesimis:["🌧️","#dc2626"], optimis:["☀️","#0f9d63"] };
    return bingkai("Tiga cuaca, tiga jalan", `<div class="ad-tiga">${a.x.map(([k,nama,teks,v],i)=>`<div class="ad-jalan ${k===a.pilih?"ini":""}" style="--w:${jepit(Math.abs(v||0)/mx*68+8,8,76)}%;--c:${rupa[k][1]};--i:${i}">
        <span class="ad-cuaca">${rupa[k][0]}</span><div class="ad-aspal"><b class="ad-mobil">🚗</b></div><small>${e(nama)}<br><b>${e(teks)}</b></small></div>`).join("")}</div>`,
      ["Satu titik berangkat yang sama: data BKU hari ini.", "Cuaca berbeda: pendapatan dan belanja bisa lebih baik atau lebih buruk.", "Makin jauh mobil melaju, makin banyak kas tersisa di ujung tahun."]);
  }
  /* lembah: titik terendah kas */
  function tahan(a){
    const n = Math.max(0, Math.floor(a.hari)), tampil = Math.min(n, 60);
    return bingkai("Berapa hari kas bertahan?", `<div class="ad-tahan">${Array.from({length:tampil},(_,i)=>`<i style="--i:${i}">${i+1}</i>`).join("")}<b>${n > 60 ? `… ${n} hari` : `${n} hari`}</b></div>`,
      ["Andaikan hari ini tidak ada uang masuk lagi.", "Tiap hari, saldo dipakai sebesar belanja rata-rata harian.", `Kalender yang bisa dilewati: kira-kira ${n} hari.`]);
  }
  function lembah(a){
    const xs = a.titik, W = 320, H = 130, mn = Math.min(0, ...xs), mx = Math.max(...xs, 1), r = (mx - mn) || 1;
    const x = i => 8 + i * (W-16) / Math.max(1, xs.length-1), y = v => 12 + (1 - (v-mn)/r) * (H-28);
    let low = 0; xs.forEach((v,i)=>{ if (v < xs[low]) low = i; });
    const pilih = a.tanda != null && a.tanda !== low; if (pilih) low = a.tanda;
    const d = xs.map((v,i)=>`${i?"L":"M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
    return bingkai(pilih ? "Perjalanan saldo sepanjang tahun" : "Mencari dasar lembah", `<svg class="ad-lembah" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik saldo kas">
      <line x1="8" x2="${W-8}" y1="${y(0)}" y2="${y(0)}" class="nol"/><path d="${d}" pathLength="100" class="garis"/>
      <circle r="6" class="bola"><animateMotion dur="3.2s" begin="indefinite" fill="freeze" path="${d.split("L").slice(0, low + 1).join("L")}"/></circle>
      <g class="bendera" transform="translate(${x(low).toFixed(1)} ${y(xs[low]).toFixed(1)})"><circle r="11" class="gelombang"/><circle r="4" class="titik"/><text y="-12" text-anchor="${low > xs.length*.75 ? "end" : low < xs.length*.25 ? "start" : "middle"}">🚩 ${e(a.tanggal)}</text></g></svg>`,
      ["Kas naik saat klaim cair dan turun saat tagihan dibayar.", pilih ? `Bendera berhenti pada ${a.tanggal}, tanggal yang Anda pilih.` : `Dasar lembah ada pada ${a.tanggal}.`, pilih ? `Di tanggal itu saldo ${a.teks}.` : `Di situ kas tinggal ${a.teks}. Itulah titik yang harus dijaga.`]);
  }
  /* balapan batang */
  function balap(a){
    const mx = Math.max(1e-9, ...a.x.map(x=>Math.abs(x[1])));
    const urut = a.x.reduce((m,x,i)=>Math.abs(x[1]) > Math.abs(a.x[m][1]) ? i : m, 0);
    return bingkai("Balapan: " + a.judul, `<div class="ad-balap">${a.x.map(([l,v,t],i)=>`<div class="ad-lintas ${i===urut?"juara":""}" style="--w:${jepit(Math.abs(v)/mx*74,3,74)}%;--i:${i}"><small>${e(l)}</small><div><i></i><span>${i===urut?"🏆":"🏃"}</span></div><b>${e(t)}</b></div>`).join("")}</div>`,
      ["Semua pelari mulai dari garis yang sama.", `Yang paling jauh: ${a.x[urut][0]} (${a.x[urut][2]}).`, "Jarak antar pelari adalah selisih yang perlu dijelaskan."]);
  }
  /* timbangan */
  function timbang(a){
    const miring = a.nilai < 0 ? -11 : a.nilai > 0 ? 11 : 0;
    return bingkai("Timbangan", `<div class="ad-timbang" style="--m:${miring}deg"><div class="ad-tiang"></div><div class="ad-lengan"><div class="ad-piring kiri"><span>📥</span><small>masuk</small></div><div class="ad-piring kanan"><span>📤</span><small>keluar</small></div></div><b>${e(a.teks)}</b></div>`,
      ["Uang masuk diletakkan di kiri, uang keluar di kanan.", a.nilai < 0 ? "Sisi keluar lebih berat." : a.nilai > 0 ? "Sisi masuk lebih berat." : "Keduanya seimbang.", `Selisihnya ${a.teks}.`]);
  }
  /* cerita benda: amplop, bon, peta, kalender, piala, struk, koin */
  const BENDA = {
    amplop:["✉️","💵","Amplop anggaran",["Amplop disiapkan dengan batas isi.","Uang keluar sedikit demi sedikit.","Angka ini menunjukkan isi amplop yang dimaksud."]],
    bon:["🧾","📌","Bon yang menunggu",["Barang sudah diterima dan dipakai.","Bonnya ditempel, uang belum keluar.","Selama belum lunas, uangnya tetap harus disiapkan."]],
    peta:["🗺️","📍","Peta perkiraan",["Kita tahu jarak yang sudah ditempuh.","Sisa jalan diperkirakan dari pola lama.","Angka ini perkiraan tiba, bukan janji."]],
    kalender:["📅","✅","Hari demi hari",["Tahun berjalan seperti lembar kalender.","Lembar yang lewat sudah tercatat.","Angka ini menghitung bagian dari lembar-lembar itu."]],
    piala:["🏆","⭐","Panggung klasemen",["Semua peserta diurutkan.","Yang terbesar naik ke puncak.","Peringkat menunjukkan posisi, bukan baik atau buruk."]],
    struk:["🧾","🪙","Menghitung struk",["Setiap transaksi punya satu struk.","Struk dikumpulkan satu per satu.","Angka ini hasil hitungannya."]],
    koin:["👛","🪙","Dompet rumah sakit",["Setiap rupiah tercatat di buku.","Koin yang sejenis dikumpulkan.","Inilah jumlah yang dimaksud kalimat tadi."]],
  };
  function benda(a){
    const [ik, butir, judul, bawaan] = BENDA[a.jenis] || BENDA.koin, babak = a.babak || bawaan;
    return bingkai(judul, `<div class="ad-benda"><span class="ad-pusat">${ik}</span>${Array.from({length:9},(_,i)=>`<i style="--i:${i};--x:${Math.round(Math.cos(i/9*6.283)*128)}px;--y:${Math.round(Math.sin(i/9*6.283)*52)}px">${butir}</i>`).join("")}<b>${e(a.teks)}</b></div>`, babak);
  }
  const JENIS = { seratus, bak, tiga, lembah, balap, timbang, tahan };
  function html(a){ if (!a) return ""; if (Array.isArray(a)) return a.map(html).join(""); try { return (JENIS[a.jenis] || benda)(a); } catch (x){ console.error("adegan", x); return ""; } }

  /* adegan untuk satu angka Tanya Analis: dipilih dari label dan satuannya */
  function dariTanya(label, nilai, satuan, teks, dasar, deret){
    const l = String(label||"").toLowerCase();
    if (satuan === "pct" && nilai >= 0 && nilai <= 100) return html({jenis:"seratus", umum:true, persen:nilai, nama:String(label).replace(/^Porsi /,""), teks, ikon:"🎯"});
    if (/surplus|defisit|pendapatan.*belanja/.test(l)) return html({jenis:"timbang", nilai, teks});
    if (deret && deret.length > 1 && deret.length <= 6 && deret.every(x=>/20\d\d|Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des/.test(x[0]))) return html({jenis:"balap", judul:String(label), x:deret});
    if (dasar && satuan === "rp") { const n = Math.abs(nilai)/dasar.nilai*100;
      if (n <= 100) return html({jenis:"seratus", umum:true, persen:n, nama:String(label) + " dibanding " + dasar.label, teks:n.toLocaleString("id-ID",{maximumFractionDigits:1}) + "%", ikon:"🎯"}); }
    const j = /proyeksi|perkiraan|rentang|taksiran|batas/.test(l) ? "peta" : /hutang|utang/.test(l) ? "bon" : /pagu|anggaran|target|sisa/.test(l) ? "amplop" :
      /peringkat|urutan|terbesar/.test(l) ? "piala" : /transaksi|kali|frekuensi/.test(l) ? "struk" : /hari|bulan|waktu/.test(l) && satuan !== "rp" ? "kalender" : "koin";
    return html({jenis:j, teks});
  }
  function putar(el){ el.classList.remove("jalan"); void el.offsetWidth; el.classList.add("jalan"); el.querySelectorAll("animateMotion").forEach(m=>{ try { m.beginElement(); } catch (x){} }); }
  /* mulai saat adegan terlihat di laci */
  const lihat = "IntersectionObserver" in window ? new IntersectionObserver(es=>es.forEach(x=>{ if (x.isIntersecting){ lihat.unobserve(x.target); putar(x.target); } }), {threshold:.25}) : null;
  function pasang(akar){ akar.querySelectorAll("[data-ad]:not([data-siap])").forEach(el=>{ el.dataset.siap = 1; if (lihat) lihat.observe(el); else putar(el); }); }
  document.addEventListener("click", ev=>{ const b = ev.target.closest(".ad-ulang"); if (b) putar(b.closest("[data-ad]")); });
  document.addEventListener("DOMContentLoaded", ()=>{ const d = document.getElementById("dBody"); if (d){ new MutationObserver(()=>pasang(d)).observe(d, {childList:true, subtree:true}); pasang(d); } });
  return { html, dariTanya, pasang };
})();
