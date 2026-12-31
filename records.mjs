import {valid,arr,base} from "./sources.mjs";
import {Problem,checkResponse,validatePrefix} from "./client.mjs";
const up="/mnt/user-data/uploads/",out="/mnt/user-data/outputs/";
const pathOK=p=>typeof p==="string" && [up,out,"/home/claude/"].some(x=>p.startsWith(x)) &&
  !/[\\\x00-\x1f]/.test(p) && p.slice(1).split("/").every(x=>x && x!=="." && x!=="..");
const leaf=p=>p.split("/").at(-1);
const cleanName=n=>typeof n==="string"&&n.length?n:"";
export function safe(n,max=104) {
  const s=Array.from(String(n).normalize("NFC").replace(/[\x00-\x1f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g,"_")).slice(0,max).join("").trim().replace(/[. ]+$/g,"");
  return s||"unnamed";
}
export function inventory(chat,paths=[],listing={}) {
  const records=[],notes=[],keys=new Map(),pathsToIDs=new Map(),wants=[];
  const link=(r,i)=>{if(i!==null&&!r.messages.includes(i))r.messages.push(i);return r;};
  function add(kind,i,name,uuid="",path="",size=null) {
    if(!valid(uuid))uuid="";
    if(!pathOK(path))path="";
    const k=kind+"|"+(uuid||path||"unknown-"+records.length);
    const prev=keys.get(k);
    if(prev) {
      if(path&&!prev.path)prev.path=path;
      if(!prev.name&&name)prev.name=name;
      if(prev.expected===null&&Number.isSafeInteger(size))prev.expected=size;
      return link(prev,i);
    }
    const r={kind,name:cleanName(name),uuid,path,messages:[],expected:Number.isSafeInteger(size)&&size>=0?size:null};
    records.push(r);keys.set(k,r);return link(r,i);
  }
  function text(kind,i,name,value) {
    const r=add(kind,i,name);
    if(typeof value==="string"&&value.length)r.inline=value;
    else r.issue="No inline content in the message.";
  }
  function visit(b,i,assistant) {
    if(!b||typeof b!=="object")return;
    if(Array.isArray(b)){for(const x of b)visit(x,i,assistant);return;}
    if(assistant) {
      for(const d of arr(b.file_deliveries)) {
        const p=d?.path||d?.file_path;
        if(valid(d?.file_uuid))add("generated",i,pathOK(p)?leaf(p):d.file_name,d.file_uuid,p,d.size_bytes);
        else if(pathOK(p))wants.push([p,i]);
        else notes.push("Unrecognized delivery in message "+(i+1));
      }
      if(b.type==="local_resource" && pathOK(b.file_path))wants.push([b.file_path,i]);
      if(b.type==="tool_use" && b.name==="present_files")
        for(const p of arr(b.input?.filepaths))if(pathOK(p))wants.push([p,i]);
      if(b.type==="tool_use"&&/^(artifact|artifacts|antArtifact)$/i.test(b.name||"")) {
        const a=b.input||{};
        text("artifacts",i,(a.title||a.id||"artifact")+".txt",a.content??a.code??a.new_str);
        if(a.command==="update"||a.old_str!=null)records.at(-1).fragment=true;
      }
      if(b.type==="artifact")text("artifacts",i,(b.title||"artifact")+".txt",typeof b.content==="string"?b.content:b.text);
    }
    if(b.type==="image"&&valid(b.file_uuid))add(assistant?"generated":"uploads",i,b.file_name,b.file_uuid);
    if(Array.isArray(b.content))visit(b.content,i,assistant);
  }
  chat.chat_messages.forEach((m,i)=>{
    if(m.truncated)notes.push("Message "+(i+1)+" is marked truncated.");
    const assistant=m.sender==="assistant";
    for(const f of arr(m.files)) {
      const id=f?.file_uuid||f?.uuid;
      const p=f?.file_path||f?.path;
      add(assistant?"generated":"uploads",i,f?.file_name||f?.name,id,p,f?.size_bytes);
    }
    for(const a of arr(m.attachments))text("extracted",i,(a?.file_name||"pasted")+".extracted.txt",a?.extracted_content);
    visit(m.content,i,assistant);
    if(assistant&&m.file_deliveries)visit({file_deliveries:m.file_deliveries},i,true);
  });
  for(const r of records)if(r.path) {
    if(!pathsToIDs.has(r.path))pathsToIDs.set(r.path,[]);
    pathsToIDs.get(r.path).push(r);
  }
  for(const p of paths)if(pathOK(p))wants.push([p,null]);
  for(const [p,i] of wants) {
    const matches=pathsToIDs.get(p)||[];
    if(matches.length===1)link(matches[0],i);
    else if(!matches.length)add(p.startsWith(up)?"uploads":"generated",i,leaf(p),"",p);
    else if(i!==null && !matches.some(r=>r.messages.includes(i)))notes.push("Several delivery IDs for "+p+". See message "+(i+1)+".");
  }
  // A distinct sandbox entry is retained separately if its message association is uncertain.
  const meta=new Map();
  for(const p of arr(listing?.files))if(pathOK(p))meta.set(p,{});
  for(const v of arr(listing?.files_metadata))if(pathOK(v?.path))meta.set(v.path,v);
  for(const [p,v] of meta) {
    if(!p.startsWith(up)&&!p.startsWith(out))continue;
    const kind=p.startsWith(up)?"uploads":"generated";
    const matches=records.filter(r=>r.kind===kind&&r.path===p);
    if(matches.length) {
      if(matches.length===1&&!matches[0].uuid&&Number.isSafeInteger(v.size))matches[0].expected=v.size;
      continue;
    }
    const names=new Set([leaf(p),v.custom_metadata?.filename].filter(Boolean));
    const same=records.filter(r=>r.kind===kind&&names.has(r.name));
    const candidate=same[0];
    const unique=[...meta].filter(([q,w])=>q.startsWith(kind==="uploads"?up:out) &&
      (leaf(q)===candidate?.name || (candidate?.name&&w.custom_metadata?.filename===candidate.name))).length===1;
    if(same.length===1 && unique && !candidate.path && candidate.uuid &&
       (candidate.expected===null||v.size==null||candidate.expected===v.size)) {
      candidate.path=p;candidate.pathMatch="Unique exact filename in this chat";
      if(Number.isSafeInteger(v.size))candidate.pathSize=v.size;
    } else {
      const r=add(kind,null,leaf(p),"",p,v.size);
      r.pathMatch="Workspace listing only";
    }
  }
  for(const [i,r] of records.entries()) {
    if(!r.name&&!r.path&&r.kind==="uploads")r.unnamed=true;
    r.name ||= r.path?leaf(r.path):r.uuid||"unnamed";
    r.entry=r.kind+"/"+String(i+1).padStart(4,"0")+"-"+safe(r.name);
    if(r.path&&records.filter(x=>x.path===r.path).length>1)r.ambiguous=true;
    if(!r.uuid&&!r.inline&&!r.issue&&!r.path)r.issue="No file ID or usable path.";
  }
  return {records,notes};
}
export async function fetchRecord(client,org,id,r,budget) {
  if(!valid(id))throw Error("Invalid chat ID.");
  const b=base(org),routes=[];
  if(valid(r.uuid))routes.push(["File ID",b+"/files/"+r.uuid+"/contents"]);
  if(!r.ambiguous&&pathOK(r.path)&&r.path.startsWith(r.kind==="uploads"?up:out))
    routes.push(["Workspace path",b+"/conversations/"+id+"/wiggle/download-file?path="+encodeURIComponent(r.path)]);
  if(!routes.length)throw Error(r.issue||"No unique downloadable address. Check the chat card.");
  const errors=[];let remoteFailures=0;
  for(const [source,url] of routes) {
    try {
      const res=await client.get(url);
      const len=await checkResponse(res,r);
      const limit=Math.min(256*1024*1024,budget);
      const expected=r.expected??(source==="Workspace path"?r.pathSize:null);
      if(len>limit){await res.body.cancel();throw Error("File exceeds the in-memory archive limit.");}
      const reader=res.body.getReader(),parts=[];
      let n=0;
      try {
        for(;;) {
          const {value,done}=await reader.read();if(done)break;
          n+=value.length;
          if(n>limit)throw Error("File exceeds the in-memory archive limit.");
          parts.push(value);
        }
      } finally {await reader.cancel().catch(()=>{});}
      if((!n&&expected!==0)||(len!=null&&n!==len)||(expected!=null&&n!==expected))
        throw Error("Empty file or unexpected byte count.");
      const bytes=new Uint8Array(n);
      let pos=0;for(const part of parts){bytes.set(part,pos);pos+=part.length;}
      if(n)validatePrefix(r.name,bytes);
      return {bytes,source};
    } catch(e) {
      if(e instanceof Problem&&e.stop)throw e;
      if([400,404,410,422].includes(e.status)||/unexpected byte count|does not match the expected file type|Unexpected JSON response/i.test(e.message))remoteFailures++;
      errors.push(source+" • "+e.message);
    }
  }
  const error=Error(errors.join(" / "));
  error.remoteFailure=remoteFailures===routes.length;
  throw error;
}
