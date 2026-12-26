import {assertSnapshot} from "../contracts/snapshot.mjs";
import {checkInput} from "../source/github.mjs";
import {readYaml} from "./yaml.mjs";
import {compileCatalog} from "./schema.mjs";
export function validate(input,snapshot){
 let manifest;try{const x=checkInput(input);assertSnapshot(x,snapshot);manifest={commit:snapshot.commit,tree:snapshot.tree,files:snapshot.files.map(({path,blob,size,sha256})=>({path,blob,size,sha256}))};const doc=readYaml(snapshot.files.find(f=>f.path===x.path).content);if(!doc.ok)return {status:"FAIL",stage:"yaml",manifest};
 const check=compileCatalog(snapshot.files.filter(f=>f.path!==x.path),x.rootSchema);const errors=check(doc.value);
 return {status:errors.length?"FAIL":"PASS",stage:"schema",coverage:"PTSIP bounded vocabulary",manifest,errors};
 }catch(e){return {status:"BLOCKED",stage:"validation",manifest,reason:String(e.message).slice(0,200)};}
}
