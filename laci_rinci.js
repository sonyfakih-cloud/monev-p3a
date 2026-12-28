/* v2.39.0 — laci rincian bersusun untuk Ringkasan Pimpinan, Ringkasan Eksekutif, dan Pendapatan vs Belanja.
   Semua angka dan kalimat dihitung Python (rincigab.py). Di sini hanya tata letak, animasi, dan klik. */
"use strict";
window.RG = (function(){
  const tenang = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* atribut klik untuk layar Gabungan */
  const attr = o => `data-rg="${esc(JSON.stringify(o))}" tabindex="0" role="button" title="Klik untuk rincian, analisis, dan penjelasan"`;
  const rpS = s => { const v = Math.round(s/100)*100; return (v < 0 ? "-" : "") + rp(Math.abs(v)); };
  const tabel = t => `<div class="tw rgtw"><table><thead><tr>${t.kepala.map((h,i)=>`<th class="${t.kanan[i]?"n ":""}nosort">${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.isi.map(r=>`<tr>${r.map((c,i)=>`<td class="${t.kanan[i]?"n":""}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const batang = rows => { const m = Math.max(1e-9, ...rows.map(a=>Math.abs(a[1])));
    return `<div class="rcbar">${rows.map((a,i)=>`<div class="rcb"><span>${esc(a[0])}</span><div><i class="${a[1]<0?"neg":""}" style="width:${(Math.abs(a[1])/m*100).toFixed(1)}%;animation-delay:${i*70}ms"></i></div><b>${esc(a[2])}${a[3]?` <small>${esc(a[3])}</small>`:""}</b></div>`).join("")}</div>`; };
  const tombol = (t, i) => `<button type="button" class="btn sm ${i?"ghost":""} rg-aksi" data-aksi="${esc(JSON.stringify(t))}">${esc(t.label)}</button>`;
  function kartu(k, i){
    const mx = Math.max(1, ...k.bulan.map(b=>Math.abs(b[1])));
    return `<details class="rg-kartu ${k.status==="Lewat pagu"?"lewat":"akan"}" style="--i:${i}" ${i===0?"open":""}>
      <summary><span class="rg-no">${i+1}</span><span class="rg-nama">${esc(k.judul)}<small>${esc(k.kode)} · ${esc(k.status)}</small></span><b>${esc(k.nilai)}</b></summary>
      <div class="rg-meter"><i style="--w:${Math.min(100, k.pct||0).toFixed(1)}%"></i><em>${k.pct==null?"-":k.pct.toLocaleString("id-ID",{maximumFractionDigits:1})+"% terpakai"}</em></div>
      <ul>${k.poin.map(p=>`<li>${esc(p)}</li>`).join("")}</ul>
      <div class="rg-mini">${k.bulan.map((b,j)=>`<div title="${esc(b[0])}: ${esc(b[2])}"><i style="--h:${(Math.abs(b[1])/mx*100).toFixed(1)}%;--j:${j}"></i><small>${esc(b[0])}</small></div>`).join("")}</div>
      ${k.tombol ? tombol(k.tombol, 1) : ""}</details>`;
  }
  function bab(x){
    const B = [];
    const tambah = (id, ikon, nama, isi) => { if (isi) B.push([id, ikon, nama, isi]); };
    tambah("inti","💡","Intinya", `<div class="rchero ${x.lencana==="Perkiraan"?"kira":""}"><span class="rcpil">${esc(x.lencana)}</span><div class="rcangka" id="rgAngka">${x.teks ? esc(x.teks) : rpS(x.sen)}</div><div class="rcingat">💡 ${esc(x.ingat||"")}</div></div>
      ${x.tombol.length ? `<div class="rg-tombol">${x.tombol.map(tombol).join("")}</div>` : ""}`);
    tambah("analogi","🧩","Analogi", `<div class="mtanalogi rg-analogi"><div class="mtikon">${x.ikon}</div><div><b>Bayangkan begini</b><p>${esc(x.analogi)}</p></div></div>`);
    tambah("gambar","🎬","Animasi", window.ADEGAN && x.adegan.length ? ADEGAN.html(x.adegan) : "");
    tambah("alur","🧮","Cara hitung", `<div class="rcalur">${x.alur.map((a,i)=>`${i?`<div class="rcpipa" style="animation-delay:${i*220-110}ms"><i></i></div>`:""}<div class="rcsimpul${i===x.alur.length-1?" akhir":""}" style="animation-delay:${i*220}ms"><span>${a[0]}</span><div><b>${esc(a[1])}</b>${a[2]?`<small>${esc(a[2])}</small>`:""}</div></div>`).join("")}</div>
      ${steps(x.langkah.map(s=>({t:esc(s.t), d:esc(s.d), r:esc(s.r)})))}`);
    tambah("analisis","🔎","Analisis", x.analisis.map((a,i)=>`<div class="rcan" style="animation-delay:${i*90}ms"><h4>${a[0]} ${i+1}. ${esc(a[1])}</h4><ul>${a[2].map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div>`).join(""));
    tambah("rinci","📋","Rincian", (x.kartu && x.kartu.length ? `<h4>${esc(x.kartu_judul)}</h4>${x.kartu.map(kartu).join("")}` : "")
      + x.tabel.map(t=> t.lipat ? `<details class="rg-lipat"><summary>${esc(t.judul)} (${t.isi.length})</summary>${tabel(t)}</details>` : `<h4>${esc(t.judul)}</h4>${tabel(t)}`).join("")
      + (x.rekening.length ? `<h4>${esc(x.rekening_judul || "Disumbang oleh rekening")}</h4>${batang(x.rekening)}` : ""));
    tambah("banding","📊","Perbandingan", x.banding.length ? `<h4>${esc(x.banding_judul || "Dibandingkan antar tahun")}</h4>${batang(x.banding)}` : "");
    tambah("transaksi","🧾","Transaksi", x.transaksi.length ? `<h4>Transaksi penyusunnya (${x.n_tx}${x.n_tx>x.transaksi.length?`, ditampilkan ${x.transaksi.length} terbesar`:""})</h4><div class="tw rctx"><table><thead><tr><th class="nosort">Tanggal</th><th class="nosort">No bukti dan uraian</th><th class="n nosort">Nilai</th></tr></thead><tbody>${x.transaksi.map(t=>`<tr><td>${esc(t[0])}</td><td>${esc(t[2])}<br><small class="muted">${esc(t[1])} · ${esc(t[3])}</small></td><td class="n">${esc(t[4])}</td></tr>`).join("")}</tbody></table></div>` : "");
    tambah("bukti","✔","Uji silang", x.catatan.map(s=>`<p class="rg-cek ${s.startsWith("✖")?"beda":s.startsWith("✔")?"cocok":""}">${esc(s)}</p>`).join(""));
    tambah("ingat","🧠","Supaya diingat", x.ingat3 ? `<p class="muted">Ketuk kartu untuk membaliknya.</p><div class="cj-kartu3">${x.ingat3.map(([t,s],i)=>`<button type="button" class="cj-balik" style="--i:${i}"><span><b>${i+1}</b>${esc(t)}</span><p>${esc(s)}</p></button>`).join("")}</div>` : "");
    return B;
  }
  let pengamat = null, no = 0;
  function tampil(x){
    const B = bab(x), ini = ++no;
    openDrawer(`<div class="t1">${x.ikon} ${esc(x.judul)}</div><div class="muted">${esc(x.sub)}</div>`,
      `<div class="mt rg"><nav class="lh-nav"><i class="lh-maju"></i><div>${B.map((b,i)=>`<button type="button" data-b="${b[0]}"><b>${i+1}</b>${b[1]} ${b[2]}</button>`).join("")}</div></nav>
       ${B.map((b,i)=>`<section class="lh-bab" data-b="${b[0]}"><h3><span>${i+1}</span>${b[1]} ${b[2]}</h3>${b[3]}</section>`).join("")}</div>`, false);
    const badan = $("#dBody"), akar = badan.querySelector(".rg"), bagian = [...akar.querySelectorAll(".lh-bab")];
    if (pengamat) pengamat.disconnect();
    if (tenang() || !window.IntersectionObserver) bagian.forEach(b=>b.classList.add("tampak"));
    else { pengamat = new IntersectionObserver(es=>es.forEach(e=>{ if (e.isIntersecting) e.target.classList.add("tampak"); }), { root:badan, threshold:0.01 }); bagian.forEach(b=>pengamat.observe(b)); }
    badan.onscroll = ()=>{ const m = akar.querySelector(".lh-maju"); if (!m) return;
      m.style.width = Math.min(100, (badan.scrollTop + badan.clientHeight) / badan.scrollHeight * 100) + "%";
      let kini = bagian[0]; bagian.forEach(b=>{ if (b.offsetTop - badan.scrollTop < badan.clientHeight * 0.4) kini = b; });
      akar.querySelectorAll(".lh-nav button").forEach(t=>t.classList.toggle("kini", t.dataset.b === kini.dataset.b)); };
    badan.onscroll();
    akar.onclick = e=>{
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.b) return akar.querySelector(`.lh-bab[data-b="${t.dataset.b}"]`).scrollIntoView({ behavior: tenang() ? "auto" : "smooth", block:"start" });
      if (t.classList.contains("cj-balik")) return t.classList.toggle("balik");
      if (t.dataset.aksi){ const a = JSON.parse(t.dataset.aksi); closeDrawer();
        if (a.gab) return gabBuka(a.gab[0], a.gab[1]);
        if (a.tuju === "g_selisih"){ return go("g_selisih"); }
        return window.mjTuju(a.tuju); }
    };
    const el = $("#rgAngka");
    if (!x.teks && el && !tenang()){
      const t0 = performance.now(), akhir = el.textContent;
      (function naik(now){ if (ini !== no || !el.isConnected) return; const q = Math.min(1, (now - t0)/800);
        el.textContent = q < 1 ? rpS(x.sen*(1 - Math.pow(1 - q, 3))) : akhir; if (q < 1) requestAnimationFrame(naik); })(t0);
    }
  }
  /* klik pada layar Gabungan */
  const dari = e => { const t = e.target.closest && e.target.closest("[data-rg]"); return t && t.closest("#g_ringkasan,#g_selisih,#g_analisis") ? t : null; };
  document.addEventListener("click", e=>{ const t = dari(e); if (t) window.mjRinci(JSON.parse(t.dataset.rg)); });
  document.addEventListener("keydown", e=>{ if (e.key !== "Enter" && e.key !== " ") return; const t = dari(e); if (t){ e.preventDefault(); window.mjRinci(JSON.parse(t.dataset.rg)); } });
  return { attr, tampil };
})();
