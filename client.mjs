import {UUID} from "./queue.mjs";
export class Problem extends Error {
  constructor(message, stop=false, status=0) {
    super(message); this.stop = stop; this.status = status;
  }
}
export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const root = "https://claude.ai/api/organizations";
const valid = id => typeof id === "string" && UUID.test(id);
const mime = r => (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
const attachment = r => /attachment|filename\*?=/i.test(r.headers.get("content-disposition") || "");

export function deliveries(chat) {
  const byPath = new Map();
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node.file_deliveries)) {
      for (const d of node.file_deliveries) {
        const path = d?.path ?? d?.file_path;
        if (typeof path !== "string" || !valid(d?.file_uuid)) continue;
        if (!byPath.has(path)) byPath.set(path, new Set());
        byPath.get(path).add(d.file_uuid);
      }
    }
    for (const v of Object.values(node)) visit(v);
  }
  for (const msg of chat.chat_messages || []) {
    if (msg.sender === "assistant") visit(msg.content);
  }
  return byPath;
}

export class Client {
  constructor(show=()=>{}, sleep=wait) {
    this.show=show; this.sleep=sleep; this.cache=new Map(); this.next=0;
  }
  async get(url, json=false) {
    if (new URL(url).origin !== "https://claude.ai") throw new Problem("Unexpected request host.",true);
    for (let n=0; n<3; n++) {
      await this.sleep(Math.max(0,this.next-Date.now()));
      this.next=Date.now()+1200;
      let r;
      try {
        r=await fetch(url,{credentials:"include",cache:"no-store",redirect:"error",
          referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15*60*1000)});
      } catch {
        if (n===2) throw new Problem("Connection failed or redirected. Check Claude sign-in and network.",true);
        this.show("Connection interrupted. Retrying…");
        await this.sleep(3000*(n+1)); continue;
      }
      if (r.status===429 || r.status>=500) {
        await r.body?.cancel();
        if (n===2) throw new Problem("Claude returned HTTP "+r.status+". Wait before resuming.",true,r.status);
        const after=r.headers.get("retry-after");
        const seconds=Number(after) || (after ? (Date.parse(after)-Date.now())/1000 : 0);
        const delay=Math.ceil(Math.max(seconds || 0,(r.status===429?60:5)*(n+1)));
        if (delay>300) throw new Problem("Rate limit. Wait at least "+Math.ceil(delay/60)+" minutes before resuming.",true,429);
        this.show("HTTP "+r.status+" • Waiting "+delay+" seconds before retrying…");
        await this.sleep(delay*1000); continue;
      }
      if (r.status!==200) {
        await r.body?.cancel();
        const auth=[401,403].includes(r.status);
        throw new Problem("HTTP "+r.status+(auth ? " • Check Claude sign-in and workspace." : " • File or chat unavailable."),auth,r.status);
      }
      if (!json) return r;
      if (mime(r).includes("html")) throw new Problem("Claude returned a web page. Check your sign-in.",true);
      try {return await r.json();}
      catch {throw new Problem("Unexpected response from Claude. Check your sign-in.",true);}
    }
  }
  async workspaces() {
    const data=await this.get(root,true);
    const all=Array.isArray(data)?data:data?.organizations;
    const orgs=Array.isArray(all)?all.filter(o=>valid(o?.uuid)):[];
    if (!orgs.length) throw new Problem("No Claude workspace found. Sign in at claude.ai and try again.",true);
    return orgs;
  }
  async delivery(base,t) {
    const cacheKey=base+"/"+t.id;
    if (!this.cache.has(cacheKey)) {
      const data=await this.get(base+"/chat_conversations/"+t.id+"?tree=True&rendering_mode=messages&render_all_tools=true",true);
      if (!Array.isArray(data?.chat_messages)) throw new Problem("Chat metadata format not recognized.");
      this.cache.set(cacheKey,deliveries(data));
    }
    const ids=this.cache.get(cacheKey).get(t.path);
    if (!ids?.size) throw new Problem("No delivery ID for this exact path. Check the file card in the chat.");
    if (ids.size!==1) throw new Problem("Multiple deliveries share this path. Check the desired version manually.");
    t.source="Delivery ID";
    return this.get(base+"/files/"+[...ids][0]+"/contents");
  }
  async file(org,t) {
    if (!valid(org) || !valid(t.id)) throw new Problem("Invalid workspace or chat.",true);
    const base=root+"/"+org;
    if (!t.home) {
      t.source="Output path";
      try {
        return await this.get(base+"/conversations/"+t.id+"/wiggle/download-file?path="+encodeURIComponent(t.path));
      } catch(e) {
        if (![400,404,410,422].includes(e.status)) throw e;
      }
    }
    return this.delivery(base,t);
  }
}

export async function checkResponse(r,t) {
  const type=mime(r), ext=t.name.split(".").at(-1).toLowerCase();
  if (!r.body) throw new Problem("No file body.");
  if (type.includes("html") && !(attachment(r) && ["html","htm"].includes(ext))) {
    await r.body.cancel();
    throw new Problem("Unexpected HTML. Check sign-in or browser verification at Claude.",true);
  }
  if (type.includes("json") && !(attachment(r) && ["json","jsonl"].includes(ext))) {
    await r.body.cancel();
    throw new Problem("Unexpected JSON response. No file saved.");
  }
  const len=r.headers.get("content-length");
  return len!==null && !r.headers.get("content-encoding") ? Number(len) : null;
}

export function validatePrefix(name,chunk) {
  const ext=name.split(".").at(-1).toLowerCase();
  const sigs={pdf:[37,80,68,70,45],png:[137,80,78,71,13,10,26,10],jpg:[255,216],
    gz:[31,139],tgz:[31,139],wav:[82,73,70,70],glb:[103,108,84,70]};
  const expect=["zip","docx","xlsx","pptx","apk","epub","ods"].includes(ext)?[80,75]:sigs[ext];
  if (expect?.some((v,i)=>chunk[i]!==v)) throw new Problem("Content does not match the expected file type.");
  const start=new TextDecoder().decode(chunk.subarray(0,512)).trimStart();
  if ((!["html","htm"].includes(ext) && /^<(?:!doctype html|html[\s>])/i.test(start)) ||
      /^\{\s*"(?:type"\s*:\s*"error"|error"\s*:|success"\s*:\s*false)/i.test(start)) {
    throw new Problem("Received a web page or error message. Check sign-in.",true);
  }
}
