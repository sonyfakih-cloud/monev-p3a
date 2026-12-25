/* Pengganti window.pywebview di web: login Supabase + meneruskan panggilan ke mesin Python (worker.js).
   Hak tulis ditentukan server (aturan akses Supabase), bukan oleh halaman ini. */
"use strict";
(function(){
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
    if (r.ok) return new Uint8Array(await r.arrayBuffer());
    const t = await r.text();
    if (r.status === 404 || /not.?found/i.test(t)) return null;
    throw new Error(`Gagal mengambil data (${r.status}).`);
  }
  async function unggahObjek(path, bytes, tipe){
    const r = await fetch(`${C.url}/storage/v1/object/${C.bucket}/${path}`, { method: "POST", headers: await kepala({ "Content-Type": tipe, "x-upsert": "true" }), body: bytes });
    if (!r.ok) throw new Error(`Server menolak unggahan (${r.status}): ${(await r.text()).slice(0, 200)}`);
  }
  function kerja(cmd, data){
    if (!S.w){
      S.w = new Worker("worker.js", { type: "module" });
      S.w.onmessage = e => { const t = S.tunggu[e.data.id]; delete S.tunggu[e.data.id]; if (t) e.data.galat ? t[1](new Error(e.data.galat)) : t[0](e.data.hasil); };
      S.w.onerror = e => { Object.values(S.tunggu).forEach(t => t[1](new Error("Mesin hitung gagal dimuat. Muat ulang halaman. " + (e.message || "")))); S.tunggu = {}; };
    }
    return new Promise((ok, no) => { const id = ++S.no; S.tunggu[id] = [ok, no]; S.w.postMessage({ id, cmd, data }); });
  }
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

  async function panggil(nama, args){
    let berkas = null;
    if (BUKA[nama]){
      if (S.peran !== "admin" && nama !== "profil_foto") return { ok: false, error: "Impor hanya untuk admin." };
      const f = (await pilih(BUKA[nama]))[0]; if (!f) return { ok: false, batal: true };
      berkas = { nama: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
    }
    const h = await kerja("panggil", { nama, args, berkas });
    if (h.unduh) simpan(h.unduh.nama, h.unduh.bytes);
    return h.r;
  }

  const api = {
    async info(){ return S.peran ? panggil("info", []) : { nama: "Monev P3A", versi: "2.7.0 web", masuk: false, potongan: [] }; },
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
      try {
        pesan("Mengambil data dan menyiapkan mesin hitung. Pertama kali bisa sekitar satu menit…", 60000);
        const paket = await unduhObjek("data/paket.zip");
        if (peran === "admin"){
          const g = await unduhObjek("admin/garam.txt");
          S.garam = g ? new TextDecoder().decode(g) : [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, "0")).join("");
          if (!g) await unggahObjek("admin/garam.txt", new TextEncoder().encode(S.garam), "text/plain");
        }
        if (!paket && peran !== "admin") { S.token = null; return { ok: false, error: "Data belum diterbitkan oleh admin." }; }
        await kerja("mulai", { peran: peran === "admin" ? "admin" : "pembaca", garam: S.garam, paket });
      } catch (e){ S.token = null; return { ok: false, error: e.message }; }
      S.peran = peran; S.user = u; S.gender = gender || "pria";
      pesan("Siap.", 1500);
      if (peran === "admin") setTimeout(panelAdmin, 800);
      return { ok: true, user: u, bawaan: false };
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
    async buka_folder(){ return false; },
  };
  window.pywebview = { api: new Proxy(api, { get: (t, k) => k in t ? t[k] : (typeof k === "string" && k !== "then" ? (...a) => panggil(k, a).catch(e => ({ ok: false, error: e.message })) : undefined) }) };

  /* ---- panel admin: ambil data dari folder desktop & terbitkan ke pejabat */
  function panelAdmin(){
    if (document.getElementById("panelAdmin")) return;
    const d = document.createElement("div"); d.id = "panelAdmin";
    d.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:60;background:#0b2a4a;color:#fff;border-radius:12px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.3);font:13px system-ui;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:92vw";
    d.innerHTML = `<b>Admin</b><button class="btn sm" id="paFolder">Ambil data dari folder desktop</button><button class="btn sm" id="paTerbit">Terbitkan ke pejabat</button><button class="btn sm ghost" id="paTutup" style="color:#fff">×</button>`;
    document.body.appendChild(d);
    d.querySelector("#paTutup").onclick = () => d.remove();
    d.querySelector("#paFolder").onclick = async () => {
      const fs = (await pilih("", true)).filter(f => /\.json$/i.test(f.name));
      const berkas = [];
      for (const f of fs){
        const rel = f.webkitRelativePath.split("/").slice(1).join("/");
        if (/^(bku|bku_pendapatan|banding|banding_pendapatan)\/[^/]+\.json$|^master_(rekening|pendapatan)\.json$/.test(rel)) berkas.push({ rel, bytes: new Uint8Array(await f.arrayBuffer()) });
      }
      if (!berkas.some(b => b.rel === "bku/indeks.json")) return pesan("Folder itu bukan folder data Monev P3A (pilih %APPDATA%\\MonevP3A).", 8000);
      try { await kerja("folder", { berkas }); pesan(`${berkas.length} berkas dibaca. Periksa angkanya lewat menu, lalu tekan Terbitkan. Halaman disegarkan…`, 6000);
        if (window.muatUlangData) await window.muatUlangData();
      } catch (e){ pesan(e.message, 8000); }
    };
    d.querySelector("#paTerbit").onclick = async () => {
      if (!confirm("Terbitkan data yang sedang tampil ke semua pejabat? Data terbitan sebelumnya akan diganti.")) return;
      try {
        pesan("Menyusun dan mengunggah data…", 30000);
        const h = await kerja("paket");
        const lama = await unduhObjek("data/paket.zip");
        if (lama) await unggahObjek(`admin/cadangan-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "")}.zip`, lama, "application/zip");
        await unggahObjek("data/paket.zip", h.bytes, "application/zip");
        pesan("Sudah diterbitkan. Pejabat melihat data baru saat masuk berikutnya.", 8000);
      } catch (e){ pesan(e.message, 10000); }
    };
  }
})();
