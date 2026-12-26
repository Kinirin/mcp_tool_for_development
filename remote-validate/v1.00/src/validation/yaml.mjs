import {parseDocument,visit,isScalar,isAlias,isMap} from "yaml";
import {exactInteger} from "./numeric.mjs";
export function readYaml(content){
 const doc=parseDocument(content,{uniqueKeys:true,strict:true,schema:"core",intAsBigInt:true});
 if(doc.errors.length||doc.warnings.length)return {ok:false};
 visit(doc,{Alias(){throw Error("YAML aliases unsupported");},Map(_,node){for(const pair of node.items)if(!isScalar(pair.key)||typeof pair.key.value!=="string")throw Error("Non-string YAML key");},Scalar(_,node){if(node.tag)throw Error("Explicit YAML tags unsupported");if(typeof node.value==="number"||typeof node.value==="bigint"){node.value=exactInteger(node.source);}}});
 const value=doc.toJS({maxAliasCount:0});return {ok:true,value};
}
