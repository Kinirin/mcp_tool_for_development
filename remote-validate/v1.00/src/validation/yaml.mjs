import {parseDocument} from "yaml";
export function readYaml(content){const doc=parseDocument(content,{uniqueKeys:true,strict:true,schema:"core"});if(doc.errors.length||doc.warnings.length)return {ok:false};const value=doc.toJS({maxAliasCount:0});JSON.stringify(value);return {ok:true,value};}
