import {UUID,readList} from "./queue.mjs";
export const valid=v=>typeof v==="string"&&UUID.test(v);
export const arr=v=>Array.isArray(v)?v:[];
export const base=org=>{
  if(!valid(org)) throw Error("Choose the correct Claude workspace.");
  return "https://claude.ai/api/organizations/"+org;
};
export function chatId(s) {
  if(valid(s.trim()))return s.trim();
  let u;try{u=new URL(s.trim())}catch{}
  const id=u?.pathname.split("/")[2];
  if (u?.origin!=="https://claude.ai" || !valid(id) || !["/chat/"+id,"/chat/"+id+"/"].includes(u.pathname))
    throw Error("Use a private https://claude.ai/chat/… link or a chat UUID.");
  return id;
}
export function fromCSV(text) {
  const out=new Map();
  for(const t of readList(text)) {
    if(!out.has(t.id))out.set(t.id,{id:t.id,title:t.title,paths:[]});
    out.get(t.id).paths.push(t.path);
  }
  return [...out.values()];
}
export async function listOnline(client,org,show) {
  const out=new Map();
  let offset=0;
  while(true) {
    const url=base(org)+"/chat_conversations_v2?limit=30&offset="+offset;
    const page=await client.get(url,true);
    const rows=Array.isArray(page)?page:page?.data;
    if(!Array.isArray(rows))throw Error("Unknown chat list format. Use an export or paste chat links.");
    const old=out.size;
    for(const c of rows) {
      if(!valid(c?.uuid))throw Error("Chat list contains an unrecognized ID. Try an export.");
      out.set(c.uuid,{id:c.uuid,title:c.name||c.uuid,created:c.created_at||"",updated:c.updated_at||""});
    }
    show("Found "+out.size+" chats…");
    if(page?.has_more===false || (page?.has_more!==true && rows.length<30))break;
    if(old===out.size)throw Error("Chat list pagination stalled. Use an export.");
    offset+=rows.length;
  }
  return [...out.values()];
}

// Scan bytes, so that UTF-8, nested JSON, escaped quotes and arbitrarily split chunks
// do not invalidate file offsets. Only one conversation is parsed at a time.
export async function indexExport(file,show=()=>{}) {
  const items=[],seen=new Set();
  let pos=0,start=0,depth=0,quoted=false,escape=false,state="open";
  const bad=()=>{throw Error("Expected an extracted conversations.json array at byte "+pos+".")};
  for await(const bytes of file.stream()) {
    for(const b of bytes) {
      const i=pos++;
      if(!depth) {
        if(i<3 && [239,187,191][i]===b)continue;
        if(b===32||b===10||b===13||b===9)continue;
        if(state==="open"&&b===91){state="first";continue;}
        if((state==="first"||state==="comma")&&b===93){state="end";continue;}
        if(state==="comma"&&b===44){state="next";continue;}
        if((state==="first"||state==="next")&&b===123){start=i;depth=1;continue;}
        bad();
      }
      if(quoted) {
        if(escape)escape=false;
        else if(b===92)escape=true;
        else if(b===34)quoted=false;
        continue;
      }
      if(b===34)quoted=true;
      else if(b===123)depth++;
      else if(b===125&&!--depth) {
        const part=file.slice(start,pos);
        const chat=JSON.parse(await part.text());
        if(!valid(chat?.uuid)||!Array.isArray(chat.chat_messages)||seen.has(chat.uuid))bad();
        seen.add(chat.uuid);
        items.push({id:chat.uuid,title:chat.name||chat.uuid,part,updated:chat.updated_at||"",
          uploads:chat.chat_messages.some(m=>m.sender==="human"&&(m.files?.length||m.attachments?.length))});
        state="comma";
      }
    }
    show("Indexing export · "+items.length+" chats · "+Math.floor(pos*100/file.size)+"%");
  }
  if(state!=="end"||depth)bad();
  return items;
}
export async function loadChat(client,org,item) {
  if(!valid(item.id))throw Error("Invalid chat ID.");
  const chat=item.part ? JSON.parse(await item.part.text()) :
    await client.get(base(org)+"/chat_conversations/"+item.id+"?tree=True&rendering_mode=messages&render_all_tools=true&include_inline_comparison=true&renders_source_card=true&consistency=strong&return_dangling_human_message=true",true);
  if(chat?.uuid!==item.id||!Array.isArray(chat.chat_messages))throw Error("Chat ID or message format mismatch.");
  return chat;
}
