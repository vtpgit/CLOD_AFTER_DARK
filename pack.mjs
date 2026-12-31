// Portable, UTF-8 ZIP (store method). No dependency, network service or executable archive content added.
const encoder=new TextEncoder();
const table=Uint32Array.from({length:256},(_,i)=>{
  for(let n=0;n<8;n++) i=(i>>>1)^((i&1)?0xedb88320:0);
  return i;
});
export function crc(bytes) {
  let c=0xffffffff;
  for (const b of bytes) c=(c>>>8)^table[(c^b)&255];
  return (c^0xffffffff)>>>0;
}
export async function sha(bytes) {
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  return Array.from(digest,b=>b.toString(16).padStart(2,"0")).join("");
}
function hdr(size) {
  const b=new Uint8Array(size),d=new DataView(b.buffer);
  return {b,u:(i,v)=>d.setUint16(i,v,true),l:(i,v)=>d.setUint32(i,v,true)};
}
export class Pack {
  data=[]; central=[]; offset=0; names=new Set(); hashes=[];
  async add(name,raw,record=true) {
    const data=typeof raw==="string"?encoder.encode(raw):raw;
    const hash=await sha(data);
    this.stored(name,new Blob([data]),crc(data));
    if(record)this.hashes.push(hash+"  "+name);
    return hash;
  }
  stored(name,blob,sum) {
    const n=encoder.encode(name);
    if (name.split("/").some(s=>!s||s==="."||s==="..") || /[\\:\x00-\x1f]/.test(name) ||
      n.length>65535 || this.names.has(name.toLowerCase())) throw Error("Unsafe or duplicate ZIP entry.");
    if (this.names.size>=65534||this.offset+blob.size>1024**3) throw Error("Archive exceeds 1 GiB. Try a transcript-only export.");
    this.names.add(name.toLowerCase());
    const f=hdr(30),c=hdr(46);
    f.l(0,0x04034b50);f.u(4,20);f.u(6,2048);f.u(12,33);
    f.l(14,sum);f.l(18,blob.size);f.l(22,blob.size);f.u(26,n.length);
    c.l(0,0x02014b50);c.u(4,20);c.b.set(f.b.subarray(4),6);c.l(42,this.offset);
    this.central.push(c.b,n);
    this.data.push(f.b,n,blob);this.offset+=30+n.length+blob.size;
  }
  // Reuse the immutable per-chat payloads. Only ZIP names and directory offsets change.
  append(folder,chat) {
    const decode=new TextDecoder();
    for(let i=0;i<chat.data.length;i+=3) {
      const [header,title,blob]=chat.data.slice(i,i+3);
      const sum=new DataView(header.buffer,header.byteOffset).getUint32(14,true);
      this.stored(folder+"/"+decode.decode(title),blob,sum);
    }
    for(const row of chat.hashes)this.hashes.push(row.slice(0,66)+folder+"/"+row.slice(66));
  }
  async finish() {
    await this.add("SHA256SUMS.txt",this.hashes.join("\n")+"\n",false);
    const end=hdr(22);
    end.l(0,0x06054b50);end.u(8,this.names.size);end.u(10,this.names.size);
    end.l(12,this.central.reduce((a,b)=>a+b.length,0));end.l(16,this.offset);
    return new Blob([...this.data,...this.central,end.b],{type:"application/zip"});
  }
}
