import nextEnv from "@next/env";
import records from "../lib/sources/government.json" with {type:"json"};
import {vectorStore,preferredEncoder} from "../lib/sources/vectors.mjs";

nextEnv.loadEnvConfig(process.cwd());
if(!process.env.QDRANT_URL) throw Error("Configure QDRANT_URL before indexing.");
for(const encoder of preferredEncoder()==="gemini"?["e5","gemini"]:["e5"]) {
  console.log(encoder,await vectorStore(records,true,null,encoder).index());
}
