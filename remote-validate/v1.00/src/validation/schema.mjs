import {readJson} from "./json.mjs";
// Deliberately bounded interpreter for the PTSIP plan vocabulary, not a general JSON Schema implementation.
const dialect="https://json-schema.org/draft/2020-12/schema";
const allowed=new Set(["$schema","$id","$ref","title","description","version","type","properties","required","additionalProperties","items","prefixItems","pattern","enum","const","format"]);
const types=new Set(["object","array","string","number","integer","boolean","null"]);
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const own=(o,k)=>Object.hasOwn(o,k);
const equal=(a,b)=>a===b||(Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>equal(v,b[i])))||(obj(a)&&obj(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>own(b,k)&&equal(a[k],b[k])));
function dateTime(x){
 const m=/^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|[+-](\d{2}):(\d{2}))$/.exec(x);
 if(!m)return false;const [,y,mo,d,h,mi,s,oh="0",om="0"]=m.map(v=>v===undefined?v:Number(v));
 const leap=y%4===0&&(y%100!==0||y%400===0);
 return mo>=1&&mo<=12&&d>=1&&d<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][mo-1]&&h<=23&&mi<=59&&s<=59&&oh<=23&&om<=59;
}
export function compileCatalog(files,rootPath){
 const catalog=new Map(),nodes=new Map(),refs=[];
 const add=(id,s)=>{if(catalog.has(id)&&catalog.get(id)!==s)throw Error("Duplicate schema identifier");catalog.set(id,s);};
 function inspect(s,base,depth=0){
 if(depth>40)throw Error("Schema depth");if(typeof s==="boolean")return;if(!obj(s))throw Error("Invalid schema");
 for(const k of Object.keys(s))if(!allowed.has(k))throw Error("Unsupported keyword: "+k);
 if(own(s,"$schema")&&s.$schema!==dialect)throw Error("Unsupported dialect");
 if(own(s,"$id")){if(typeof s.$id!=="string"||depth!==0)throw Error("Unsupported identifier");base=new URL(s.$id,base).href;add(base,s);}
 nodes.set(s,base);
 if(own(s,"version")&&s.version!=="SCH.1.00")throw Error("Unsupported PTSIP annotation");
 for(const k of ["title","description"])if(own(s,k)&&typeof s[k]!=="string")throw Error("Invalid annotation");
 if(own(s,"$ref")){if(typeof s.$ref!=="string")throw Error("Invalid ref");refs.push([s.$ref,base]);}
 if(own(s,"type")){const t=Array.isArray(s.type)?s.type:[s.type];if(!t.length||new Set(t).size!==t.length||!t.every(v=>types.has(v)))throw Error("Invalid type");}
 if(own(s,"required")&&(!Array.isArray(s.required)||!s.required.every(v=>typeof v==="string")||new Set(s.required).size!==s.required.length))throw Error("Invalid required");
 if(own(s,"enum")&&(!Array.isArray(s.enum)||!s.enum.length))throw Error("Invalid enum");
 if(own(s,"pattern")){if(typeof s.pattern!=="string"||s.pattern.length>128||!["^plan-[a-zA-Z0-9]{4}$","^WU-[A-Z]{2}-[0-9]{3}$","^[^#]+#[^#]+$"].includes(s.pattern))throw Error("Unsupported pattern");}
 if(own(s,"format")&&s.format!=="date-time")throw Error("Unsupported format");
 if(own(s,"properties")){if(!obj(s.properties))throw Error("Invalid properties");for(const v of Object.values(s.properties))inspect(v,base,depth+1);}
 for(const k of ["items","additionalProperties"])if(own(s,k))inspect(s[k],base,depth+1);
 if(own(s,"prefixItems")){if(!Array.isArray(s.prefixItems)||!s.prefixItems.length)throw Error("Invalid prefixItems");for(const v of s.prefixItems)inspect(v,base,depth+1);}
 }
 function resolve(ref,base){const id=new URL(ref,base).href;if(!catalog.has(id))throw Error("Unsupported or missing ref");return catalog.get(id);}
 for(const f of files){const id="https://snapshot.invalid/"+f.path;const s=readJson(f.content);add(id,s);inspect(s,id);}
 for(const [r,b] of refs)resolve(r,b);
 const root=resolve("https://snapshot.invalid/"+rootPath,"https://snapshot.invalid/");
 return value=>{
 let visits=0;const errors=[];
 function walk(s,v,p,depth=0){
 if(++visits>100000||depth>80)throw Error("Validation budget exceeded");
 const fail=k=>{if(errors.length<20)errors.push({instancePath:p,keyword:k});};
 if(s===true)return;if(s===false){fail("falseSchema");return;}
 if(own(s,"$ref"))walk(resolve(s.$ref,nodes.get(s)),v,p,depth+1);
 const matches=t=>t==="null"?v===null:t==="object"?obj(v):t==="array"?Array.isArray(v):t==="integer"?Number.isInteger(v):t==="number"?typeof v==="number"&&Number.isFinite(v):typeof v===t;
 if(own(s,"type")&&!(Array.isArray(s.type)?s.type:[s.type]).some(matches))fail("type");
 if(own(s,"const")&&!equal(v,s.const))fail("const");
 if(own(s,"enum")&&!s.enum.some(x=>equal(v,x)))fail("enum");
 if(typeof v==="string"){if(s.pattern&&!new RegExp(s.pattern,"u").test(v))fail("pattern");if(s.format==="date-time"){if(/:[6]0(?:[.Zz+-])/.test(v))throw Error("Leap second requires extended validator");if(!dateTime(v))fail("format");}}
 const child=k=>p+"/"+String(k).replace(/~/g,"~0").replace(/\//g,"~1");
 if(obj(v)){for(const k of s.required||[])if(!own(v,k))fail("required");for(const k of Object.keys(v)){if(own(s.properties||{},k))walk(s.properties[k],v[k],child(k),depth+1);else if(own(s,"additionalProperties"))walk(s.additionalProperties,v[k],child(k),depth+1);}}
 if(Array.isArray(v))for(let i=0;i<v.length;i++){const a=s.prefixItems||[];if(i<a.length)walk(a[i],v[i],child(i),depth+1);else if(own(s,"items"))walk(s.items,v[i],child(i),depth+1);}
 }
 walk(root,value,"");return errors;
 };
}
