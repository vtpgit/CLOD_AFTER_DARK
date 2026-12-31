import {Pack} from "./pack.mjs";
import {catalog} from "./catalog.mjs";

export const sizeLimit=256*1024**2;
export function groupedOutput(kind,runId,save,limit=sizeLimit,max=100){
  let pack=new Pack(),entries=[],part=0;
  const full=(bytes,count)=>entries.length>0&&(
    entries.length>=max||pack.offset+bytes>limit||pack.names.size+count>64000
  );
  async function flush(){
    if(!entries.length)return;
    const n=entries.length;
    const filename="Claude-Archive/Claude-"+kind+"-"+runId+"-part"+String(++part).padStart(3,"0")+"-"+n+(n===1?"-chat":"-chats")+".zip";
    const mode=kind==="Recovery"?"recovery":"group";
    await pack.add("index.html",catalog(entries.map(x=>x.row),mode));
    const blob=await pack.finish();
    const receipt=await save(blob,filename);
    const finished=entries;
    pack=new Pack();entries=[];
    for(const entry of finished)entry.commit(receipt);
  }
  async function original(t,output,commit){
    const {manifest:m,pack:inner,blob,filename}=output;
    if(full(blob.size,inner.names.size))await flush();
    if(blob.size>limit||inner.names.size>64000){
      commit(await save(blob,filename));return;
    }
    const dir=m.folder.replace(/^Claude-Archive\//,"");
    pack.append(dir,inner);
    entries.push({row:{...t,selected:true,status:m.review?"Review":"Saved",original:dir+"/index.html",result:null},commit});
    if(entries.length>=max||pack.offset>=limit)await flush();
  }
  async function recovery(t,output,commit){
    const json=JSON.stringify(output.detail,null,2);
    if(full(output.bytes.length+json.length*3,2))await flush();
    const path=output.dir.replace(/^Claude-Archive\//,"");
    await pack.add(path+".zip",output.bytes);
    await pack.add(path+".json",json);
    const check=output.detail.check;
    const status=check.requested===check.matched?"Saved":"Review";
    entries.push({row:{...t,selected:true,status,original:null,
      note:check.matched+" of "+check.requested+" requested uploads matched",result:{archive:path+".zip",report:path+".json"}},
      commit:receipt=>commit(output.finish(receipt))});
    if(entries.length>=max||pack.offset>=limit)await flush();
  }
  return {flush,original,recovery,get count(){return entries.length;}};
}
