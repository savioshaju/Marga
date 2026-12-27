// Mirror only the browser runtime. No user text is involved at build time.
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

const model = "https://huggingface.co/Oomni/mithi-tiny/resolve/b56ed156bbcbd059bc70985542c01c16ed1d06ef/";
const space = "https://huggingface.co/spaces/Oomni/mithi-tiny-demo/resolve/3638bcfb4a32ba0c0953e0fae7bfbfcb48b8c587/";
const py = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const ort = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
const root = "public/mithi";
const jobs = [];
function mirror(base, names, prefix = "") {
  for (const name of names) jobs.push([base + name, join(root, prefix, name)]);
}

// AI4Bharat IndicXlit (MIT), English-to-Indic export by wasi-master.
mirror("https://huggingface.co/wasi-master/indicxlit-onnx/resolve/d9399ad9426d6e78ffd9a6b1792adb91e480776c/",
  ["indicxlit-encoder.int8.onnx", "indicxlit-decoder.int8.onnx", "indicxlit-vocab.txt",
   "LICENSE", "README.md"], "indicxlit");
mirror(space, ["engine.mjs", "espeak_g2p.mjs", "decoder_worker.mjs", "mithi_py.zip",
  "mithi_en.zip", "vendor/espeak/COPYING", "vendor/espeak/espeak-ng.data",
  "vendor/espeak/espeak-ng.js", "vendor/ort/ort-wasm-simd-threaded.mjs", "vendor/ort/ort.wasm.min.mjs"]);
mirror(space, ["worker.mjs"], "upstream");
mirror(model, ["LICENSE", "README.md"]);
mirror(model + "onnx/", ["files.json", "mithi.json", "voices.json", "depth.json",
  "depth.bin.gz", "old2new.npy.gz", "spiece.model.gz", "reader.onnx.gz",
  "decoder.onnx.gz", "word_encoder.onnx.gz", "writer_mem.onnx.gz", "writer_kv.onnx.gz"], "onnx");
mirror(ort, ["ort-wasm-simd-threaded.wasm"], "vendor/ort");
mirror("https://raw.githubusercontent.com/microsoft/onnxruntime/v1.20.1/", ["LICENSE"], "vendor/ort");
mirror(py, ["pyodide.mjs", "pyodide.asm.js", "pyodide.asm.wasm", "pyodide-lock.json",
  "python_stdlib.zip", "regex-2024.4.16-cp312-cp312-pyodide_2024_0_wasm32.whl"], "pyodide");
mirror("https://raw.githubusercontent.com/pyodide/pyodide/0.26.4/", ["LICENSE"], "pyodide");

async function download() {
  while (jobs.length) {
    const [url, dest] = jobs.shift();
    if ((await stat(dest).catch(() => null))?.size) continue;
    await mkdir(dirname(dest), { recursive: true });
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
        if (!response.ok) throw Error("HTTP " + response.status);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!bytes.length || (dest.endsWith(".gz") && bytes[0] !== 31)) throw Error("Unexpected file format");
        await writeFile(dest, bytes);
        break;
      } catch (e) {
        if (attempt === 3) throw Error(url + " " + e.message);
      }
    }
  }
}

await Promise.all(Array.from({ length: 6 }, download));
const upstream = await readFile(join(root,"upstream/worker.mjs"), "utf8");
const worker = upstream
  .replace(JSON.stringify(py), 'new URL("./pyodide/",import.meta.url).href')
  .replace(JSON.stringify(ort + "ort-wasm-simd-threaded.wasm"), 'here("./vendor/ort/ort-wasm-simd-threaded.wasm")')
  .replace("mithi-tiny-1", "marga-mithi-b56ed156");
if (worker.includes("https://")) throw Error("Unexpected remote dependency in Mithi worker");
await writeFile(join(root, "worker.mjs"), "// Adapted by Marga for local runtime paths and model cache. Apache-2.0, Oomni.\n" + worker);
console.log("Mithi Tiny is ready.");
