import nextEnv from "@next/env";
import records from "../lib/sources/government.json" with {type:"json"};
import {vectorStore} from "../lib/sources/vectors.mjs";

nextEnv.loadEnvConfig(process.cwd());
if(!process.env.QDRANT_URL) throw Error("Configure QDRANT_URL before indexing.");
console.log(await vectorStore(records,true).index());
