const esc=v=>String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
function link(file,label){
  if(!file||file.split("/").some(s=>!s||s==="."||s===".."||/[:\\]/.test(s)))return "";
  return '<a href="./'+file.split("/").map(encodeURIComponent).join("/")+'">'+label+'</a> ';
}
export function catalog(list){
  const rows=list.filter(t=>t.selected||t.original);
  const sorted=rows.sort((a,b)=>String(a.created||"").localeCompare(String(b.created||"")));
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'"><title>Claude archive index</title><style>body{font:15px/1.5 system-ui;color:#18313a;max-width:1200px;margin:44px auto;padding:0 18px}th,td{border-bottom:1px solid #dce4e6;text-align:left;padding:12px;vertical-align:top;overflow-wrap:anywhere}th{background:#eff6f4}table{width:100%;border-collapse:collapse}small{color:#50626b}a{color:#076758;margin-right:10px}</style><h1>Chat archive</h1><p>'+rows.length+' chats · '+rows.filter(t=>t.original).length+' original archives · '+rows.filter(t=>t.result).length+' recovery bundles · '+rows.filter(t=>["Review","Failed"].includes(t.status)).length+' flagged</p><p>Extract an original ZIP into its own folder and open index.html. Recovery bundles sit alongside the original. Direct download counts describe the original snapshot.</p><table><thead><tr><th>Created (UTC)</th><th>Conversation</th><th>Status</th><th>Local files and coverage</th></tr></thead><tbody>'+
    sorted.map(t=>'<tr><td>'+esc(t.created?.slice(0,10)||"Undated")+'</td><td>'+esc(t.title)+'<br><small>'+esc(t.id)+'</small></td><td>'+esc(t.status)+'</td><td>'+link(t.original,"Original ZIP")+link(t.result?.archive,"Recovery ZIP")+link(t.result?.report,"Recovery log")+'<br><small>'+esc(t.note)+'</small></td></tr>').join("")+'</tbody></table></html>';
}
