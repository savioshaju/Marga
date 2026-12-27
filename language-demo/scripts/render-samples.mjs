// Run with the local demo on port 3210. Only the public example sentences are recorded.
import { chromium } from "playwright";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

// Optional language argument refreshes only that language's two clips.
const questions = process.argv.includes("--questions");
const fixed = process.argv.includes("--fixed");
const target = questions || fixed ? undefined : process.argv[2];
const browser = await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:3210/mithi/README.md");
  page.on("console", msg => console.log(msg.text()));
  await page.evaluate(async () => {
    const worker = new Worker("/mithi/worker.mjs", {type:"module"});
    let id = 0;
    window.request = command => new Promise((resolve, reject) => {
      const chunks = [];
      const timeout = setTimeout(() => reject(Error("Timed out")), 90000);
      worker.onerror = e => reject(Error(e.message));
      worker.onmessage = ({data}) => {
        if (data.type === "error") reject(Error(data.message));
        if (data.type === "chunk") chunks.push(data.audio);
        if (data.type === "ready" || data.type === "done") {
          clearTimeout(timeout);
          if (command.type === "init") return resolve();
          const pcm = new Float32Array(chunks.reduce((n,c) => n+c.length, 0));
          let at = 0;
          for (const c of chunks) { pcm.set(c, at); at += c.length; }
          let encoded = "";
          const bytes = new Uint8Array(pcm.buffer);
          for (let i=0; i<bytes.length; i+=8192) encoded += String.fromCharCode(...bytes.subarray(i,i+8192));
          resolve({data:btoa(encoded), stats:data.stats});
        }
      };
      worker.postMessage({...command, id:++id});
    });
    await window.request({type:"init",base:"/mithi/",threads:2});
  });
  const manifest = target ? JSON.parse(await readFile("lib/voice/samples.json", "utf8")) : {};
  await mkdir("public/audio", {recursive:true});
  for (const name of await readdir("languages")) {
    if (!name.endsWith(".json") || (target && name !== target + ".json")) continue;
    const {lang,texts} = JSON.parse(await readFile("languages/"+name, "utf8"));
    const words=JSON.parse(await readFile("lib/language/supplement/"+name,"utf8"));
    const prompts=Object.entries(words).filter(([k,t])=>k.startsWith("question.") && !t.includes("{") && k!=="question.is_this_right");
    for(const [key,value] of Object.entries(words)) if(key.startsWith("paper.")) prompts.push(["question.have_"+key,words["question.have_paper"].replace("{paper}",value)]);
    if(fixed) manifest[lang]={};
    for(const [key,prompt] of fixed?prompts:[["",""]]) {
    const text = fixed ? prompt : questions
      ? JSON.parse(await readFile("lib/language/supplement/"+name,"utf8"))["question.is_this_right"]
      : texts["label.sample"];
    if(fixed) manifest[lang][key]=text; else manifest[lang] = text;
    for (const voice of questions || fixed ? ["charvi"] : ["charvi","satvik"]) {
      const {data,stats} = await page.evaluate(cmd => window.request(cmd),
        {type:"synth", text, lang, voice, opts:{speed:1}});
      const pcm = Buffer.from(data,"base64");
      const floats = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
      const rms = Math.sqrt(floats.reduce((s,n)=>s+n*n,0) / floats.length);
      if (!(rms > 0.001 && stats.audio > (questions || fixed ? 0.4 : 2))) throw Error("Invalid audio " + lang);
      // Keep the exact float samples from the model. No resampling or lossy encoding.
      const header = Buffer.alloc(44);
      header.write("RIFF"); header.writeUInt32LE(36+pcm.length,4); header.write("WAVEfmt ",8);
      header.writeUInt32LE(16,16); header.writeUInt16LE(3,20); header.writeUInt16LE(1,22);
      header.writeUInt32LE(24000,24); header.writeUInt32LE(96000,28);
      header.writeUInt16LE(4,32); header.writeUInt16LE(32,34);
      header.write("data",36); header.writeUInt32LE(pcm.length,40);
      const file = fixed ? lang+"-"+key : questions ? "confirm-"+lang : lang+"-"+voice;
      await writeFile("public/audio/"+file+".wav",Buffer.concat([header,pcm]));
      console.log(lang,voice,stats.audio,"seconds, first chunk in",stats.first.toFixed(2));
    }
  }
  }
  await writeFile(fixed ? "lib/voice/fixed.json" : questions ? "lib/voice/questions.json" : "lib/voice/samples.json",JSON.stringify(manifest,null,2)+"\n");
} finally { await browser.close(); }
