import { test } from "node:test";
import assert from "node:assert/strict";
import { proofPing } from "../src/logic.mjs";
test("proof output deterministic", ()=>{if(proofPing()!=="pong"||proofPing()!=="pong")throw Error("proof");});
