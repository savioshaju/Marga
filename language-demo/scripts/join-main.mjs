// Build a disposable Next app. Both inputs remain untouched, including their configs.
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,symlinkSync,writeFileSync} from "node:fs";
import {resolve,join,basename} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync,execFileSync} from "node:child_process";

const own=fileURLToPath(new URL("../",import.meta.url));
const data=join(own,".language-data");
mkdirSync(data,{recursive:true});
const adjacent=resolve(own,"..");
const main=resolve(process.env.MARGA_MAIN_DIR || (existsSync(join(adjacent,"lib/agent"))?adjacent:join(data,"team-checkout")));
const pointer=join(data,"integrated.json");
const read=file=>readFileSync(file,"utf8");
const git=(...args)=>execFileSync("git",["-c","safe.directory="+main.replaceAll("\\","/"),"-C",main,...args],{encoding:"utf8"}).trim();
const mode=process.argv[2];
if(!["build","start"].includes(mode)) throw Error("Expected build or start");
const building=mode==="build";
const previous=building ? null : JSON.parse(read(pointer));
if(previous && !/^joined-[a-z0-9]{6}$/i.test(previous.folder)) throw Error("Invalid build directory");
const stage=building ? mkdtempSync(join(data,"joined-")) : join(data,previous.folder);
let revision;
if(building) {
  revision=git("rev-parse","HEAD");
  if(git("status","--porcelain") || git("rev-parse","origin/main")!==revision && git("branch","--show-current")!=="main")
    throw Error("Supply a clean checkout of origin/main");
  console.log("Joining",revision,"in",stage);
  const copy=(root,file,dest=file)=>cpSync(join(root,file),join(stage,dest),
    {recursive:true,force:false,errorOnExist:true});
  for(const file of ["package.json","package-lock.json","tsconfig.json","app","components","lib","public"])
    copy(main,file);
  copy(main,"next.config.ts","team-config.ts");
  symlinkSync(join(main,"node_modules"),join(stage,"node_modules"),"junction");
  for(const file of ["languages","lib/language","lib/sources","lib/refusals","lib/voice","lib/form-help",
    "components/Artwork.tsx","components/LanguageProvider.tsx","app/api/rag","public"]) copy(own,file);
  if(existsSync(join(data,"e5"))) {
    mkdirSync(join(stage,".language-data"));
    symlinkSync(join(data,"e5"),join(stage,".language-data/e5"),"junction");
  }
  for(const file of readdirSync(join(own,"integration"))) {
    if(file.endsWith(".in")) copy(own,"integration/"+file,file.slice(0,-3));
  }
  const fonts=read(join(own,"app/layout.tsx")).split("\n").filter(l=>l.includes("@fontsource-variable")).join("\n");
  const css=read(join(own,"app/styles.css")).replace(/:root|\bbody\b/g,":scope");
  writeFileSync(join(stage,"tools.css"),"@scope (.kishan-tools) {\n"+css+"\n}\n",{flag:"wx"});
  for(const file of ["app/test/language","app/test/trials","app/test/sources","app/form-help"]) {
    copy(own,file);
    writeFileSync(join(stage,file,"layout.tsx"),fonts+'\nexport { default } from "@/Tools";\n',{flag:"wx"});
  }
} else {
  const env=join(own,".env.local");
  if(existsSync(env)) process.loadEnvFile(env);
}
const args=building ? ["build","--webpack"] : ["start","--hostname","127.0.0.1","--port","3220"];
const result=spawnSync(process.execPath,[join(stage,"node_modules/next/dist/bin/next"),...args],
  {cwd:stage,stdio:"inherit",env:{...process.env,NEXT_TELEMETRY_DISABLED:"1"}});
if(result.error) throw result.error;
if(result.status!==0) process.exit(result.status??1);
if(building) writeFileSync(pointer,JSON.stringify({folder:basename(stage),revision})+"\n");
