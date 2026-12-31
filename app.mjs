import {readList,sample,report} from "./queue.mjs";
import {Client} from "./client.mjs";
import {saveOne} from "./save.mjs";

const el=id=>document.getElementById(id);
let all=[], tasks=[], root=null, busy=false, stopping=false, page=0;
const pageSize=40;
const show=(text,warn=false)=>{
  el("message").textContent=text;
  el("message").classList.toggle("warn",warn);
};
const fmt=n=>n.toLocaleString("en-US");
const bytes=n=>n<1024 ? n+" B" : n<1048576 ? (n/1024).toFixed(1)+" KB" : (n/1048576).toFixed(1)+" MB";

function display() {
  const search=el("search").value.toLowerCase(), filter=el("filter").value;
  const rows=tasks.filter(t=>(filter==="All statuses"||filter===t.status) &&
    (!search || (t.title+" "+t.path).toLowerCase().includes(search)));
  page=Math.min(page,Math.max(0,Math.ceil(rows.length/pageSize)-1));
  const start=page*pageSize,end=Math.min(start+pageSize,rows.length);
  el("prev").disabled=!page;el("next").disabled=end>=rows.length;
  el("range").textContent=rows.length?fmt(start+1)+"–"+fmt(end)+" of "+fmt(rows.length):"No matching files";
  const body=el("items");body.replaceChildren();
  for (const t of rows.slice(start,end)) {
    const row=body.insertRow(), name=row.insertCell();
    name.textContent=t.file;name.title=t.path+" → "+t.dest;
    const link=document.createElement("a");link.href=t.link;link.target="_blank";
    link.rel="noreferrer";link.textContent=t.title;row.insertCell().append(link);
    const status=document.createElement("span");status.className=t.status;
    status.textContent=t.status;row.insertCell().append(status);
    row.insertCell().textContent=t.note || (t.bytes ? bytes(t.bytes) : t.home?"Delivery ID lookup":"Output path");
  }
}

function refresh() {
  const n=tasks.length;
  const count=status=>tasks.filter(t=>t.status===status).length;
  const saved=count("Saved"),existing=count("Existing"),review=count("Review"),pending=count("Pending");
  el("done").textContent=fmt(saved);el("existing").textContent=fmt(existing);
  el("review").textContent=fmt(review);el("pending").textContent=fmt(pending);
  el("ok").style.width=100*(saved+existing)/(n||1)+"%";
  el("bad").style.width=100*review/(n||1)+"%";
  el("count").textContent=n?fmt(n)+" files across "+fmt(new Set(tasks.map(t=>t.id)).size)+" chats":"No files loaded";
  el("summary").textContent=n?fmt(tasks.filter(t=>t.home).length)+" delivery lookups · "+fmt(tasks.filter(t=>!t.home).length)+" output paths · One folder per chat":"One folder per chat. Existing files are left in place.";
  el("size").textContent=n?bytes(tasks.reduce((sum,t)=>sum+t.bytes,0))+" on disk":"";
  for (const id of ["connect","org","dest","choose"]) el(id).disabled=busy;
  el("scope").disabled=busy||!all.length;
  el("export").disabled=!n;
  const ready=!!(root && el("org").value && n && !busy);
  const tests=sample(tasks.filter(t=>t.status==="Pending"));
  el("test").textContent=tests.length===1?"Test one file":"Test two files";
  el("test").disabled=!ready||!pending;
  el("run").disabled=!ready||!pending;
  el("retry").disabled=!ready||!review;
  el("pause").hidden=!busy;el("pause").disabled=stopping;
  display();
}
function reset() {
  for (const t of all) Object.assign(t,{status:"Pending",note:"",bytes:0,source:""});
  client.cache.clear();
  page=0;refresh();
}
function scope() {
  tasks=el("scope").value==="all"?all:all.filter(t=>t.latest);
  page=0;refresh();
}
const client=new Client(show);
el("choose").onclick=()=>el("csv").click();
el("csv").onchange=async e=>{
  const file=e.target.files[0];
  if (!file) return;
  try {
    all=readList(await file.text());
    el("scope").value="all";el("filter").selectedIndex=0;el("search").value="";
    el("list").textContent=file.name;
    scope();reset();
    show("List ready. Test a sample before starting the full queue.");
  } catch(err) {all=[];scope();el("list").textContent="Choose a valid CSV.";show(err.message,true);}
  finally {e.target.value="";}
};
el("scope").onchange=scope;
el("org").onchange=()=>{reset();show("Workspace changed. Test a sample before downloading.");};
el("connect").onclick=async()=>{
  busy=true;refresh();el("pause").hidden=true;
  const select=el("org"), previous=select.value;
  select.replaceChildren();select.hidden=true;
  el("account").textContent="Checking Claude sign-in…";
  try {
    const orgs=await client.workspaces();
    if (orgs.length>1) select.add(new Option("Choose workspace…",""));
    for (const org of orgs) select.add(new Option((org.name||"Workspace")+" · "+org.uuid.slice(0,8),org.uuid));
    if (orgs.some(o=>o.uuid===previous)) select.value=previous;
    select.hidden=false;
    el("account").textContent=orgs.length>1?"Select the workspace that owns the chats.":"Connected";
    show("Choose a destination and test a sample.");
  } catch(e) {el("account").textContent="Connection failed."; show(e.message,true);}
  finally {busy=false;reset();}
};
el("dest").onclick=async()=>{
  try {
    const dir=await window.showDirectoryPicker({mode:"readwrite",id:"claude-files"});
    root=dir;el("folder").textContent=dir.name;reset();
    show("Folder selected. Previously saved files are checked when you run the queue.");
  } catch(e) {if (e.name!=="AbortError") show("Could not open folder. Use desktop Chrome or Edge and choose a writable subfolder. "+e.message,true);}
};
el("pause").onclick=()=>{stopping=true;el("pause").disabled=true;show("Pausing after the current file…");};
async function run(mode) {
  if (busy) return;
  const org=el("org").value;
  const queue=tasks.filter(t=>t.status===(mode==="retry"?"Review":"Pending"));
  const batch=mode==="test"?sample(queue):queue;
  busy=true;stopping=false;refresh();
  if (mode==="retry") client.cache.clear();
  try {
    await navigator.locks.request("file-downloads",{ifAvailable:true},async lock=>{
      if (!lock) throw Error("A batch is already running in another downloader tab.");
      let failed=0;
      for (const [i,t] of batch.entries()) {
        if (stopping) break;
        const label=fmt(i+1)+" / "+fmt(batch.length)+"  ·  "+t.file;
        show(label);
        let last=0;
        await saveOne(root,org,t,client,n=>{
          if (!stopping && Date.now()-last>400) {last=Date.now();show(label+"  ·  "+bytes(n));}
        });
        refresh();
        failed=t.status==="Review"?failed+1:0;
        if (i===4 && failed===5 && batch.length>5) throw Error("First five files need review. Check the selected workspace and file details before resuming.");
      }
      if(stopping) show("Paused. Choose Download pending to continue.");
      else if(mode==="test") {
        const ok=batch.filter(t=>["Saved","Existing"].includes(t.status)).length;
        show(ok+" of "+batch.length+" samples on disk. "+batch.map(t=>t.file+" — "+t.status+(t.note?" ("+t.note+")":"")).join(" • "),ok!==batch.length);
      } else show("Batch finished. Export the report for a record of all selected files. Review items can be retried separately.");
    });
  } catch(e) {show("Paused. "+e.message,true);}
  finally {busy=false;stopping=false;refresh();}
}
for (const id of ["test","run","retry"]) el(id).onclick=()=>run(id);
el("export").onclick=()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([report(tasks)],{type:"text/csv;charset=utf-8"}));
  a.download="Claude-download-report.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
el("filter").onchange=el("search").oninput=()=>{page=0;display();};
el("prev").onclick=()=>{page--;display();};
el("next").onclick=()=>{page++;display();};
refresh();

if(globalThis.chrome?.runtime?.id) el("install").hidden=true;
