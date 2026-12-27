export class BodyTooLarge extends Error {}

// Count actual bytes as well as Content-Length, including chunked requests.
export async function readJson(message:Request|Response,limit:number) {
  if(Number(message.headers.get("content-length"))>limit) throw new BodyTooLarge();
  const reader=message.body?.getReader();
  if(!reader) throw new SyntaxError("Missing body");
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let bytes=0, text="";
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) break;
      if((bytes+=value.byteLength)>limit) throw new BodyTooLarge();
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } finally {
    void reader.cancel().catch(()=>{});
  }
}
