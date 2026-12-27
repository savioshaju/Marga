import {createHash} from "node:crypto";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {revision} from "../lib/sources/e5.mjs";

// Download only at provisioning time. A running API never fetches model files.
const dir=join(".language-data","e5",revision);
await mkdir(dir,{recursive:true});
const files={
  "model_quantized.onnx":"f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193",
  "tokenizer.json":"0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
};
for(const [name,digest] of Object.entries(files)){
  const path=join(dir,name);
  const valid=buffer=>buffer && createHash("sha256").update(buffer).digest("hex")===digest;
  if(valid(await readFile(path).catch(()=>null))) continue;
  const url="https://huggingface.co/Xenova/multilingual-e5-small/resolve/"+revision+"/"+(name.endsWith(".onnx")?"onnx/":"")+name;
  console.log("Preparing",name);
  const res=await fetch(url,{signal:AbortSignal.timeout(240000)});
  if(!res.ok) throw Error("Model download failed: "+res.status);
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(!valid(bytes)) throw Error("Model checksum failed: "+name);
  await writeFile(path,bytes);
}
