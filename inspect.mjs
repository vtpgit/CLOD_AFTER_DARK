// Validate ordinary stored/DEFLATE ZIPs in memory. Never write archive-controlled paths.
import {sha,crc} from "./pack.mjs";
function check(ok,reason="Malformed ZIP"){if(!ok)throw Error(reason);}
const decoder=new TextDecoder("utf-8",{fatal:true});
async function inflate(input,size){
  const reader=new Blob([input]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const buf=new Uint8Array(size);
  let pos=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      check(pos+value.length<=size,"Invalid expanded size");
      buf.set(value,pos);pos+=value.length;
    }
  }finally{await reader.cancel().catch(()=>{});}
  check(pos===size);
  return buf;
}
export async function inspectZip(bytes,wanted){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u=i=>d.getUint16(i,true),l=i=>d.getUint32(i,true);
  let end=bytes.length-22;
  while(end>=Math.max(0,bytes.length-65557)&&(l(end)!==0x06054b50||end+22+u(end+20)!==bytes.length))end--;
  check(end>=Math.max(0,bytes.length-65557),"Missing ZIP directory");
  const count=u(end+10),base=l(end+16);
  check(!u(end+4)&&!u(end+6)&&count===u(end+8)&&count>0&&count<=10000&&base+l(end+12)===end,"Split, empty, ZIP64 or oversized archive");
  let p=base,total=0,details=null;
  const seen=new Set(),files=[];
  for(let n=0;n<count;n++){
    check(l(p)===0x02014b50);
    const flags=u(p+8),method=u(p+10),sum=l(p+16),packed=l(p+20),size=l(p+24),len=u(p+28),at=l(p+42);
    check(!(flags&1)&&[0,8].includes(method)&&!u(p+34),"Unsupported ZIP compression or encryption");
    const name=decoder.decode(bytes.subarray(p+46,p+46+len));
    const fields=name.normalize("NFC").replace(/\/$/,"").split("/");
    check(!/[\\:\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(name)&&fields.every(x=>x&&!/[. ]$/.test(x)&&!(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(x)))&&!seen.has(name.normalize("NFC").toLowerCase()),"Unsafe or duplicate ZIP member");
    seen.add(name.normalize("NFC").toLowerCase());
    check(((l(p+38)>>>16)&0xf000)!==0xa000,"Symbolic link rejected");
    check(l(at)===0x04034b50&&u(at+8)===method&&u(at+6)===flags&&decoder.decode(bytes.subarray(at+30,at+30+u(at+26)))===name);
    const start=at+30+u(at+26)+u(at+28);
    check(start+packed<=base);
    total+=size;
    check(size<=256*1024**2&&total<=512*1024**2,"Expanded ZIP exceeds the safety limit");
    const data=bytes.subarray(start,start+packed);
    const raw=method===8?await inflate(data,size):data;
    check(raw.length===size&&crc(raw)===sum,"CRC mismatch");
    if(name==="recovery-manifest.json"&&size<=4194304){
      try{details=JSON.parse(decoder.decode(raw))}catch{}
    }else if(!name.endsWith("/"))files.push({path:name,bytes:size,sha256:await sha(raw)});
    p+=46+len+u(p+30)+u(p+32);
  }
  check(p===end);
  const claims=Array.isArray(details?.files)?details.files:[];
  const matches=[],used=new Set();
  for(const t of wanted){
    const possible=claims.filter(c=>c&&c.name===t.name&&(!t.uuid||c.id===t.uuid));
    const c=possible.length===1?possible[0]:null;
    const f=c&&files.find(x=>x.path===c.path&&x.sha256===c.sha256?.toLowerCase?.()&&x.bytes===c.bytes);
    const exact=!!(f&&!used.has(f.path)&&(t.expected==null||t.expected===f.bytes));
    if(exact)used.add(f.path);
    matches.push({name:t.name,id:t.uuid,confirmedByManifest:exact,path:exact?f.path:null});
  }
  return {files,matches,matched:used.size,requested:wanted.length,zipSha256:await sha(bytes),
    note:"Manifest checks confirm internal consistency only. Compare an independent original hash when available."};
}
