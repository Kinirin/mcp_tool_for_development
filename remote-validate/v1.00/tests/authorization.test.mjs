import test from "node:test";
import assert from "node:assert/strict";
import {bindRequester,authorizeRequester} from "../src/contracts/authorization.mjs";
for(const value of [false,undefined,null,1,"true"]){
 test("binding rejects "+String(value),async()=>{const access={bind:async()=>value,authorize:async()=>true};await assert.rejects(bindRequester(access,"id"));});
}
test("binding accepts exact true",async()=>{await bindRequester({bind:async()=>true,authorize:async()=>true},"id");});
test("authorization rejects false",async()=>{await assert.rejects(authorizeRequester({bind:async()=>true,authorize:async()=>false},"id"));});
test("binding propagates failure",async()=>{await assert.rejects(bindRequester({bind:async()=>{throw Error("failure");},authorize:async()=>true},"id"));});
