export const UUID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const PREFIX = "https://claude.ai/chat/";
const OUTPUT = "/mnt/user-data/outputs/";
const HOME = "/home/claude/";

function parse(text) {
  const rows = [];
  let field = "", row = [], quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (c === '"') {
      if (quoted && text[i+1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(field);
      field = "";
      if (c !== ',') {
        if (row.some(v => v.trim())) rows.push(row);
        row = [];
        if (c === '\r' && text[i+1] === '\n') i++;
      }
    } else field += c;
  }
  if (quoted) throw Error("Unclosed quotation mark in the CSV.");
  return rows;
}

function safe(s, max) {
  const clean = s.normalize("NFC").replace(/[\x00-\x1f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g,"_").trim()
    .slice(0,max).replace(/[. ]+$/g,"");
  if (!clean) throw Error("Empty local filename.");
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? "_" + clean : clean;
}

export function readList(text) {
  const [header=[], ...lines] = parse(text);
  const need = ["Chat","File name","Chat link","Path in the chat","Newest in its version series"];
  if (need.some(k => !header.includes(k))) throw Error("Select the original UTF-8 CSV with the chat link, file path and version columns.");
  if (!lines.length) throw Error("No files in this CSV.");
  const tasks = [], keys = new Set(), targets = new Set(), folders = new Map();
  for (const [index,line] of lines.entries()) {
    const get = k => line[header.indexOf(k)] ?? "";
    const link = get("Chat link").trim(), id = link.slice(PREFIX.length), path = get("Path in the chat");
    const name = get("File name"), title = get("Chat").trim() || "Untitled", latest = get(need[4]).trim();
    const home = path.startsWith(HOME);
    if (line.length !== header.length || !link.startsWith(PREFIX) || !UUID.test(id) ||
        (!home && !path.startsWith(OUTPUT)) || /[\\\x00-\x1f]/.test(path) ||
        path.slice(1).split("/").some(s => !s || s === "." || s === "..") ||
        path.split("/").at(-1) !== name || !/^(yes|no)$/i.test(latest)) {
      throw Error("Check the link, file path, name and version flag at CSV row " + (index+2) + ".");
    }
    const key = id + "|" + path;
    if (keys.has(key)) continue;
    keys.add(key);
    if (!folders.has(id)) folders.set(id, safe(title,48) + " [" + id.slice(0,8) + "]");
    const folder = folders.get(id);
    const original = safe(name,150);
    const dot = original.lastIndexOf(".") > 0 ? original.lastIndexOf(".") : original.length;
    let file = original, suffix = 1;
    while (targets.has((folder+"/"+file).toLowerCase())) {
      file = original.slice(0,dot) + " (" + (++suffix) + ")" + original.slice(dot);
    }
    const dest = folder + "/" + file;
    targets.add(dest.toLowerCase());
    tasks.push({title,link,id,path,name,key,home,folder,file,dest,latest:/^yes$/i.test(latest),
      status:"Pending",note:"",bytes:0,source:""});
  }
  return tasks;
}

export function sample(tasks) {
  return [false,true].map(home => {
    const part = tasks.filter(t => t.home === home);
    return part.find(t => /\.(md|txt|csv|py|kt|sql)$/i.test(t.name)) || part[0];
  }).filter(Boolean);
}

export function report(tasks) {
  const field = v => {
    const s = String(v);
    return '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"','""') + '"';
  };
  const rows = [["Status","Details","Bytes","Source","Saved as","File name","Chat","Chat link","Path in the chat"],
    ...tasks.map(t => [t.status,t.note,t.bytes || "",t.source,t.dest,t.name,t.title,t.link,t.path])];
  return "\uFEFF"+rows.map(row => row.map(field).join(",")).join("\r\n");
}
