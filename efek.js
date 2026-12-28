/* v2.37.0: goyang "Jeli" saat kotak diklik. Kotak yang membuka sesuatu ditunda 0,25 detik supaya goyangnya terlihat. */
"use strict";
(function(){
  const KOTAK = ".card,.welcome,.ppcard,.eitem,.tn-kartu,.mjstatus>*,.banner,#jalan,#fbar,#infoData";
  const AKSI = "a,button,input,select,textarea,label,summary,[onclick],[data-rinci],[data-rg],[role=button],.gklik,.mjklik,.klik,.lst,tr,.quadw,.pop";
  const KLIK = "[onclick],[data-rinci],[data-rg],.gklik,.mjklik,.click,.tn-kartu";   // kotak yang seluruhnya bisa diklik
  const diam = matchMedia("(prefers-reduced-motion: reduce)");
  let teruskan = false, menunggu = false;

  function goyang(el){
    if (diam.matches || !el.animate) return;
    const s = Math.min(1, 260 / (el.offsetWidth || 260)) * .035;   // kotak lebar bergoyang lebih kecil
    el.getAnimations().forEach(a => { if (a.id === "goyang") a.cancel(); });
    el.animate([[1,1],[1+s,1-s],[1-s*.7,1+s*.7],[1+s*.4,1-s*.4],[1,1]].map(([x,y]) => ({ scale: x + " " + y })), { duration: 480, easing: "ease-out", id: "goyang" });
  }
  window.addEventListener("click", e => {
    if (teruskan || !(e.target instanceof Element)) return;
    const k = e.target.closest(KOTAK); if (!k) return;
    const aksi = e.target.closest(AKSI);
    if (aksi && aksi !== k && k.contains(aksi)) return;           // tombol, tautan, baris di dalam kotak: kotaknya diam
    goyang(k);
    if (!k.matches(KLIK) || diam.matches) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (menunggu) return;
    menunggu = true;
    const t = e.target, ulang = new MouseEvent("click", e);
    setTimeout(() => {
      menunggu = false;
      if (!t.isConnected) return;
      teruskan = true;
      try { t.dispatchEvent(ulang); } finally { teruskan = false; }
    }, 250);
  }, true);
})();
