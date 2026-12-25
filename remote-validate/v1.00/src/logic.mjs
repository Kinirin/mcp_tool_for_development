import { parseDocument } from "yaml";
import Ajv2020 from "ajv/dist/2020.js";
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
 const raw=await r.text(); if(raw.length>4000000) throw Error("Response too large");
 return JSON.parse(raw);
}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
export async function acquire(input,fetcher=fetch) {
 const x=checkInput(input);
 const c=await get("/git/commits/"+x.commit,fetcher);
 if(c.sha!==x.commit || !sha.test(c.tree?.sha)) throw Error("Commit mismatch");
 const t=await get("/git/trees/"+c.tree.sha+"?recursive=1",fetcher);
 if(t.sha!==c.tree.sha || t.truncated!==false || !Array.isArray(t.tree)) throw Error("Incomplete tree");
 const files=[];
 for(const path of [x.path,...x.schemas]){
  const e=t.tree.find(v=>v.path===path);
  if(!e || e.type!=="blob" || !["100644","100755"].includes(e.mode) || !sha.test(e.sha) || !Number.isInteger(e.size) || e.size>65536) throw Error("Unsupported file");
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
 return {commit:x.commit,tree:c.tree.sha,files};
}
export function validate(input,snapshot){
 const x=checkInput(input);
 const manifest={commit:snapshot.commit,tree:snapshot.tree,files:snapshot.files.map(({content,...f})=>f)};
 const doc=parseDocument(snapshot.files.find(f=>f.path===x.path).content,{uniqueKeys:true,strict:true});
 if(doc.errors.length) return {status:"FAIL",stage:"yaml",manifest};
 const ajv=new Ajv2020({strict:true,allErrors:true,validateFormats:false});
 const schemas=snapshot.files.filter(f=>f.path!==x.path);
 for(const f of schemas){const schema=JSON.parse(f.content);ajv.addSchema(schema,"https://snapshot.invalid/"+f.path);}
 const check=ajv.getSchema("https://snapshot.invalid/"+x.rootSchema);
 if(!check) throw Error("Schema unavailable");
 const ok=check(doc.toJS({maxAliasCount:50}));
 return {status:ok?"PASS":"FAIL",stage:"schema",manifest,errors:(check.errors||[]).slice(0,20).map(e=>({instancePath:e.instancePath,keyword:e.keyword,schemaPath:e.schemaPath}))};
}
