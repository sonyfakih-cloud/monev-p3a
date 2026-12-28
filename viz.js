/* Perbandingan rekening & analisis biaya beranimasi. Angka dari Biaya.metrik (diuji silang dgn core/biaya.py). */
"use strict";
const PAL = ["#93b6c6","#d9b7a6","#b9cdb6","#e6d3a8","#c3bbd6","#ecdedb","#a8c8bd","#cbbba0","#a9bfe0","#cfd3d6","#e3b9c0","#b7c9a0"];
const MAXLINE = 10;
Object.assign(S, {bandN: 8, bandSort: {k: "real", d: -1}});

/* ---------- util */
function M_(kode){ const r = rekObj(kode); const [a,b] = range(); const M = Biaya.metrik(r, txPick(), a, b, S.model.meta, tglOpt()); if (!M.nama) M.nama = M.kode; M.tingkat = Tingkat.tingkatKode(kode); return M; }
function bandKodes(){ // kode pada tingkat terpilih: semua bila memilih rekening / fokus induk, selain itu N realisasi terbesar
  const [a,b] = range(), rows = REKT();
  if (S.sel || S.tkInduk) return rows.map(r=>r.kode);
  return rows.map(r=>{ let v=0; for(let i=a-1;i<b;i++) v+=r.ls[i]+r.gu[i]; return [r.kode,v]; })
    .filter(x=>x[1]>0).sort((p,q)=>q[1]-p[1]).slice(0, S.bandN).map(x=>x[0]);
}
function tipOn(e, html){ const t=$("#tip"); t.innerHTML=html; t.style.opacity=1; t.style.left=(e.clientX+14)+"px"; t.style.top=(e.clientY+14)+"px"; }
function tipOff(){ $("#tip").style.opacity=0; }
document.addEventListener("mouseover", e=>{ const el=e.target.closest("[data-tip]"); if(el) tipOn(e, el.getAttribute("data-tip")); });
document.addEventListener("mousemove", e=>{ const el=e.target.closest("[data-tip]"); if(el) tipOn(e, el.getAttribute("data-tip")); else tipOff(); });
const T = s => esc(s).replace(/"/g,"&quot;");
function countUp(root){
  root.querySelectorAll("[data-count]").forEach(el=>{
    const end = +el.dataset.count, kind = el.dataset.kind || "rp", t0 = performance.now(), D = 1100;
    const f = now => { const p = Math.min(1,(now-t0)/D), e = 1-Math.pow(1-p,3), v = end*e;
      el.textContent = kind==="pct" ? pct(v) : kind==="n" ? String(Math.round(v)) : rp(Math.round(v)); if (p<1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}
function nice(mx){ if (mx<=0) return 1; const p = Math.pow(10, Math.floor(Math.log10(mx))); for (const m of [1,2,2.5,5,10]) if (m*p>=mx) return m*p; return 10*p; }
function sparkSvg(v, a, b){ const mx=Math.max(...v,1); return `<svg class="spark" width="96" height="24" viewBox="0 0 96 24">${v.map((x,i)=>`<rect x="${i*8}" y="${24-x/mx*22}" width="6" height="${x/mx*22}" rx="1" fill="${(i+1)>=a&&(i+1)<=b?"#5f8fa6":"#d5dde3"}"/>`).join("")}</svg>`; }

/* ---------- grafik: satu rekening */
function chartBarBulan(M, rk){   // rk (v1.8.1): objek rekening lain (mis. tahun lalu); bawaan = rekObj(M.kode)
  const W=640,H=250,L=60,R=14,Tp=30,B=30,w=(W-L-R)/12,h=H-Tp-B, mx=nice(Math.max(...M.v,1));
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  const sat=GY.satuan(mx);
  s+=GY.satuanTeks(W-R, 9, sat);
  s+=`<rect x="${L+(M.a-1)*w}" y="${Tp-6}" width="${(M.b-M.a+1)*w}" height="${h+6}" fill="#eef5fc" rx="6"/>`;
  for(let i=0;i<=4;i++){ const y=Tp+h-h*i/4; s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`; }
  const r = rk || rekObj(M.kode);
  M.v.forEach((x,i)=>{ const inR=(i+1)>=M.a&&(i+1)<=M.b;
    const ls=r.ls[i], gu=r.gu[i], x0=L+i*w+w*.16, bw=w*.68, yl=ls/mx*h, yg=gu/mx*h, spike=M.lonjakan.includes(i+1);
    s+=`<g data-tip="<b>${BLN[i]}</b>${isPend()?`<br>${T(rp(ls+gu))}`:`<br>LS ${T(rp(ls))}<br>UP/GU ${T(rp(gu))}<br>Total ${T(rp(ls+gu))}`}${spike?"<br>⚠ lonjakan":""}" opacity="${inR?1:.35}">`+
      `<rect class="grow" style="animation-delay:${i*60}ms" x="${x0}" y="${Tp+h-yl}" width="${bw}" height="${yl}" fill="#93b6c6"/>`+
      `<rect class="grow" style="animation-delay:${i*60+120}ms" x="${x0}" y="${Tp+h-yl-yg}" width="${bw}" height="${yg}" fill="#d9a9a0"/></g>`+
      (x>0?GY.nilai(x0+bw/2, Tp+h-yl-yg-4, GY.angka(x,sat), 10):"")+``+
      (M.rendah.includes(i+1)?`<text class="fade" style="animation-delay:1.1s" x="${x0+bw/2}" y="${Tp+h-yl-yg-17}" font-size="12" text-anchor="middle" fill="#e08a1e">▼</text>`:"")+
      (spike?`<text class="fade" style="animation-delay:1.1s" x="${x0+bw/2}" y="${Tp+h-yl-yg-17}" font-size="12" text-anchor="middle" fill="#d64545">▲</text>`:"")+
      `<text x="${L+i*w+w/2}" y="${H-12}" font-size="10" text-anchor="middle" fill="${inR?"#1d2733":"#9aa8b8"}">${BLS[i]}</text>`; });
  if (M.real){ const y=Tp+h-M.rata/mx*h; s+=`<line class="fade" style="animation-delay:1s" x1="${L+(M.a-1)*w}" x2="${L+M.b*w}" y1="${y}" y2="${y}" stroke="#7c5cc4" stroke-dasharray="5 4" stroke-width="1.5"/><text class="fade" style="animation-delay:1.1s" x="${L+M.b*w-4}" y="${y-4}" font-size="10" text-anchor="end" fill="#7c5cc4">rata-rata ${short(M.rata)}</text>`; }
  return s+"</svg>";
}
function chartKumulatif(M){
  const W=640,H=250,L=60,R=70,Tp=16,B=26,w=(W-L-R)/11,h=H-Tp-B;
  let c=0; const cum=M.vy.map(x=>c+=x);
  const mx=nice(Math.max(M.pagu, M.proyTren, cum[M.b-1], 1)*1.05);
  const X=i=>L+i*w, Y=v=>Tp+h-v/mx*h;
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  for(let i=0;i<=4;i++){ const y=Tp+h-h*i/4; s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${short(mx*i/4)}</text>`; }
  for(let i=0;i<12;i++) s+=`<text x="${X(i)}" y="${H-8}" font-size="10" text-anchor="middle" fill="#66758a">${BLS[i]}</text>`;
  if (M.pagu){ s+=`<line x1="${L}" x2="${W-R}" y1="${Y(M.pagu)}" y2="${Y(M.pagu)}" stroke="#d64545" stroke-width="1.5"/><text x="${W-R+4}" y="${Y(M.pagu)+4}" font-size="10" fill="#d64545">Pagu</text>`;
    s+=`<path class="draw" pathLength="1" d="M${X(0)},${Y(M.pagu/12)} L${X(11)},${Y(M.pagu)}" stroke="#94a3b8" stroke-dasharray="4 4" fill="none"/>`; }
  const pts=cum.slice(0,M.b).map((v,i)=>`${X(i)},${Y(v)}`).join(" L");
  s+=`<path d="M${X(0)},${Y(0)} L${pts} L${X(M.b-1)},${Y(0)} Z" fill="url(#gk)" class="fade" style="animation-delay:.6s"/>`;
  s+=`<defs><linearGradient id="gk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93b6c6" stop-opacity=".45"/><stop offset="1" stop-color="#93b6c6" stop-opacity="0"/></linearGradient></defs>`;
  s+=`<path class="draw" pathLength="1" d="M${pts}" stroke="#93b6c6" stroke-width="3" fill="none"/>`;
  cum.slice(0,M.b).forEach((v,i)=>s+=`<circle class="popin" style="animation-delay:${.3+i*.08}s" cx="${X(i)}" cy="${Y(v)}" r="4" fill="#fff" stroke="#93b6c6" stroke-width="2" data-tip="<b>s.d. ${BLN[i]}</b><br>${T(rp(v))}${M.pagu?"<br>"+T(pct(v/M.pagu*100)):""}"/>`);
  if (M.sisaBulan>0){ s+=`<path class="draw" style="animation-delay:1.2s" pathLength="1" d="M${X(M.b-1)},${Y(cum[M.b-1])} L${X(11)},${Y(M.proyTren)}" stroke="#7c5cc4" stroke-width="2.5" stroke-dasharray="7 5" fill="none"/>`;
    s+=`<circle class="popin" style="animation-delay:2.2s" cx="${X(11)}" cy="${Y(M.proyTren)}" r="5" fill="#7c5cc4" data-tip="Proyeksi akhir tahun<br>${T(rp(M.proyTren))}"/><text class="fade" style="animation-delay:2.2s" x="${W-R+4}" y="${Y(M.proyTren)+(M.pagu&&Math.abs(Y(M.proyTren)-Y(M.pagu))<12?(M.proyTren>M.pagu?-8:16):4)}" font-size="10" fill="#7c5cc4">${M.pagu?pct(M.proyPct,0):short(M.proyTren)}</text>`; }
  return s+"</svg>";
}
function gauge(val, acuan){
  const v=Math.max(0,Math.min(val??0,120)), A=Math.max(0,Math.min(acuan,120));
  const ang = p => Math.PI*(1-p/120), cx=110, cy=104, R=84;
  const pt = p => [cx+R*Math.cos(ang(p)), cy-R*Math.sin(ang(p))];
  const [ax,ay]=pt(A), col = val===null?"#94a3b8": val>100?"#d64545": val>=acuan?"#1f9d55":"#e08a1e";
  return `<svg viewBox="0 0 220 128" width="100%" style="max-width:260px">
    <path d="M${cx-R},${cy} A${R},${R} 0 0 1 ${cx+R},${cy}" stroke="#e9eef4" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path class="draw" pathLength="1" style="--x:1" d="M${cx-R},${cy} A${R},${R} 0 0 1 ${pt(v)[0]},${pt(v)[1]}" stroke="${col}" stroke-width="16" fill="none" stroke-linecap="round"/>
    <line x1="${cx+(R-14)*Math.cos(ang(A))}" y1="${cy-(R-14)*Math.sin(ang(A))}" x2="${ax+10*Math.cos(ang(A))}" y2="${ay-10*Math.sin(ang(A))}" stroke="#1d2733" stroke-width="2.5"/>
    <text x="${cx}" y="${cy-14}" text-anchor="middle" font-size="24" font-weight="700" fill="#1d2733" data-count="${val??0}" data-kind="pct">0%</text>
    <text x="${cx}" y="${cy+4}" text-anchor="middle" font-size="10" fill="#66758a">serapan · acuan ${pct(acuan,1)}</text></svg>`;
}
function donut(parts, size=180){
  const tot=parts.reduce((s,p)=>s+p.v,0)||1, r=60, C=2*Math.PI*r; let off=0;
  let s=`<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><g class="gy-donat"><g transform="rotate(-90 ${size/2} ${size/2})">`;
  parts.forEach((p,i)=>{ const L=p.v/tot*C; s+=`<circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${p.c}" stroke-width="26" stroke-dasharray="${L} ${C-L}" stroke-dashoffset="${-off}" class="fade" style="animation-delay:${i*.12}s" data-tip="<b>${T(p.l)}</b><br>${T(rp(p.v))} (${T(pct(p.v/tot*100))})"/>`; off+=L; });
  s+="</g>"; let t0=-Math.PI/2, lbl="";
  parts.forEach(p=>{ const f=p.v/tot, m=t0+f*Math.PI; t0+=f*2*Math.PI; if(f>=.08) lbl+=GY.nilai(size/2+r*Math.cos(m), size/2+r*Math.sin(m)+3.5, Math.round(f*100)+"%", 10); });
  return s+`</g>${lbl}<circle cx="${size/2}" cy="${size/2}" r="46" fill="#fff"/><text x="${size/2}" y="${size/2+4}" text-anchor="middle" font-size="12" font-weight="700" fill="#1d2733">${short(tot)}</text></svg>`;
}
function legend(items){ return `<div class="legend" style="flex-wrap:wrap">${items.map(x=>`<span style="--c:${x.c}">${esc(x.l)}</span>`).join("")}</div>`; }
function heroCard(l, v, s, cls="", kind="rp"){ return `<div class="card ${cls}"><div class="l">${l}</div><div class="v" data-count="${v}" data-kind="${kind}">0</div><div class="s" style="color:inherit;opacity:.85">${s}</div></div>`; }
const STATUS_CLS = {"Risiko melampaui pagu":"bad","Berpotensi sisa besar":"warn","Berpotensi sisa kecil":"alt","Tepat sasaran":"alt","Tanpa pagu":"mut",
  "Proyeksi melampaui target":"alt","Berpotensi kurang dari target (kecil)":"alt","Berpotensi kurang dari target (besar)":"bad"};
const pillSt = st => st==="Risiko melampaui pagu"||st==="Berpotensi kurang dari target (besar)" ? "p-fail" : st==="Berpotensi sisa besar"||st==="Berpotensi kurang dari target (kecil)" ? "p-warn" : st==="Tanpa pagu" ? "p-x" : "p-ok";
const RISK_ST = () => isPend() ? "Berpotensi kurang dari target (besar)" : "Risiko melampaui pagu";
const IDLE_ST = () => isPend() ? "Proyeksi melampaui target" : "Berpotensi sisa besar";
function acard(icon, judul, items, cls=""){ return `<div class="card acard ${cls} fade"><h3>${icon} ${judul}</h3><ul>${items.map(x=>`<li>${x}</li>`).join("")}</ul></div>`; }

/* ---------- laci: analisis satu rekening */
function analisisRek(kode){
  const M = M_(kode), N = Biaya.narasi(M), P = periodeTxt();
  const head = `<div class="t1">✨ Analisis ${isPend()?"Pendapatan":"Biaya"} · ${esc(M.nama)}</div><div class="t2">${M.kode} · ${tkNama(M.tingkat)} · ${P} ${S.model.meta.tahun} · semua angka dari BKU</div>`;
  let anakH = "";
  if (!isRinci(M.kode) && M.tingkat < TKMAX()){ // analisis tingkat: kontribusi & status kode anak
    const kids = Tingkat.agregasi(REK().filter(x=>inPick(x.kode) && Tingkat.diBawah(x.kode, M.kode)), M.tingkat+1, S.model.grup).map(x=>M_(x.kode));
    const St = Biaya.metrikSet(kids); kids.forEach((k,i)=>k.share=St.shares[i]);
    const rk = [...kids].sort((x,y)=>y.real-x.real); rk.forEach((k,i)=>k.c=PAL[i%PAL.length]);
    anakH = `<div class="vgrid"><div class="card"><h3>Kontribusi tingkat ${M.tingkat+1} (${Tingkat.NAMA_TINGKAT[M.tingkat+1]}) di bawah ${M.kode}</h3><div class="sub">Klik baris tabel untuk analisis kode itu · Σ ${fmt(St.tot)} = realisasi ${M.kode} ${St.tot===M.real?"✔":"✖"}</div>${chartRank(rk.slice(0,15))}</div>
      <div class="card"><h3>Analisis antar-kode tingkat ${M.tingkat+1}</h3><ul style="margin:0;padding-left:18px">${Biaya.narasiSet(kids, St).map(x=>`<li>${x}</li>`).join("")}</ul>
      <table style="margin-top:8px"><tbody>${rk.map(k=>`<tr class="clk" onclick="analisisRek('${k.kode}')"><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${k.c}"></span> ${k.kode}</td><td><small>${esc(k.nama)}</small></td><td class="n">${pct(k.share*100,1)}</td><td class="n">${pct(k.proyPct,0)}</td><td><span class="pill ${pillSt(k.status)}">${esc(k.status)}</span></td></tr>`).join("")}</tbody></table></div></div>`;
  }
  const body = `<div class="hero">
     ${heroCard(`Realisasi ${P}`, M.real, `${M.n} transaksi · ${M.aktif}/${M.k} bulan aktif`)}
     ${heroCard(LT("pagu"), M.pagu, M.pagu?`sisa ${rp(M.sisaPagu)} (s.d. ${sdTxt()})`:"belum ada "+LT("pagu").toLowerCase(),"mut")}
     ${heroCard("Proyeksi akhir tahun", Math.round(M.proyTren), M.pagu?`${pct(M.proyPct)} dari ${LT("pagu").toLowerCase()}`:"", STATUS_CLS[M.status])}
     <div class="card" style="background:#fff;color:var(--ink);display:grid;place-items:center">${gauge(M.serapanYtd, M.acuanYtd)}<div class="pill ${pillSt(M.status)}">${esc(M.status)}</div></div>
   </div>
   <div class="vgrid">
     <div class="card"><h3>${isPend()?"Penerimaan":"Belanja"} per bulan</h3><div class="sub">Area biru = periode terpilih · ▲ = lonjakan · ▼ = bulan sangat rendah · garis ungu = rata-rata</div>${chartBarBulan(M)}${isPend()?"":legend([{c:"#93b6c6",l:LT("ls")},{c:"#d9a9a0",l:LT("gu")}])}</div>
     <div class="card"><h3>Kumulatif vs ${LT("pagu").toLowerCase()} & proyeksi</h3><div class="sub">Garis abu = acuan linier · garis ungu putus = proyeksi (${M.metode==="tren"?"median 3 bulan terakhir":M.metode+", tanpa ekstrapolasi"}${M.kini?" + sisa bulan data terakhir":""})</div>${chartKumulatif(M)}</div>
   </div>
   <div class="vgrid" style="grid-template-columns:${isPend()?"1fr":"1fr 1.3fr"}">
     ${isPend()?"":`<div class="card"><h3>Komposisi pembayaran</h3><div style="display:flex;gap:14px;align-items:center">${donut([{l:LT("ls"),v:M.ls,c:"#93b6c6"},{l:LT("gu"),v:M.gu,c:"#d9a9a0"}],170)}
       <div>${legend([{c:"#93b6c6",l:LT("ls")+" "+pct(M.real?M.ls/M.real*100:null)},{c:"#d9a9a0",l:LT("gu")+" "+pct(M.real?M.gu/M.real*100:null)}])}${M.hutang.n?`<div class="note">Berlabel HUTANG: ${rp(M.hutang.nilai)}</div>`:""}</div></div></div>`}
     <div class="card"><h3>Tiga ${isPend()?"penerimaan":"pembayaran"} terbesar</h3>${M.topTx.length?`<table>${M.topTx.map(t=>`<tr class="clk" onclick="txDrawer(${t.idx})"><td>${tglID(t.tanggal)}</td><td>${esc(t.uraian)}</td><td class="n"><b>${fmt(amtT(t))}</b><br><small class="muted">${pct(M.real?amtT(t)/M.real*100:null)}</small></td></tr>`).join("")}</table>`:`<div class="note">Tidak ada transaksi.</div>`}</div>
   </div>
   <div class="agrid">
     ${acard("🔎",isPend()?"Pola penerimaan":"Pola belanja",N.pola)}
     ${acard("⚠️","Lonjakan & anomali",N.anomali,"y")}
     ${acard("⏱️","Laju "+LT("serap").toLowerCase()+" vs sisa waktu",N.laju)}
     ${acard("📈","Proyeksi akhir tahun",N.proyeksi,"p")}
     ${acard("🛡️","Risiko "+LT("pagu").toLowerCase(),N.risiko,"r")}
     ${acard("✅","Rekomendasi tindakan",N.rekomendasi,"g")}
   </div>
   ${anakH}
   <p class="note">Metode: ${M.metode==="kontrak"?`belanja modal berbasis kontrak → proyeksi = realisasi s.d. ${sdTxt()}, tanpa ekstrapolasi.`:M.metode==="musiman"?`pola musiman (aktif ${M.aktifYtd} dari ${M.b} bulan) → proyeksi = realisasi s.d. ${sdTxt()}, tanpa ekstrapolasi.`:`proyeksi tren = realisasi s.d. ${sdTxt()} + median 3 bulan terakhir × ${M.sisaBulan} bulan tersisa.`} ${M.kini?`Ditambah ${rp(M.kini)} yang masih diperkirakan dibukukan pada bulan data terakhir (BKU terbaru). `:""}Lonjakan = bulan > 2× median bulan aktif. Pola: koefisien variasi bulanan. Proyeksi adalah perkiraan, bukan kepastian.</p>
   <div style="display:flex;gap:8px"><button class="btn sm ghost" onclick="bukaKode('${M.kode}')">🧮 Lihat langkah perhitungan</button>${!isRinci(M.kode)&&M.tingkat<TKMAX()?`<button class="btn sm ghost" onclick="drillTurun('${M.kode}')">⤵ Telusuri ke tingkat ${M.tingkat+1}</button>`:""}${M.tingkat>1?`<button class="btn sm ghost" onclick="analisisRek('${parents(M.kode).slice(-1)[0]}')">⤴ Analisis induk ${parents(M.kode).slice(-1)[0]}</button>`:""}<button class="btn sm" onclick="eksporBanding('perbandingan_excel',['${M.kode}'])">⬇ Excel analisis</button><button class="btn sm ghost" onclick="eksporBanding('perbandingan_pdf',['${M.kode}'])">⬇ PDF analisis</button></div>`;
  openDrawer(head, body, true); countUp($("#dBody"));
}

/* ---------- laci: perbandingan */
function chartRank(Ms){
  const W=700, rowH=34, H=Ms.length*rowH+30, L=230, R=90, mx=nice(Math.max(...Ms.map(m=>Math.max(m.real,0)),1));
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  Ms.forEach((m,i)=>{ const y=10+i*rowH, wv=(W-L-R)*m.real/mx;
    s+=`<text x="${L-8}" y="${y+15}" font-size="11" text-anchor="end" fill="#1d2733">${esc((m.nama||m.kode).slice(0,34))}</text>`+
      `<rect class="growx" style="animation-delay:${i*90}ms" x="${L}" y="${y+3}" width="${Math.max(wv,1)}" height="${rowH-12}" rx="5" fill="${m.c}" data-tip="<b>${T(m.nama)}</b><br>${T(rp(m.real))}<br>${T(pct(m.share*100))} dari total"/>`+
      `<text class="fade" style="animation-delay:${.6+i*.09}s" x="${L+wv+6}" y="${y+16}" font-size="11" font-weight="700" fill="#1d2733">${short(m.real)} · ${pct(m.share*100,1)}</text>`; });
  return s+"</svg>";
}
function chartMulti(Ms, kind, W=700, ab){   // ab (v1.8.1): [bulan awal, akhir] sorotan; m.last: jumlah bulan digambar per seri
  const H=270,L=60,R=16,Tp=14,B=26,w=(W-L-R)/11,h=H-Tp-B;
  const ser = Ms.map(m=>{ if(kind==="bulan") return m.v.slice(); let c=0; return m.vy.map(x=>(c+=x)).map(x=>m.pagu? x/m.pagu*100 : null); });
  const vals = ser.flat().filter(x=>x!==null); const mx = kind==="bulan" ? nice(Math.max(...vals,1)) : Math.max(100, Math.ceil(Math.max(...vals,0)/20)*20);
  const X=i=>L+i*w, Y=v=>Tp+h-v/mx*h, [a,b]=ab||range();
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%"><rect x="${X(a-1)-w/2}" y="${Tp}" width="${(b-a+1)*w}" height="${h}" fill="#eef5fc"/>`;
  for(let i=0;i<=4;i++){ const y=Tp+h-h*i/4; s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#e5ebf1"/><text x="${L-6}" y="${y+4}" font-size="10" text-anchor="end" fill="#66758a">${kind==="bulan"?short(mx*i/4):Math.round(mx*i/4)+"%"}</text>`; }
  for(let i=0;i<12;i++) s+=`<text x="${X(i)}" y="${H-8}" font-size="10" text-anchor="middle" fill="#66758a">${BLS[i]}</text>`;
  if (kind!=="bulan") s+=`<path class="draw" pathLength="1" d="M${X(0)},${Y(100/12)} L${X(11)},${Y(100)}" stroke="#94a3b8" stroke-dasharray="4 4" fill="none"/><text x="${X(11)-4}" y="${Y(100)-6}" font-size="10" text-anchor="end" fill="#94a3b8">acuan linier</text>`;
  ser.forEach((v,j)=>{ const last = Ms[j].last ?? (kind==="bulan" ? 12 : b); const pts=v.slice(0,last).map((x,i)=>x===null?null:`${X(i)},${Y(x)}`).filter(Boolean);
    if (pts.length) s+=`<path class="draw" style="animation-delay:${j*.12}s" pathLength="1" d="M${pts.join(" L")}" stroke="${Ms[j].c}" stroke-width="2.4" fill="none"/>`;
    v.slice(0,last).forEach((x,i)=>{ if(x!==null) s+=`<circle class="popin" style="animation-delay:${.8+j*.1}s" cx="${X(i)}" cy="${Y(x)}" r="3" fill="${Ms[j].c}" data-tip="<b>${T(Ms[j].nama)}</b><br>${BLN[i]}: ${kind==="bulan"?T(rp(x)):T(pct(x))}"/>`; }); });
  return s+"</svg>";
}
function chartMatriks(Ms, sdl){
  const W=520,H=320,L=46,R=16,Tp=14,B=34,w=W-L-R,h=H-Tp-B, [a,b]=range(), ac=Ms.length?Ms[0].acuanYtd:b/12*100;
  const xs=Ms.filter(m=>m.pagu); const mxX=Math.max(120, ...xs.map(m=>Math.ceil(m.serapanYtd/20)*20)), mxY=Math.max(140, ...xs.map(m=>Math.ceil(m.proyPct/20)*20));
  const X=v=>L+Math.min(v,mxX)/mxX*w, Y=v=>Tp+h-Math.min(v,mxY)/mxY*h, maxP=Math.max(...xs.map(m=>m.pagu),1);
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">
   <rect x="${L}" y="${Tp}" width="${X(ac)-L}" height="${Y(100)-Tp}" fill="#fdecec"/><rect x="${X(ac)}" y="${Tp}" width="${W-R-X(ac)}" height="${Y(100)-Tp}" fill="#fde2e1"/>
   <rect x="${L}" y="${Y(85)}" width="${X(ac)-L}" height="${Tp+h-Y(85)}" fill="#fff4d6"/><rect x="${X(ac)}" y="${Y(100)}" width="${W-R-X(ac)}" height="${Tp+h-Y(100)}" fill="#e7f6ea"/>
   <rect x="${L}" y="${Y(100)}" width="${X(ac)-L}" height="${Y(85)-Y(100)}" fill="#eef7f0"/>
   <line x1="${X(ac)}" x2="${X(ac)}" y1="${Tp}" y2="${Tp+h}" stroke="#94a3b8" stroke-dasharray="4 4"/><line x1="${L}" x2="${W-R}" y1="${Y(100)}" y2="${Y(100)}" stroke="#d64545" stroke-dasharray="4 4"/>
   <text x="${L+6}" y="${Tp+14}" font-size="10" fill="#a52828">proyeksi &gt; pagu</text><text x="${L+6}" y="${Tp+h-6}" font-size="10" fill="#8a6100">lambat · potensi sisa</text>
   <text x="${X(ac)+4}" y="${Tp+h-6}" font-size="10" fill="#94a3b8">acuan ${pct(ac,0)}</text>
   <text x="${L+w/2}" y="${H-4}" font-size="10" text-anchor="middle" fill="#66758a">Serapan s.d. ${sdl||sdTxt()} (%)</text>
   <text x="12" y="${Tp+h/2}" font-size="10" text-anchor="middle" fill="#66758a" transform="rotate(-90 12 ${Tp+h/2})">Proyeksi akhir tahun (% pagu)</text>`;
  for (const t of [0,50,100]) s+=`<text x="${X(t)}" y="${Tp+h+12}" font-size="9" text-anchor="middle" fill="#9aa8b8">${t}</text>`;
  xs.forEach((m,i)=>{ const r=6+16*Math.sqrt(m.pagu/maxP);
    s+=`<circle class="popin" style="animation-delay:${.3+i*.08}s" cx="${X(m.serapanYtd)}" cy="${Y(m.proyPct)}" r="${r}" fill="${m.c}" fill-opacity=".8" stroke="#fff" stroke-width="2" data-tip="<b>${T(m.nama)}</b><br>Serapan ${T(pct(m.serapanYtd))}<br>Proyeksi ${T(pct(m.proyPct))}<br>Pagu ${T(rp(m.pagu))}<br>${T(m.status)}"/>`; });
  return s+"</svg>";
}
function analisisSet(kodes){
  kodes = kodes || bandKodes();
  if (!kodes.length){ toast("Tidak ada rekening untuk dibandingkan pada periode ini."); return; }
  const Ms = kodes.map(M_);
  const St = Biaya.metrikSet(Ms); Ms.forEach((m,i)=>{ m.share = St.shares[i]; });
  const rank = [...Ms].sort((x,y)=>y.real-x.real); rank.forEach((m,i)=>m.c = PAL[i % PAL.length]);
  const shown = rank.slice(0, MAXLINE), P = periodeTxt(), Nset = Biaya.narasiSet(Ms, St);
  const risk = Ms.filter(m=>m.status===RISK_ST()).length, idle = Ms.filter(m=>m.status===IDLE_ST()).length;
  const head = `<div class="t1">✨ Perbandingan ${S.tingkat===TKMAX()?Ms.length+" Rekening":Ms.length+" Kode "+tkNama(S.tingkat)} · ${P} ${S.model.meta.tahun}</div><div class="t2">${ppAktif()?esc(ppTxt())+" · ":""}${S.sel?"pilihan Anda":S.tkInduk?"semua kode di bawah "+S.tkInduk:"kode dengan realisasi terbesar"} · semua angka dari BKU</div>`;
  const body = `<div class="hero">
     ${heroCard(`Total realisasi ${P}`, St.tot, unitTxt(Ms.length))}
     ${heroCard(LT("pagu")+" gabungan", St.totPagu, St.totPagu?`${LT("serap").toLowerCase()} s.d. ${sdTxt()} ${pct(St.totYtd/St.totPagu*100)}`:"","mut")}
     ${heroCard("Proyeksi gabungan", Math.round(St.totProy), St.totPagu?`${pct(St.totProy/St.totPagu*100)} dari ${LT("pagu").toLowerCase()}`:"", isPend()?(St.totProy>=St.totPagu?"alt":"bad"):(St.totProy>St.totPagu?"bad":"alt"))}
     ${heroCard(S.tingkat===TKMAX()?"Rekening berisiko":"Kode berisiko", risk, isPend()?`${idle} proyeksi melampaui target`:`${idle} berpotensi sisa besar`, risk?"bad":"alt", "n")}
   </div>
   <div class="vgrid"><div class="card"><h3>Peringkat realisasi ${P}</h3><div class="sub">Panjang batang = realisasi; label = nilai & kontribusi</div>${chartRank(rank)}</div>
     <div class="card"><h3>Kontribusi</h3><div style="display:grid;place-items:center">${donut(rank.map(m=>({l:m.nama,v:m.real,c:m.c})),210)}</div>${legend(shown.map(m=>({c:m.c,l:m.nama.slice(0,28)})))}</div></div>
   <div class="vgrid"><div class="card"><h3>Tren ${isPend()?"penerimaan":"belanja"} bulanan</h3><div class="sub">${rank.length>MAXLINE?`Ditampilkan ${MAXLINE} teratas agar terbaca. `:""}Area biru = periode terpilih</div>${chartMulti(shown,"bulan")}${legend(shown.map(m=>({c:m.c,l:m.nama.slice(0,28)})))}</div>
     <div class="card"><h3>Matriks ${isPend()?"capaian target":"risiko pagu"}</h3><div class="sub">Kanan-atas merah = cepat & akan melampaui pagu · kiri-bawah kuning = lambat & berpotensi sisa · ukuran = pagu</div>${chartMatriks(rank)}</div></div>
   <div class="card" style="margin-top:12px"><h3>${LT("serap")} kumulatif (% ${LT("pagu").toLowerCase()}) vs acuan</h3>${chartMulti(shown,"kum",1100)}${legend(shown.map(m=>({c:m.c,l:m.nama.slice(0,28)})))}</div>
   <div class="agrid" style="grid-template-columns:1fr">${acard("🧠","Analisis perbandingan",Nset,"p")}</div>
   <div class="card" style="margin-top:12px"><h3>Ringkasan per rekening (klik untuk analisis lengkap)</h3>
     <table><thead><tr><th class="nosort">#</th><th class="nosort">Rekening</th><th class="n nosort">Realisasi</th><th class="n nosort">Kontribusi</th><th class="n nosort">Serapan</th><th class="n nosort">Proyeksi</th><th class="nosort">Status</th><th class="nosort">Catatan utama</th></tr></thead>
     <tbody>${rank.map((m,i)=>{ const n=Biaya.narasi(m); return `<tr class="clk" onclick="analisisRek('${m.kode}')"><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${m.c}"></span> ${i+1}</td><td>${m.kode}<br><small>${esc(m.nama)}</small></td><td class="n">${fmt(m.real)}</td><td class="n">${pct(m.share*100)}</td><td class="n">${pct(m.serapanYtd)}</td><td class="n">${pct(m.proyPct)}</td><td><span class="pill ${pillSt(m.status)}">${esc(m.status)}</span></td><td><small>${n.rekomendasi[0]}</small></td></tr>`; }).join("")}</tbody></table></div>
   <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" onclick="eksporBanding('perbandingan_excel')">⬇ Excel perbandingan</button><button class="btn sm ghost" onclick="eksporBanding('perbandingan_pdf')">⬇ PDF perbandingan</button></div>`;
  openDrawer(head, body, true); countUp($("#dBody"));
}

/* ---------- halaman Perbandingan */
function sortBand(k){ S.bandSort = {k, d: S.bandSort.k===k ? -S.bandSort.d : (["kode","nama","status"].includes(k)?1:-1)}; renderBanding(); }
function renderBanding(){
  if (!S.model || !window.Biaya) return;
  const kodes = bandKodes(), P = periodeTxt(), [a,b] = range();
  const Ms = kodes.map(M_), St = Biaya.metrikSet(Ms); Ms.forEach((m,i)=>m.share=St.shares[i]);
  const rows = sortRows(Ms.map(m=>({...m, rank:0})), S.bandSort);
  [...Ms].sort((x,y)=>y.real-x.real).forEach((m,i)=>m.rank=i+1); rows.forEach(r=>r.rank = Ms.find(m=>m.kode===r.kode).rank);
  const tk = S.tingkat, unit = tk===TKMAX() ? "rekening" : `kode tingkat ${tk}`;
  $("#banding").innerHTML = `<h2>Perbandingan & Analisis ${isPend()?"Pendapatan":"Biaya"} — ${tk===TKMAX()?"":tkNama(tk)+" — "}${P} ${S.model.meta.tahun}</h2>${tkBanner()}${ppBanner()}
   <div class="selinfo" style="flex-wrap:wrap">${S.sel ? `📁 Membandingkan <b>${kodes.length} ${unit}</b> dari ${S.sel.size} rekening pilihan Anda.` : S.tkInduk ? `📁 Membandingkan <b>semua ${kodes.length} ${unit}</b> di bawah ${S.tkInduk}.` :
     `📁 Belum memilih rekening${ppAktif()?" (di dalam PPKOM terpilih)":""}: ditampilkan <select id="bandN">${[5,8,10,15,20,50].map(n=>`<option ${n===S.bandN?"selected":""}>${n}</option>`).join("")}</select> ${unit} dengan realisasi terbesar.`}
     <span class="muted" style="margin:0">Ubah rekening, periode (bulan atau tanggal) dan tingkat rekening di bilah filter di atas.</span>
     <span style="margin-left:auto;display:flex;gap:6px"><button class="btn" onclick="analisisSet()">✨ Tampilkan analisis grafik</button><button class="btn ghost" onclick="eksporBanding('perbandingan_excel')">⬇ Excel</button><button class="btn ghost" onclick="eksporBanding('perbandingan_pdf')">⬇ PDF</button></span></div>
   <div class="tw"><table><thead><tr>${th("#","rank",S.bandSort,"n","sortBand")}${th("Kode","kode",S.bandSort,"","sortBand")}${th("Nama Rekening","nama",S.bandSort,"","sortBand")}${th(LT("pagu"),"pagu",S.bandSort,"n","sortBand")}${th(`Realisasi ${P}`,"real",S.bandSort,"n","sortBand")}${th("Kontribusi","share",S.bandSort,"n","sortBand")}${th("Rata²/bln","rata",S.bandSort,"n","sortBand")}<th class="nosort">Tren 12 bln</th>${th(`${LT("serap")} s.d. ${isTgl()?tglID(S.tglB).slice(0,5):BLS[b-1]}`,"serapanYtd",S.bandSort,"n","sortBand")}${th("Tren paruh","tren",S.bandSort,"n","sortBand")}${th("Proyeksi","proyPct",S.bandSort,"n","sortBand")}${th("Status proyeksi","status",S.bandSort,"","sortBand")}${tk<TKMAX()?`<th class="nosort">Telusuri</th>`:""}</tr></thead>
   <tbody>${rows.map(m=>`<tr class="clk" onclick="analisisRek('${m.kode}')" title="Klik untuk analisis biaya beranimasi"><td class="n">${m.rank}</td><td>${m.kode}</td><td>${m.nama===m.kode?namaK({nama:""}):esc(m.nama)}</td><td class="n">${fmt(m.pagu)}</td><td class="n"><b>${fmt(m.real)}</b></td><td class="n">${pct(m.share*100)}</td><td class="n">${fmt(Math.round(m.rata/100)*100)}</td><td>${sparkSvg(m.v,a,b)}</td><td class="n">${pct(m.serapanYtd)}</td><td class="n">${m.tren===null?"-":(m.tren>=0?"▲ ":"▼ ")+pct(Math.abs(m.tren)*100)}</td><td class="n">${pct(m.proyPct)}</td><td><span class="pill ${pillSt(m.status)}">${esc(m.status)}</span></td>${tk<TKMAX()?`<td>${isRinci(m.kode)?"":`<button class="btn sm ghost" onclick="event.stopPropagation();drillTurun('${m.kode}')" title="Telusuri ke tingkat ${tk+1}">⤵ tingkat ${tk+1}</button>`}</td>`:""}</tr>`).join("")}</tbody>
   <tfoot><tr><td></td><td colspan="2">JUMLAH ${unitTxt(Ms.length)}</td><td class="n">${fmt(St.totPagu)}</td><td class="n">${fmt(St.tot)}</td><td class="n">${St.tot?"100,00%":"-"}</td><td></td><td></td><td class="n">${pct(St.totPagu?St.totYtd/St.totPagu*100:null)}</td><td></td><td class="n">${pct(St.totPagu?St.totProy/St.totPagu*100:null)}</td><td></td>${tk<TKMAX()?"<td></td>":""}</tr></tfoot></table></div>
   <p class="note">Klik baris untuk analisis biaya beranimasi per rekening. “Proyeksi” = realisasi s.d. ${sdTxt()} + median 3 bulan terakhir × sisa bulan, dibagi pagu. Rekening musiman (aktif kurang dari separuh bulan) tidak diekstrapolasi.</p>`;
  const n=$("#bandN"); if(n) n.onchange = e=>{ S.bandN=+e.target.value; renderBanding(); };
}

/* ---------- ekspor perbandingan: kirim metrik layar, Python menghitung ulang & mencocokkan */
async function eksporBanding(jenis, kodes){
  kodes = kodes || bandKodes();
  const [a,b] = range();
  const Ms = kodes.map(M_), St = Biaya.metrikSet(Ms);
  const strip = s => s.replace(/<[^>]+>/g,"");
  const analisis = Ms.map(m=>{ const n=Biaya.narasi(m); const o={}; for(const k in n) o[k]=n[k].map(strip);
    const {v, vy, topTx, tgl, ...rest} = m; return {metrik:rest, narasi:o}; });
  const base = opsiDasar(); base.tingkat = Tingkat.tingkatKode(kodes[0]); if (kodes.length===1 || base.tingkat!==S.tingkat) base.induk = null;
  const opsi = {...base, kodes, analisis, narasi_set: Biaya.narasiSet(Ms, St).map(strip),
    judul_filter: (ppAktif() ? "PPKOM " + S.ppkom + " · " : "") + (S.sel ? selTxt() : S.tkInduk ? `kode di bawah ${S.tkInduk}` : `${kodes.length} kode realisasi terbesar`) + ` · ${tkNama(base.tingkat)}`,
    nama_file: `Analisis_Biaya_${periodeTxt().replace(/[^\w]+/g,"_")}.${jenis.endsWith("pdf")?"pdf":"xlsx"}`};
  loading(true, "Menyiapkan file analisis…");
  try{ const r = await api("ekspor", jenis, opsi);
    if (r && r.ok) toast("Tersimpan: " + r.path + (r.catatan ? " · " + r.catatan : ""), 6000); else if (r && !r.batal) alertBox("Ekspor gagal", r.error); }
  finally{ loading(false); }
}
