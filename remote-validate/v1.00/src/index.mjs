import {assertAccess,bindRequester,authorizeRequester} from "./contracts/authorization.mjs";
import {z} from "zod";
import {checkInput} from "./logic.mjs";
export function createRemoteValidateTool(workflow, access){
 return {id:"remote-validate",register(server){
 server.registerTool("remote_validate",{description:"Start or inspect an approved public PTSIP validation workflow; no repository writes.",inputSchema:z.discriminatedUnion("action",[z.object({action:z.literal("start"),commit:z.string(),path:z.string(),schemas:z.array(z.string()),rootSchema:z.string()}).strict(),z.object({action:z.literal("status"),id:z.string().uuid()}).strict()]),annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:true}},async x=>{
 try {assertAccess(access);let result;if(x.action==="start"){const {action,...params}=x;checkInput(params);const id=crypto.randomUUID();await bindRequester(access,id);const instance=await workflow.create({id,params});result={id:instance.id,status:"SUBMITTED"};}else{await authorizeRequester(access,x.id);const instance=await workflow.get(x.id);result=await instance.status();}return {content:[{type:"text",text:JSON.stringify(result)}]};}catch{return {isError:true,content:[{type:"text",text:JSON.stringify({status:"BLOCKED"})}]};}
 });}};
}
