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
const flagged=t=>["Review","Failed"].includes(t.status);
function filtered(){
  const q=$("search").value.toLowerCase();
  return list.filter(t=>($("filter").value==="All chats"||$("filter").value===t.status)&&
    (t.title+" "+t.id).toLowerCase().includes(q));
}
function stats(){
  const live=full()&&$("source").value!=="export";
  $("auto").disabled=busy||!live;
  $("autoLabel").textContent=auto()?"Can send messages":"Read only";
  $("autoLabel").classList.toggle("enabled",auto());
  $("explain").textContent=live?
    "After the original ZIP is saved, this opens a Claude tab and sends one message in each affected chat. It changes chat history and uses your Claude quota. Leave the tab alone while recovery runs.":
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
  for(const id of ["source","org","input","connect","load","mode","resume","links","all","none","uploads"])$(id).disabled=busy;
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
    row.insertCell().textContent=t.note||"—";
  }
}
function replace(items){
  list=items.map(t=>({...t,result:null,original:null,eligible:0,selected:true,status:"Pending",messages:null,note:"",details:null}));
  page=0;$("search").value="";$("filter").selectedIndex=0;render();
}
function source(){
  const s=$("source").value;
  $("links").hidden=s!=="links";$("input").hidden=!["csv","export"].includes(s);
  $("input").accept=s==="csv"?".csv":".json";$("input").value="";
  $("hint").textContent=({links:"Use private chat links from the address bar.",online:"Connect to load all available chats. Clear the selection to choose a smaller test group.",
    export:"Extract conversations.json from your Claude export. Only the selected file is read locally.",csv:"Uses the chats and generated file paths in your original CSV."})[s];
  replace([]);
}
$("source").onchange=source;
$("links").oninput=$("input").onchange=()=>replace([]);
$("mode").onchange=()=>{const chosen=new Set(selected().map(t=>t.id));replace(list);list.forEach(t=>t.selected=chosen.has(t.id));render();};
$("resume").onchange=()=>{if(!$("resume").checked)for(const t of list)if(t.status==="Existing")t.status="Pending";render();};
function resetWorkspace(){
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
async function run(mode){
  const org=$("org").value,include=full();
  const batch=selected().filter(t=>mode==="retry"?flagged(t):t.status==="Pending");
  if(mode==="test")batch.splice(1);
  $("pause").hidden=false;
  await navigator.locks.request("file-downloads",{ifAvailable:true},async lock=>{
    if(!lock)throw Error("Another archive or file batch is running.");
    let failed=0,editorFailures=0;
    for(const [i,t] of batch.entries()){
      if(pausing)break;
      const label=(i+1)+" / "+batch.length+" · "+t.title+" · ";
      show(label+"Reading chat…");
      try {
        const key=await recordKey(org,t,include);
        const allowRecovery=auto()&&!t.part;
        let old=$("resume").checked?await prior(key):null;
        if(mode==="retry"&&!(allowRecovery&&old?.plan?.wanted?.length))old=null;
        if(allowRecovery&&old?.plan?.wanted?.length&&!old.autoAttempted)old=null;
        let original=old;
        if(old){
          t.details=null;t.status=old.review?"Review":"Existing";t.messages=old.messages;t.note="Prior ZIP · "+old.note;
        }else{
          const {blob,filename,manifest:m}=await build(client,org,t,include,x=>show(label+x));
          show(label+"Saving original ZIP. Check browser downloads for prompts.");
          const receipt=await saveZip(blob,filename);
          t.messages=m.messages;t.note=summary(m);t.title=m.title||t.title;t.created=m.created;
          t.details=m.records.filter(r=>r.status==="review").map(r=>({name:r.name,kind:r.kind,issue:r.issue}));
          const review=!!(m.review||!m.messages||m.notes.some(n=>n.startsWith("Message ")||n.startsWith("Unrecognized")||n.startsWith("Several")));
          t.status=review?"Review":"Saved";
          original={...receipt,messages:m.messages,note:t.note,review,plan:plan(m),
            otherIssues:m.review>plan(m).wanted.length||m.notes.some(n=>/^(Message |Unrecognized|Several)/.test(n))};
          try{localStorage.setItem(key,JSON.stringify(original));}
          catch{t.note+=" · Resume record unavailable.";}
        }
        failed=0;
        t.original=original.relative;
        t.eligible=original.plan?.wanted?.length||0;
        if(allowRecovery&&t.eligible&&!pausing){
          try {
            original.autoAttempted=true;
            localStorage.setItem(key,JSON.stringify(original));
            const result=await recover(client,org,t.id,original,x=>show(label+x),{cancel:()=>pausing});
            t.result=result;editorFailures=0;
            const current=result.snapshot===original.plan.snapshot;
            const complete=current&&result.requested===result.matched;
            t.status=complete&&!original.otherIssues?"Saved":"Review";
            t.note=(complete?"Original + recovery saved. ":"Original saved. Check recovery. ")+
              result.matched+"/"+result.requested+" missing uploads matched in the ZIP manifest. "+
              (current?"":"Earlier snapshot. ")+original.note;
          }catch(e){
            t.status="Review";t.note="Original saved. "+e.message+" · "+original.note;
            if(e.stop)throw e;
            if(/Recovery skipped|send unconfirmed|no editor|Cannot access|Cannot find tab|could not insert/i.test(e.message)&&++editorFailures>=3)
              throw Object.assign(Error("Three recovery editors could not be used. Inspect the tabs or continue in read-only mode."),{stop:true});
          }
        }else if(allowRecovery&&pausing&&t.eligible){
          t.status="Pending";
        }
      } catch(e) {
        if(!t.note?.startsWith("Original saved."))t.note=e.message;
        if(e.stop) {t.status="Pending";throw Error("Paused. "+e.message);}
        t.status="Failed";failed++;
        if(failed>=3)throw Error("Paused after three failed chats. Check the workspace and download settings.");
      }
      render();
    }
    if(mode!=="test"&&batch.length>0){
      try{
        const stamp=new Date().toISOString().slice(0,19).replaceAll(":","-");
        await saveZip(new Blob([catalog(list)],{type:"text/html"}),"Claude-Archive/00-index-"+stamp+".html");
      }catch(e){show("Chats processed. Index download failed. Use Export run report. "+e.message,true);return;}
    }
    if(pausing)show("Paused. Archive pending continues the remaining chats.");
    else if(mode==="test")show(batch[0].status+" · "+batch[0].note,flagged(batch[0]));
    else show("Batch finished. Check flagged chats and export the run report.");
  });
}
for(const id of ["test","run","retry"])$(id).onclick=()=>action(()=>run(id));
$("report").onclick=()=>{
  const data=list.map(({id,title,created,status,note,messages,selected,details,eligible,original,result})=>({id,title,created,status,note,messages,selected,details,eligible,original,result}));
  const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  link.download="Claude-archive-report.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
$("prompt").value=recovery;
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(recovery);$("copy").textContent="Copied";}catch{$("prompt").select();$("copy").textContent="Press Ctrl+C to copy";}};
if(globalThis.chrome?.runtime?.id&&globalThis.chrome.downloads){
  $("source").value="online";source();$("startup").hidden=true;
}
