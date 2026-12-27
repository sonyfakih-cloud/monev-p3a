/* Pilihan Versi HP / Versi Desktop: ditanya saat pertama dibuka, diingat di browser, bisa diganti kapan saja. */
"use strict";
(function(){
  const KUNCI = "monev_versi", akar = document.documentElement;
  const vp = document.querySelector('meta[name="viewport"]');
  const layarKecil = Math.min(screen.width, screen.height) < 600 || window.innerWidth <= 760;
  let simpanan = null; try { simpanan = localStorage.getItem(KUNCI); } catch (e){}
  if (simpanan !== "hp" && simpanan !== "desktop") simpanan = null;
  let versi = simpanan || (layarKecil ? "hp" : "desktop");
  const saklar = new Set();
  function pasang(){
    akar.classList.toggle("hp", versi === "hp");
    akar.classList.toggle("desktop", versi === "desktop");
    // Versi Desktop di ponsel: halaman digambar selebar 1280 piksel lalu diperkecil oleh browser.
    vp.setAttribute("content", versi === "desktop" ? "width=1280" : "width=device-width, initial-scale=1");
    for (const b of saklar) b.classList.toggle("on", b.dataset.v === versi);
  }
  function pilih(v){
    versi = v;
    try { localStorage.setItem(KUNCI, v); } catch (e){}
    if (document.body) document.body.classList.remove("menu-buka");
    pasang();
    window.dispatchEvent(new Event("resize"));
  }
  function layarPilih(){
    if (document.getElementById("pilihVersi")) return;
    // layar pilihan selalu digambar selebar perangkat agar terbaca di ponsel
    vp.setAttribute("content", "width=device-width, initial-scale=1");
    const d = document.createElement("div"); d.id = "pilihVersi";
    d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "pvJudul");
    const saran = v => (v === "hp") === layarKecil ? "<em>Disarankan</em>" : "";
    d.innerHTML = `<div class="pv-kartu"><h2 id="pvJudul">Pilih tampilan</h2><p>Bisa diganti kapan saja dari menu.</p><div class="pv-pilihan">
      <button type="button" data-v="hp"><i>📱</i><b>Versi HP</b><small>Satu kolom, tombol besar</small>${saran("hp")}</button>
      <button type="button" data-v="desktop"><i>🖥️</i><b>Versi Desktop</b><small>Layar penuh seperti di komputer</small>${saran("desktop")}</button></div></div>`;
    d.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b){ d.remove(); pilih(b.dataset.v); } });
    document.body.appendChild(d);
    d.querySelector(`button[data-v="${versi}"]`).focus();
  }
  pasang();
  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("div"); bar.className = "versiSaklar"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Pilih tampilan");
    for (const [v, ikon, nama] of [["hp", "📱", "Versi HP"], ["desktop", "🖥️", "Versi Desktop"]]){
      const b = document.createElement("button"); b.type = "button"; b.dataset.v = v; b.title = nama; b.innerHTML = `${ikon}<span> ${v === "hp" ? "HP" : "Desktop"}</span>`;
      b.onclick = () => pilih(v); saklar.add(b); bar.appendChild(b);
    }
    document.querySelector("header.top .clock").after(bar);     // sekelompok dengan hari/tanggal/jam dan profil
    const diLogin = () => document.querySelectorAll(".gerbang").forEach(g => {
      if (g.querySelector(".btnVersi")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "btnVersi"; b.textContent = "📱 / 🖥️ Tampilan";
      b.onclick = e => { e.stopPropagation(); layarPilih(); }; g.appendChild(b);
    });
    new MutationObserver(diLogin).observe(document.body, { childList: true, subtree: false });
    diLogin(); pasang();
    if (!simpanan) layarPilih();
  });
})();
/* Tombol tema gelap/terang (diingat di browser) dan menu geser untuk layar HP. */
(function(){
  const KUNCI = "monev_tema", akar = document.documentElement;
  const baca = () => { try { return localStorage.getItem(KUNCI); } catch (e){ return null; } };
  const semua = new Set();
  let tema = baca() === "gelap" ? "gelap" : "terang";
  function pasang(){
    akar.classList.toggle("gelap", tema === "gelap");
    for (const t of semua){
      t.innerHTML = tema === "gelap" ? "☀️<span> Terang</span>" : "🌙<span> Gelap</span>";
      t.setAttribute("aria-label", "Ganti ke tema " + (tema === "gelap" ? "terang" : "gelap"));
    }
  }
  function tombolTema(){
    const t = document.createElement("button"); t.type = "button"; t.className = "btnTema";
    t.onclick = e => { e.stopPropagation(); tema = tema === "gelap" ? "terang" : "gelap"; try { localStorage.setItem(KUNCI, tema); } catch (x){} pasang(); };
    semua.add(t); return t;
  }
  pasang();
  document.addEventListener("DOMContentLoaded", () => {
    const diKepala = tombolTema(); diKepala.id = "btnTema";
    document.getElementById("btnProfil").before(diKepala);
    const diLogin = () => document.querySelectorAll(".gerbang").forEach(g => { if (!g.querySelector(".btnTema")){ g.appendChild(tombolTema()); pasang(); } });
    new MutationObserver(diLogin).observe(document.body, { childList: true, subtree: false });
    diLogin(); pasang();
    const atas = document.querySelector("header.top");
    const menu = document.createElement("button"); menu.id = "btnMenu"; menu.type = "button"; menu.textContent = "☰"; menu.setAttribute("aria-label", "Buka menu");
    atas.prepend(menu);
    const tirai = document.createElement("div"); tirai.id = "tirai"; document.body.appendChild(tirai);
    const tutup = () => document.body.classList.remove("menu-buka");
    menu.onclick = e => { e.stopPropagation(); document.body.classList.toggle("menu-buka"); };
    tirai.onclick = tutup;
    document.getElementById("side").addEventListener("click", e => { if (e.target.closest("nav a")) tutup(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") tutup(); });
  });
})();
/* Versi HP: bilah filter dan tombol unduh dilipat supaya isi halaman langsung terlihat. */
(function(){
  document.addEventListener("DOMContentLoaded", () => {
    const fbar = document.getElementById("fbar"), unduh = document.getElementById("unduhBox"), per = document.getElementById("perTxt");
    const lipat = (kelas, id) => {
      const b = document.createElement("button"); b.type = "button"; b.id = id; b.setAttribute("aria-expanded", "false");
      b.onclick = () => b.setAttribute("aria-expanded", String(document.body.classList.toggle(kelas)));
      return b;
    };
    const bf = lipat("filter-buka", "btnLipatFilter"), bu = lipat("unduh-buka", "btnLipatUnduh");
    bu.className = "btn glass"; bu.textContent = "⬇ Unduh ▾";
    fbar.before(bf); unduh.before(bu);
    const segar = () => {
      bf.hidden = fbar.hidden;
      bf.textContent = "⚙️ Filter bulan & rekening" + (per.textContent.trim() !== "—" ? " · " + per.textContent.trim() : "") + " ▾";
      bu.hidden = unduh.hidden || unduh.style.display === "none";
    };
    const amati = new MutationObserver(segar);
    amati.observe(fbar, { attributes: true }); amati.observe(unduh, { attributes: true });
    amati.observe(per, { childList: true, characterData: true, subtree: true });
    segar();
    document.getElementById("btnPer").addEventListener("click", () => { document.body.classList.add("filter-buka"); bf.setAttribute("aria-expanded", "true"); });
  });
})();
