/* Monev P3A web v2.32.0 — "Jelaskan jawaban ini": laci cerita bergambar untuk setiap jawaban Tanya Analis.
   Semua isi diambil dari jawaban itu sendiri. Analogi per tema adalah alat bantu ingat, bukan data. */
"use strict";
(function(){
  const TEMA = {
    prediksi:["🌦️","🧭","Ramalan cuaca","Seperti prakiraan hujan: dibaca dari pola awan yang sudah lewat. Berguna untuk menyiapkan payung, bukan janji bahwa hujan pasti turun."],
    diagnostik:["🩺","🔎","Dokter mencari penyebab","Demam hanya gejala. Dokter memeriksa satu per satu sampai tahu sumbernya; di sini angka diurai sampai tahu apa yang mendorongnya."],
    deskriptif:["📸","🗂️","Foto keadaan","Seperti foto rontgen: menunjukkan bentuknya apa adanya, belum mengatakan baik atau buruk."],
    banding:["📏","👣","Mengukur tinggi anak","Tinggi badan baru bermakna bila dibandingkan pada usia yang sama. Angka tahun ini dibandingkan pada tanggal yang sama tahun lalu."],
    hutang:["🧾","🏪","Bon di warung","Barangnya sudah dipakai, uangnya belum keluar. Bon yang ditumpuk tetap harus dibayar."],
    kendali:["🚦","🛂","Pemeriksaan di pintu masuk","Petugas menandai yang perlu dilihat lagi. Ditandai bukan berarti salah; artinya minta buktinya."],
    rasio:["⚖️","⛽","Konsumsi bensin","Bukan hanya berapa liter yang habis, tetapi berapa kilometer yang didapat dari tiap liter."],
    skenario:["🎲","☂️","Latihan kalau hujan","Latihan dilakukan saat cuaca cerah: andaikan ini terjadi, apa akibatnya dan apa yang disiapkan."],
    tindakan:["🎯","🧰","Daftar kerja bengkel","Yang paling berbahaya diperbaiki dulu: rem sebelum cat."],
    mutu:["🧪","🔬","Memeriksa timbangan","Sebelum percaya berat badan, pastikan timbangannya mulai dari nol."],
    gabungan:["🛁","🚰","Bak air rumah sakit","Pendapatan adalah keran, belanja adalah saluran buang, saldo adalah tinggi air. Yang dijaga adalah jangan sampai bak kering."],
  };
  const C = { j:null, i:0, adegan:[], putar:null, semua:false };
  const ul = a => `<ul>${a.map((x,i)=>`<li style="--i:${i}">${esc(x)}</li>`).join("")}</ul>`;
  const kand = i => TL_A.kand.findIndex(x=>x.j === "data" && x.ref === "d"+i);
  const pertama = s => String(s).split(/(?<=[.!?])\s+(?=[A-Z])/)[0];

  function susun(j){
    const [ik, ik2, nama, an] = TEMA[j.tema] || TEMA.gabungan, A = [];
    A.push(["💬","Jawabannya", `<div class="cj-jawab">${esc(j.ringkasan)}</div>
      ${j.data.length ? `<div class="cj-besar"><small>${esc(j.data[0].label)}</small><b>${tnNilai(j.data[0].nilai, j.data[0].u)}</b></div>` : ""}
      <p class="cj-kecil">Pertanyaannya: ${esc(j.tanya)}</p>`]);
    A.push([ik,"Bayangkan begini", `<div class="cj-panggung"><span class="cj-aktor a">${ik}</span><span class="cj-aktor b">${ik2}</span>${[0,1,2,3,4,5].map(i=>`<i style="--i:${i}">✦</i>`).join("")}</div>
      <h4>${esc(nama)}</h4><p class="cj-teks">${esc(an)}</p>`]);
    if (j.data.length) A.push(["🧺","Bahan yang dipakai", `<p class="cj-teks">Ketuk angka untuk melihat asal dan artinya.</p><div class="cj-bahan">${j.data.map((x,i)=>`<button type="button" class="cj-butir tl-lompat" data-i="${kand(i)}" style="--i:${i}"><small>${esc(x.label)}</small><b>${tnNilai(x.nilai,x.u)}</b></button>`).join("")}</div>`]);
    if (j.hitung.langkah.length) A.push(["⚙️","Mesin hitungnya", `<div class="cj-mesin">${j.hitung.langkah.map((x,i)=>`<div class="cj-roda" style="--i:${i}"><span>⚙️</span><div><b>${esc(x.label)}</b><code>${esc(x.teks)}</code><em>= ${tnNilai(x.nilai,x.u)}</em></div></div>`).join("")}</div>`]);
    const d0 = j.data[0], gambar = (j.grafik.length ? j.grafik.map(tnGrafik).join("") : "") + (j.alur ? tnAlur(j.alur) : "") + j.tabel.map(tnTabel).join("");
    const hidup = d0 && window.ADEGAN ? ADEGAN.dariTanya(d0.label, d0.nilai, d0.u, tnNilai(d0.nilai,d0.u)) : "";
    if (gambar || hidup) A.push(["📊","Gambar besarnya", hidup + gambar]);
    if (j.analisis.length || j.posisi.length) A.push(["🔎","Apa artinya", `<div class="cj-kartu biru">${ul(j.posisi.concat(j.analisis))}</div>`]);
    if (j.risiko.length) A.push(["🚨","Yang perlu diwaspadai", `<div class="cj-lampu"><i></i><i></i><i></i></div><div class="cj-kartu merah">${ul(j.risiko)}</div>`]);
    if (j.rekomendasi.length) A.push(["✅","Apa yang dilakukan", `<div class="cj-centang">${j.rekomendasi.map((x,i)=>`<label style="--i:${i}"><input type="checkbox"><span>${esc(x)}</span></label>`).join("")}</div>`]);
    A.push(["🛡️","Batas data", `<div class="cj-kartu abu">${ul(j.batas.concat("Sumber: " + j.sumber))}</div>`]);
    const tiga = [["Jawaban", pertama(j.ringkasan)], ["Waspada", j.risiko[0] || j.batas[0] || "Baca batas data sebelum memutuskan."], ["Tindakan", j.rekomendasi[0] || "Buka transaksi penyusunnya sebelum memutuskan."]];
    A.push(["🧠","Supaya selalu diingat", `<p class="cj-teks">Ketuk kartu untuk membaliknya.</p><div class="cj-kartu3">${tiga.map(([t,s],i)=>`<button type="button" class="cj-balik" style="--i:${i}"><span><b>${["1","2","3"][i]}</b>${t}</span><p>${esc(s)}</p></button>`).join("")}</div>
      ${d0 ? `<div class="cj-kuis"><b>Uji ingatan</b><p>Tanpa melihat ke belakang: berapa <i>${esc(d0.label)}</i>?</p><button type="button" class="btn sm cj-buka">Tampilkan jawaban</button><strong hidden>${tnNilai(d0.nilai,d0.u)}</strong></div>` : ""}
      <div class="cj-ringkas">${ik} <b>${esc(nama)}</b>: ${esc(an)}</div>`]);
    return A;
  }

  function berhenti(){ clearInterval(C.putar); C.putar = null; const b = document.querySelector("#dBody .cj-main"); if (b) b.textContent = "▶ Putar otomatis"; }
  function tampil(i){
    C.i = Math.max(0, Math.min(C.adegan.length-1, i));
    const el = document.querySelector("#dBody .cj"); if (!el) return berhenti();
    el.querySelectorAll(".cj-adegan").forEach((s,k)=>{ const on = C.semua || k === C.i; s.hidden = !on; s.classList.toggle("on", on); });
    el.querySelectorAll(".cj-garis button").forEach((b,k)=>{ b.classList.toggle("lewat", k < C.i); b.classList.toggle("kini", k === C.i); });
    el.querySelector(".cj-nomor").textContent = `${C.i+1} dari ${C.adegan.length} · ${C.adegan[C.i][1]}`;
    el.querySelector(".cj-mundur").disabled = C.semua || C.i === 0;
    el.querySelector(".cj-maju").disabled = C.semua || C.i === C.adegan.length-1;
    el.classList.toggle("semua", C.semua);
    if (!C.semua) $("#dBody").scrollTop = 0;
  }
  function buka(j, mulai){
    berhenti(); C.j = j; C.adegan = susun(j); C.semua = false;
    openDrawer(`<div class="t1">🎬 Penjelasan jawaban</div><div class="t2">${esc(j.nama)}</div>`,
      `<div class="cj"><div class="cj-kepala"><div class="cj-garis">${C.adegan.map((a,k)=>`<button type="button" data-k="${k}" title="${esc(a[1])}" aria-label="${esc(a[1])}"></button>`).join("")}</div>
        <div class="cj-nav"><button type="button" class="btn sm ghost cj-mundur">‹ Mundur</button><span class="cj-nomor"></span><button type="button" class="btn sm cj-maju">Lanjut ›</button></div>
        <div class="cj-nav"><button type="button" class="btn sm ghost cj-main">▶ Putar otomatis</button><button type="button" class="btn sm ghost cj-semua">☰ Baca semua sekaligus</button></div></div>
        ${C.adegan.map((a,k)=>`<section class="cj-adegan" hidden><h3><span>${a[0]}</span>${k+1}. ${esc(a[1])}</h3>${a[2]}</section>`).join("")}</div>`, false);
    const el = document.querySelector("#dBody .cj");
    el.onclick = e=>{
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.k !== undefined){ berhenti(); C.semua = false; return tampil(+t.dataset.k); }
      if (t.classList.contains("cj-mundur")){ berhenti(); return tampil(C.i-1); }
      if (t.classList.contains("cj-maju")){ berhenti(); return tampil(C.i+1); }
      if (t.classList.contains("cj-semua")){ berhenti(); C.semua = !C.semua; t.textContent = C.semua ? "◧ Kembali per adegan" : "☰ Baca semua sekaligus"; return tampil(C.i); }
      if (t.classList.contains("cj-main")){
        if (C.putar) return berhenti();
        C.semua = false; if (C.i === C.adegan.length-1) tampil(0); else tampil(C.i);
        t.textContent = "⏸ Jeda";
        C.putar = setInterval(()=>{ if (!el.isConnected || !$("#drawer").classList.contains("show") || C.i >= C.adegan.length-1) return berhenti(); tampil(C.i+1); }, 9000);
        return;
      }
      if (t.classList.contains("cj-balik")) return t.classList.toggle("balik");
      if (t.classList.contains("cj-buka")){ t.hidden = true; t.nextElementSibling.hidden = false; return; }
      if (t.classList.contains("tl-lompat")){
        const k = TL_A.kand[+t.dataset.i]; if (!k) return;
        berhenti(); const di = C.i; TL_A.tumpuk = [];
        tlBuka({ teks: tnNilai(k.nilai,k.u), k, lain:[], bagian:"Data", kalimat:`${k.label}: ${tnNilai(k.nilai,k.u)}` });
        const b = document.createElement("button"); b.type = "button"; b.className = "btn ghost"; b.textContent = "← Kembali ke cerita";
        b.onclick = ev=>{ ev.stopPropagation(); buka(C.j, di); };
        document.querySelector("#dBody .tl").prepend(b);
      }
    };
    tampil(mulai || 0);
  }
  document.addEventListener("keydown", e=>{ if (!$("#drawer").classList.contains("show") || !document.querySelector("#dBody .cj")) return;
    if (e.key === "ArrowRight"){ berhenti(); tampil(C.i+1); } else if (e.key === "ArrowLeft"){ berhenti(); tampil(C.i-1); } });

  window.tnCerita = function(box, j){
    const sec = box.querySelector("article.tn-jawab .tn-ringkas"); if (!sec) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "cj-tombol";
    b.innerHTML = `<span>🎬</span><div><b>Jelaskan jawaban ini</b><small>Cerita bergambar: analogi, hitungan, risiko, tindakan, dan cara mengingatnya</small></div>`;
    b.onclick = ()=>buka(j);
    sec.after(b);
    /* v2.39.0: analogi berbahasa sehari-hari + animasi langsung di setiap jawaban, tanpa perlu membuka laci */
    const d0 = j.data[0], [ik, , nama, an] = TEMA[j.tema] || TEMA.gabungan;
    const teks = d0 ? tnNilai(d0.nilai, d0.u) : "", khusus = d0 && window.tlAnalogi ? tlAnalogi(d0.label, teks, d0.u) : null;
    const [kIk, kAn] = khusus || [ik, an];
    const kartu = document.createElement("div"); kartu.className = "tn-analogi";
    kartu.innerHTML = `<div class="kepala"><span class="ikon">${kIk}</span><div><b>Gampangnya begini</b>${d0 ? `<p><b>${esc(d0.label)}: ${teks}.</b> ${esc(kAn)}</p>` : ""}<p>${esc(nama)}. ${esc(an)}</p></div></div>
      ${window.ADEGAN ? (d0 ? ADEGAN.dariTanya(d0.label, d0.nilai, d0.u, teks) : ADEGAN.html({jenis:"koin", teks:j.nama})) : ""}`;
    b.after(kartu); if (window.ADEGAN) ADEGAN.pasang(kartu);
  };
})();
