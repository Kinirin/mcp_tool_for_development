// Pure conversion of a caller-authorized captured conversation graph.
// This module does not retrieve ChatGPT sessions or authenticate to ChatGPT.
const hidden = new Set(['analysis','thoughts','reasoning','reasoning_recap','model_editable_context','tool','system','developer','system_error','function_call','tool_call']);
function visible(m) {
  return !(m.metadata?.is_visually_hidden_from_conversation === true || m.metadata?.is_hidden === true || m.hidden === true || m.is_hidden === true || m.visible === false || m.isVisible === false || hidden.has(m.channel) || hidden.has(m.type) || hidden.has(m.content?.content_type) || hidden.has(m.content?.type) || (m.author?.role === 'assistant' && m.recipient && m.recipient !== 'all'));
}
function originalParts(content) {
  if (!content || !['text','multimodal_text'].includes(content.content_type) || !Array.isArray(content.parts) || !content.parts.length) throw new Error('UNSUPPORTED_CONTENT');
  return content.parts.map(p => {
    if (typeof p === 'string' && !/^data:image\//i.test(p)) return {type:'text',text:p};
    if (p && ['text','markdown','code','html','svg'].includes(p.type) && typeof p.text === 'string') return {type:p.type,text:p.text};
    throw new Error('UNSUPPORTED_CONTENT_PART');
  });
}
export function exportRecentPairs(graph, expectedId) {
  if (typeof expectedId !== 'string' || !expectedId || !graph || ![graph.conversation_id,graph.id].includes(expectedId) || [graph.conversation_id,graph.id].some(id=>id != null && id !== expectedId)) throw new Error('SESSION_MISMATCH');
  if (!graph.mapping || typeof graph.current_node !== 'string') throw new Error('CURRENT_PATH_UNAVAILABLE');
  const selected=[], seen=new Set(), messageIds=new Set();
  let key=graph.current_node, expectedRole='assistant', pendingSkipped=false;
  while (key !== null && selected.length < 14) {
    if (typeof key !== 'string' || seen.has(key) || !Object.hasOwn(graph.mapping,key)) throw new Error('BROKEN_CURRENT_PATH');
    seen.add(key);
    const node=graph.mapping[key];
    if (!node || (node.id != null && node.id !== key) || !(node.parent === null || typeof node.parent === 'string')) throw new Error('BROKEN_CURRENT_PATH');
    const nodeId=key; key=node.parent;
    const m=node.message;
    if (!m || !visible(m)) continue;
    const role=m.author?.role;
    if (['system','developer','tool','function'].includes(role)) continue;
    if (!['user','assistant'].includes(role)) throw new Error('UNKNOWN_VISIBLE_ROLE');
    if (!selected.length && role === 'user' && !pendingSkipped) {pendingSkipped=true;continue;}
    if (role !== expectedRole) throw new Error('AMBIGUOUS_TURN_BOUNDARY');
    if (typeof m.id !== 'string' || !m.id || messageIds.has(m.id)) throw new Error('INVALID_MESSAGE_ID');
    if (m.status != null && m.status !== 'finished_successfully') throw new Error('UNFINISHED_MESSAGE');
    const parts=originalParts(m.content); messageIds.add(m.id);
    selected.push({source_id:m.id,role,parts,node_id:nodeId,parent_node:node.parent,parent_id:typeof m.parent_id==='string'?m.parent_id:null});
    expectedRole=role==='assistant'?'user':'assistant';
  }
  if (selected.length !== 14) throw new Error('INSUFFICIENT_COMPLETED_PAIRS');
  return {source_id:expectedId,scope:'last_7_completed_pairs',message_count:14,full_conversation_exported:false,messages:selected.reverse()};
}
export function toJson(graph, expectedId) { return JSON.stringify(exportRecentPairs(graph, expectedId),null,2)+'\n'; }
