// Only development uses a managed database. Never provision a user-supplied URL.
import {createHash,randomBytes} from "node:crypto";
import {execFileSync,spawn} from "node:child_process";
import {mkdir,mkdtemp,readFile,writeFile,rm,rename} from "node:fs/promises";
import {resolve,join} from "node:path";
import {createServer} from "node:net";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import {vectorStore,preferredEncoder} from "../lib/sources/vectors.mjs";

const version="v1.16.3";
// SHA-256 digests from the official qdrant/qdrant GitHub release assets.
const releases={
  "win32-x64":["x86_64-pc-windows-msvc.zip","a1159282922776a05bdeaad9e90c85d8d1ca0bc90d9e5e4add56133e15748753"],
  "darwin-arm64":["aarch64-apple-darwin.tar.gz","c8590a9b3ec576d7c72e92bbcec449224f880389a5dc470e28b921d6379efa56"],
  "darwin-x64":["x86_64-apple-darwin.tar.gz","5e493679833c310c8aaad63a5190fc222cc4c88131894ef89c710532fcd57909"],
  "linux-x64":["x86_64-unknown-linux-musl.tar.gz","52b21d0b31d7415c42e9dba8e5133459b8fa3ab264b192d41b20ec84c7623e1f"],
  "linux-arm64":["aarch64-unknown-linux-musl.tar.gz","d1685202c98ad680234fb203676247aa948eda08d51d32d4dadce9de98f21394"]
};

async function executable(dir) {
  const release=releases[process.platform+"-"+process.arch];
  if(!release) throw Error("No pinned Qdrant binary for this platform");
  const [suffix,digest]=release;
  const file="qdrant-"+suffix;
  const archive=resolve(".language-data",version+"-"+file);
  const valid=b=>b && createHash("sha256").update(b).digest("hex")===digest;
  if(!valid(await readFile(archive).catch(()=>null))) {
    console.log("Downloading Qdrant",version);
    const response=await fetch("https://github.com/qdrant/qdrant/releases/download/"+version+"/"+file,
      {signal:AbortSignal.timeout(120000)});
    if(!response.ok) throw Error("Qdrant download HTTP "+response.status);
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(!valid(bytes)) throw Error("Invalid Qdrant download checksum");
    const tmp=join(dir,file);
    await writeFile(tmp,bytes);
    await rename(tmp,archive);
  }
  execFileSync("tar",["-xf",archive,"-C",dir],{windowsHide:true});
  return join(dir,process.platform==="win32"?"qdrant.exe":"qdrant");
}

async function freePort() {
  const server=createServer();
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const port=server.address().port;
  server.close();
  await once(server,"close");
  return port;
}

export async function startDatabase() {
  await mkdir(".language-data",{recursive:true});
  const dir=await mkdtemp(resolve(".language-data","dev-db-"));
  let db;
  const stop=async()=>{
    if(db?.pid && db.exitCode===null && !db.signalCode) {
      const exited=once(db,"exit");
      db.kill();
      await exited;
    }
    await rm(dir,{recursive:true,force:true,maxRetries:3});
  };
  try {
    const binary=await executable(dir);
    const port=await freePort();
    const url="http://127.0.0.1:"+port;
    const secret=()=>randomBytes(32).toString("hex");
    const writeKey=secret(),readKey=secret();
    // Never pass the app's environment, including cloud credentials, to the DB.
    const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>
      /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|TMPDIR|HOME|USERPROFILE)$/i.test(k))),
      QDRANT__SERVICE__HOST:"127.0.0.1",QDRANT__SERVICE__HTTP_PORT:String(port),
      QDRANT__SERVICE__GRPC_PORT:"0",QDRANT__TELEMETRY_DISABLED:"true",
      QDRANT__SERVICE__API_KEY:writeKey,QDRANT__SERVICE__READ_ONLY_API_KEY:readKey,
      QDRANT__LOG_LEVEL:"ERROR",QDRANT__STORAGE__WAL__WAL_CAPACITY_MB:"4"};
    db=spawn(binary,[],{cwd:dir,env,windowsHide:true,stdio:["ignore","ignore","inherit"]});
    await once(db,"spawn");
    for(let n=0;n<100;n++) {
      if(db.exitCode!==null || db.signalCode) throw Error("Local Qdrant stopped during startup");
      const response=await fetch(url+"/collections",{headers:{"api-key":readKey},redirect:"error",
        signal:AbortSignal.timeout(500)}).catch(()=>null);
      if(response?.ok) break;
      if(n===99) throw Error("Qdrant startup timed out");
      await delay(100);
    }
    const rules=JSON.parse(await readFile("language-demo/lib/sources/government.json","utf8"));
    const {count}=await vectorStore(rules,true,{url,writeKey},"e5").index();
    let encoder="e5";
    if(preferredEncoder()==="gemini") {
      try {
        await vectorStore(rules,true,{url,writeKey},"gemini").index(AbortSignal.timeout(30000));
        encoder="gemini";
      } catch {
        console.warn("Gemini indexing unavailable. Using E5 for this session.");
      }
    }
    console.log("Local Qdrant ready at",url,"with",count,"rules. Using BM25 and vector search.");
    return {url,readKey,stop,db,encoder};
  } catch(error) {
    await stop();
    throw error;
  }
}
