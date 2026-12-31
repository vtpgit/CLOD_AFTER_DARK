import {startSession,sessionKey,available,saveNative,saveBrowser,saveTree,readState,writeState} from "./tree.mjs";
import {groupedOutput} from "./groups.mjs";
import {catalog} from "./catalog.mjs";
import {plan,recover} from "./recover.mjs";
import {Client} from "./client.mjs";
import {chatId,fromCSV,indexExport,listOnline} from "./sources.mjs";
import {build,recovery} from "./archive.mjs";
import {prior,recordKey,saveZip} from "./downloads.mjs";
const $=id=>document.getElementById(id);
const show=(text,warn=false)=>{$("message").textContent=text;$("message").classList.toggle("warn",warn);};
const client=new Client(show);
let list=[],busy=false,pausing=false,page=0;
const full=()=>$("mode").value==="full";
const auto=()=>full()&&$("source").value!=="export"&&$("auto").checked;
$("auto").checked=false;
$("auto").onchange=()=>{
  for(const t of list)if(t.status==="Review"&&t.eligible&&!t.result)t.status="Pending";
  render();
};
const selected=()=>list.filter(t=>t.selected);
const isTree=()=>$("layout").value==="tree";
let parent=null,session=null;
const scope=()=>JSON.stringify([$("org").value,$("source").value,$("mode").value,
  ["export","csv"].includes($("source").value)?[$("input").files[0]?.name,$("input").files[0]?.size,$("input").files[0]?.lastModified]:null]);
function destination(){
  $("destination").hidden=!isTree();
  $("pick").hidden=typeof globalThis.showDirectoryPicker!=="function"||!!session;
  $("defaults").hidden=!parent||!!session;
  $("restore").hidden=!!session;
  $("fresh").hidden=!session;
  $("saveIndex").hidden=!session;
  $("saveIndex").disabled=busy||!list.some(t=>t.original);
  $("pathInfo").textContent=(parent?.name||"Downloads")+" / "+(session?.root||"Claude_Export_Backup_DD-MM-YYYY-HH-MMSS")+(session?.indexSaved?" / "+session.indexSaved:"");
  $("helpFolder").textContent=parent?
    "The extension creates the backup under your chosen folder and writes files directly. A test and the rest of the run share one backup.":
    "Brave will save four files per chat. Turn off “Ask where to save each file” in brave://settings/downloads for unattended saving, or choose grouped ZIPs. The timestamp uses your local clock.";
  $("restore").disabled=busy||!list.length;
  for(const id of ["fresh","pick","defaults"])$(id).disabled=busy;
}
function resetProgress(){
  const checked=new Set(selected().map(t=>t.id));
  replace(list);list.forEach(t=>t.selected=checked.has(t.id));render();
}
$("fresh").onclick=()=>{session=null;resetProgress();show("The next start creates a new timestamped backup. Existing backups stay in place.");};
$("defaults").onclick=()=>{parent=null;session=null;resetProgress();};
$("pick").onclick=async()=>{
  try{
    const dir=await globalThis.showDirectoryPicker({id:"claude-export-root",mode:"readwrite"});
    parent=dir;session=null;resetProgress();
    show("Parent folder selected. To continue an older backup choose Resume last backup.");
  }catch(e){if(e.name!=="AbortError")show("Folder access is unavailable here. Use Downloads or grouped ZIPs. "+e.message,true);}
};
$("restore").onclick=()=>action(async()=>{
  const key=await sessionKey(scope());
  const previous=JSON.parse(localStorage.getItem(key)||"null");
  if(!previous)throw Error("No previous folder backup for this workspace, source and archive mode.");
  if(previous.native&&!parent)throw Error("First choose the parent folder “"+previous.parent+"”, then resume.");
  session=await startSession(scope(),parent,previous);
  $("resume").checked=true;resetProgress();
  show("Resuming "+session.root+". Start the pending chats to verify and skip completed items.");
});
const flagged=t=>["Review","Failed"].includes(t.status);
function filtered(){
  const q=$("search").value.toLowerCase();
  return list.filter(t=>($("filter").value==="All chats"||$("filter").value===t.status)&&
    (t.title+" "+t.id).toLowerCase().includes(q));
}
function stats(){
  destination();
  const live=full()&&$("source").value!=="export";
  $("auto").disabled=busy||!live;
  $("autoLabel").textContent=auto()?"Can send messages":"Read only";
  $("autoLabel").classList.toggle("enabled",auto());
  $("explain").textContent=live?
    "After the original files are saved, this opens a Claude tab and sends one message in each affected chat. It changes chat history and uses your Claude quota. Leave the tab alone while recovery runs.":
    "Recovery requires a live chat source and full archive mode. Local exports and transcript mode never send messages.";
  $("run").textContent=auto()?"Archive and recover":"Archive pending";
  const a=selected(),n=a.length,pending=a.filter(t=>t.status==="Pending").length;
  const reviews=a.filter(flagged).length;
  $("count").textContent=n+" of "+list.length+" chats selected";
  $("stats").textContent=(n-pending-reviews)+" saved or existing · "+reviews+" flagged · "+pending+" pending";
  $("ok").style.width=100*(n-pending-reviews)/(n||1)+"%";
  $("bad").style.width=100*reviews/(n||1)+"%";
  const ready=!busy && n && ($("org").value || (!full()&&$("source").value==="export"));
  $("test").disabled=$("run").disabled=!ready||!pending;
  $("retry").disabled=!ready||!reviews;
  $("report").disabled=!list.length;
  for(const id of ["layout","source","org","input","connect","load","mode","resume","links","all","none","uploads"])$(id).disabled=busy;
  $("pause").disabled=pausing;
  $("uploads").hidden=!list.length||!list[0]?.part;
}
function render(){
  stats();
  const matches=filtered(),size=35;
  page=Math.max(0,Math.min(page,Math.ceil(matches.length/size)-1));
  const i=page*size;
  $("range").textContent=matches.length?(i+1)+"–"+Math.min(i+size,matches.length)+" of "+matches.length:"No matching chats";
  $("prev").disabled=!page;$("next").disabled=i+size>=matches.length;
  const rows=$("rows");rows.replaceChildren();
  for(const t of matches.slice(i,i+size)){
    const row=rows.insertRow(),first=row.insertCell();
    const check=document.createElement("input");check.type="checkbox";check.checked=t.selected;check.disabled=busy;
    check.setAttribute("aria-label","Select "+t.title);check.onchange=()=>{t.selected=check.checked;stats();};
    const link=document.createElement("a");link.href="https://claude.ai/chat/"+t.id;link.textContent=t.title;link.target="_blank";link.rel="noreferrer";
    first.append(check,link);
    if(t.created)first.append(document.createElement("br"),String(t.created).slice(0,10));
    const badge=document.createElement("span");badge.className=t.status;badge.textContent=t.status;
    row.insertCell().append(badge);row.insertCell().textContent=t.messages??"—";
    row.insertCell().textContent=(t.note||"—")+(t.original?" · "+t.original:"")+(t.result?.archive?" · "+t.result.archive:"");
  }
}
function replace(items){
  list=items.map(t=>({...t,result:null,original:null,main:null,artifactZip:null,uploadZip:null,eligible:0,selected:true,status:"Pending",messages:null,note:"",details:null}));
  page=0;$("search").value="";$("filter").selectedIndex=0;render();
}
function source(){
  session=null;
  const s=$("source").value;
  $("links").hidden=s!=="links";$("input").hidden=!["csv","export"].includes(s);
  $("input").accept=s==="csv"?".csv":".json";$("input").value="";
  $("hint").textContent=({links:"Use private chat links from the address bar.",online:"Connect to load all available chats. Clear the selection to choose a smaller test group.",
    export:"Extract conversations.json from your Claude export. Only the selected file is read locally.",csv:"Uses the chats and generated file paths in your original CSV."})[s];
  replace([]);
}
$("source").onchange=source;
$("links").oninput=$("input").onchange=()=>{session=null;replace([]);};
$("mode").onchange=()=>{session=null;resetProgress();};
$("resume").onchange=()=>{if(!$("resume").checked)for(const t of list)if(t.status==="Existing")t.status="Pending";render();};
function resetWorkspace(){
  session=null;
  if($("source").value==="online")replace([]);
  else $("mode").onchange();
}
$("org").onchange=()=>{resetWorkspace();if($("source").value==="online"&&$("org").value)return action(loadList);};
async function action(fn){
  if(busy)return;
  busy=true;render();
  try{globalThis.chrome?.power?.requestKeepAwake("system");await fn();}catch(e){show(e.message,true);}
  finally{globalThis.chrome?.power?.releaseKeepAwake();busy=false;pausing=false;$("pause").hidden=true;render();}
}
$("connect").onclick=()=>action(async()=>{
  show("Checking Claude sign-in…");
  const org=$("org");org.replaceChildren(new Option("Choose workspace…",""));
  resetWorkspace();
  const orgs=await client.workspaces();
  for(const o of orgs)org.add(new Option((o.name||"Workspace")+" · "+o.uuid.slice(0,8),o.uuid));
  if(orgs.length===1)org.value=orgs[0].uuid;
  if(org.value&&$("source").value==="online")return loadList();
  show(org.value?"Connected. Load your chats or start a test.":"Choose the workspace that owns these chats.");
});
$("load").onclick=()=>action(loadList);
async function loadList(){
  const s=$("source").value,f=$("input").files[0];
  let rows;
  if(s==="links"){
    const ids=new Set($("links").value.split(/\s+/).filter(Boolean).map(chatId));
    rows=[...ids].map(id=>({id,title:id}));
  }else if(s==="online")rows=await listOnline(client,$("org").value,show);
  else{
    if(!f)throw Error("Select a local file first.");
    rows=s==="export"?await indexExport(f,show):fromCSV(await f.text());
  }
  if(s==="online")rows.sort((a,b)=>(a.created||"").localeCompare(b.created||""));
  replace(rows);
  if(!list.length)throw Error("No chats found. Check the source.");
  show(list.length+" chats loaded. "+(s==="export"?list.filter(x=>x.uploads).length+" contain upload or attachment records. ":"")+
    (!$("org").value&&(full()||s!=="export")?"Connect to Claude to continue.":"Test the first selected chat before starting a batch."));
}
$("search").oninput=$("filter").onchange=()=>{page=0;render();};
$("prev").onclick=()=>{page--;render();};$("next").onclick=()=>{page++;render();};
$("none").onclick=()=>{list.forEach(t=>t.selected=false);render();};
$("all").onclick=()=>{filtered().forEach(t=>t.selected=true);render();};
$("uploads").onclick=()=>{list.forEach(t=>t.selected=!!t.uploads);render();};
$("pause").onclick=()=>{pausing=true;stats();show("Pausing at the next safe step…");};
function summary(m){
  return m.thinkingSummaries+" thinking blocks · "+m.uploads+" uploads · "+m.generated+" generated · "+(m.saved-m.uploads-m.generated)+" text entries · "+m.review+" unresolved · "+m.skipped+" skipped"+(m.notes.length?" · "+m.notes.join(" "):"");
}
async function saveCatalog(save,stamp){
  const rootKey="catalog:"+session.root;
  const entries=new Map((await readState(rootKey)||[]).map(t=>[t.id,t]));
  for(const t of list)if(t.original){
    const {id,title,created,status,note,original,main,uploadZip,artifactZip,result}=t;
    entries.set(id,{id,title,created,status,note,original,main,uploadZip,artifactZip,result:result||entries.get(id)?.result});
  }
  const rows=[...entries.values()];
  await writeState(rootKey,rows);
  const indexName=session.indexSaved?"index-"+stamp+".html":"index.html";
  const receipt=await save(new Blob([catalog(rows,"tree")],{type:"text/html"}),indexName);
  session.indexSaved=receipt.relative;
  localStorage.setItem(session.key,JSON.stringify(session));
  destination();
}
$("saveIndex").onclick=()=>action(async()=>{
  if(!session)return;
  const save=(blob,path)=>parent?saveNative(parent,session.root,path,blob):saveBrowser(session.root,path,blob);
  await saveCatalog(save,new Date().toISOString().slice(0,19).replaceAll(":","-"));
  show("Index saved. Open "+session.root+"/"+session.indexSaved);
});
async function run(mode){
  const org=$("org").value,include=full();
  const batch=selected().filter(t=>mode==="retry"?flagged(t):t.status==="Pending");
  if(mode==="test")batch.splice(1);
  if(!batch.length)return;
  const tree=isTree();
  const grouped=$("layout").value==="group"&&mode!=="test";
  const stamp=new Date().toISOString().slice(0,19).replaceAll(":","-")+"-"+crypto.randomUUID().slice(0,6);
  $("pause").hidden=false;
  $("lastSave").hidden=true;
  await navigator.locks.request("file-downloads",{ifAvailable:true},async lock=>{
    if(!lock)throw Error("Another archive or file batch is running.");
    let failed=0,editorFailures=0,saves=0;
    if(tree){
      session=await startSession(scope(),parent,session);destination();
    }
    const exists=r=>available(r,session,parent);
    const remember=(k,v)=>tree?writeState(k,v):localStorage.setItem(k,JSON.stringify(v));
    const save=async (blob,filename)=>{
      show("Saving "+(tree?filename:filename.split("/").at(-1))+" ("+(blob.size/1048576).toFixed(1)+" MiB).");
      const receipt=tree?(parent?await saveNative(parent,session.root,filename,blob):await saveBrowser(session.root,filename,blob)):await saveZip(blob,filename);
      saves++;
      $("lastSave").hidden=false;
      $("lastSave").textContent="Files saved this run · "+saves+" · "+receipt.relative;
      return receipt;
    };
    const originals=groupedOutput(include?"Originals":"Transcripts",stamp,save);
    const supplements=groupedOutput("Recovery",stamp,save);
    const todo=[];
    async function recovery({t,key,original,label}){
      if(pausing)return;
      const done=result=>{
        t.result=result;editorFailures=0;
        const current=result.snapshot===original.plan.snapshot;
        const complete=current&&result.requested===result.matched;
        t.status=complete&&!original.otherIssues?"Saved":"Review";
        t.note=(complete?"Original + recovery saved. ":"Original saved. Check recovery. ")+
           result.matched+"/"+result.requested+" missing uploads matched in the ZIP manifest. "+
           (current?"":"Earlier snapshot. ")+original.note;
      };
      try{
        original.autoAttempted=true;
        await remember(key,original);
        const result=await recover(client,org,t.id,original,x=>show(label+x),{cancel:()=>pausing,collect:grouped,save,...(tree?{root:session.root,present:exists}:{})});
        if(result.deferred){
          t.note="Original saved. Recovery files awaiting batch save.";
          await supplements.recovery(t,result,done);
        }else done(result);
      }catch(e){
        t.status=e.stop?"Pending":"Review";t.note="Original saved. "+e.message+" · "+original.note;
        if(e.stop)throw e;
        if(/Recovery skipped|send unconfirmed|no editor|Cannot access|Cannot find tab|could not insert/i.test(e.message)&&++editorFailures>=3)
          throw Object.assign(Error("Three recovery editors could not be used. Inspect the tabs or continue in read-only mode."),{stop:true});
      }
    }
    async function process(t,i){
      const label=(i+1)+" / "+batch.length+" · "+t.title+" · ";
      const allow=auto()&&!t.part;
      const key=tree?"chat:"+session.root+":"+t.id:await recordKey(org,t,include);
      let old=null;
      if($("resume").checked){
        if(tree){
          const stored=await readState(key);
          if(stored&&await exists(stored))old=stored;
        }else old=await prior(key);
      }
      if(mode==="retry"&&!(allow&&old?.plan?.wanted?.length))old=null;
      if(allow&&old?.plan?.wanted?.length&&!old.autoAttempted)old=null;
      function ready(original,existing){
        t.original=original.relative;
        if(tree){
          t.main=original.main;t.uploadZip=original.uploads;t.artifactZip=original.artifacts;
          t.title=original.title||t.title;t.created=original.created||t.created;
        }
        t.eligible=original.plan?.wanted?.length||0;
        t.messages=original.messages;
        t.note=(existing?"Prior download · ":"")+original.note;
        t.status=original.review?"Review":existing?"Existing":"Saved";
        if(allow&&t.eligible){
          t.status="Pending";t.note="Original saved. Recovery pending.";
          todo.push({t,key,original,label});
        }
      }
      if(old){ready(old,true);return;}
      show(label+"Reading chat…");
      const output=await build(client,org,t,include,x=>show(label+x));
      const m=output.manifest,how=plan(m);
      t.messages=m.messages;t.title=m.title||t.title;t.created=m.created;
      t.details=m.records.filter(r=>r.status==="review").map(r=>({name:r.name,kind:r.kind,issue:r.issue}));
      const issues=m.notes.some(n=>/^(Message |Unrecognized|Several)/.test(n));
      const note=summary(m);
      const commit=receipt=>{
        const original={...receipt,title:t.title,created:t.created,messages:m.messages,note,review:!!(m.review||!m.messages||issues),plan:how,
          otherIssues:m.review>how.wanted.length||issues};
        ready(original,false);
        if(tree)return remember(key,original);
        try{localStorage.setItem(key,JSON.stringify(original));}
        catch{t.note+=" · Resume record unavailable.";}
      };
      t.note=note;t.status="Pending";
      if(grouped){
        await originals.original(t,output,commit);
        if(!t.original&&t.status==="Pending")t.note="Awaiting batch save · "+note;
      }else if(tree){
        await commit(await saveTree(output,session,save,exists));
      }else commit(await save(output.blob,output.filename));
    }
    try{
      for(const [i,t] of batch.entries()){
        if(pausing)break;
        try{
          await process(t,i);
          if(!grouped&&todo.length&&!pausing)await recovery(todo.shift());
          failed=0;
        }catch(e){
          if(e.stop)throw e;
          t.note=e.message;t.status="Failed";failed++;
          if(failed>=3)throw Error("Three chats failed. Check your workspace and downloads.");
        }
        render();
      }
      if(grouped){
        // All original parts must be confirmed before the first recovery click.
        await originals.flush();render();
        for(const task of todo){
          if(pausing)break;
          await recovery(task);render();
        }
        await supplements.flush();render();
      }else if(tree&&!pausing&&(saves||(!session.indexSaved&&list.some(t=>t.original)))){
        if(mode!=="test"||list.length===1)await saveCatalog(save,stamp);
      }else if(!tree&&mode!=="test"&&batch.length>1&&saves&&!pausing){
        await save(new Blob([catalog(list)],{type:"text/html"}),"Claude-Archive/00-index-"+stamp+".html");
      }
    }catch(e){
      if(!e.saveStopped&&grouped){
        // Preserve work completed before a network or sign-in pause.
        await originals.flush();await supplements.flush();
      }
      for(const t of batch)if(t.status==="Pending"&&t.note.includes("awaiting batch save"))t.note="Original saved. Recovery pending.";
      else if(t.status==="Pending"&&t.note.includes("Awaiting batch save"))t.note="Not saved. Run pending chats to retry.";
      throw Error("Paused. "+e.message);
    }
    if(pausing)show("Paused. Resume by starting the pending chats.");
    else if(mode==="test")show(batch[0].status+" · "+batch[0].note+(tree?" · "+session.root:""),flagged(batch[0]));
    else {
      const n=batch.filter(flagged).length;
      show("Batch finished. "+saves+" new file"+(saves===1?"":"s")+". "+n+" chat"+(n===1?"":"s")+" flagged for review."+(tree?" Open "+session.root+"/"+(session.indexSaved||"index.html"):(saves?" Extract each ZIP and open index.html.":"")));
    }
  });
}
for(const id of ["test","run","retry"])$(id).onclick=()=>action(()=>run(id));
$("report").onclick=()=>{
  const data=list.map(({id,title,created,status,note,messages,selected,details,eligible,original,main,uploadZip,artifactZip,result})=>({backup:session?.root,id,title,created,status,note,messages,selected,details,eligible,original,main,uploadZip,artifactZip,result}));
  const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  link.download="Claude-archive-report.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
$("prompt").value=recovery;
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(recovery);$("copy").textContent="Copied";}catch{$("prompt").select();$("copy").textContent="Press Ctrl+C to copy";}};
if(globalThis.chrome?.runtime?.id&&globalThis.chrome.downloads){
  $("layout").value="tree";
  $("layout").onchange=()=>{
    session=null;
    $("layoutHint").textContent=isTree()?"Each chat gets its own folder with chat.json, index.html, uploads and artifacts.":
      $("layout").value==="group"?"Up to 100 chats or about 256 MiB per ZIP. Recovery files are saved separately.":
      "Each ZIP shows its chat title, date and short ID. Brave may ask for each save.";
    resetProgress();
  };
  $("source").value="online";source();$("startup").hidden=true;
}
