/* Tombol tema gelap/terang (diingat di browser) dan menu geser untuk layar HP. */
"use strict";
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
