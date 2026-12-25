/* Monev P3A — kepala aplikasi: sidebar (cari menu, ciutkan), jam WIB, breadcrumb,
   kotak unit + PERIODE, notifikasi integritas, profil pengguna, banner judul halaman. */
"use strict";
const K = { profil:{nama:"", jabatan:"", unit:"", foto:"", ciut:false, animasi:"formasi"} };

/* ---- penyimpanan profil: aplikasi desktop -> config.json; mode demo -> localStorage */
async function profilGet(){
  if (hasApi()){ const r = await api("profil_get"); return (r && r.perlu_login) ? null : r; }
  try { return Object.assign({}, K.profil, JSON.parse(localStorage.getItem("monev_profil")||"{}")); } catch(e){ return K.profil; }
}
async function profilSet(data){
  if (hasApi()) return await api("profil_set", data);
  const p = Object.assign({}, K.profil, data); localStorage.setItem("monev_profil", JSON.stringify(p)); return {ok:true, profil:p};
}

/* ---- jam WIB (Asia/Jakarta), tidak bergantung zona waktu komputer */
const fTgl = new Intl.DateTimeFormat("id-ID", {timeZone:"Asia/Jakarta", weekday:"short", day:"numeric", month:"short", year:"numeric"});
const fJam = new Intl.DateTimeFormat("id-ID", {timeZone:"Asia/Jakarta", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"});
function tickJam(){ const d = new Date(); $("#clkDate").textContent = fTgl.format(d); $("#clkTime").textContent = fJam.format(d).replace(/:/g,"."); }

/* ---- unit & profil */
function unitBku(){ const s = S.model ? String(S.model.meta.skpd||"") : ""; const i = s.indexOf(" - "); return (i>=0 ? s.slice(i+3) : s).trim(); }
function inisial(n){ const w = String(n||"").replace(/[^A-Za-zÀ-ɏ ]/g," ").split(/\s+/).filter(Boolean); return ((w[0]||"?")[0] + (w[1]?w[1][0]:"")).toUpperCase(); }
function renderProfil(){
  const p = K.profil;
  $("#profName").textContent = p.nama || "Atur nama";
  const av = $("#avatar");
  if (p.foto){ av.style.backgroundImage = `url("${p.foto}")`; av.textContent = ""; }
  else { av.style.backgroundImage = ""; av.textContent = p.nama ? inisial(p.nama) : "?"; }
  $("#unitRole").textContent = (p.jabatan || (S.gab ? "Ringkasan Eksekutif Gabungan" : isPend() ? "Monitoring & Evaluasi Pendapatan" : "Monitoring & Evaluasi Belanja")).toUpperCase();
  $("#unitName").textContent = p.unit || unitBku() || "Unit belum diatur — buka file BKU";
  $("#unitBox").title = "Klik untuk mengubah profil & unit\n" + $("#unitRole").textContent + "\n" + $("#unitName").textContent;
  document.body.classList.toggle("ciut", !!p.ciut);
}
/* v1.9.3: profil akun terbatas monevp3a (hanya pilih Pria/Wanita; nama & unit tidak bisa diubah) */
function profilTamuDrawer(){
  const p = K.profil, t = (typeof L!=="undefined" && L.tamu) || {};
  const hariKini = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"][new Date().getDay()];
  const jad = (t.jadwal||[]).map(j=>`<tr class="${j.hari===hariKini?"kini":""}"><td>${esc(j.hari)}</td><td>${esc(j.mulai)}</td><td>${esc(j.selesai)}</td><td>${esc(j.istirahat||"–")}</td></tr>`).join("");
  openDrawer(`<div class="t1">Profil akun monevp3a</div><div class="t2">Akun hanya lihat.</div>`,
  `<div class="pform">
    <div style="display:flex;gap:14px;align-items:center"><span id="pAv" class="avatar big"></span>
      <div><b style="font-size:16px">monevp3a</b>
        <div class="lgen-o" style="margin-top:8px">
          <label><input type="radio" name="pg" value="pria" ${p.gender!=="wanita"?"checked":""}><b>Pria</b></label>
          <label><input type="radio" name="pg" value="wanita" ${p.gender==="wanita"?"checked":""}><b>Wanita</b></label></div></div></div>
    <div class="pakun"><b>Akun</b> <span>monevp3a</span> <button class="btn sm ghost" id="pKeluar">⎋ Keluar</button></div>
  </div>`);
  const showAv = ()=>{ $("#pAv").style.backgroundImage = `url("${K.profil.foto}")`; $("#pAv").textContent = ""; };
  showAv();
  document.querySelectorAll('input[name="pg"]').forEach(r=>r.onchange = async ()=>{
    const res = await profilSet({gender:r.value});
    if (res && res.ok){ K.profil = Object.assign(K.profil, res.profil); renderProfil(); showAv(); }
    else toast((res&&res.error) || "Gagal mengganti profil", 5000);
  });
  $("#pKeluar").onclick = ()=>keluar();
}
function profilDrawer(){
  if (K.profil.tamu) return profilTamuDrawer();
  const p = K.profil;
  openDrawer(`<div class="t1">Profil pengguna</div><div class="t2">Ditampilkan di kepala aplikasi. Disimpan di komputer ini saja.</div>`,
  `<div class="pform">
    <div style="display:flex;gap:14px;align-items:center"><span id="pAv" class="avatar big"></span>
      <div><button class="btn sm" id="pFoto">🖼 Pilih foto…</button> <button class="btn sm ghost" id="pFotoX">Hapus foto</button>
      <div class="note">PNG/JPG, maks. ±1,4 MB. Tanpa foto, inisial nama yang dipakai.</div></div></div>
    <label>Nama lengkap & gelar <input id="pNama" maxlength="80" value="${esc(p.nama)}" placeholder="mis. Nama Anda, S.E."></label>
    <label>Jabatan / peran (baris atas kotak unit) <input id="pJab" maxlength="80" value="${esc(p.jabatan)}" placeholder="Monitoring & Evaluasi Belanja"></label>
    <label>Nama unit (baris bawah kotak unit) <input id="pUnit" maxlength="80" value="${esc(p.unit)}" placeholder="${esc(unitBku() || "kosong = diambil dari SKPD di file BKU")}">
      <span class="note" style="margin:0">Kosongkan agar otomatis memakai nama SKPD dari file BKU${unitBku()?` (“${esc(unitBku())}”)`:""}.</span></label>
    <div><button class="btn" id="pSimpan">Simpan profil</button> <button class="btn ghost" onclick="closeDrawer()">Batal</button></div>
    <div class="pakun"><b>Akun</b> <span>${esc((typeof L!=="undefined" && L.user) || "-")}</span>
      <button class="btn sm ghost" id="pGanti">🔑 Ganti kata sandi</button> <button class="btn sm ghost" id="pKeluar">⎋ Keluar</button></div>
  </div>`);
  $("#pGanti").onclick = ()=>gantiPasswordDrawer();
  $("#pKeluar").onclick = ()=>keluar();
  let foto = p.foto;
  const showAv = ()=>{ const a=$("#pAv"); a.style.backgroundImage = foto?`url("${foto}")`:""; a.textContent = foto?"":inisial($("#pNama").value||"?"); };
  showAv(); $("#pNama").oninput = showAv;
  $("#pFotoX").onclick = ()=>{ foto=""; showAv(); };
  $("#pFoto").onclick = async ()=>{
    if (hasApi()){ const r = await api("profil_foto"); if (r && r.ok){ foto=r.foto; showAv(); } else if (r && !r.batal) toast(r.error, 5000); return; }
    const inp = document.createElement("input"); inp.type="file"; inp.accept="image/png,image/jpeg,image/gif,image/webp";
    inp.onchange = ()=>{ const f=inp.files[0]; if(!f) return; if (f.size>1400000){ toast("Ukuran foto melebihi 1,4 MB."); return; }
      const rd=new FileReader(); rd.onload=()=>{ foto=rd.result; showAv(); }; rd.readAsDataURL(f); };
    inp.click();
  };
  $("#pSimpan").onclick = async ()=>{
    const r = await profilSet({nama:$("#pNama").value, jabatan:$("#pJab").value, unit:$("#pUnit").value, foto});
    if (r && r.ok){ K.profil = Object.assign(K.profil, r.profil); renderProfil(); closeDrawer(); toast("Profil disimpan."); }
    else toast((r&&r.error) || "Gagal menyimpan profil", 5000);
  };
}

/* ---- notifikasi (hasil cek integritas) */
function renderBell(){
  const pop = $("#bellPop"), m = S.model;
  const xs = m ? m.checks.filter(c=>c.status!=="ok") : [];
  $("#bellDot").hidden = !xs.length;
  $("#btnBell").title = m ? (xs.length ? `${xs.length} catatan integritas data` : "Semua pemeriksaan integritas OK") : "Notifikasi integritas data";
  const ikon = {fail:"⛔", warn:"⚠️"};
  pop.innerHTML = `<div class="bh">Notifikasi integritas data</div><div class="bl">${
    !m ? `<div class="bi">Belum ada file BKU dibuka.</div>` :
    !xs.length ? `<div class="bi">✅ Semua ${m.checks.length} pemeriksaan OK.</div>` :
    xs.map(c=>`<div class="bi" data-id="${esc(c.id)}"><span>${ikon[c.status]||"•"}</span><div>${esc(c.judul)}<small>${esc(String(c.detail||"").slice(0,160))}</small></div></div>`).join("")
  }</div>${m?`<div class="pf"><span>${m.checks.length} pemeriksaan</span><button class="btn sm" data-id="">Lihat semua</button></div>`:""}`;
  pop.querySelectorAll("[data-id]").forEach(e=>e.onclick=()=>{ pop.hidden=true; go("integritas"); });
}

/* ---- judul, breadcrumb, banner, periode */
function judulHal(p){ const a = (p==="tahunlalu" && typeof TL!=="undefined" && document.querySelector(`nav a[data-page="tahunlalu"][data-tab="${TL.tab}"]`)) || document.querySelector(`nav a[data-page="${p}"]`); return a ? a.dataset.t : "Beranda"; }
function kepalaUpd(){
  const m = S.model, p = S.page || "welcome";
  const t = p==="welcome" ? "Selamat datang" : judulHal(p);
  $("#crumb").textContent = p==="welcome" ? "Beranda" : t; $("#bTitle").textContent = t;
  document.title = `${t} — Monev P3A`;
  const bb = $("#bBadge");
  if (m){ bb.hidden=false; bb.textContent = `Data BKU per ${tglID(m.meta.tgl_akhir)} · dibaca ${String(m.meta.dibaca).replace(/(\d\d):(\d\d)/,"$1.$2")}`; }
  else bb.hidden = true;
  const per = m ? `${periodeTxt()} ${m.meta.tahun}` : "—";
  $("#perTxt").textContent = m ? per.toUpperCase() : "—";
  $("#btnPer").disabled = !m; $("#btnRek").disabled = !m;
  $("#fbar").hidden = !m || p==="welcome" || p==="hutang" || p==="tahunlalu" || p==="beranda" || p==="tanya" || p.startsWith("g_") || p.startsWith("mj_");   // v1.7.0/v1.8.0: halaman ini memakai filter sendiri
  const unit = K.profil.unit || unitBku();
  $("#subTitle").textContent = p.startsWith("mj_") || p==="g_pimpinan" ? "Untuk manajemen · dihitung dari data BKU yang sedang dimuat" : p==="tanya" ? "Pertanyaan pimpinan dan bendahara, dijawab dari data BKU yang sedang dimuat" : p.startsWith("g_") ? "Pendapatan dan Belanja berdampingan · hanya membaca data kedua ruang kerja" : !m ? (p==="welcome" ? "Monev P3A (Program Perencanaan Pendapatan dan Anggaran)" : t) :
    (p==="dashboard" ? `Ringkasan Realisasi ${isPend()?"Pendapatan":"Belanja"}${unit?" "+unit:""}` : t) + ` — Periode ${per}` + (selAda() ? ` · ${filtTxt()}` : "") + (S.tingkat<TKMAX() ? ` · ${tkNama(S.tingkat)}` : "") + (S.tkInduk ? ` di bawah ${S.tkInduk}` : "");
  renderProfil(); renderBell();
}

/* ---- cari menu (Ctrl K) & ciutkan sidebar */
function navCari(q){
  q = q.trim().toLowerCase(); let first = null;
  document.querySelectorAll("nav a").forEach(a=>{
    const hit = !q || (a.textContent + " " + a.dataset.t).toLowerCase().includes(q);
    a.classList.toggle("hide", !hit); a.classList.remove("hit");
    if (hit && q && !first && !a.classList.contains("disabled")) first = a;
  });
  if (first) first.classList.add("hit"); return first;
}
async function setCiut(v){ K.profil.ciut = v; document.body.classList.toggle("ciut", v); await profilSet({ciut:v}); }

document.addEventListener("DOMContentLoaded", ()=>{
  tickJam(); setInterval(tickJam, 1000);
  const q = $("#navQ");
  q.oninput = ()=>navCari(q.value);
  q.onkeydown = e=>{
    if (e.key==="Enter"){ const a = navCari(q.value); if (a){ go(a.dataset.page); q.value=""; navCari(""); q.blur(); } }
    else if (e.key==="Escape"){ q.value=""; navCari(""); q.blur(); }
  };
  document.addEventListener("keydown", e=>{
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==="k"){ e.preventDefault(); if (K.profil.ciut) setCiut(false); q.focus(); q.select(); }
    if (e.key==="Escape"){ $("#bellPop").hidden = true; }
  });
  $("#btnCollapse").onclick = ()=>setCiut(!K.profil.ciut);
  $("#btnProfil").onclick = profilDrawer; $("#unitBox").onclick = profilDrawer;
  $("#btnPer").onclick = ()=>{ const f=$("#fbar"); if (f.hidden) return; f.scrollIntoView({block:"nearest", behavior:"smooth"});
    f.classList.remove("flash"); void f.offsetWidth; f.classList.add("flash"); };
  const pops = [["#btnBell","#bellPop"]];
  pops.forEach(([b,p])=>{ $(b).onclick = e=>{ e.stopPropagation(); const el=$(p), buka=el.hidden;
    pops.forEach(([,x])=>$(x).hidden=true); $("#rekPop").hidden = true; if (b==="#btnBell") renderBell(); el.hidden = !buka; }; });
  document.addEventListener("click", e=>pops.forEach(([b,p])=>{ const el=$(p); if (!el.hidden && !el.contains(e.target) && !$(b).contains(e.target)) el.hidden = true; }));
  const muatProfil = async ()=>{ try{ const p = await profilGet(); if (p) K.profil = Object.assign(K.profil, p); }catch(e){} kepalaUpd();
    document.dispatchEvent(new CustomEvent("monev:profil")); };
  document.addEventListener("monev:masuk", muatProfil);   // profil dibaca setelah login berhasil
});
