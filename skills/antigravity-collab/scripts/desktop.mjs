import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';

const home = os.homedir();
const inbox = path.join(home, 'AppData/Local/CodexAntigravityCollab/v1');
const projectsDir = path.join(home, '.gemini/config/projects');
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const emit = data => console.log(JSON.stringify(data));
const read = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');

function projects() {
  const results = [];
  for (const name of fs.readdirSync(projectsDir)) {
    if (!name.endsWith('.json') || !uuid.test(name.slice(0,-5))) continue;
    try {
      const p = JSON.parse(read(path.join(projectsDir, name)));
      if (p.sidecar || p.id !== name.slice(0,-5) || !p.name) continue;
      const folders = [];
      for (const r of p.projectResources?.resources ?? []) {
        if (r.folderUri?.startsWith('file:')) folders.push(fileURLToPath(r.folderUri));
      }
      results.push({id:p.id, name:p.name, folders});
    } catch { /* A partial or unreadable record must never become a target. */ }
  }
  return results;
}

function resolveProject(input) {
  if (!input?.trim()) throw Error('Specify --project with an exact name, absolute path or ID.');
  const key = input.trim().toLowerCase();
  const found = projects().filter(p => {
    if (uuid.test(key)) return p.id.toLowerCase() === key;
    if (path.isAbsolute(input)) return p.folders.some(dir => path.resolve(dir).toLowerCase() === path.resolve(input).toLowerCase());
    return p.name.toLowerCase() === key;
  });
  if (found.length !== 1) throw Error('Expected one matching project, found ' + found.length + '. Run projects and specify its ID.');
  return found[0];
}

async function request(action, fields = {}) {
  if (!fs.existsSync(inbox)) throw Error('Start Antigravity and enable Codex 桌面协作. Then run ping.');
  const key = randomUUID();
  const base = path.join(inbox, key);
  fs.writeFileSync(base+'.part', JSON.stringify({action,time:Date.now(),...fields}), {flag:'wx'});
  fs.renameSync(base+'.part',base+'.req');
  const deadline = Date.now() + (action === 'ping' ? 5000 : 30000);
  while (!fs.existsSync(base+'.out')) {
    if (Date.now() >= deadline) {
      try { fs.unlinkSync(base+'.req'); }
      catch { throw Error('Unknown request state. Do not resubmit. Check '+key+' in Antigravity.'); }
      throw Error('Plugin did not collect request. Check Antigravity and plugin status.');
    }
    await sleep(120);
  }
  const data = JSON.parse(read(base+'.out'));
  fs.unlinkSync(base+'.out');
  if (data.error) throw Error(data.error);
  return data;
}

function answer(id) {
  const log = path.join(home,'.gemini/antigravity/brain',id,'.system_generated/logs/transcript.jsonl');
  if (!fs.existsSync(log)) return;
  const fd = fs.openSync(log, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const buf = Buffer.alloc(Math.min(size, 4*1024*1024));
    const n = fs.readSync(fd, buf, 0, buf.length, size-buf.length);
    const lines = buf.toString('utf8',0,n).split('\n');
    if (size > buf.length) lines.shift();
    for (const line of lines.reverse()) {
      if (!line.trim()) continue;
      const item = JSON.parse(line);
      if (item.type === 'USER_INPUT') return;
      if (item.type !== 'PLANNER_RESPONSE') continue;
      if (item.source === 'MODEL' && item.status === 'DONE' && !item.tool_calls?.length)
        return item.content?.trim();
      return;
    }
  } catch (err) {
    if (!(err instanceof SyntaxError)) throw err;
  } finally { fs.closeSync(fd); }
}

async function main() {
  const {positionals:[cmd,id,...extra],values:v} = parseArgs({
    allowPositionals:true, options:Object.fromEntries(['project','title','text','file','seconds'].map(k=>[k,{type:'string'}]))
  });
  if (extra.length || (cmd !== 'wait' && id)) throw Error('Unexpected arguments');
  if (cmd === 'projects') return emit(projects());
  if (cmd === 'ping') return emit(await request('ping'));
  if (cmd === 'start') {
    const project = resolveProject(v.project);
    if ((v.text === undefined) === (v.file === undefined)) throw Error('Supply exactly one of --text or --file.');
    const prompt = v.file === undefined ? v.text : read(v.file);
    if (!prompt.trim() || !v.title?.trim()) throw Error('Title and task are required.');
    await request('ping');
    const result = await request('create',{project:project.id, title:v.title, prompt});
    if (!uuid.test(result.id) || result.project !== project.id || result.archived)
      throw Error('Unexpected project or chat state. Do not resubmit. Check '+result.id);
    return emit(result);
  }
  if (cmd !== 'wait' || !uuid.test(id)) throw Error('Use projects, ping, start or wait <conversation-uuid>.');
  const seconds = Number(v.seconds ?? 90);
  if (!Number.isSafeInteger(seconds) || seconds < 0 || seconds > 86400) throw Error('Invalid --seconds (0..86400).');
  const deadline = Date.now()+seconds*1000;
  while (true) {
    const info = await request('status',{id});
    if (info.id !== id || info.archived || !['RUN_STATE_RUNNING','RUN_STATE_IDLE'].includes(info.state))
      throw Error('Unexpected chat state. Check '+id+' in Antigravity. Do not resubmit.');
    const reply = info.state === 'RUN_STATE_IDLE' && answer(id);
    if (reply) return emit({...info,reply});
    if (Date.now() >= deadline) {
      emit({...info,pending:true});
      process.exitCode = 2;
      return;
    }
    await sleep(2000);
  }
}

main().catch(err => { emit({error:err.message}); process.exitCode=1; });
