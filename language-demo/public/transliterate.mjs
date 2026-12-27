// AI4Bharat IndicXlit, MIT. ONNX export by wasi-master. Model and runtime are hosted locally.
import * as ort from "./mithi/vendor/ort/ort.wasm.min.mjs";
import { makeDictionary, rankSpellings } from "./spelling-rank.mjs";

const dir = "/mithi/indicxlit/";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./mithi/vendor/ort/", import.meta.url).href;
const scripts = { en: null, hi:0x900, mr:0x900, bn:0x980, pa:0xa00, gu:0xa80,
  or:0xb00, ta:0xb80, te:0xc00, kn:0xc80, ml:0xd00 };
const eos = 2;

async function initialize() {
  const session = name => ort.InferenceSession.create(dir + "indicxlit-" + name + ".int8.onnx",
    {executionProviders:["wasm"]});
  const [encoder, decoder, vocab] = await Promise.all([
    session("encoder"), session("decoder"),
    fetch(dir+"indicxlit-vocab.txt").then(r => { if (!r.ok) throw Error("Missing vocabulary"); return r.text(); }),
  ]);
  const s = [], t = [];
  for (const line of vocab.trim().split(/\r?\n/)) {
    const [side, symbol] = line.split("\t");
    (side === "s" ? s : t).push(symbol);
  }
  if (s.length !== 54 || t.length !== 806) throw Error("Incorrect vocabulary");
  return {encoder, decoder, s, t};
}

const ints = (ids, shape) => new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), shape);

// The decoder cache is [layers, hypotheses, heads, steps, width].
// Select the parent of each surviving spelling for the next step.
function reorder(tensor, parents) {
  const [layers, batch, heads, steps, width] = tensor.dims;
  const stride = heads * steps * width;
  const data = new Float32Array(layers * parents.length * stride);
  for (let layer = 0; layer < layers; layer++) {
    parents.forEach((parent, i) => {
      const start = (layer * batch + parent) * stride;
      data.set(tensor.data.subarray(start, start + stride), (layer * parents.length + i) * stride);
    });
  }
  return new ort.Tensor("float32", data, [layers,parents.length,heads,steps,width]);
}

async function decode({encoder, decoder, s, t}, word, lang) {
  const base = scripts[lang];
  if (!base || !/^[a-z]{1,48}$/.test(word)) throw Error("Invalid input");
  const src = [s.indexOf("__"+lang+"__"), ...Array.from(word,c=>s.indexOf(c)), eos];
  const cross = await encoder.run({src:ints(src,[1,src.length])});
  const allowed = [eos];
  t.forEach((char,i) => {
    const cp = char.codePointAt(0);
    if (cp >= base && cp < base + 128) allowed.push(i);
  });
  let k = new ort.Tensor("float32",new Float32Array(),[6,1,4,0,64]), v = k;
  let live = [{last:eos, text:"", score:0}];
  const finished = [];
  const beam = 5;
  for (let step=0; step < 3*word.length+6 && live.length; step++) {
    const result = await decoder.run({...cross, token:ints(live.map(h=>h.last),[live.length,1]),
      pos:ints([step],[1]), self_k:k, self_v:v});
    const candidates = [];
    for (const [parent,h] of live.entries()) {
      for (const last of allowed) {
        if (!step && last === eos) continue;
        candidates.push({parent,last,score:h.score + result.logp.data[parent*t.length+last]});
      }
    }
    candidates.sort((a,b)=>b.score-a.score);
    const next = [], parents = [];
    for (const {parent,last,score} of candidates.slice(0,beam*2)) {
      const text = live[parent].text;
      if (last === eos) finished.push({text:text.normalize("NFC"),score:score/(step+1)});
      else {
        next.push({last,score,text:text+t[last]});
        parents.push(parent);
      }
      if (next.length === beam) break;
    }
    if (finished.length >= beam || !next.length) break;
    k = reorder(result.new_k, parents);
    v = reorder(result.new_v, parents);
    live = next;
  }
  if (!finished.length) throw Error("No spelling found");
  return finished.sort((a,b)=>b.score-a.score)
    .filter((item,i,list)=>list.findIndex(other=>other.text===item.text)===i)
    .slice(0,beam);
}

// Retain only the most recent language pair. The model remains usable when
// a dictionary is unavailable, including on browsers without gzip streams.
const dictionaries = new Map();
async function dictionary(lang) {
  if (!Object.hasOwn(scripts,lang) || !scripts[lang]) throw Error("Unsupported language");
  if (dictionaries.has(lang)) {
    const hit = dictionaries.get(lang);
    dictionaries.delete(lang);
    dictionaries.set(lang,hit);
    return hit;
  }
  try {
    const response = await fetch("/dictionaries/"+lang+".json.gz",{signal:AbortSignal.timeout(6000)});
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const stream = new Blob([bytes]).stream();
    const body = bytes[0] === 31 ? stream.pipeThrough(new DecompressionStream("gzip")) : stream;
    const dict = makeDictionary(lang,await new Response(body).json());
    if (dictionaries.size >= 2) dictionaries.delete(dictionaries.keys().next().value);
    dictionaries.set(lang,dict);
    return dict;
  } catch {
    return null;
  }
}

let model;
let current;
let work = Promise.resolve();
self.onmessage = ({data:{id,lang,words,inspect}}) => {
  current = id;
  if (!words) return;
  work = work.then(async () => {
    if (id !== current) return;
    const [sessions, dict] = await Promise.all([model ??= initialize(),dictionary(lang)]);
    const output = [];
    const candidates = [];
    for (const word of words) {
      if (id !== current) return;
      const choices = await decode(sessions, word, lang);
      if (inspect) candidates.push(choices);
      output.push(rankSpellings(dict,word,choices)[0].text);
    }
    if (id === current) self.postMessage({id,output,candidates,dictionaryLoaded:!!dict});
  }).catch(e => {
    model = undefined;
    if (id === current) self.postMessage({id,error:String(e.message)});
  });
};
