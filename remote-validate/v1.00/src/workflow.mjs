import {WorkflowEntrypoint} from "cloudflare:workers";
import {acquire,validate} from "./logic.mjs";
export class RemoteValidateWorkflow extends WorkflowEntrypoint {
 async run(event,step){
 try{
 const snapshot=await step.do("acquire verified public source",{retries:{limit:0,delay:"1 second"},timeout:"2 minutes"},()=>acquire(event.payload));
 return await step.do("validate schema",{retries:{limit:0,delay:"1 second"},timeout:"30 seconds"},()=>validate(event.payload,snapshot));
 }catch{return {status:"BLOCKED",reason:"acquisition or validation runtime unavailable"};}
 }
}
