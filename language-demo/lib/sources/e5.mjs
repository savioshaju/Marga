import {join} from "node:path";
import {readFile} from "node:fs/promises";

export const revision="761b726dd34fb83930e26aab4e9ac3899aa1fa78";
let loading;
let ready=false;
export function embeddingReady() { return ready; }

async function load() {
  const dir=join(process.cwd(),".language-data","e5",revision);
  const [{Tokenizer},ort,json]=await Promise.all([
    import("@huggingface/tokenizers"),import("onnxruntime-node"),readFile(join(dir,"tokenizer.json"),"utf8"),
  ]);
  const tokenizer=new Tokenizer(JSON.parse(json),{});
  const session=await ort.InferenceSession.create(join(dir,"model_quantized.onnx"),{
    executionProviders:["cpu"],intraOpNumThreads:2,interOpNumThreads:1,
  });
  ready=true;
  return {tokenizer,session,ort};
}

export async function localEmbedding(text,query,signal) {
  loading??=load().catch(error=>{loading=undefined;throw error});
  const {tokenizer,session,ort}=await loading;
  signal.throwIfAborted();
  const ids=tokenizer.encode((query?"query: ":"passage: ")+text).ids.slice(0,512);
  const tensor=values=>new ort.Tensor("int64",BigInt64Array.from(values,BigInt),[1,ids.length]);
  const inputs={input_ids:tensor(ids),attention_mask:tensor(ids.map(()=>1))};
  if(session.inputNames.includes("token_type_ids")) inputs.token_type_ids=tensor(ids.map(()=>0));
  const output=await session.run(inputs);
  signal.throwIfAborted();
  const hidden=output.last_hidden_state;
  if(!hidden || hidden.dims[2]!==384) throw Error("Unexpected E5 output");
  // Single sequence, no padding. Mean pool tokens then L2-normalize.
  const vector=new Array(384).fill(0);
  for(let i=0;i<hidden.data.length;i++) vector[i%384]+=hidden.data[i];
  const norm=Math.hypot(...vector);
  if(!Number.isFinite(norm)||!norm) throw Error("Invalid E5 norm");
  return vector.map(v=>v/norm);
}
