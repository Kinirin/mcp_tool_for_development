import test from "node:test";
import assert from "node:assert/strict";
import {checkInput,validate} from "../src/logic.mjs";
const path="developer/planning/0.3.8/build-release-platform-reconstruction.yaml",rootSchema="src/ptsip/schemas/plan/test.json",commit="a".repeat(40);
const input={commit,path,rootSchema,schemas:[rootSchema]};
test("reject traversal and mutable refs",()=>{assert.throws(()=>checkInput({...input,commit:"main"}));assert.throws(()=>checkInput({...input,schemas:["src/ptsip/schemas/plan/../x.json"]}));});
const snapshot=content=>({commit,tree:"b".repeat(40),files:[{path,content},{path:rootSchema,content:JSON.stringify({type:"object",properties:{a:{type:"integer"}},required:["a"]})}]});
test("valid document",()=>assert.equal(validate(input,snapshot("a: 1")).status,"PASS"));
test("duplicate key",()=>assert.equal(validate(input,snapshot("a: 1\na: 2")).status,"FAIL"));
test("invalid type",()=>assert.equal(validate(input,snapshot("a: text")).status,"FAIL"));

test("unsupported keyword blocks",()=>{const s=snapshot("a: 1");s.files[1].content=JSON.stringify({unevaluatedProperties:false});assert.equal(validate(input,s).status,"BLOCKED");});
test("optional short tuple",()=>{const s=snapshot("[]");s.files[1].content=JSON.stringify({type:"array",prefixItems:[{type:"string"}]});assert.equal(validate(input,s).status,"PASS");});
test("invalid date",()=>{const s=snapshot('"2026-02-30T00:00:00Z"');s.files[1].content=JSON.stringify({type:"string",format:"date-time"});assert.equal(validate(input,s).status,"FAIL");});
test("valid date",()=>{const s=snapshot('"2026-12-25T00:00:00Z"');s.files[1].content=JSON.stringify({type:"string",format:"date-time"});assert.equal(validate(input,s).status,"PASS");});

test("unsafe YAML integer blocks",()=>{const s=snapshot("9007199254740993");s.files[1].content='{"const":9007199254740992}';assert.equal(validate(input,s).status,"BLOCKED");});
test("unsafe schema integer blocks",()=>{const s=snapshot("1");s.files[1].content='{"const":9007199254740993}';assert.equal(validate(input,s).status,"BLOCKED");});
test("fractional rounding blocks",()=>{const s=snapshot("1.00000000000000001");s.files[1].content='{"const":1}';assert.equal(validate(input,s).status,"BLOCKED");});
test("duplicate decoded schema keys block",()=>{const s=snapshot("1");s.files[1].content='{"type":"string","\\u0074ype":"integer"}';assert.equal(validate(input,s).status,"BLOCKED");});
test("snapshot mismatch blocks",()=>assert.equal(validate(input,{...snapshot("a: 1"),commit:"c".repeat(40)}).status,"BLOCKED"));
test("duplicate snapshot path blocks",()=>{const s=snapshot("a: 1");s.files.push(s.files[1]);assert.equal(validate(input,s).status,"BLOCKED");});
