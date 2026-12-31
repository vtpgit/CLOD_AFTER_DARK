import {safe} from "./records.mjs";
import {arr,valid} from "./sources.mjs";
import {sha} from "./pack.mjs";
export function chatDate(chat){
  for (const x of [chat.created_at,...chat.chat_messages.map(m=>m.created_at)]) {
    if(typeof x==="string"&&/^\d{4}-\d{2}-\d{2}/.test(x)&&Number.isFinite(Date.parse(x)))return new Date(x).toISOString().slice(0,10);
  }
  return "undated";
}
export function folderFor(chat){
  const day=chatDate(chat);
  const t=safe(chat.name||"Untitled",42);
  return "Claude-Archive/"+(day==="undated"?day:day.slice(0,7))+"/"+day+" "+t+" ["+chat.uuid.slice(0,12)+"]";
}
export function visibleTrace(chat){
  const summaries=[],tools=[];
  for(const [i,m] of chat.chat_messages.entries()) {
    for(const b of arr(m.content)){
      const ref={message:i+1,uuid:m.uuid,created_at:m.created_at};
      if(b?.type==="tool_use"||b?.type==="tool_result")tools.push({...ref,block:b});
      if(["thinking","thinking_summary","reasoning_summary"].includes(b?.type)){
        const texts=[...arr(b.summaries),b.summary,b.type==="thinking"?(b.hidden||b.thinking_hidden?null:b.thinking||b.text):b.text]
          .map(v=>typeof v==="string"?v:v?.summary||v?.text).filter(x=>typeof x==="string"&&x.trim());
        if(texts.length)summaries.push({...ref,text:[...new Set(texts)].join("\n\n")});
      }
    }
  }
  return {summaries,tools};
}
export async function fingerprint(chat){
  // Compare conversation contents, not short-lived asset URLs or last-viewed state.
  const vals=chat.chat_messages.map(m=>[m.uuid,m.parent_message_uuid,m.sender,m.updated_at,m.text,m.content,
    arr(m.files).map(f=>[f?.file_uuid||f?.uuid,f?.file_name,f?.size_bytes]),m.attachments]);
  return sha(new TextEncoder().encode(JSON.stringify([chat.uuid,chat.current_leaf_message_uuid,vals])));
}
export function tip(chat){
  const msgs=chat.chat_messages;
  const leaf=chat.current_leaf_message_uuid||msgs.at(-1)?.uuid;
  if(!valid(leaf)||msgs.find(m=>m.uuid===leaf)?.sender!=="assistant"||
    msgs.some(m=>!valid(m.uuid)||m.truncated||m.is_streaming)||new Set(msgs.map(m=>m.uuid)).size!==msgs.length||
    msgs.some(m=>m.parent_message_uuid===leaf))return "";
  return leaf;
}
