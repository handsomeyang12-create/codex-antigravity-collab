import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.dirname(fileURLToPath(import.meta.url));
const home = os.homedir();
const codex = process.env.CODEX_HOME || path.join(home,'.codex');
const marker = '.codex-antigravity-collab-v1';
const pairs = [
  ['skills/antigravity-collab', path.join(codex,'skills/antigravity-collab'),
    ['SKILL.md','agents/openai.yaml','scripts/desktop.mjs']],
  ['plugin/codex-antigravity', path.join(home,'.gemini/config/plugins/codex-antigravity'),
    ['plugin.json','sidecars/desktop/main.mjs','sidecars/desktop/sidecar.json']]
];

function exists(file) {
  return !!fs.lstatSync(file,{throwIfNoEntry:false});
}

function install() {
  const targets = pairs.map(([,dest])=>dest);
  const conflict = targets.find(exists);
  if (conflict) throw Error('已有版本，未覆盖任何文件。Existing installation, no changes: '+conflict);
  const made = [];
  const copied = [];
  try {
    for (const [source,dest,files] of pairs) {
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      fs.mkdirSync(dest);
      made.push(dest);
      for (const file of files) {
        const target = path.join(dest,file);
        fs.mkdirSync(path.dirname(target),{recursive:true});
        fs.copyFileSync(path.join(root,source,file),target,fs.constants.COPYFILE_EXCL);
        copied.push(target);
      }
      fs.writeFileSync(path.join(dest,marker),'codex-antigravity-collab 1\n',{flag:'wx'});
      copied.push(path.join(dest,marker));
    }
  } catch (e) {
    for (const file of copied.reverse()) if (exists(file)) fs.unlinkSync(file);
    for (const dir of made.reverse()) removeEmpty(dir);
    throw e;
  }
  console.log('安装完成 / Installed\n'+targets.join('\n'));
  console.log('请重新打开 Antigravity 和 Codex，确认“Codex 桌面协作”已启用。');
  console.log('Reopen both apps, enable the plugin if prompted, then ask Codex:');
  console.log('$antigravity-collab 检查连接并列出项目，不派发任务。');
}

function removeEmpty(dir) {
  for (const name of fs.readdirSync(dir)) {
    const child = path.join(dir,name);
    if (fs.lstatSync(child).isDirectory()) removeEmpty(child);
  }
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

function verifyFiles() {
  for (const [source,dest,files] of pairs) {
    const check = (dir, prefix='') => {
      if (!fs.lstatSync(dir).isDirectory()) throw Error('Unsafe path: '+dir);
      for (const name of fs.readdirSync(dir)) {
        const file = path.join(dir,name);
        const rel = prefix+name;
        const stat = fs.lstatSync(file);
        if (stat.isDirectory() && files.some(f=>f.startsWith(rel+'/'))) check(file,rel+'/');
        else if (!stat.isFile() || (rel !== marker && !files.includes(rel))) throw Error('Unexpected file: '+file);
      }
    };
    check(dest);
    if (fs.readFileSync(path.join(dest,marker),'utf8') !== 'codex-antigravity-collab 1\n')
      throw Error('Unrecognized installation: '+dest);
    for (const file of files) {
      const target = path.join(dest,file);
      if (!fs.readFileSync(target).equals(fs.readFileSync(path.join(root,source,file))))
        throw Error('文件有改动，已停止。Modified file: '+target);
    }
  }
}

function checkInstallation() {
  verifyFiles();
  const helper = path.join(pairs[0][1],'scripts/desktop.mjs');
  let connected = false;
  try {
    const output = execFileSync(process.execPath,[helper,'ping'],{
      encoding:'utf8', windowsHide:true, timeout:8000, stdio:['ignore','pipe','pipe']
    });
    const result = JSON.parse(output);
    connected = result.ready === true && result.protocol === 1;
  } catch {
    // Antigravity may not have loaded the newly installed plugin yet.
  }
  console.log(JSON.stringify({installed:true,connected}));
  if (!connected) process.exitCode=2;
}

function uninstall() {
  verifyFiles();
  for (const [,dest,files] of pairs) {
    for (const file of [...files,marker]) fs.unlinkSync(path.join(dest,file));
    removeEmpty(dest);
  }
  console.log('已卸载，项目和对话保留。Uninstalled. Projects and conversations preserved.');
}

try {
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Please install Node.js 22+ LTS: https://nodejs.org/');
  if (process.platform !== 'win32') throw Error('This package supports Windows only.');
  if (!path.isAbsolute(codex)) throw Error('CODEX_HOME must be absolute.');
  if (process.argv[2] === 'install') install();
  else if (process.argv[2] === 'check') checkInstallation();
  else if (process.argv[2] === 'uninstall') uninstall();
  else throw Error('Use node setup.mjs install, check or uninstall');
} catch (err) {
  console.error(err.message);
  process.exitCode=1;
}
