import test from 'node:test';
import assert from 'node:assert/strict';
import {exportRecentPairs,toJson} from '../src/index.mjs';
function fixture(){
  const mapping={};let parent=null;
  for(let i=0;i<20;i++){
    const id='n'+i;
    mapping[id]={id,parent,message:{id:'m'+i,author:{role:i%2?'assistant':'user'},content:{content_type:'text',parts:[`  한글\r\n|${i}|\n`,'```js\nx()\n```']},status:'finished_successfully',create_time:20-i}};
    parent=id;
  }
  mapping.other={id:'other',parent:'n4',message:{id:'alternate',author:{role:'assistant'},content:{content_type:'text',parts:['wrong branch']}}};
  return {id:'demo',current_node:'n19',mapping};
}
test('latest seven pairs follow active path and preserve exact parts, not timestamps',()=>{
  const g=fixture(),before=JSON.stringify(g),r=exportRecentPairs(g,'demo');
  assert.equal(r.messages.length,14);assert.deepEqual(r.messages.map(x=>x.source_id),Array.from({length:14},(_,i)=>'m'+(i+6)));
  assert.equal(r.messages[0].parts[0].text,'  한글\r\n|6|\n');assert.equal(r.full_conversation_exported,false);assert.equal(JSON.stringify(g),before);assert.deepEqual(JSON.parse(toJson(g,'demo')),r);
});
test('pending user is excluded, hidden reasoning is not exported',()=>{
  const g=fixture();g.mapping.hidden={id:'hidden',parent:'n19',message:{author:{role:'assistant'},channel:'analysis',content:{content_type:'thoughts',parts:['hidden']}}};g.mapping.pending={id:'pending',parent:'hidden',message:{id:'p',author:{role:'user'}}};g.current_node='pending';assert.equal(exportRecentPairs(g,'demo').messages.at(-1).source_id,'m19');
});
test('wrong identity and broken active path fail closed',()=>{
  assert.throws(()=>exportRecentPairs(fixture(),'other'),/SESSION_MISMATCH/);const g=fixture();g.mapping.n19.parent='n19';assert.throws(()=>exportRecentPairs(g,'demo'),/BROKEN_CURRENT_PATH/);
});
test('short or ambiguous conversation and unsupported content fail closed',()=>{
  let g=fixture();g.current_node='n5';assert.throws(()=>exportRecentPairs(g,'demo'),/INSUFFICIENT/);g=fixture();g.mapping.n18.message.author.role='assistant';assert.throws(()=>exportRecentPairs(g,'demo'),/AMBIGUOUS/);g=fixture();g.mapping.n19.message.content.parts.push({type:'image_asset_pointer'});assert.throws(()=>exportRecentPairs(g,'demo'),/UNSUPPORTED_CONTENT_PART/);
});
test('unfinished responses and duplicate IDs are refused',()=>{
  let g=fixture();g.mapping.n19.message.status='in_progress';assert.throws(()=>exportRecentPairs(g,'demo'),/UNFINISHED/);g=fixture();g.mapping.n18.message.id='m19';assert.throws(()=>exportRecentPairs(g,'demo'),/INVALID_MESSAGE_ID/);
});
