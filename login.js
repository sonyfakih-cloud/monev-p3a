/* Monev P3A — layar pembuka (splash) + login.
   Alur meniru video contoh pengguna: layar putih berlogo besar + "Sony Fakih" dengan ikon
   empat kotak, lalu kartu login di latar biru keabuan.
   Verifikasi kata sandi dilakukan di Python (core/auth.py, PBKDF2 + garam).
   Mode demo browser (tanpa pywebview) memakai WebCrypto PBKDF2 dengan hash yang sama. */
"use strict";
const L = {
  splashMs: 3200,               // lama layar pembuka (dapat dilewati dengan klik / Enter)
  demoHash: "dihapus",
  demoGagal: 0, demoKunci: 0, user: null,
  tamu: null,                   // v1.9.3: info sesi akun terbatas monevp3a (jadwal, sisa waktu)
};
const TAMU_USER = "monevp3a";
const normUser = u => String(u||"").trim().toLowerCase().replace(/\s+/g," ");
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function demoCocok(pw, simpan){
  if (!(window.crypto && crypto.subtle)) return false;
  const [, it, s, h] = simpan.split("$");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", salt:b64(s), iterations:+it}, key, 256));
  const want = b64(h); let d = bits.length ^ want.length;
  for (let i = 0; i < Math.min(bits.length, want.length); i++) d |= bits[i] ^ want[i];
  return d === 0;
}

function tungguApi(ms=10000){
  return new Promise(res=>{ if (hasApi()) return res(true);
    const f = ()=>res(true); window.addEventListener("pywebviewready", f, {once:true}); setTimeout(()=>res(hasApi()), ms); });
}
async function loginApi(user, pw, gender){
  // di aplikasi desktop (file://) verifikasi HARUS lewat Python; mode demo hanya untuk http
  if (!hasApi() && location.protocol === "file:") await tungguApi();
  if (hasApi()) return await window.pywebview.api.login(user, pw, gender);
  if (location.protocol === "file:") return {ok:false, error:"Mesin aplikasi belum siap. Coba lagi sebentar lagi."};
  // mode demo browser
  const now = Date.now();
  if (L.demoKunci > now) { const t = Math.ceil((L.demoKunci-now)/1000); return {ok:false, error:`Terlalu banyak percobaan. Coba lagi dalam ${t} detik.`, kunci:t}; }
  const u = normUser(user);
  if (u === TAMU_USER) return {ok:false, error:"Akun monevp3a hanya bisa dipakai di aplikasi desktop (jadwal diperiksa oleh mesin aplikasi)."};
  const ok = u === "sonyfakih" && await demoCocok(String(pw||""), L.demoHash);
  if (ok){ L.demoGagal = 0; return {ok:true, user:u, bawaan:true}; }
  if (++L.demoGagal >= 5){ L.demoGagal = 0; L.demoKunci = now + 30000; return {ok:false, error:"Nama pengguna atau kata sandi salah. Dikunci 30 detik.", kunci:30}; }
  return {ok:false, error:"Nama pengguna atau kata sandi salah.", sisa_coba: 5 - L.demoGagal};
}

const IKON = {
  user: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  masuk: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5M15 12H3"/></svg>',
};

const HAK_HTML = '<div class="hak" aria-label="Hak cipta"><span class="hak-t">© 2026, Sony Fakih</span></div>';
const PROFIL = [
  {id:"sony",   user:"sonyfakih", nama:"Sony Fakih",     ket:"Admin (pemilik)",             foto:"img/profil_sony.jpg",                      gender:null},
  {id:"pria",   user:TAMU_USER,   nama:"monevp3a Pria",   ket:"Pejabat (hanya lihat)",    foto:"img/profil_pria.jpg",   gender:"pria"},
  {id:"wanita", user:TAMU_USER,   nama:"monevp3a Wanita", ket:"Pejabat (hanya lihat)",    foto:"img/profil_wanita.jpg", gender:"wanita"},
];
const inisial2 = n => String(n||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase() || "?";
function avatarHtml(pr, kelas){
  return pr.foto ? `<img class="${kelas}" src="${pr.foto.replace(/"/g,"&quot;")}" alt="">`
                 : `<span class="${kelas} ini" aria-hidden="true">${inisial2(pr.nama)}</span>`;
}
function ubinHtml(){
  return PROFIL.map(pr=>`<button type="button" class="lprof" data-id="${pr.id}" aria-label="Profil ${pr.nama}">
      ${avatarHtml(pr,"lprof-av")}<b>${pr.nama}</b><small>${pr.ket}</small></button>`).join("");
}

function gerbangHtml(){
  return `${HAK_HTML}
  <div class="spl" id="spl">
    <span class="spl-badge">Monev P3A</span>
    <div class="spl-mid">
      <img class="spl-logo" src="img/logo.png" alt="Logo Monev P3A">
      <div class="spl-by"><img src="img/kotak4.png" alt=""><b>Sony Fakih</b></div>
    </div>
    <div class="spl-load">Memulai Monev P3A<span class="dots"><i>.</i><i>.</i><i>.</i></span></div>
  </div>
  <div class="lgn" id="lgn" hidden>
    <div class="lcard lpick" id="lPick">
      <div class="llogo"><img src="img/logo.png" alt="Logo Monev P3A"></div>
      <h1>Monev P3A</h1>
      <p class="lfull">Program Perencanaan Pendapatan dan Anggaran</p>
      <p class="lsub">Pilih profil untuk masuk</p>
      <div class="lprofs" id="lProfs" role="group" aria-label="Pilih profil">${ubinHtml()}</div>
      <div class="lfoot"><img src="img/kotak4.png" alt=""><span>Sony Fakih</span><em id="lVer"></em></div>
    </div>
    <form class="lcard" id="lForm" autocomplete="off" novalidate hidden>
      <button type="button" class="lback" id="lBack" aria-label="Kembali ke pilihan profil">${IKON.back}<span>Ganti profil</span></button>
      <div class="lwho" id="lWho"></div>
      <p class="lsub">Masukkan kata sandi untuk <b id="lWhoNama"></b></p>
      <label class="lf"><span>Nama pengguna</span>
        <div class="lin">${IKON.user}<input id="lUser" name="u" placeholder="Nama pengguna" spellcheck="false" autocapitalize="off" readonly></div></label>
      <label class="lf"><span>Kata sandi</span>
        <div class="lin">${IKON.lock}<input id="lPass" name="p" type="password" placeholder="Kata sandi">
          <button type="button" class="leye" id="lEye" title="Tampilkan / sembunyikan kata sandi" aria-label="Tampilkan kata sandi">${IKON.eye}</button></div></label>
      <div class="lcaps" id="lCaps" hidden>⚠ Caps Lock aktif</div>
      <div class="lerr" id="lErr" role="alert"></div>
      <button class="lbtn" id="lBtn" type="submit">${IKON.masuk}<span>Masuk</span></button>
      <small class="ljad" id="lJad" hidden>Akun hanya lihat.</small>
    </form>
  </div>`;
}

function tampilLogin(g, selesai){
  const spl = g.querySelector("#spl"), lgn = g.querySelector("#lgn");
  spl.classList.add("out");
  setTimeout(()=>{ spl.hidden = true; lgn.hidden = false; requestAnimationFrame(()=>lgn.classList.add("in")); const t = $("#lPick .lprof"); if (t) t.focus(); }, 380);
  const u = $("#lUser"), p = $("#lPass"), err = $("#lErr"), btn = $("#lBtn"), form = $("#lForm"), pick = $("#lPick");
  let pilih = null;   // profil yang diklik: {user, gender, nama, foto}
  $("#lEye").onclick = ()=>{ const show = p.type === "password"; p.type = show ? "text" : "password";
    $("#lEye").innerHTML = show ? IKON.eyeOff : IKON.eye; $("#lEye").setAttribute("aria-label", show?"Sembunyikan kata sandi":"Tampilkan kata sandi"); p.focus(); };
  const caps = e=>{ if (e.getModifierState) $("#lCaps").hidden = !e.getModifierState("CapsLock"); };
  p.addEventListener("keyup", caps); p.addEventListener("keydown", caps);
  p.addEventListener("input", ()=>{ err.textContent=""; err.classList.remove("panjang"); form.classList.remove("salah"); });
  // pilih profil -> isian username (sudah terisi) + kata sandi. Kata sandi TIDAK pernah diisi/ditebak di sini.
  const keForm = pr=>{
    pilih = pr; u.value = pr.user; p.value = ""; p.type = "password"; $("#lEye").innerHTML = IKON.eye;
    err.textContent = ""; err.classList.remove("panjang"); form.classList.remove("salah");
    $("#lWho").innerHTML = avatarHtml(pr, "lwho-av"); $("#lWhoNama").textContent = pr.nama;
    $("#lJad").hidden = pr.user !== TAMU_USER;
    pick.hidden = true; form.hidden = false; p.focus();
  };
  const keProfil = ()=>{
    pilih = null; p.value = ""; form.hidden = true; pick.hidden = false;
    const t = pick.querySelector(".lprof"); if (t) t.focus();
  };
  g.querySelectorAll(".lprof").forEach(b=>b.onclick = ()=>keForm(PROFIL.find(x=>x.id===b.dataset.id)));
  $("#lBack").onclick = keProfil;
  form.addEventListener("keydown", e=>{ if (e.key === "Escape" && !btn.disabled) keProfil(); });
  form.onsubmit = async e=>{
    e.preventDefault();
    if (!u.value.trim()){ err.textContent = "Isi nama pengguna."; u.focus(); return; }
    if (!p.value){ err.textContent = "Isi kata sandi."; p.focus(); return; }
    btn.disabled = true; btn.classList.add("busy"); err.textContent = "";
    // Pria/Wanita ditetapkan oleh profil yang diklik (bawaan Pria bila tak ada pilihan)
    const gender = normUser(u.value) === TAMU_USER ? ((pilih && pilih.gender) || "pria") : null;
    let r; try { r = await loginApi(u.value, p.value, gender); } catch(ex){ r = {ok:false, error:String(ex)}; }
    btn.disabled = false; btn.classList.remove("busy");
    if (r && r.ok){
      L.user = r.user; p.value = "";
      if (r.tamu) awasiSesi(r);
      g.classList.add("bye"); setTimeout(()=>{ g.remove(); }, 520);
      document.dispatchEvent(new CustomEvent("monev:masuk", {detail:r}));
      if (r.bawaan) setTimeout(()=>toast("Anda masih memakai kata sandi master bawaan. Ganti lewat menu profil → Ganti kata sandi.", 7000), 900);
      selesai(r);
    } else {
      err.textContent = (r && r.error) || "Gagal masuk.";
      err.classList.toggle("panjang", !!(r && r.jadwal));
      if (r && r.sisa_coba) err.textContent += ` Sisa ${r.sisa_coba} percobaan.`;
      form.classList.remove("salah"); void form.offsetWidth; form.classList.add("salah");
      p.select();
    }
  };
}

/* Dipanggil app.js sebelum memuat apa pun. Selesai (resolve) setelah login berhasil. */
function gerbangLogin(){
  return new Promise(async resolve=>{
    // penutup dibuat SEKARANG (sinkron) agar isi aplikasi tidak sempat terlihat sebelum login
    const g = document.createElement("div"); g.id = "gerbang"; g.className = "gerbang"; g.innerHTML = gerbangHtml();
    document.body.appendChild(g);
    let st = null;
    if (hasApi()) { try { st = await window.pywebview.api.login_status(); } catch(e){} }
    if (st && st.masuk){ g.remove(); L.user = st.user; if (st.tamu) awasiSesi(st); document.dispatchEvent(new CustomEvent("monev:masuk", {detail:st})); return resolve(st); }
    try { const inf = await api("info"); $("#lVer").textContent = "v" + inf.versi; } catch(e){}
    // foto profil pemilik (satu-satunya data profil yang tampil sebelum login; tanpa jabatan/unit)
    if (hasApi()) { try { const pr = await window.pywebview.api.login_profil();
      if (pr && pr.foto){ PROFIL[0].foto = pr.foto; $("#lProfs").innerHTML = ubinHtml(); } } catch(e){} }
    let lanjut = false;
    const next = ()=>{ if (lanjut) return; lanjut = true; document.removeEventListener("keydown", kd); tampilLogin(g, resolve); };
    const kd = e=>{ if (e.key==="Enter" || e.key===" " || e.key==="Escape") next(); };
    document.addEventListener("keydown", kd); g.querySelector("#spl").onclick = next;
    setTimeout(next, L.splashMs);
  });
}

async function keluar(){
  try { if (hasApi()) await window.pywebview.api.logout(); } catch(e){}
  location.reload();
}

/* Ganti kata sandi (dibuka dari menu profil) */
function gantiPasswordDrawer(){
  openDrawer(`<div class="t1">Ganti kata sandi</div><div class="t2">Akun: <b>${esc(L.user||"-")}</b>. Disimpan sebagai hash PBKDF2 bergaram, bukan teks.</div>`,
  `<div class="pform">
    <label>Kata sandi lama <input id="gpLama" type="password" autocomplete="off"></label>
    <label>Kata sandi baru (min. 8 karakter) <input id="gpBaru" type="password" autocomplete="off"></label>
    <label>Ulangi kata sandi baru <input id="gpUlang" type="password" autocomplete="off"></label>
    <div class="lerr" id="gpErr" style="text-align:left"></div>
    <div><button class="btn" id="gpSimpan">Simpan kata sandi baru</button> <button class="btn ghost" onclick="closeDrawer()">Batal</button></div>
    <div class="note">Lupa kata sandi baru? Hapus file <code>%APPDATA%\\MonevP3A\\pengguna.json</code> untuk kembali ke kata sandi master bawaan.</div>
  </div>`);
  $("#gpSimpan").onclick = async ()=>{
    if (!hasApi()){ $("#gpErr").textContent = "Mode demo browser: ganti kata sandi hanya di aplikasi desktop."; return; }
    const r = await api("ganti_password", $("#gpLama").value, $("#gpBaru").value, $("#gpUlang").value);
    if (r && r.ok){ closeDrawer(); toast("Kata sandi berhasil diganti."); }
    else $("#gpErr").textContent = (r && r.error) || "Gagal mengganti kata sandi.";
  };
}

/* ===== v1.9.3: pengawas sesi akun terbatas monevp3a =====
   Jam akses dibaca dari jam komputer oleh Python (core/akses.py). Saat jadwal habis (mis. 12.00 istirahat,
   14.30 pulang, atau 1 Januari 2027 00.00) sesi ditutup: Python menolak semua panggilan API berikutnya dan
   layar ini menutup isi aplikasi dengan pesan alasannya. */
const SESI = { timer:null, tepat:null, warned:false, tutup:false };
function awasiSesi(st){
  L.tamu = st; SESI.warned = false;
  clearInterval(SESI.timer); SESI.timer = setInterval(cekSesi, 15000);
  jadwalkanTepat(st);
}
function jadwalkanTepat(st){
  clearTimeout(SESI.tepat);
  if (st && st.sisa_detik > 0) SESI.tepat = setTimeout(cekSesi, Math.min(st.sisa_detik + 1, 2147483) * 1000);
}
async function cekSesi(){
  if (SESI.tutup || !hasApi()) return;
  let st; try { st = await window.pywebview.api.login_status(); } catch(e){ return; }
  if (!st || !st.masuk){ sesiDitutup((st && st.ditutup) || "Sesi berakhir. Silakan masuk lagi."); return; }
  if (st.tamu){
    L.tamu = Object.assign(L.tamu || {}, st); jadwalkanTepat(st);
    if (st.sisa_detik <= 300 && !SESI.warned){
      SESI.warned = true;
      toast(`Sesi akun monevp3a berakhir pukul ${st.sampai} (sisa ${Math.max(1, Math.ceil(st.sisa_detik/60))} menit). Simpan / ekspor pekerjaan Anda.`, 9000);
    }
  }
}
function sesiDitutup(pesan){
  if (SESI.tutup) return; SESI.tutup = true;
  clearInterval(SESI.timer); clearTimeout(SESI.tepat);
  const g = document.createElement("div"); g.className = "gerbang"; g.id = "sesiHabis";
  g.innerHTML = `${HAK_HTML}<div class="lgn in"><div class="lcard">
      <div class="llogo"><img src="img/logo.png" alt="Logo Monev P3A"></div>
      <h1>Sesi berakhir</h1>
      <p class="lsub" style="margin-bottom:10px">Akun monevp3a hanya bisa dipakai sesuai jadwal.</p>
      <div class="lerr panjang" role="alert"></div>
      <button class="lbtn" type="button">${IKON.masuk}<span>Kembali ke layar masuk</span></button>
    </div></div>`;
  g.querySelector(".lerr").textContent = pesan;
  g.querySelector("button").onclick = ()=>location.reload();
  document.body.appendChild(g);
}
