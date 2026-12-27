import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const exec = promisify(execFile);
const setup = path.resolve(import.meta.dirname,'../setup.mjs');
const run = (title,fn) => test(title,{skip:process.platform!=='win32',timeout:30000},fn);

function sandbox(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(),'collab 测试 '));
  const env = {...process.env, USERPROFILE:home, HOME:home, CODEX_HOME:path.join(home,'Custom Codex')};
  delete env.ANTIGRAVITY_CSRF_TOKEN;
  delete env.ANTIGRAVITY_LS_ADDRESS;
  const skill = path.join(env.CODEX_HOME,'skills/antigravity-collab');
  const plugin = path.join(home,'.gemini/config/plugins/codex-antigravity');
  const cli = path.join(skill,'scripts/desktop.mjs');
  const invoke = async (...args) => (await exec(process.execPath,args,{env,windowsHide:true,timeout:12000})).stdout;
  const call = async (...args) => JSON.parse(await invoke(cli,...args));
  const write = (file,content) => {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,content);
  };
  const project = (name,dir) => {
    const id = randomUUID();
    write(path.join(home,'.gemini/config/projects',id+'.json'),
      JSON.stringify({id,name,projectResources:{resources:[{folderUri:pathToFileURL(dir).href}]}}));
    return id;
  };
  t.after(()=>fs.rmSync(home,{recursive:true,force:true,maxRetries:4,retryDelay:100}));
  return {home,env,skill,plugin,cli,invoke,call,write,project};
}

run('install, refuse overwrite, detect edits, uninstall and preserve user data',async t=>{
  const {home,skill,plugin,cli,invoke,write} = sandbox(t);
  const config = path.join(home,'.gemini/config/config.json');
  write(config,'unrelated');
  await invoke(setup,'install');
  assert.ok(fs.existsSync(cli) && fs.existsSync(path.join(plugin,'plugin.json')));
  await assert.rejects(invoke(setup,'check'),e=>e.code===2 && JSON.parse(e.stdout).installed && !JSON.parse(e.stdout).connected);
  await assert.rejects(invoke(setup,'install'),/Existing installation/);
  const copy = fs.readFileSync(cli);
  write(cli,'custom');
  await assert.rejects(invoke(setup,'check'),/Modified file/);
  await assert.rejects(invoke(setup,'uninstall'),/Modified file/);
  assert.equal(fs.readFileSync(cli,'utf8'),'custom');
  write(cli,copy);
  await invoke(setup,'uninstall');
  assert.ok(!fs.existsSync(skill) && !fs.existsSync(plugin));
  assert.equal(fs.readFileSync(config,'utf8'),'unrelated');
});

run('pre-existing private plugin blocks both writes',async t=>{
  const {skill,plugin,invoke,write} = sandbox(t);
  const file = path.join(plugin,'plugin.json');
  write(file,'private');
  await assert.rejects(invoke(setup,'install'),/Existing installation/);
  assert.equal(fs.existsSync(skill),false);
  assert.equal(fs.readFileSync(file,'utf8'),'private');
});

run('incomplete archive rolls back both components',async t=>{
  const {home,skill,plugin,invoke} = sandbox(t);
  const archive = path.join(home,'incomplete');
  fs.mkdirSync(archive);
  const copy = path.join(archive,'setup.mjs');
  fs.copyFileSync(setup,copy);
  fs.cpSync(path.join(path.dirname(setup),'skills'),path.join(archive,'skills'),{recursive:true});
  await assert.rejects(invoke(copy,'install'),/ENOENT/);
  assert.ok(!fs.existsSync(skill) && !fs.existsSync(plugin));
});

run('reject duplicate names and missing targets without dispatch',async t=>{
  const {home,invoke,call,project} = sandbox(t);
  await invoke(setup,'install');
  project('示例',home);
  project('示例',path.join(home,'B'));
  assert.equal((await call('projects')).length,2);
  for (const name of ['示例','missing']) {
    await assert.rejects(call('start','--project',name,'--title','test','--text','hello'),e=>/Expected one/.test(e.stdout));
  }
  await assert.rejects(call('ping'),e=>/Start Antigravity/.test(e.stdout));
});

run('installed pair: one dispatch per task, identity checks, pending and final transcript', async t=>{
  const {home,env,plugin,project,invoke,call,write} = sandbox(t);
  await invoke(setup,'install');
  const projectId = project('demo',home);
  const secret = randomUUID();
  const requests = [];
  let state = 'RUN_STATE_RUNNING';
  let tags;
  let id;
  const server = http.createServer(async (req,res)=>{
    if (req.headers['x-antigravity-csrf-token']!==secret) return res.writeHead(403).end();
    let raw='';
    for await (const data of req) raw+=data;
    const q = JSON.parse(raw);
    if (req.url==='/product.v1.ConversationService/CreateConversation') {
      requests.push(q);
      tags=q.tags;
      id=randomUUID();
    } else if (req.url!=='/product.v1.ConversationService/GetConversation' || q.conversationId!==id) {
      return res.writeHead(400).end();
    }
    res.end(JSON.stringify({conversation:{id,metadata:{projectId,tags},state:{runState:state}}}));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const child = spawn(process.execPath,[path.join(plugin,'sidecars/desktop/main.mjs')], {
    env:{...env,ANTIGRAVITY_LS_ADDRESS:'127.0.0.1:'+server.address().port,ANTIGRAVITY_CSRF_TOKEN:secret},
    windowsHide:true
  });
  try {
    await once(child.stdout,'data',{signal:AbortSignal.timeout(6000)});
    assert.equal((await call('ping')).ready,true);
    assert.deepEqual(JSON.parse(await invoke(setup,'check')),{installed:true,connected:true});
    assert.equal(requests.length,0);
    const task = path.join(home,'task.txt');
    write(task,'\uFEFF只读检查');
    for (const target of ['demo',home,projectId]) {
      const result = await call('start','--project',target,'--title','test','--file',task);
      assert.equal(result.id,id);
      assert.equal(requests.at(-1).prompt[0].text,'只读检查');
      assert.equal(requests.at(-1).projectId,projectId);
    }
    const wait = ()=>call('wait',id,'--seconds','0');
    const pending = e=>e.code===2 && JSON.parse(e.stdout).pending;
    const log = path.join(home,'.gemini/antigravity/brain',id,'.system_generated/logs/transcript.jsonl');
    const done = {type:'PLANNER_RESPONSE',source:'MODEL',status:'DONE',content:'完成'};
    write(log,JSON.stringify(done));
    await assert.rejects(wait(),pending);
    state='RUN_STATE_IDLE';
    for (const last of [{type:'USER_INPUT'},{...done,tool_calls:[{}]},{...done,status:'RUNNING'}]) {
      write(log,[done,last].map(x=>JSON.stringify(x)).join('\n'));
      await assert.rejects(wait(),pending);
    }
    write(log,JSON.stringify(done));
    assert.equal((await wait()).reply,'完成');
    tags=[];
    await assert.rejects(wait(),e=>/Not a matching/.test(e.stdout));
    assert.equal(requests.length,3);
  } finally {
    if (child.exitCode===null) {
      const exit = once(child,'exit');
      child.kill();
      await exit;
    }
    server.close();
  }
});
