// Local, one-shot mailbox. The desktop host supplies its own ConversationService context.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const {ANTIGRAVITY_LS_ADDRESS:host, ANTIGRAVITY_CSRF_TOKEN:csrf} = process.env;
if (!csrf || !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host || '')) {
  throw Error('Antigravity desktop service unavailable');
}
const root = path.join(os.homedir(), 'AppData', 'Local', 'CodexAntigravityCollab');
const inbox = path.join(root, 'v1');
fs.mkdirSync(inbox, {recursive:true});
const valid = s => typeof s === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(s);
async function call(method, data) {
  const r = await fetch('http://' + host + '/product.v1.ConversationService/' + method, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(22000),
    headers:{'Content-Type':'application/json','Connect-Protocol-Version':'1','x-antigravity-csrf-token':csrf},
    body:JSON.stringify(data)
  });
  if (!r.ok) throw Error(method + ' HTTP ' + r.status);
  const response = await r.json();
  return response.conversation || response;
}
async function handle(q, id) {
  if (q.action === 'ping') return {ready:true,protocol:1};
  let c;
  if (q.action === 'create') {
    if (!valid(q.project) || !q.title?.trim() || !q.prompt?.trim()) throw Error('Missing project, title or prompt');
    const file = path.join(os.homedir(), '.gemini/config/projects', q.project+'.json');
    const project = JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/, ''));
    if (project.id !== q.project || project.sidecar) throw Error('Unknown project');
    c = await call('CreateConversation', {projectId:q.project, title:q.title, tags:['codex-antigravity-collab-v1',id], prompt:[{text:q.prompt}]});
  } else if (q.action === 'status' && valid(q.id)) {
    c = await call('GetConversation', {conversationId:q.id});
    if (c.id !== q.id || !c.metadata?.tags?.includes('codex-antigravity-collab-v1')) throw Error('Not a matching collaboration');
  } else throw Error('Unsupported request');
  if (!valid(c.id)) throw Error('No conversation ID');
  return {id:c.id, project:c.metadata?.projectId, title:c.annotations?.title,
          archived:!!c.annotations?.archived, state:c.state?.runState || 'UNKNOWN'};
}
async function receive(name) {
  if (!name?.endsWith('.req') || !valid(name.slice(0,-4))) return;
  const id = name.slice(0,-4), base = path.join(inbox,id);
  try { fs.renameSync(base+'.req',base+'.working'); } catch { return; }
  let result;
  try {
    if (!fs.lstatSync(base+'.working').isFile()) throw Error('Invalid request');
    const q = JSON.parse(fs.readFileSync(base+'.working','utf8'));
    if (!(Math.abs(Date.now()-q.time)<10000)) throw Error('Expired request');
    result = await handle(q,id);
  } catch(e) { result = {error:e.message}; }
  finally { fs.rmSync(base+'.working',{force:true}); }
  fs.writeFileSync(base+'.tmp', JSON.stringify(result), {flag:'wx'});
  fs.renameSync(base+'.tmp', base+'.out');
}
fs.watch(inbox, (_,name)=>{receive(name).catch(()=>console.error('Mailbox I/O error'));});
console.log('Codex collaboration ready');
