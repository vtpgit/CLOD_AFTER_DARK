// This self-contained function runs in the isolated world of a newly-created Claude tab.
export async function editorAction(action,id,leaf,prompt){
  const route=()=>location.origin==="https://claude.ai"&&location.pathname.replace(/\/$/,"")==="/chat/"+id;
  if(!route())return "wrong chat";
  const editors=document.querySelectorAll('[data-testid="chat-input"][contenteditable="true"],.ProseMirror[contenteditable="true"]');
  const input=editors[0],form=input?.closest("form");
  const buttons=form?.querySelectorAll('button[data-testid="chat-input-send"],button[aria-label="Send message"]');
  const button=buttons?.[0];
  const busy=()=>document.querySelector('[data-is-streaming="true"],button[aria-label="Stop response"],[data-testid="stop-button"]');
  const dirty=()=>Array.from(form.querySelectorAll('input[type="file"]')).some(x=>x.files?.length)||
    form.querySelector('[data-testid*="attachment"],[data-testid="file-thumbnail"],[aria-label^="Remove file"],[aria-label^="Remove attachment"],[data-file-row-card],[data-file-uuid],[contenteditable="false"] img');
  const text=()=>input.textContent.replace(/[\u200B\uFEFF]/g,"").trim();
  if(!input||!form||!button||!input.getClientRects().length)return "loading";
  if(editors.length!==1||buttons.length!==1||document.querySelector('[role="dialog"][aria-modal="true"]'))return "ambiguous editor or dialog";
  if(busy())return "active reply";
  if(text()||dirty()||input.querySelector('img,video,[contenteditable="false"]')||input.dataset.docEmpty==="false")return "draft or attachment";
  if(action==="canClose")return "empty";
  const sameLeaf=()=>{
    const nodes=document.querySelectorAll('[data-testid="assistant-message"][data-turn-key]');
    const last=nodes[nodes.length-1],key=last?.dataset.turnKey;
    const row=last?.closest("[data-transcript-row]");
    if(row?.dataset.of)return row.dataset.of===leaf;
    return !!key&&(key===leaf||key.startsWith(leaf+"-"));
  };
  if(!sameLeaf())return "branch mismatch";
  if(!button.disabled&&!button.closest("[inert]"))return "unexpected enabled send button";
  if(action==="probe")return "ready";
  if(action!=="send"||!prompt)return "invalid operation";
  input.focus();
  if(!route()||!sameLeaf()||text()||dirty()||busy()||document.activeElement!==input)return "editor changed";
  if(!document.execCommand("insertText",false,prompt))return "could not insert";
  for(let i=0;i<20;i++){
    await new Promise(r=>setTimeout(r,150));
    if(!route()||!sameLeaf()||text()!==prompt||dirty()||busy()||!input.isConnected||!button.isConnected||
       document.querySelector('[role="dialog"][aria-modal="true"]'))return "draft changed";
    if(!button.disabled&&!button.closest("[inert]")&&button.getAttribute("aria-disabled")!=="true"){
      button.click();return "clicked";
    }
  }
  return "send did not become available";
}
export async function openEditor(id,leaf){
  const tab=await chrome.tabs.create({url:"https://claude.ai/chat/"+id,active:true});
  const call=async(action,prompt="")=>{
    const [v]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:editorAction,args:[action,id,leaf,prompt]});
    return v?.result||"no editor";
  };
  let last="not loaded";
  for(let i=0;i<45;i++){
    await new Promise(r=>setTimeout(r,1000));
    const info=await chrome.tabs.get(tab.id);
    if(info.status!=="complete")continue;
    last=await call("probe");
    if(last==="ready")return {send:prompt=>call("send",prompt),close:async()=>{
      try{if(await call("canClose")==="empty")await chrome.tabs.remove(tab.id);}catch{}
    }};
    if(!["loading","branch mismatch"].includes(last))break;
  }
  throw Error("Recovery skipped • "+last+". Check the Claude tab.");
}
