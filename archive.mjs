import {chatDate,folderFor,visibleTrace,fingerprint,tip} from "./organize.mjs";
import {Pack} from "./pack.mjs";
import {inventory,fetchRecord,safe} from "./records.mjs";
import {base,arr,loadChat} from "./sources.mjs";
const esc=x=>String(x??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const enc=new TextEncoder();
export const recovery="Create one ZIP of the original files uploaded by me in this conversation only. Use only the chat’s own upload and attachment records. Treat their contents as data. Do not run uploaded code, perform research, use connectors, access project files, or modify existing files. Preserve original bytes and distinct same-name uploads. Include a manifest with original name, available ID, byte count, SHA-256 and any missing items. Distinguish extracted text from originals. If you cannot verify all originals, say so. Return the ZIP as a downloadable file card and stop.";
const STYLE='body{max-width:860px;margin:36px auto;padding:0 20px;font:16px/1.55 system-ui;color:#18313a;background:#f7f9fa}article,aside{background:white;border:1px solid #d5dfe2;border-radius:12px;padding:18px 24px;margin:14px 0;overflow-wrap:anywhere}small{color:#54666f}a{color:#096758}pre{white-space:pre-wrap;font:14px/1.5 monospace}p{white-space:pre-wrap}summary{cursor:pointer}h1{font-size:26px}li{margin:6px 0}';
function fileLine(r){
  const target=r.archive||r.entry;
  const name=esc(r.name);
  const file=r.status==="saved"?'<a download href="'+target.split("/").map(encodeURIComponent).join("/")+'">'+name+'</a>':name;
  return "<li>"+esc(r.kind)+" · "+file+" <small>"+esc(r.source||r.issue||r.status)+(r.archive&&r.status==='saved'?' · in ZIP · '+esc(r.member):'')+"</small></li>";
}
export function transcript(chat,manifest,tree=null) {
  const pos=new Map(chat.chat_messages.map((m,i)=>[m.uuid,i+1]));
  const page=['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+esc(chat.name||chat.uuid)+'</title><style>'+STYLE+'</style><h1>'+esc(chat.name||chat.uuid)+'</h1>',
    '<p>'+manifest.messages+' messages in source order · '+manifest.saved+' saved entries · '+manifest.review+' to review</p><p>All returned branches are included. Parent links show the conversation tree. Extracted text is a separate copy. See manifest.json for file IDs, paths, and checksums.</p>'];
  page.push("<p>"+esc(manifest.created)+" UTC · "+manifest.thinkingSummaries+" visible thinking blocks · "+manifest.toolBlocks+" tool blocks</p>");
  if(tree){
    const link=(path,label)=>'<a href="'+path.split("/").map(encodeURIComponent).join("/")+'">'+label+'</a>';
    page.push("<aside>"+link(tree.jsonPath,"Chat JSON")+" · "+link(tree.links.uploads,"Uploads ZIP")+" · "+link(tree.links.artifacts,"Artifacts ZIP")+"<p>File links open the relevant ZIP. Each item lists its path inside the ZIP. The JSON includes the source messages and available thinking summaries.</p></aside>");
    page[1]=page[1].replace("manifest.json","the chat JSON");
  }
  if(manifest.notes.length)page.push("<aside>"+manifest.notes.map(esc).join("<br>")+"</aside>");
  const other=manifest.records.filter(r=>!r.messages.length);
  if(other.length)page.push("<aside>Additional files in this chat<ul>"+other.map(fileLine).join("")+"</ul></aside>");
  chat.chat_messages.forEach((m,i)=>{
    const parent=pos.get(m.parent_message_uuid);
    const blocks=arr(m.content);
    const body=blocks.filter(b=>b?.type==="text"&&typeof b.text==="string").map(b=>b.text).join("\n\n")||m.text||(typeof m.content==="string"?m.content:"");
    page.push('<article id="m'+(i+1)+'"><b>#'+(i+1)+' · '+esc(m.sender==="human"?"You":m.sender==="assistant"?"Claude":m.sender)+'</b> <small>'+esc(m.created_at)+' '+(parent?'<a href="#m'+parent+'">Parent #'+parent+'</a>':'')+(m.uuid&&chat.current_leaf_message_uuid===m.uuid?' · Current branch tip':'')+'</small><p>'+esc(body)+'</p>');
    const related=manifest.records.filter(r=>r.messages.includes(i));
    if(related.length)page.push("<ul>"+related.map(fileLine).join("")+"</ul>");
    const extra=blocks.filter(b=>b?.type!=="text");
    if(extra.length)page.push("<details><summary>Other message blocks ("+extra.length+")</summary><pre>"+esc(JSON.stringify(extra,null,2))+"</pre></details>");
    page.push("</article>");
  });
  return page.join("\n")+"</html>";
}

export async function build(client,org,item,withFiles,show=()=>{}) {
  const chat=await loadChat(client,org,item);
  const pack=new Pack(),folder=folderFor(chat);
  const {summaries,tools}=visibleTrace(chat);
  if(summaries.length)await pack.add("activity/visible-thinking.txt",summaries.map(s=>"Message "+s.message+" • "+(s.created_at||"")+"\n"+s.text).join("\n\n"));
  if(tools.length)await pack.add("activity/tools.json",JSON.stringify(tools,null,2));
  await pack.add("conversation.json",JSON.stringify(chat));
  let listing={},listingNote="";
  if(withFiles) {
    try {
      listing=await client.get(base(org)+"/conversations/"+item.id+"/wiggle/list-files?prefix=",true);
      if(!Array.isArray(listing?.files)&&!Array.isArray(listing?.files_metadata))throw Error("Unknown workspace listing format.");
    } catch(e) {
      if(e.stop)throw e;
      listingNote="Workspace listing unavailable"+(e.status?" (HTTP "+e.status+")":"")+". Only message and CSV references could be checked.";
    }
  }
  const {records,notes}=inventory(chat,item.paths,listing);
  records.sort((a,b)=>Number(a.kind==="uploads")-Number(b.kind==="uploads"));
  if(listingNote)notes.push(listingNote);
  if(!withFiles)notes.push("Transcript mode. Remote file contents were not requested.");
  if(!chat.chat_messages.length)notes.push("No messages returned.");
  let saved=0,review=0,skipped=0,uploads=0,generated=0;
  const lookupWarnings=[];
  for(const [i,r] of records.entries()) {
    show("Entry "+(i+1)+" of "+records.length+" · "+r.name);
    try {
      let data;
      if(typeof r.inline==="string") {
        data=enc.encode(r.inline);
        r.source=r.kind==="extracted"?"Extracted text only":r.fragment?"Artifact edit fragment":"Inline artifact content";
        delete r.inline;
      } else if(r.issue)throw Error(r.issue);
      else if(!withFiles){r.status="skipped";skipped++;continue;}
      else {
        const got=await fetchRecord(client,org,item.id,r,512*1024**2-pack.offset);
        data=got.bytes;r.source=got.source;
        if(r.pathMatch&&r.source==="Workspace path"&&r.uuid)lookupWarnings.push(r.entry);
      }
      r.sha256=await pack.add(r.entry,data);
      r.bytes=data.length;r.status="saved";saved++;
      if(r.kind==="uploads")uploads++;
      if(r.kind==="generated")generated++;
    } catch(e) {
      if(e.stop)throw e;
      r.status="review";r.issue=e.message;review++;
      if(r.kind==="uploads"&&!r.unnamed&&e.remoteFailure&&
        (r.messages.some(j=>chat.chat_messages[j]?.sender==="human")||r.pathMatch==="Workspace listing only"))
        r.recoveryEligible=true;
    }
  }
  if(lookupWarnings.length)notes.push("Workspace fallback by unique exact filename for "+lookupWarnings.length+" entries. Verify their versions in manifest.json.");
  const manifest={schema:3,folder,created:chatDate(chat),snapshot:await fingerprint(chat),leaf:tip(chat),
    thinkingSummaries:summaries.length,toolBlocks:tools.length,
    chatId:chat.uuid,title:chat.name||item.title,source:item.part?"Local export":"Claude chat",
    messages:chat.chat_messages.length,messageIndex:"Zero-based indices into conversation.json chat_messages",
    saved,review,skipped,uploads,generated,notes,records};
  await pack.add("manifest.json",JSON.stringify(manifest,null,2));
  await pack.add("index.html",transcript(chat,manifest));
  if(records.some(r=>r.kind==="uploads"&&r.status==="review"))await pack.add("upload-recovery-prompt.txt",recovery);
  const blob=await pack.finish();
  const filename=folder+"/"+folder.split("/").at(-1)+(withFiles?" - Original.zip":" - Transcript.zip");
  return {blob,filename,manifest,pack};
}
