// One session-wide root and one direct child directory per original chat.
import {chatDate,visibleTrace} from "./organize.mjs";
import {safe} from "./records.mjs";
import {Pack,sha} from "./pack.mjs";
import {present,saveZip} from "./downloads.mjs";
import {transcript} from "./archive.mjs";
const utf8=new TextEncoder();
const decode=new TextDecoder();
const two=n=>String(n).padStart(2,"0");
export function rootName(date=new Date()){
  const stamp=[two(date.getDate()),two(date.getMonth()+1),date.getFullYear(),two(date.getHours()),two(date.getMinutes())+two(date.getSeconds())].join("-");
  return "Claude_Export_Backup_"+stamp;
}
export function directory(chat){
  const title=safe((chat.name||"Untitled").replace(/\s+/g," "),54);
  const compact=chat.uuid.replaceAll("-","");
  return chatDate(chat)+" "+title+" ["+compact.slice(0,5)+compact.slice(-7)+"]";
}
const fail=message=>Object.assign(Error(message),{stop:true,saveStopped:true});
const filenameParts=path=>{
  const parts=path.split("/");
  if(parts.some(s=>!s||s==="."||s===".."||/[\\:\x00-\x1f]/.test(s)))throw fail("Unsafe backup path.");
  return parts;
};
const toJson=object=>new Blob([JSON.stringify(object)],{type:"application/json"});
export function fileBank(pack){
  const files=new Map();
  for(let i=0;i<pack.data.length;i+=3){
    const [hdr,name,blob]=pack.data.slice(i,i+3);
    files.set(decode.decode(name),{blob,sum:new DataView(hdr.buffer,hdr.byteOffset).getUint32(14,true)});
  }
  return files;
}
async function category(label,chatId,records,bank){
  const pack=new Pack();
  for(const r of records){
    if(r.status!=="saved")continue;
    const f=bank.get(r.entry);
    if(!f||f.blob.size!==r.bytes)throw Error("Source archive mismatch for "+r.entry);
    pack.stored(r.member,f.blob,f.sum);
    pack.hashes.push(r.sha256+"  "+r.member);
  }
  await pack.add("manifest.json",JSON.stringify({chatId,category:label,records},null,2));
  return pack.finish();
}
export async function makeTree(output,run){
  const bank=fileBank(output.pack),chat=JSON.parse(await bank.get("conversation.json").blob.text());
  const dir=directory(chat),m=output.manifest;
  const {summaries}=visibleTrace(chat);
  const records=m.records.map(rec=>{
    const r={...rec};
    r.group=["uploads","extracted"].includes(r.kind)?"uploads":"artifacts";
    r.member=r.entry.replace(/^uploads\//,"").replace(/^generated\//,"outputs/").replace(/^artifacts\//,"inline/");
    return r;
  });
  const files=[];
  for(const label of ["uploads","artifacts"]){
    const selection=records.filter(r=>r.group===label);
    const blob=await category(label,chat.uuid,selection,bank);
    files.push({key:label,path:dir+"/"+label+"/"+label+".zip",blob,digest:await sha(utf8.encode(JSON.stringify(selection)))});
  }
  return {dir,files,complete(receipts){
    const links={};
    for(const file of files){
      const receipt=receipts[file.key];
      links[file.key]=receipt.relative.slice(dir.length+1);
    }
    for(const r of records){
      r.archive=links[r.group];
      r.sourceEntry=r.entry;
      r.entry=r.member;
    }
    const metadata={...m,folder:dir,run:run.root,startedAt:run.started,timezone:run.zone,
      files:links,records,visibleThinking:summaries,
      note:"Original chat before recovery. For each saved record, archive is relative to chat.json and member is its path inside that ZIP. Extracted text is a separate representation."};
    let field="_backup";
    while(Object.hasOwn(chat,field))field="_"+field;
    const json=toJson({...chat,[field]:metadata});
    return {json,html(jsonPath){
      const report=transcript(chat,metadata,{jsonPath,links});
      return new Blob([report],{type:"text/html"});
    }};
  }};
}
async function nativeFile(parent,root,path,create=false){
  const parts=filenameParts(root+"/"+path);
  const name=parts.pop();
  let dir=parent;
  for(const part of parts)dir=await dir.getDirectoryHandle(part,{create});
  return {dir,name};
}
async function find(dir,name){
  try{return await dir.getFileHandle(name);}
  catch(e){if(e.name==="NotFoundError")return null;throw e;}
}
export async function saveNative(parent,root,path,blob){
  try{
    const {dir,name}=await nativeFile(parent,root,path,true);
    let leaf=name,handle=await find(dir,name);
    const dot=name.lastIndexOf(".");
    let n=1;
    while(handle){
      leaf=name.slice(0,dot)+" ("+(++n)+")"+name.slice(dot);
      handle=await find(dir,leaf);
    }
    handle=await dir.getFileHandle(leaf,{create:true});
    if((await handle.getFile()).size)throw Error("A file appeared at the destination.");
    const stream=await handle.createWritable({mode:"exclusive"});
    try{await stream.write(blob);await stream.close();}
    catch(e){await stream.abort().catch(()=>{});throw e;}
    const file=await handle.getFile();
    if(file.size!==blob.size)throw Error("Size check failed after file write.");
    return {native:true,root,relative:path.slice(0,-name.length)+leaf,modified:file.lastModified,size:file.size};
  }catch(e){throw fail("Folder save failed. "+e.message);}
}
export async function saveBrowser(root,path,blob){
  filenameParts(path);
  const receipt=await saveZip(blob,root+"/"+path);
  const parent=path.slice(0,path.lastIndexOf("/")+1);
  if(receipt.root!==root||receipt.relative.slice(0,receipt.relative.lastIndexOf("/")+1)!==parent)
    throw fail("Brave saved outside the requested backup folder. Check brave://downloads. Choose a parent folder or turn off Ask where to save each file, then resume.");
  return receipt;
}
export async function available(receipt,run,parent){
  if(!receipt||receipt.root!==run.root)return false;
  if(receipt.parts){
    if(!receipt.parts.length)return false;
    for(const part of receipt.parts)if(!await available(part,run,parent))return false;
    return true;
  }
  if(!receipt.native)return !parent&&await present(receipt);
  if(!parent)return false;
  try{
    const {dir,name}=await nativeFile(parent,run.root,receipt.relative);
    const handle=await find(dir,name);
    const file=handle&&await handle.getFile();
    return !!file&&file.size===receipt.size&&file.lastModified===receipt.modified;
  }catch(e){if(e.name==="NotFoundError")return false;throw fail("Cannot verify the selected backup folder. "+e.message);}
}
// Use IndexedDB for large runs. A short pointer in localStorage selects the last run.
let db;
async function store(action,key,value){
  if(!globalThis.indexedDB){
    if(action==="get")return JSON.parse(localStorage.getItem(key)||"null");
    localStorage.setItem(key,JSON.stringify(value));return;
  }
  db??=new Promise((resolve,reject)=>{
    const req=indexedDB.open("chat-folder-backup",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("records");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  const conn=await db;
  return new Promise((resolve,reject)=>{
    const tx=conn.transaction("records",action==="get"?"readonly":"readwrite");
    const obj=tx.objectStore("records");
    const req=action==="get"?obj.get(key):obj.put(value,key);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error||Error("Backup progress could not be saved."));
  });
}
export const readState=k=>store("get",k);
export const writeState=(k,v)=>store("put",k,v);
export async function sessionKey(scope){
  return "last-folder:"+await sha(utf8.encode(scope));
}
export async function startSession(scope,parent,previous=null){
  const key=await sessionKey(scope);
  if(previous){
    if(!/^Claude_Export_Backup_\d{2}-\d{2}-\d{4}-\d{2}-\d{4}$/.test(previous.root)||previous.key!==key)
      throw Error("This backup belongs to a different source or workspace.");
    if(previous.native!==!!parent)throw Error("Select the same destination type to resume this backup.");
    if(parent){
      try{await parent.getDirectoryHandle(previous.root);}
      catch{throw Error("Choose the parent containing "+previous.root+" to resume.");}
    }
    return previous;
  }
  const now=new Date();
  const root=rootName(now),last=localStorage.getItem("last-folder-start");
  if(root===last)throw fail("This backup timestamp is already in use. Start again in a second.");
  const result={key,root,started:now.toISOString(),zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
    native:!!parent,parent:parent?.name||"Downloads"};
  if(parent){
    try{await parent.getDirectoryHandle(root);throw fail("That timestamp already exists. Start again.");}
    catch(e){if(e.name!=="NotFoundError")throw e;}
    await parent.getDirectoryHandle(root,{create:true});
  }
  localStorage.setItem("last-folder-start",root);
  localStorage.setItem(key,JSON.stringify(result));
  return result;
}
export async function saveTree(output,run,save,exists){
  const t=await makeTree(output,run),receipts={};
  const partial="partial:"+run.root+":"+output.manifest.chatId+":"+output.manifest.snapshot;
  // Only reuse files with a matching content digest and a verified receipt.
  const prev=await readState(partial)||{};
  async function put(key,path,blob,digest){
    const hash=digest||await sha(new Uint8Array(await blob.arrayBuffer()));
    const old=prev[key];
    const r=old?.hash===hash&&old.path===path&&await exists(old.receipt)?old.receipt:await save(blob,path);
    receipts[key]=r;
    prev[key]={hash,path,receipt:r};
    await writeState(partial,prev);
    return r;
  }
  for(const f of t.files)await put(f.key,f.path,f.blob,f.digest);
  const main=t.complete(receipts);
  const json=await put("json",t.dir+"/chat.json",main.json);
  const html=await put("html",t.dir+"/index.html",main.html(json.relative.slice(t.dir.length+1)));
  return {root:run.root,relative:html.relative,folder:t.dir,main:json.relative,uploads:receipts.uploads.relative,
    artifacts:receipts.artifacts.relative,parts:Object.values(receipts)};
}
