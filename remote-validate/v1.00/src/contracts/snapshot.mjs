const sha=/^[a-f0-9]{40}$/;
export function assertSnapshot(input,snapshot){
 if(!snapshot||snapshot.commit!==input.commit||typeof snapshot.tree!=="string"||!sha.test(snapshot.tree)||!Array.isArray(snapshot.files))throw Error("Snapshot identity mismatch");
 const expected=new Set([input.path,...input.schemas]);
 if(snapshot.files.length!==expected.size)throw Error("Snapshot file set mismatch");
 for(const f of snapshot.files){if(!f||!expected.delete(f.path)||typeof f.content!=="string")throw Error("Snapshot file set mismatch");}
 if(expected.size)throw Error("Snapshot file missing");
}
