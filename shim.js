/* Pengganti window.pywebview di web: login Supabase + meneruskan panggilan ke mesin Python (worker.js).
   Hak tulis ditentukan server (aturan akses Supabase), bukan oleh halaman ini. */
"use strict";
(function(){
  const VERSI = "2.38.0";
  const C = window.MONEV_CFG;
  const S = { token: null, segar: null, habis: 0, peran: null, user: null, gender: "pria", garam: "", w: null, no: 0, tunggu: {} };
  const email = u => `${u}@${C.domain}`;
  const pesan = (t, ms) => { if (typeof toast === "function") toast(t, ms); };

  async function auth(body, jenis){
    const r = await fetch(`${C.url}/auth/v1/token?grant_type=${jenis}`, { method: "POST", headers: { apikey: C.key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error_description || d.msg || d.message || "HTTP " + r.status), { status: r.status });
    S.token = d.access_token; S.segar = d.refresh_token; S.habis = Date.now() + (d.expires_in - 60) * 1000;
    return d;
  }
  async function kepala(extra){
    if (S.segar && Date.now() > S.habis) await auth({ refresh_token: S.segar }, "refresh_token");
    return Object.assign({ apikey: C.key, Authorization: "Bearer " + S.token }, extra || {});
  }
  async function unduhObjek(path){
    const r = await fetch(`${C.url}/storage/v1/object/authenticated/${C.bucket}/${path}?t=${Date.now()}`, { headers: await kepala(), cache: "no-store" });
    if (r.ok){
      if (path === "data/paket.zip") S.diubah = r.headers.get("last-modified");
      return new Uint8Array(await r.arrayBuffer());
    }
    const t = await r.text();
    if (r.status === 404 || /not.?found/i.test(t)) return null;
    throw new Error(`Gagal mengambil data (${r.status}).`);
  }
  async function unggahObjek(path, bytes, tipe){
    const r = await fetch(`${C.url}/storage/v1/object/${C.bucket}/${path}`, { method: "POST", headers: await kepala({ "Content-Type": tipe, "x-upsert": "true" }), body: bytes });
    if (!r.ok) throw new Error(`Server menolak unggahan (${r.status}): ${(await r.text()).slice(0, 200)}`);
  }
  /* v2.37.0: antrean di halaman. Mesin hitung satu jalur, jadi permintaan dari layar didahulukan daripada pekerjaan latar. */
  const antre = []; let sedang = null;
  const LATAR = new Set(["sisa_kini", "mj_status", "peringatan_rinci", "peringatan_berjalan"]);
  function kerja(cmd, data, latar){
    if (!S.w){
      S.w = new Worker("worker.js?v=" + VERSI, { type: "module" });
      S.w.onmessage = e => { const t = sedang; if (!t || t.id !== e.data.id) return; sedang = null; e.data.galat ? t.no(new Error(e.data.galat)) : t.ok(e.data.hasil); lanjut(); };
      S.w.onerror = e => { const semua = [sedang, ...antre.splice(0)].filter(Boolean); sedang = null; semua.forEach(t => t.no(new Error("Mesin hitung gagal dimuat. Muat ulang halaman. " + (e.message || "")))); tandaLatar(); };
    }
    return new Promise((ok, no) => { antre.push({ id: ++S.no, cmd, data, latar: latar || (cmd === "panggil" && LATAR.has(data.nama)), ok, no }); lanjut(); });
  }
  function lanjut(){
    if (!sedang && antre.length){
      const i = antre.findIndex(t => !t.latar);
      sedang = antre.splice(i < 0 ? 0 : i, 1)[0];
      S.w.postMessage({ id: sedang.id, cmd: sedang.cmd, data: sedang.data });
    }
    tandaLatar();
  }
  function tandaLatar(){
    const n = S.peran ? [sedang, ...antre].filter(t => t && t.latar).length : 0;
    let el = document.getElementById("latarInfo");
    if (!el){
      if (!n) return;
      el = document.createElement("div"); el.id = "latarInfo"; el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:55;background:#0b2a4a;color:#fff;border-radius:999px;padding:6px 12px;font:12px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:none;opacity:.92";
      document.body.appendChild(el);
    }
    el.hidden = !n;
    if (n) el.textContent = `\u23F3 Menyiapkan analisis di latar belakang (tersisa ${n})`;
  }

  /* v2.37.0: hasil hitungan akun baca (monevp3a) disimpan terenkripsi di peramban ini, supaya login berikutnya tidak menghitung ulang.
     Hanya akun baca: datanya tidak bisa berubah dari halaman. Kuncinya gabungan versi, isi terbitan, dan tanggal hari ini. */
  const SIMPAN = new Set(["sisa_kini", "mj_status", "peringatan_rinci", "peringatan_berjalan", "tanya_daftar", "tanya_jawab", "mj_halaman"]);
  const H = { kunci: null, awalan: "", ws: "belanja", terpakai: false };
  function lemari(mode, aksi){
    return new Promise((ok, no) => {
      const buka = indexedDB.open("monev_p3a_hasil", 1);
      buka.onupgradeneeded = () => buka.result.createObjectStore("h");
      buka.onerror = () => no(buka.error);
      buka.onsuccess = () => {
        const db = buka.result, t = db.transaction("h", mode), r = aksi(t.objectStore("h"));
        t.oncomplete = () => { db.close(); ok(r && r.result); };
        t.onerror = t.onabort = () => { db.close(); no(t.error); };
      };
    });
  }
  async function siapkanSimpanan(sandi, paket){
    H.kunci = null; H.ws = "belanja"; H.terpakai = false;
    try {
      let garam = await lemari("readonly", s => s.get("garam"));
      if (!garam){ garam = crypto.getRandomValues(new Uint8Array(16)); await lemari("readwrite", s => s.put(garam, "garam")); }
      const dasar = await crypto.subtle.importKey("raw", new TextEncoder().encode(sandi), "PBKDF2", false, ["deriveKey"]);
      H.kunci = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: garam, iterations: 100000, hash: "SHA-256" }, dasar, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      const sidik = [...new Uint8Array(await crypto.subtle.digest("SHA-256", paket))].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
      const kini = new Date();
      H.awalan = `${VERSI}|${sidik}|${kini.toDateString()}|${kini.toISOString().slice(0, 10)}|`;
      await lemari("readwrite", s => { s.getAllKeys().onsuccess = e => e.target.result.forEach(k => { if (k !== "garam" && !String(k).startsWith(H.awalan)) s.delete(k); }); });
    } catch (e){ H.kunci = null; }      // penyimpanan diblokir (mode privat, penuh): aplikasi tetap jalan tanpa simpanan
  }
  const kunciHasil = (nama, args) => H.kunci && S.peran === "pembaca" && SIMPAN.has(nama) && args[0] !== "mj_riwayat" ? H.awalan + H.ws + "|" + nama + "|" + JSON.stringify(args) : null;
  async function bacaHasil(k){
    try {
      const x = await lemari("readonly", s => s.get(k)); if (!x) return null;
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: x.iv }, H.kunci, x.isi)));
    } catch (e){ return null; }
  }
  async function tulisHasil(k, r){
    try {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const isi = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, H.kunci, new TextEncoder().encode(JSON.stringify(r)));
      await lemari("readwrite", s => s.put({ iv, isi }, k));
    } catch (e){}
  }
  /* bila layar diisi dari simpanan, mesin belum punya hitungannya: siapkan diam-diam supaya menu berikutnya tidak menunggu */
  const panaskan = () => { if (H.terpakai && S.peran === "pembaca") kerja("panggil", { nama: "peringatan_berjalan", args: [] }, true).catch(() => {}); };
  function simpan(nama, bytes){
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes])); a.download = nama;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function pilih(accept, folder){
    return new Promise(res => {
      const i = document.createElement("input"); i.type = "file"; i.style.display = "none";
      if (folder) i.webkitdirectory = true; else i.accept = accept;
      i.onchange = () => { i.remove(); res([...i.files]); }; i.oncancel = () => { i.remove(); res([]); };
      document.body.appendChild(i); i.click();
    });
  }
  const BUKA = { pilih_file: ".xlsx,.xlsm", master_impor: ".xlsx,.xlsm", banding_impor_bku: ".xlsx,.xlsm", banding_impor_konversi: ".xlsx,.xlsm", profil_foto: "image/*" };

  const UBAH = new Set(["muat", "pilih_file", "bku_terapkan", "bku_hapus", "bku_kosongkan", "master_terapkan", "master_hapus",
    "banding_impor_bku", "banding_impor_konversi", "banding_hapus", "banding_kelompok", "mj_ubah", "tanya_ambang"]);

  /* ---- draf: perubahan admin yang belum diterbitkan disimpan di peramban ini (IndexedDB, per akun).
     Mesin Python hanya punya memori sementara dan setiap login memuat terbitan server, jadi tanpa ini impor hilang. */
  function gudang(mode, aksi){
    return new Promise((ok, no) => {
      const buka = indexedDB.open("monev_p3a", 1);
      buka.onupgradeneeded = () => buka.result.createObjectStore("draf");
      buka.onerror = () => no(buka.error);
      buka.onsuccess = () => {
        const db = buka.result, t = db.transaction("draf", mode), r = aksi(t.objectStore("draf"));
        t.oncomplete = () => { db.close(); ok(r.result); };
        t.onerror = t.onabort = () => { db.close(); no(t.error); };
      };
    });
  }
  const bacaDraf = () => gudang("readonly", s => s.get(S.user));
  const hapusDraf = async () => { await gudang("readwrite", s => s.delete(S.user)); S.draf = null; };
  async function simpanDraf(){
    S.belum = true;
    try {
      const h = await kerja("draf");
      const d = { bytes: h.bytes, waktu: new Date().toISOString(), dasar: S.dasar || null };
      await gudang("readwrite", s => s.put(d, S.user));
      S.draf = d.waktu;
    } catch (e){
      S.draf = null;
      gagal("Perubahan ini TIDAK bisa disimpan sebagai draf di peramban (" + (e && e.message || e) + "). Tekan Terbitkan sebelum keluar atau menutup halaman, atau perubahan hilang.");
    }
    segarInfo();
  }
  async function buangDraf(){
    if (!confirm("Buang semua perubahan yang belum diterbitkan dan kembali ke data terbitan server? Tidak bisa dibatalkan.")) return;
    try { await hapusDraf(); location.reload(); } catch (e){ pesan("Draf tidak bisa dihapus: " + e.message, 8000); }
  }

  /* ---- baris "Data s.d. ..., diterbitkan ..." di atas setiap halaman */
  const tgl = t => t ? t.slice(0, 10).split("-").reverse().join("/") : "belum ada";
  const waktu = t => { const d = new Date(t); return isNaN(d) ? "waktu tidak tercatat" : d.toLocaleString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
  async function segarInfo(){
    const c = document.getElementById("content"); if (!c) return;
    let el = document.getElementById("infoData");
    if (!el){ el = document.createElement("div"); el.id = "infoData"; el.setAttribute("role", "status"); c.prepend(el); }
    try {
      const i = await kerja("info");
      const terbit = i.terbit || S.diubah;
      el.className = S.belum ? "belum" : "";
      el.textContent = `Data s.d. Belanja ${tgl(i.belanja)} · Pendapatan ${tgl(i.pendapatan)} · ` +
        (S.belum ? "ADA DATA BELUM DITERBITKAN" + (S.draf ? " (draf di peramban ini, disimpan " + waktu(S.draf) + ")" : "") +
                   (S.bentrok ? " · PERHATIAN: terbitan server berubah sesudah draf ini dibuat" : "")
                 : terbit ? "diterbitkan " + waktu(terbit) : "belum diterbitkan");
      if (S.belum && S.draf){
        const b = document.createElement("button"); b.className = "btn sm ghost"; b.textContent = "Buang draf"; b.style.marginLeft = "8px";
        b.onclick = buangDraf; el.appendChild(b);
      }
    } catch (e){ el.textContent = "Tanggal data tidak terbaca: " + e.message; }
  }

  /* ---- profil disimpan di browser ini (mesin Python hanya punya memori sementara; config.json tidak ikut diterbitkan) */
  const kunciProfil = () => "monev_profil_web_" + S.user;
  function ingatProfil(p){
    if (!p) return;
    const kunci = p.tamu ? ["ciut", "animasi"] : ["nama", "jabatan", "unit", "foto", "ciut", "animasi"];
    try { localStorage.setItem(kunciProfil(), JSON.stringify(Object.fromEntries(kunci.filter(k => k in p).map(k => [k, p[k]])))); }
    catch (e){ pesan("Profil tidak bisa disimpan di browser ini (penyimpanan penuh atau diblokir).", 7000); }
  }
  async function pulihkanProfil(){
    let p; try { p = JSON.parse(localStorage.getItem(kunciProfil())); } catch (e){ return; }
    if (p) await kerja("panggil", { nama: "profil_set", args: [p] });
  }

  /* monevp3a tidak boleh mengunduh berkas apa pun (ditolak juga oleh mesin hitung) */
  const UNDUH = /(ekspor|unduh|template)/;
  async function panggil(nama, args){
    if (S.peran !== "admin" && (UNDUH.test(nama) || (nama === "profil_set" && args[0] && "gender" in args[0]))) return { ok: false, error: "Tidak tersedia untuk profil ini." };
    let berkas = null;
    if (BUKA[nama]){
      if (S.peran !== "admin" && nama !== "profil_foto") return { ok: false, error: "Impor hanya untuk admin." };
      const f = (await pilih(BUKA[nama]))[0]; if (!f) return { ok: false, batal: true };
      berkas = { nama: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
    }
    const ks = kunciHasil(nama, args);
    if (ks){ const x = await bacaHasil(ks); if (x){ H.terpakai = true; return x; } }
    const h = await kerja("panggil", { nama, args, berkas });
    if (ks && h.r && h.r.ok) tulisHasil(ks, h.r);
    if (nama === "set_ruang" && h.r && h.r.ok) H.ws = args[0];
    if (nama === "profil_set" && h.r && h.r.ok) ingatProfil(h.r.profil);
    if (h.unduh && S.peran === "admin") simpan(h.unduh.nama, h.unduh.bytes);
    if (S.peran === "admin" && UBAH.has(nama) && h.r && h.r.ok !== false && !h.r.pratinjau){ window.dispatchEvent(new Event("monev:data")); await simpanDraf(); }
    return h.r;
  }

  /* v2.30.0: peramban (terutama di HP) bisa masih menjalankan versi lama. versi.txt selalu diambil baru dari server. */
  let diingatkan = false;
  async function cekVersi(){
    let v; try { const r = await fetch("versi.txt?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return; v = (await r.text()).trim(); } catch (e){ return; }
    if (!/^\d+\.\d+\.\d+$/.test(v) || v === VERSI) return;
    if (!S.peran && sessionStorage.getItem("monev_muat") !== v){ sessionStorage.setItem("monev_muat", v); location.replace(location.pathname + "?v=" + v); return; }
    if (!diingatkan){ diingatkan = true; pesan("Versi baru " + v + " sudah terbit. Muat ulang halaman untuk memakainya.", 15000); }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) cekVersi(); });
  cekVersi();
  /* v2.37.0: muat mesin selagi pengguna mengetik kata sandi; menunggu halaman selesai tampil supaya layar masuk tidak ikut melambat */
  const awalMesin = () => kerja("siapkan").catch(() => {});
  if (document.readyState === "complete") awalMesin(); else window.addEventListener("load", awalMesin, { once: true });

  const api = {
    async info(){ return S.peran ? Object.assign(await panggil("info", []), { versi: VERSI }) : { nama: "Monev P3A", versi: VERSI + " web", masuk: false, potongan: [] }; },
    async login_status(){ return S.peran ? { masuk: true, user: S.user } : { masuk: false }; },
    async login_profil(){ return { ok: true, foto: "" }; },
    async login(username, password, gender){
      const u = String(username || "").trim().toLowerCase();
      const peran = u === C.admin ? "admin" : u === C.pembaca ? "pembaca" : null;
      if (!peran) return { ok: false, error: "Nama pengguna atau kata sandi salah." };
      try { await auth({ email: email(u), password: String(password || "") }, "password"); }
      catch (e){
        if (e.status === 400 || e.status === 401) return { ok: false, error: "Nama pengguna atau kata sandi salah." };
        if (e.status === 429) return { ok: false, error: "Terlalu banyak percobaan. Tunggu beberapa menit." };
        return { ok: false, error: "Tidak dapat menghubungi server: " + e.message };
      }
      document.dispatchEvent(new CustomEvent("monev:sandi-benar"));
      let draf = null, bentrok = false, akses = null;
      try {
        pesan("Mengambil data dan menyiapkan mesin hitung. Pertama kali bisa sekitar satu menit…", 60000);
        const a = await unduhObjek("data/akses.json");     // tidak ada berkas = belum ada pembatasan; galat lain menggagalkan login
        akses = a ? JSON.parse(new TextDecoder().decode(a)) : null;
        S.diubah = null;
        const paket = await unduhObjek("data/paket.zip");
        if (peran === "admin"){
          const g = await unduhObjek("admin/garam.txt");
          S.garam = g ? new TextDecoder().decode(g) : [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, "0")).join("");
          if (!g) await unggahObjek("admin/garam.txt", new TextEncoder().encode(S.garam), "text/plain");
        }
        if (!paket && peran !== "admin") { S.token = null; return { ok: false, error: "Data belum diterbitkan oleh admin." }; }
        S.user = u; S.dasar = S.diubah || null;
        if (peran === "admin") draf = await bacaDraf().catch(() => { pesan("Draf di peramban ini tidak bisa dibaca.", 8000); return null; });
        if (draf){ bentrok = (draf.dasar || null) !== S.dasar; S.dasar = draf.dasar; }     // draf tidak ditimpa terbitan lama
        if (peran !== "admin") await siapkanSimpanan(String(password || ""), paket);
        await kerja("mulai", { peran: peran === "admin" ? "admin" : "pembaca", garam: S.garam, gender: gender === "wanita" ? "wanita" : "pria", paket: draf ? draf.bytes : paket });
      } catch (e){ S.token = null; return { ok: false, error: e.message }; }
      S.peran = peran; S.user = u; S.gender = gender || "pria";
      S.belum = !!draf; S.draf = draf ? draf.waktu : null; S.bentrok = bentrok;
      await pulihkanProfil().catch(() => {});
      segarInfo();
      setTimeout(panaskan, 4000);
      pesan(draf ? "Ada data belum diterbitkan. Yang dimuat adalah draf Anda; tekan Terbitkan bila sudah benar." : "Siap.", draf ? 10000 : 1500);
      if (peran === "admin") setTimeout(panelAdmin, 800);
      return { ok: true, user: u, bawaan: false, gender: S.gender, akses };
    },
    async logout(){
      try { if (S.token) await fetch(`${C.url}/auth/v1/logout?scope=local`, { method: "POST", headers: await kepala() }); } catch (e){}
      S.token = S.segar = S.peran = null; return { ok: true };
    },
    async ganti_password(lama, baru, ulang){
      if (S.peran !== "admin") return { ok: false, error: "Kata sandi akun monevp3a hanya bisa diganti admin di Supabase." };
      if (baru !== ulang) return { ok: false, error: "Ulangi kata sandi baru tidak sama." };
      if (String(baru).length < 8) return { ok: false, error: "Kata sandi baru minimal 8 karakter." };
      try { await auth({ email: email(S.user), password: lama }, "password"); } catch (e){ return { ok: false, error: "Kata sandi lama salah." }; }
      const r = await fetch(`${C.url}/auth/v1/user`, { method: "PUT", headers: await kepala({ "Content-Type": "application/json" }), body: JSON.stringify({ password: baru }) });
      return r.ok ? { ok: true } : { ok: false, error: "Server menolak (" + r.status + ")." };
    },
    async akses_simpan(data){
      if (S.peran !== "admin") return { ok: false, error: "Hanya admin." };
      try { await unggahObjek("data/akses.json", new TextEncoder().encode(JSON.stringify(Object.assign({ v: 1 }, data))), "application/json"); return { ok: true }; }
      catch (e){ return { ok: false, error: e.message }; }
    },
    async buka_folder(){ return false; },
  };
  window.pywebview = { api: new Proxy(api, { get: (t, k) => k in t ? t[k] : (typeof k === "string" && k !== "then" ? (...a) => panggil(k, a).catch(e => ({ ok: false, error: e.message })) : undefined) }) };

  /* Cari folder data (yang memuat bku/indeks.json) di dalam pilihan: folder MonevP3A sendiri atau induknya. */
  function cariData(fs){
    const awalan = fs.map(f => f.webkitRelativePath).filter(p => /^(.+\/)bku\/indeks\.json$/.test(p)).map(p => p.slice(0, -"bku/indeks.json".length));
    const dasar = awalan.find(a => /(^|\/)MonevP3A\/$/i.test(a)) || (awalan.length === 1 ? awalan[0] : null);
    if (!dasar) return null;
    return fs.filter(f => f.webkitRelativePath.startsWith(dasar)).map(f => [f.webkitRelativePath.slice(dasar.length), f])
      .filter(([rel]) => /^(bku|bku_pendapatan|banding|banding_pendapatan|manajemen)\/[^/]+\.json$|^master_(rekening|pendapatan)\.json$/.test(rel));
  }
  const namaCadangan = () => `admin/cadangan-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "")}.zip`;

  /* ---- daftar cadangan terbitan: lihat isinya atau pulihkan */
  async function terbitanLama(){
    const r = await fetch(`${C.url}/storage/v1/object/list/${C.bucket}`, { method: "POST", headers: await kepala({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefix: "admin", limit: 200, offset: 0, sortBy: { column: "name", order: "desc" } }) });
    if (!r.ok) throw new Error(`Daftar cadangan tidak bisa diambil (${r.status}).`);
    const nama = (await r.json()).map(o => o.name).filter(n => /^cadangan-.*\.zip$/.test(n)).sort().reverse();
    document.getElementById("boxLama")?.remove();
    const box = document.createElement("div"); box.id = "boxLama";
    box.innerHTML = `<div class="kotakLama" role="dialog" aria-label="Terbitan lama"><div class="kl-atas"><b>Terbitan lama</b><button class="btn sm ghost" data-a="tutup">Tutup</button></div>
      <p class="muted">Setiap cadangan adalah data yang sedang terbit sebelum diganti. Waktu di daftar = saat diganti.</p><div class="kl-isi"></div></div>`;
    document.body.appendChild(box);
    const isi = box.querySelector(".kl-isi");
    if (!nama.length) isi.textContent = "Belum ada cadangan. Cadangan dibuat saat Anda menerbitkan untuk kedua kalinya dan seterusnya.";
    const kapan = n => { const m = n.match(/(\d{4}-\d\d-\d\d)(\d\d)(\d\d)(\d\d)/); return m ? waktu(`${m[1]}T${m[2]}:${m[3]}:${m[4]}Z`) : n; };
    for (const n of nama){
      const b = document.createElement("div"); b.className = "kl-baris";
      b.innerHTML = `<span>Diganti ${kapan(n)}</span><span><button class="btn sm ghost" data-a="lihat">Lihat</button> <button class="btn sm" data-a="pulih">Pulihkan</button></span><small></small>`;
      b.dataset.n = n; isi.appendChild(b);
    }
    box.onclick = async e => {
      const a = e.target.dataset?.a; if (!a) return;
      if (a === "tutup") return box.remove();
      const baris = e.target.closest(".kl-baris"), ket = baris.querySelector("small"), n = baris.dataset.n;
      try {
        ket.textContent = "Mengambil…";
        const bytes = await unduhObjek("admin/" + n);
        if (!bytes) throw new Error("Berkas cadangan tidak ditemukan.");
        const i = await kerja("ringkas", { paket: bytes });
        const teks = `Data s.d. Belanja ${tgl(i.belanja)}, Pendapatan ${tgl(i.pendapatan)}. Diterbitkan ${i.terbit ? waktu(i.terbit) : "(waktu tidak tercatat)"}.`;
        ket.textContent = teks + " File: " + i.file.join("; ");
        if (a !== "pulih") return;
        if (!confirm(`Pulihkan terbitan ini ke semua pejabat?\n\n${teks}\n\nData yang sedang terbit disimpan dulu sebagai cadangan. Perubahan yang belum diterbitkan di layar ini akan hilang.`)) return;
        const kini = await unduhObjek("data/paket.zip");
        if (kini) await unggahObjek(namaCadangan(), kini, "application/zip");
        await unggahObjek("data/paket.zip", bytes, "application/zip");
        await hapusDraf().catch(() => {});
        alert("Sudah dipulihkan. Halaman dimuat ulang; login lagi untuk melihat datanya.");
        location.reload();
      } catch (err){ ket.textContent = "Gagal: " + err.message; }
    };
  }
  const gagal = t => typeof alertBox === "function" ? alertBox("Data belum terambil", t) : alert(t);

  /* ---- panel admin: ambil data dari folder desktop & terbitkan ke pejabat */
  function panelAdmin(){
    if (document.getElementById("panelAdmin")) return;
    const d = document.createElement("div"); d.id = "panelAdmin";
    d.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:60;background:#0b2a4a;color:#fff;border-radius:12px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.3);font:13px system-ui;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:92vw";
    d.innerHTML = `<b>Admin</b><button class="btn sm" id="paFolder">Ambil data dari folder desktop</button><button class="btn sm" id="paTerbit">Terbitkan ke pejabat</button><button class="btn sm" id="paLama">Terbitan lama</button><button class="btn sm ghost" id="paTutup" style="color:#fff">×</button>`;
    document.body.appendChild(d);
    d.querySelector("#paTutup").onclick = () => d.remove();
    d.querySelector("#paLama").onclick = () => terbitanLama().catch(e => gagal(e.message));
    d.querySelector("#paFolder").onclick = async () => {
      const fs = await pilih("", true);
      if (!fs.length) return pesan("Tidak ada berkas yang dipilih.", 6000);
      const dipilih = cariData(fs);
      if (!dipilih) return gagal(`Data BKU tidak ditemukan di folder "${fs[0].webkitRelativePath.split("/")[0]}" (${fs.length} berkas). Pilih folder MonevP3A itu sendiri, bukan salah satu isinya seperti bku atau banding. Di jendela pilih folder, tempel %APPDATA% di kolom alamat, tekan Enter, klik sekali folder MonevP3A, lalu tekan Upload.`);
      try {
        const berkas = [];
        for (const [rel, f] of dipilih) berkas.push({ rel, bytes: new Uint8Array(await f.arrayBuffer()) });
        if (S.belum && !confirm("Ada data belum diterbitkan di halaman ini. Mengambil folder desktop mengganti data halaman dengan isi folder. BKU di halaman yang tanggalnya LEBIH BARU daripada folder tetap dipertahankan; impor lain (misalnya master) ikut terganti. Lanjutkan?")) return;
        const h = await kerja("folder", { berkas });
        await pulihkanProfil();
        if (window.muatUlangData) await window.muatUlangData();
        window.dispatchEvent(new Event("monev:data"));
        await simpanDraf();
        if (h.dipertahankan.length) alert("BKU " + h.dipertahankan.join(" dan ") + " yang ada di halaman lebih baru daripada folder desktop, jadi TIDAK diganti.");
        const n = p => berkas.filter(b => b.rel.startsWith(p)).length;
        pesan(`${berkas.length} berkas dibaca (bku ${n("bku/")}, pendapatan ${n("bku_pendapatan/")}, banding ${n("banding/")}, banding pendapatan ${n("banding_pendapatan/")}). Periksa angkanya, lalu tekan Terbitkan.`, 12000);
      } catch (e){ gagal(e.message); }
    };
    d.querySelector("#paTerbit").onclick = async () => {
      if (!confirm("Terbitkan data yang sedang tampil ke semua pejabat? Data terbitan sebelumnya akan diganti.")) return;
      try {
        pesan("Menyusun dan mengunggah data…", 30000);
        const h = await kerja("paket");
        const lama = await unduhObjek("data/paket.zip");
        if (lama) await unggahObjek(namaCadangan(), lama, "application/zip");
        await unggahObjek("data/paket.zip", h.bytes, "application/zip");
        await unduhObjek("data/paket.zip").catch(() => {}); const dasarBaru = S.diubah || null;
        S.belum = false; S.bentrok = false; S.diubah = null; S.dasar = dasarBaru;
        await hapusDraf().catch(() => pesan("Terbitan berhasil, tetapi draf lama tidak terhapus. Tekan Buang draf sesudah login berikutnya.", 10000));
        segarInfo();
        pesan("Sudah diterbitkan. Pejabat melihat data baru saat masuk berikutnya.", 8000);
      } catch (e){ pesan(e.message, 10000); }
    };
  }
})();
