/* Monev P3A — animasi empat kotak kaca (kuning, oranye, hijau, biru) di kanan atas banner.
   "formasi" meniru video contoh pengguna (dilihat dari frame diam): belah ketupat -> belah ketupat
   miring -> tangga diagonal -> kisi 2x2 besar -> baris mendatar, dengan kilatan cahaya sebelum pindah.
   Durasi & easing adalah perkiraan (video tidak dapat ditonton gerakannya, hanya frame diam).
   Ditambah 9 gerakan lain + "bergantian" (memutar semua) + "diam". Pilihan disimpan di profil. */
"use strict";
const QA = [
  ["formasi",   "Formasi P3A",        "Seperti video: belah ketupat → tangga → kisi → baris"],
  ["melayang",  "Melayang",           "Keempat kotak mengapung pelan bergantian"],
  ["putar3d",   "Putar 3D",           "Kotak berputar 3D satu per satu lalu serempak"],
  ["rakit",     "Rakit dari sudut",   "Terbang dari empat sudut, merakit, lalu berpencar"],
  ["denyut",    "Berdenyut",          "Berdetak seperti jantung dengan pendar warna"],
  ["kilau",     "Kilau kaca",         "Cahaya menyapu permukaan kaca"],
  ["orbit",     "Orbit",              "Mengitari titik pusat seperti planet"],
  ["gelombang", "Gelombang",          "Baris kotak bergelombang seperti ombak"],
  ["tukar",     "Tukar posisi",       "Berpindah tempat searah jarum jam"],
  ["pantul",    "Jatuh memantul",     "Jatuh dari atas, memantul, lalu melompat"],
  ["bergantian","Putar bergantian",   "Memainkan kesepuluh gerakan di atas bergiliran"],
  ["diam",      "Diam",               "Tanpa gerak (hemat perhatian)"],
];
const Q = { tok:0, jenis:"formasi", box:[], inner:[], aktif:null };
const STOP = new Error("stop");
const tf = (x=0,y=0,r=0,s=1,extra="") => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})${extra?" "+extra:""}`;
const EASE_POP = "cubic-bezier(.34,1.56,.64,1)", EASE_IO = "cubic-bezier(.65,0,.35,1)", EASE_OUT = "cubic-bezier(.2,.8,.2,1)";

/* formasi: [x, y, rotasi, skala, opasitas] untuk kuning, oranye, hijau, biru */
const F = {
  belah:   [[0,-30,0,.74],[31,0,0,.74],[0,30,0,.74],[-31,0,0,.74]],
  miring:  [[0,-27,45,.8],[28,-1,45,.8],[0,26,45,.8],[-28,-1,45,.8]],
  diagonal:[[-51,20,-10,.72],[-17,9,-10,.72],[17,-3,-10,.72],[51,-15,-10,.72]],
  kisi:    [[-22,-22,0,1.08],[22,-22,0,1.08],[-22,22,0,1.08],[22,22,0,1.08]],
  baris:   [[-51,0,0,.7],[-17,0,0,.7],[17,0,0,.7],[51,0,0,.7]],
  kisiK:   [[-19,-19,0,.9],[19,-19,0,.9],[-19,19,0,.9],[19,19,0,.9]],
};
const tfF = (f,i,extra) => { const v = F[f][i]; return tf(v[0],v[1],v[2],v[3],extra); };

function cek(t){ if (t !== Q.tok) throw STOP; }
function tidur(ms, t){ return new Promise((res,rej)=>setTimeout(()=>t!==Q.tok?rej(STOP):res(), ms)); }
async function anim(el, frames, opts, t){
  const a = el.animate(frames, Object.assign({fill:"forwards"}, opts));
  try { await a.finished; } catch(e){ throw STOP; }
  cek(t);
  try { a.commitStyles(); } catch(e){}
  a.cancel();
}
function semua(fn){ return Promise.all(Q.box.map(fn)); }
async function pindah(f, t, dur=700, ease=EASE_POP, jeda=60){
  await semua((b,i)=>anim(b, [{transform:b.style.transform||tf(), opacity:getComputedStyle(b).opacity},
                                {transform:tfF(f,i), opacity:1}], {duration:dur, easing:ease, delay:i*jeda}, t));
}
async function kilat(t, jeda=90){
  await Promise.all(Q.inner.map((e,i)=>anim(e, [{filter:"none"},
    {filter:"brightness(1.9) saturate(1.5) drop-shadow(0 0 9px rgba(255,255,210,.95))", offset:.35}, {filter:"none"}],
    {duration:620, delay:i*jeda, easing:"ease-out", fill:"none"}, t)));
}
function idle(on){ $("#quad").classList.toggle("idle", !!on); }
function langsung(f){ Q.box.forEach((b,i)=>{ b.getAnimations().forEach(a=>a.cancel()); b.style.transform = tfF(f,i); b.style.opacity = 1; }); }

/* ---------- 10 gerakan (masing-masing satu siklus; dipanggil berulang) ---------- */
const GERAK = {
  async formasi(t){
    await pindah("belah", t); idle(1); await tidur(2200, t); idle(0);
    await kilat(t); await pindah("miring", t, 750); idle(1); await tidur(4200, t); idle(0);
    await kilat(t); await pindah("diagonal", t, 800, EASE_POP, 70); idle(1); await tidur(4800, t); idle(0);
    await kilat(t); await pindah("kisi", t, 800); idle(1); await tidur(5200, t); idle(0);
    await kilat(t); await pindah("baris", t, 750); idle(1); await tidur(4200, t); idle(0);
    await kilat(t);
  },
  async melayang(t){
    await pindah("kisiK", t, 600, EASE_OUT);
    const fl = (b,i)=>{ const v=F.kisiK[i], dx=[-6,6,-5,5][i], dy=[-7,-5,6,8][i];
      return anim(b, [{transform:tfF("kisiK",i)}, {transform:tf(v[0]+dx,v[1]+dy,[-5,4,3,-4][i],v[3]*1.04), offset:.5}, {transform:tfF("kisiK",i)}],
        {duration:2600+i*350, iterations:2, easing:"ease-in-out", delay:i*180}, t); };
    await semua(fl);
  },
  async putar3d(t){
    await pindah("kisiK", t, 500, EASE_OUT);
    for (let i=0;i<4;i++){ cek(t);
      anim(Q.box[i], [{transform:tfF("kisiK",i,"perspective(300px) rotateY(0deg)")}, {transform:tfF("kisiK",i,"perspective(300px) rotateY(360deg)")}],
        {duration:900, easing:EASE_IO}, t).catch(()=>{});
      await tidur(260, t); }
    await tidur(900, t);
    await semua((b,i)=>anim(b, [{transform:tfF("kisiK",i,"perspective(300px) rotateX(0deg)")}, {transform:tfF("kisiK",i,"perspective(300px) rotateX(360deg)")}],
      {duration:1200, easing:EASE_IO}, t));
    await kilat(t, 40); await tidur(1200, t);
  },
  async rakit(t){
    const luar = [[-110,-75,-160,.3],[110,-75,160,.3],[-110,75,160,.3],[110,75,-160,.3]];
    Q.box.forEach((b,i)=>{ const v=luar[i]; b.style.transform = tf(v[0],v[1],v[2],v[3]); b.style.opacity = 0; });
    await semua((b,i)=>anim(b, [{transform:b.style.transform, opacity:0}, {transform:tfF("kisi",i), opacity:1}],
      {duration:1100, easing:EASE_POP, delay:i*140}, t));
    await kilat(t, 60); idle(1); await tidur(2600, t); idle(0);
    await semua((b,i)=>{ const v=luar[i]; return anim(b, [{transform:tfF("kisi",i), opacity:1}, {transform:tf(v[0]*.9,v[1]*.9,-v[2],.4), opacity:0}],
      {duration:700, easing:"cubic-bezier(.55,0,1,.45)", delay:i*80}, t); });
    await tidur(250, t);
  },
  async denyut(t){
    await pindah("kisiK", t, 500, EASE_OUT);
    const glow = ["rgba(255,200,60,.9)","rgba(255,110,80,.9)","rgba(40,200,160,.9)","rgba(70,150,255,.9)"];
    for (let k=0;k<3;k++){
      await semua((b,i)=>Promise.all([
        anim(b, [{transform:tfF("kisiK",i)}, {transform:tfF("kisiK",i,"scale(1.16)"), offset:.15}, {transform:tfF("kisiK",i), offset:.3},
                 {transform:tfF("kisiK",i,"scale(1.1)"), offset:.45}, {transform:tfF("kisiK",i)}], {duration:1100, delay:i*120, easing:"ease-out"}, t),
        anim(Q.inner[i], [{filter:"none"}, {filter:`drop-shadow(0 0 10px ${glow[i]})`, offset:.2}, {filter:"none"}], {duration:1100, delay:i*120, fill:"none"}, t)]));
      await tidur(350, t);
    }
  },
  async kilau(t){
    await pindah("kisiK", t, 500, EASE_OUT); idle(1);
    for (let k=0;k<2;k++){
      await semua((b,i)=>anim(b.querySelector(".qs"), [{transform:"translateX(-130%) skewX(-20deg)", opacity:0},
        {opacity:1, offset:.2}, {transform:"translateX(130%) skewX(-20deg)", opacity:0}], {duration:900, delay:[0,150,150,300][i], easing:"ease-in-out", fill:"none"}, t));
      await tidur(900, t);
    }
    idle(0); await kilat(t, 0); await tidur(600, t);
  },
  async orbit(t){
    const N = 24, rx = 58, ry = 26, dur = 7000;
    const fr = i => Array.from({length:N+1}, (_,k)=>{ const a = (k/N + i/4) * Math.PI*2, z = Math.sin(a);
      return {transform:tf(Math.cos(a)*rx, z*ry, 0, .62 + .22*(z+1)/2), zIndex: Math.round(10+z*5), filter:`brightness(${(.8+.25*(z+1)/2).toFixed(2)})`}; });
    await semua((b,i)=>anim(b, [{transform:b.style.transform||tf()}, {transform:fr(i)[0].transform}], {duration:600, easing:EASE_OUT}, t));
    await semua((b,i)=>anim(b, fr(i), {duration:dur, easing:"linear", fill:"none"}, t));
    Q.box.forEach((b,i)=>{ b.style.transform = fr(i)[0].transform; });
  },
  async gelombang(t){
    await pindah("baris", t, 600, EASE_OUT);
    await semua((b,i)=>{ const v=F.baris[i];
      return anim(b, [{transform:tfF("baris",i)}, {transform:tf(v[0],-16,-8,v[3]*1.08), offset:.25}, {transform:tf(v[0],10,6,v[3]*.96), offset:.6}, {transform:tfF("baris",i)}],
        {duration:1100, iterations:3, delay:i*170, easing:"ease-in-out"}, t); });
    await tidur(400, t);
  },
  async tukar(t){
    await pindah("kisiK", t, 500, EASE_OUT);
    const urut = [0,1,3,2]; // posisi searah jarum jam: KA, KaA, KaB, KB
    let pos = [0,1,2,3];
    for (let s=0;s<4;s++){
      const baru = pos.map(p=>{ const k = urut.indexOf(p); return urut[(k+1)%4]; });
      await semua((b,i)=>{ const a=F.kisiK[pos[i]], z=F.kisiK[baru[i]];
        return anim(b, [{transform:tf(a[0],a[1],0,a[3])}, {transform:tf((a[0]+z[0])/2*1.5,(a[1]+z[1])/2*1.5,45,a[3]*.8), offset:.5}, {transform:tf(z[0],z[1],0,z[3])}],
          {duration:650, easing:EASE_IO}, t); });
      pos = baru; await tidur(550, t);
    }
    await kilat(t, 60);
  },
  async pantul(t){
    Q.box.forEach((b,i)=>{ const v=F.baris[i]; b.style.transform = tf(v[0],-110,0,v[3]); b.style.opacity = 1; });
    await semua((b,i)=>{ const v=F.baris[i];
      return anim(b, [{transform:tf(v[0],-110,0,v[3]), easing:"cubic-bezier(.5,0,1,.6)"}, {transform:tf(v[0],0,0,v[3]*1.05,"scaleY(.82)"), offset:.5, easing:"cubic-bezier(0,.4,.5,1)"},
        {transform:tf(v[0],-24,0,v[3]), offset:.7, easing:"cubic-bezier(.5,0,1,.6)"}, {transform:tf(v[0],0,0,v[3],"scaleY(.93)"), offset:.85}, {transform:tfF("baris",i)}],
        {duration:1300, delay:i*130}, t); });
    for (let i=0;i<4;i++){ const v=F.baris[i];
      await anim(Q.box[i], [{transform:tfF("baris",i)}, {transform:tf(v[0],-22,i%2?-12:12,v[3]*1.08), offset:.45}, {transform:tfF("baris",i)}], {duration:420, easing:"ease-out"}, t); }
    await kilat(t, 70); await tidur(900, t);
    await semua((b,i)=>{ const v=F.baris[i]; return anim(b, [{transform:tfF("baris",i), opacity:1}, {transform:tf(v[0],90,i%2?30:-30,v[3]), opacity:0}],
      {duration:600, delay:i*90, easing:"cubic-bezier(.55,0,1,.45)"}, t); });
  },
};
const URUT = QA.slice(0,10).map(x=>x[0]);

async function putar(jenis){
  const t = ++Q.tok; Q.jenis = jenis;
  Q.box.forEach(b=>b.getAnimations().forEach(a=>a.cancel()));
  Q.inner.forEach(b=>b.getAnimations().forEach(a=>a.cancel()));
  document.querySelectorAll("#quad .qs").forEach(s=>s.getAnimations().forEach(a=>a.cancel()));
  Q.box.forEach(b=>{ b.style.opacity = 1; b.style.zIndex = ""; b.style.filter = ""; });
  idle(0);
  const q = $("#quad"); if (q) q.dataset.gerak = jenis;
  if (jenis === "diam"){ langsung("kisiK"); if (q) q.dataset.aktif = "diam"; return; }
  let n = 0;
  try {
    for (;;){
      const j = jenis === "bergantian" ? URUT[n++ % URUT.length] : jenis;
      if (q) q.dataset.aktif = j;
      await GERAK[j](t);
      cek(t);
    }
  } catch(e){ if (e !== STOP) console.error("animasi kotak:", e); }
}

function quadPop(){
  const pop = $("#quadPop");
  pop.innerHTML = `<div class="bh">Gerakan empat kotak</div><div class="bl">${QA.map(([k,n,d])=>
    `<label class="it qit${k===Q.jenis?" on":""}"><input type="radio" name="qa" value="${k}"${k===Q.jenis?" checked":""}><div><b>${n}</b><small>${d}</small></div></label>`).join("")}</div>
    <div class="pf"><span>Disimpan di profil komputer ini</span></div>`;
  pop.querySelectorAll("input[name=qa]").forEach(r=>r.onchange = async ()=>{
    pop.querySelectorAll(".qit").forEach(x=>x.classList.toggle("on", x.contains(r)));
    putar(r.value); if (typeof K !== "undefined") K.profil.animasi = r.value;
    try { await profilSet({animasi:r.value}); } catch(e){}
  });
}

document.addEventListener("DOMContentLoaded", ()=>{
  const q = $("#quad"); if (!q) return;
  Q.box = [...q.querySelectorAll(".qb")]; Q.inner = [...q.querySelectorAll(".qi")];
  langsung("kisiK");
  const pop = $("#quadPop"); document.body.appendChild(pop);   // banner overflow:hidden -> popover dipindah ke body
  q.onclick = e=>{ e.stopPropagation(); const buka = pop.hidden;
    if (buka){ quadPop(); const r = q.getBoundingClientRect();
      Object.assign(pop.style, {position:"fixed", top:(r.bottom+8)+"px", right:Math.max(8, innerWidth-r.right)+"px", left:"auto"}); }
    pop.hidden = !buka; };
  document.addEventListener("click", e=>{ const p=$("#quadPop"); if (!p.hidden && !p.contains(e.target)) p.hidden = true; });
  document.addEventListener("keydown", e=>{ if (e.key==="Escape") $("#quadPop").hidden = true; });
  document.addEventListener("monev:profil", ()=>putar((typeof K!=="undefined" && K.profil.animasi) || "formasi"));
  // jalankan juga bila profil tak pernah termuat (mis. mode demo tanpa login)
  setTimeout(()=>{ if (Q.tok === 0) putar("formasi"); }, 4000);
});
