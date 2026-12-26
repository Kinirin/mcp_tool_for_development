const base="https://api.github.com/repos/Kinirin/PTSIP";
const sha=/^[a-f0-9]{40}$/;
const plan="developer/planning/0.3.8/build-release-platform-reconstruction.yaml";
const prefix="src/ptsip/schemas/plan/";
export function checkInput(x) {
 if (!x || !sha.test(x.commit) || x.path!==plan || !Array.isArray(x.schemas) || !x.schemas.length || x.schemas.length>12 || new Set(x.schemas).size!==x.schemas.length || !x.schemas.every(p=>typeof p==="string" && p.startsWith(prefix) && /^[A-Za-z0-9_./-]+\.json$/.test(p) && p.split("/").every(s=>s && s!=="." && s!=="..")) || !x.schemas.includes(x.rootSchema)) throw Error("Unsupported validation scope");
 return x;
}
async function get(path, fetcher) {
 const r=await fetcher(base+path,{headers:{"User-Agent":"irin-remote-validate","Accept":"application/vnd.github+json"},redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!r.ok) throw Error("GitHub HTTP "+r.status);
 const reader=r.body.getReader(); const decoder=new TextDecoder("utf-8",{fatal:true}); let raw="",size=0; try { for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4000000)throw Error("Response too large");raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode(); } finally {await reader.cancel();}
 return JSON.parse(raw);
}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
export async function acquire(input,fetcher=fetch) {
 const x=checkInput(input);
 const c=await get("/git/commits/"+x.commit,fetcher);
 if(c.sha!==x.commit || !sha.test(c.tree?.sha)) throw Error("Commit mismatch");
 const t=await get("/git/trees/"+c.tree.sha+"?recursive=1",fetcher);
 if(t.sha!==c.tree.sha || t.truncated!==false || !Array.isArray(t.tree)) throw Error("Incomplete tree");
 const files=[];let total=0;
 for(const path of [x.path,...x.schemas]){
  const e=t.tree.find(v=>v.path===path);
  if(!e || e.type!=="blob" || !["100644","100755"].includes(e.mode) || !sha.test(e.sha) || !Number.isInteger(e.size) || e.size>262144) throw Error("Unsupported file");
  total+=e.size;if(total>393216)throw Error("Snapshot budget exceeded");
  const b=await get("/git/blobs/"+e.sha,fetcher);
  if(b.sha!==e.sha || b.encoding!=="base64" || b.size!==e.size) throw Error("Blob metadata mismatch");
  const bytes=Uint8Array.from(atob(b.content.replace(/\s/g,"")),v=>v.charCodeAt(0));
  if(bytes.length!==e.size) throw Error("Size mismatch");
  const h=new TextEncoder().encode("blob "+bytes.length+"\0");const full=new Uint8Array(h.length+bytes.length);full.set(h);full.set(bytes,h.length);
  if(hex(await crypto.subtle.digest("SHA-1",full))!==e.sha) throw Error("Blob hash mismatch");
  const content=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
  if(content.startsWith("version https://git-lfs.github.com/spec/v1")) throw Error("LFS unsupported");
  files.push({path,blob:e.sha,size:bytes.length,sha256:hex(await crypto.subtle.digest("SHA-256",bytes)),content});
 }
 const snapshot={commit:x.commit,tree:c.tree.sha,files};if(new TextEncoder().encode(JSON.stringify(snapshot)).length>786432)throw Error("Serialized snapshot budget exceeded");return snapshot;
}
