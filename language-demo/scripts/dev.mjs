import {spawn} from "node:child_process";
import {once} from "node:events";
import nextEnv from "@next/env";
import {startDatabase} from "./local-qdrant.mjs";

nextEnv.loadEnvConfig(process.cwd(),true);
const env={...process.env};
let database;
if(env.QDRANT_URL) {
  console.log("Using configured Qdrant in read-only mode. No automatic indexing.");
} else if(env.RAG_LOCAL_DB!=="off") {
  try {
    database=await startDatabase();
    env.QDRANT_URL=database.url;
    env.QDRANT_API_KEY=database.readKey;
    if(database.encoder==="e5") env.RAG_EMBEDDINGS="local";
  } catch(error) {
    console.warn("Local Qdrant unavailable:",error.message);
    if(env.RAG_LOCAL_DB==="required") throw error;
    console.warn("Using in-memory search if E5 is available. Restart to retry Qdrant.");
  }
}
delete env.QDRANT_WRITE_KEY;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","dev",...process.argv.slice(2)],
  {stdio:"inherit",env});
const shutdown=()=>next.kill();
process.on("SIGINT",shutdown);
process.on("SIGTERM",shutdown);
const lost=()=>console.warn("Local Qdrant stopped. Restart development to restore vector search.");
database?.db.on("exit",lost);
try {
  const [code]=await once(next,"exit");
  process.exitCode=code??0;
} finally {
  database?.db.off("exit",lost);
  await database?.stop();
}
