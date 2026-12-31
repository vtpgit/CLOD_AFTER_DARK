import {sha} from "./pack.mjs";
import {wait} from "./client.mjs";
export async function recordKey(org,item,withFiles) {
  const signature=[org,item.id,withFiles,item.part?"export":item.paths?"csv":"live",item.updated||"",item.paths||[]];
  return "archive3:"+await sha(new TextEncoder().encode(JSON.stringify(signature)));
}
export async function prior(key) {
  const str=localStorage.getItem(key);
  if(!str)return null;
  const old=JSON.parse(str);
  return await present(old)?old:null;
}
export async function present(old){
  if(!Number.isInteger(old?.id))return false;
  const [entry]=await chrome.downloads.search({id:old.id});
  if(entry?.state==="complete"&&entry.exists&&entry.startTime===old.start&&entry.fileSize===old.size)return true;
  return null;
}
export async function saveZip(blob,filename) {
  const url=URL.createObjectURL(blob);
  try {
    const id=await chrome.downloads.download({url,filename,saveAs:false,conflictAction:"uniquify"});
    for(;;) {
      const [item]=await chrome.downloads.search({id});
      if(!item||item.state==="interrupted")throw Error("Download interrupted. Check Brave downloads. "+(item?.error||""));
      if(item.state==="complete") {
        if(!item.exists||item.fileSize!==blob.size)throw Error("ZIP download size mismatch.");
        const norm=(item.filename||"").replaceAll("\\","/");
        const relative=norm.includes("/Claude-Archive/")?norm.slice(norm.lastIndexOf("/Claude-Archive/")+16):filename.replace(/^Claude-Archive\//,"");
        return {id,start:item.startTime,size:item.fileSize,relative};
      }
      await wait(700);
    }
  } finally {URL.revokeObjectURL(url);}
}
