// Conservative numeric domain: only exact safe integers, including integral decimal/exponent spellings.
export function exactInteger(raw){
 if(typeof raw!=="string"||raw.length>128)throw Error("Unsupported numeric spelling");
 const m=/^([+-]?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(raw);
 if(!m)throw Error("Unsupported numeric spelling");
 const frac=m[3]||"",exp=Number(m[4]||0);
 if(!Number.isSafeInteger(exp)||Math.abs(exp)>128)throw Error("Numeric exponent outside supported domain");
 let n=BigInt(m[2]+frac),shift=exp-frac.length;
 if(shift>=0)n*=10n**BigInt(shift);else{const divisor=10n**BigInt(-shift);if(n%divisor!==0n)throw Error("Nonintegral number outside supported domain");n/=divisor;}
 if(m[1]==="-")n=-n;
 if(n>9007199254740991n||n< -9007199254740991n)throw Error("Unsafe integer");
 return Number(n);
}
