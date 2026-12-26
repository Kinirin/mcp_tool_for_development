import {exactInteger} from "./numeric.mjs";
// Strict JSON grammar, duplicate decoded keys rejected before object construction.
export function readJson(text){
 let i=0,visits=0;
 const ws=()=>{while(i<text.length&&/[ \t\r\n]/.test(text[i]))i++;};
 function string(){const start=i++;while(i<text.length){const c=text[i++];if(c==="\\"){i++;continue;}if(c==='"')return JSON.parse(text.slice(start,i));}throw Error("Unterminated JSON string");}
 function value(depth=0){
 if(depth>80||++visits>100000)throw Error("JSON parse budget exceeded");ws();const c=text[i];
 if(c==='"')return string();
 if(c==="{"||c==="["){i++;ws();const object=c==="{",end=object?"}":"]",out=object?Object.create(null):[],keys=new Set();if(text[i]===end){i++;return out;}
 for(;;){ws();if(object){if(text[i]!=='"')throw Error("Expected JSON key");const k=string();if(keys.has(k))throw Error("Duplicate JSON key");keys.add(k);ws();if(text[i++]!==":")throw Error("Expected colon");out[k]=value(depth+1);}else out.push(value(depth+1));ws();const sep=text[i++];if(sep===end)return out;if(sep!==",")throw Error("Expected JSON separator");}}
 for(const [literal,v] of [["true",true],["false",false],["null",null]])if(text.startsWith(literal,i)){i+=literal.length;return v;}
 const m=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;m.lastIndex=i;const n=m.exec(text);if(!n)throw Error("Invalid JSON value");i=m.lastIndex;return exactInteger(n[0]);
 }
 const result=value();ws();if(i!==text.length)throw Error("Trailing JSON data");return result;
}
