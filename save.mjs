import {Problem,checkResponse,validatePrefix} from "./client.mjs";

async function lookup(dir,name) {
  try {return await dir.getFileHandle(name);}
  catch(e) {if (e.name==="NotFoundError") return null; throw e;}
}

async function receiptKey(org,t) {
  const input=new TextEncoder().encode(JSON.stringify([org,t.id,t.path,t.dest]));
  const data=await crypto.subtle.digest("SHA-256",input);
  return "saved:"+Array.from(new Uint8Array(data),v=>v.toString(16).padStart(2,"0")).join("");
}

const receipt = file => file.size + ":" + file.lastModified;

async function transfer(dir,t,r,onBytes) {
  const length=await checkResponse(r,t);
  const reader=r.body.getReader();
  let out,created=false,bytes=0,committed=false;
  try {
    // Buffer enough of the first bytes for a signature check, even with tiny network chunks.
    const parts=[];
    while(bytes<512) {
      const {done,value}=await reader.read();
      if(done) break;
      parts.push(value); bytes+=value.length;
    }
    if (!bytes) throw new Problem("Empty response. No file saved.");
    const head=new Uint8Array(Math.min(512,bytes));
    let pos=0;
    for (const part of parts) {
      const chunk=part.subarray(0,head.length-pos);
      head.set(chunk,pos);pos+=chunk.length;
    }
    validatePrefix(t.name,head);
    if (await lookup(dir,t.file)) throw new Problem("A file appeared at this destination. Left it unchanged.");
    const handle=await dir.getFileHandle(t.file,{create:true});
    if ((await handle.getFile()).size) throw new Problem("Destination already used.");
    created=true;
    out=await handle.createWritable({mode:"exclusive"});
    for (const part of parts) await out.write(part);
    onBytes(bytes);
    for (;;) {
      const {value,done}=await reader.read();
      if (done) break;
      await out.write(value);bytes+=value.length;onBytes(bytes);
    }
    if (length!==null && bytes!==length) throw new Problem("Byte count differs from the server response.");
    await out.close();committed=true;
    const saved=await handle.getFile();
    if (saved.size!==bytes) throw new Problem("Local file size mismatch. Inspect the destination.",true);
    return saved;
  } finally {
    await reader.cancel().catch(()=>{});
    if (!committed && created) {
      if(out) await out.abort().catch(()=>{});
      try {
        const h=await lookup(dir,t.file);
        if (h && (await h.getFile()).size===0) await dir.removeEntry(t.file);
      } catch { /* A blocked file may have been removed by the browser. */ }
    }
  }
}

export async function saveOne(root,org,t,client,onBytes=()=>{},store=localStorage) {
  t.note="";t.source="";t.bytes=0;
  try {
    const key=await receiptKey(org,t);
    const dir=await root.getDirectoryHandle(t.folder,{create:true});
    const existing=await lookup(dir,t.file);
    if (existing) {
      const file=await existing.getFile();
      if (file.size && store.getItem(key)===receipt(file)) {
        t.bytes=file.size;t.status="Existing";t.note="Matches a prior save by size and modification time.";
      } else {
        t.status="Review";t.note="Existing file left untouched. Move or rename it before retrying.";
      }
      return;
    }
    const r=await client.file(org,t);
    const saved=await transfer(dir,t,r,onBytes);
    t.status="Saved";t.bytes=saved.size;
    try {store.setItem(key,receipt(saved));}
    catch {t.note="Saved without a resume record. Local storage unavailable.";}
  } catch (e) {
    const stop=e.stop || ["NotAllowedError","QuotaExceededError","NoModificationAllowedError"].includes(e.name);
    t.status=stop?"Pending":"Review";
    t.note=e instanceof Problem ? e.message : e.name+" • "+e.message;
    if(stop) throw new Problem(t.note,true);
  }
}
