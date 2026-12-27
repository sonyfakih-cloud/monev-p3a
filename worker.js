/* Mesin hitung: Python desktop (core/ + app.py) dijalankan di browser lewat Pyodide, di thread terpisah. */
import { loadPyodide } from "./pyodide/pyodide.mjs";
const WHEELS = ["et_xmlfile-2.0.0-py3-none-any.whl", "openpyxl-3.1.5-py2.py3-none-any.whl", "python_docx-1.2.0-py3-none-any.whl",
  "reportlab-5.2.0-py3-none-any.whl", "xlsxwriter-3.3.7-py3-none-any.whl"];
let py, W;
const ambil = async u => { const r = await fetch(u); if (!r.ok) throw new Error("Gagal memuat " + u + " (" + r.status + ")"); return new Uint8Array(await r.arrayBuffer()); };

async function siapkan(){
  const dir = new URL("./pyodide/", import.meta.url).href;
  py = await loadPyodide({ indexURL: dir, packageBaseUrl: dir });
  await py.loadPackage(["lxml", "pillow", "charset-normalizer", "typing-extensions"]);
  for (const w of WHEELS) py.unpackArchive(await ambil("wheels/" + w), "wheel");
  py.FS.mkdirTree("/app"); py.FS.mkdirTree("/tmp/in");
  py.unpackArchive(await ambil("py.zip" + self.location.search), "zip", { extractDir: "/app" });
  py.runPython("import sys; sys.path.insert(0, '/app'); import webapi");
  W = py.pyimport("webapi");
}
function simpanMasuk(nama, bytes){
  const p = "/tmp/in/" + nama.replace(/[\\/]/g, "_"); py.FS.writeFile(p, bytes); return p;
}
const PERINTAH = {
  async mulai({ peran, garam, paket, gender }){
    if (!py) await siapkan();
    let p = null; if (paket){ py.FS.writeFile("/tmp/paket.zip", paket); p = "/tmp/paket.zip"; }
    W.mulai(peran, garam, p, gender || "pria"); return { ok: true };
  },
  panggil({ nama, args, berkas }){
    const p = berkas ? simpanMasuk(berkas.nama, berkas.bytes) : null;
    const r = JSON.parse(W.panggil(nama, JSON.stringify(args), p));
    if (r && r.ok && typeof r.path === "string" && r.path.startsWith("/tmp/out/")){
      const unduh = { nama: r.path.slice(9), bytes: py.FS.readFile(r.path) }; py.FS.unlink(r.path); r.path = unduh.nama;
      return { r, unduh };
    }
    return { r };
  },
  folder({ berkas }){   // ambil data dari folder %APPDATA%\MonevP3A yang dipilih admin
    W.simpan_bku();
    W.simpan_isian();     // catatan, tagihan, kalender, riwayat yang dibuat di web tidak boleh hilang
    py.runPython("import shutil, os; shutil.rmtree('/data/MonevP3A', ignore_errors=True); os.makedirs('/data/MonevP3A')");
    for (const b of berkas){
      const p = "/data/MonevP3A/" + b.rel; py.FS.mkdirTree(p.slice(0, p.lastIndexOf("/"))); py.FS.writeFile(p, b.bytes);
    }
    const dipertahankan = JSON.parse(W.pulihkan_bku());
    py.runPython(`
import json, os, webapi, saring
for akar, _, fs in os.walk(webapi.DATA):
    for f in fs:
        p = os.path.join(akar, f)
        with open(p, encoding='utf-8') as h: x = saring.bersihkan_json(json.load(h))
        with open(p, 'w', encoding='utf-8') as h: json.dump(x, h, ensure_ascii=False)
for w in webapi.A._S.values():
    for k in w: w[k] = None
webapi.A._banding, webapi.A._hutang, webapi.A._tanya_cache = {}, None, None
webapi.A._mj_cache = None
`);
    W.gabung_isian();
    return { ok: true, dipertahankan };
  },
  info(){ return JSON.parse(W.info_data()); },
  ringkas({ paket }){ py.FS.writeFile("/tmp/lama.zip", paket); return JSON.parse(W.ringkas_paket("/tmp/lama.zip")); },
  draf(){ W.draf(); return { bytes: py.FS.readFile("/tmp/draf.zip") }; },
  paket(){ W.terbitkan(); return { ok: true, bytes: py.FS.readFile("/tmp/paket.zip") }; },
};
self.onmessage = async e => {
  const { id, cmd, data } = e.data;
  try { self.postMessage({ id, hasil: await PERINTAH[cmd](data || {}) }); }
  catch (err){ self.postMessage({ id, galat: String(err && err.message || err) }); }
};
